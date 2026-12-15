import { useEffect, useMemo, useState } from 'react';
import { ShipmentType } from '../data/logisticsData';
import { downloadManadQuotePdf } from '../data/quotePdfGenerator';
import {
  BoxSizeRow,
  calculateQuotationTariff,
  computeSizeRowVolumetricKg,
  EWAY_BILL_THRESHOLD_INR,
  formatInr,
  formatWeight,
  loadPincodeDirectory,
  lookupPincode,
  MAX_SIZE_ROWS,
  MUMBAI_HUB_PINCODE,
  PincodeDirectoryMap,
  QUOTATION_REF,
  QuotationServiceMode,
  TariffEstimateResult,
  TwoWheelerDirection,
  TwoWheelerVehicle,
  VOLUME_CASHBACK_THRESHOLD_INR,
} from '../data/tariffEngine';

export interface SizeRowInput {
  id: string;
  label: string;
  boxes: string;
  lengthCm: string;
  breadthCm: string;
  heightCm: string;
}

export interface CalculatorPrefillPayload {
  pickupPincode: string;
  deliveryPincode: string;
  weightText: string;
  deadWeightKg: string;
  boxes: string;
  lengthCm: string;
  breadthCm: string;
  heightCm: string;
  sizeRows: SizeRowInput[];
  materialDetails: string;
  shipmentType: ShipmentType;
  summaryNote: string;
}

interface TariffCalculatorProps {
  onApplyToQuote: (payload: CalculatorPrefillPayload) => void;
}

type CategoryTab = 'forward' | 'reverse' | 'two_wheeler';

interface PresetScenario {
  id: string;
  label: string;
  tab: CategoryTab;
  serviceMode: QuotationServiceMode;
  origin: string;
  destination: string;
  weightKg: string;
  boxes: string;
  lengthCm: string;
  breadthCm: string;
  heightCm: string;
  cftVolume: string;
  declaredValue: string;
  includeEwayBill: boolean;
  includeInsurance: boolean;
  distanceKm?: string;
  vehicle?: TwoWheelerVehicle;
  direction?: TwoWheelerDirection;
}

const PRESETS: PresetScenario[] = [
  {
    id: 'heavy-west',
    label: 'Heavy Surface: Bhiwandi → Ahmedabad (80 Kg)',
    tab: 'forward',
    serviceMode: 'heavy_surface',
    origin: '421302',
    destination: '380054',
    weightKg: '80',
    boxes: '2',
    lengthCm: '62',
    breadthCm: '62',
    heightCm: '43',
    cftVolume: '',
    declaredValue: '',
    includeEwayBill: false,
    includeInsurance: false,
  },
  {
    id: 'heavy-rebate',
    label: 'Bulk >100 Kg Rebate: Mumbai → Delhi (120 Kg)',
    tab: 'forward',
    serviceMode: 'heavy_surface',
    origin: '400001',
    destination: '110001',
    weightKg: '120',
    boxes: '4',
    lengthCm: '',
    breadthCm: '',
    heightCm: '',
    cftVolume: '',
    declaredValue: '75000',
    includeEwayBill: true,
    includeInsurance: false,
  },
  {
    id: 'express-parcel',
    label: 'Surface Express: Mumbai → Bengaluru (7 Kg)',
    tab: 'forward',
    serviceMode: 'surface_express',
    origin: '400001',
    destination: '560001',
    weightKg: '7',
    boxes: '1',
    lengthCm: '',
    breadthCm: '',
    heightCm: '',
    cftVolume: '',
    declaredValue: '',
    includeEwayBill: false,
    includeInsurance: false,
  },
  {
    id: 'reverse-oda',
    label: 'Reverse Pickup (ODA): Hooghly → Mumbai (30 Kg)',
    tab: 'reverse',
    serviceMode: 'reverse_heavy',
    origin: '712204',
    destination: MUMBAI_HUB_PINCODE,
    weightKg: '30',
    boxes: '1',
    lengthCm: '',
    breadthCm: '',
    heightCm: '',
    cftVolume: '',
    declaredValue: '',
    includeEwayBill: false,
    includeInsurance: false,
  },
  {
    id: 'mmr-bike',
    label: 'Same-Day 2-Wheeler MMR (32 Km Bike)',
    tab: 'two_wheeler',
    serviceMode: 'two_wheeler',
    origin: '400001',
    destination: '400703',
    weightKg: '5',
    boxes: '1',
    lengthCm: '',
    breadthCm: '',
    heightCm: '',
    cftVolume: '',
    declaredValue: '',
    includeEwayBill: false,
    includeInsurance: false,
    distanceKm: '32',
    vehicle: 'bike',
    direction: 'forward',
  },
];

const FORWARD_MODES: Array<{ id: QuotationServiceMode; label: string; sub: string }> = [
  { id: 'heavy_surface', label: 'Heavy Surface Cargo', sub: 'Min. 20 Kg · Zone Matrix' },
  { id: 'surface_express', label: 'Surface Express', sub: 'Min. 5 Kg · Up to 10 Kg' },
  { id: 'air', label: 'Parcel by Air', sub: 'Min. 3 Kg · Rs. 175/Kg' },
  { id: 'document', label: 'Documents / Letters', sub: 'Up to 500g · Rs. 140' },
];

const REVERSE_MODES: Array<{ id: QuotationServiceMode; label: string; sub: string }> = [
  { id: 'reverse_parcel', label: 'Reverse Parcel (0–5 Kg)', sub: 'Min. 5 Kg · To Mumbai' },
  { id: 'reverse_heavy', label: 'Heavy Reverse (> 5 Kg)', sub: 'Min. 20 Kg · Zone Matrix' },
];

function mapModeToQuoteType(mode: QuotationServiceMode): ShipmentType {
  if (mode === 'document') return 'Document';
  if (mode === 'heavy_surface' || mode === 'reverse_heavy') return 'Cargo';
  return 'Parcel';
}

export function TariffCalculator({ onApplyToQuote }: TariffCalculatorProps) {
  const [directory, setDirectory] = useState<PincodeDirectoryMap | null>(null);
  const [directoryCount, setDirectoryCount] = useState<number | null>(null);
  const [activePresetId, setActivePresetId] = useState<string>('heavy-west');

  const [categoryTab, setCategoryTab] = useState<CategoryTab>('forward');
  const [serviceMode, setServiceMode] = useState<QuotationServiceMode>('heavy_surface');

  const [originInput, setOriginInput] = useState('421302');
  const [destinationInput, setDestinationInput] = useState('380054');
  const [weightInput, setWeightInput] = useState('80');
  const [materialDetailsInput, setMaterialDetailsInput] = useState('AC Units - Voltas');
  const [sizeRows, setSizeRows] = useState<SizeRowInput[]>([
    { id: 'row-1', label: 'Box Size 1', boxes: '2', lengthCm: '62', breadthCm: '62', heightCm: '43' },
  ]);
  const [cftInput, setCftInput] = useState('');

  const [declaredValueInput, setDeclaredValueInput] = useState('');
  const [includeEwayBill, setIncludeEwayBill] = useState(false);
  const [includeInsurance, setIncludeInsurance] = useState(false);

  const [distanceKmInput, setDistanceKmInput] = useState('32');
  const [twoWheelerVehicle, setTwoWheelerVehicle] = useState<TwoWheelerVehicle>('bike');
  const [twoWheelerDirection, setTwoWheelerDirection] = useState<TwoWheelerDirection>('forward');

  const [appliedFlash, setAppliedFlash] = useState(false);

  useEffect(() => {
    let active = true;
    loadPincodeDirectory().then((data) => {
      if (!active) return;
      setDirectory(data);
      setDirectoryCount(Object.keys(data).length);
    });
    return () => {
      active = false;
    };
  }, []);

  const originRecord = useMemo(
    () => lookupPincode(originInput, directory),
    [originInput, directory]
  );

  const effectiveDestPin =
    categoryTab === 'reverse' ? MUMBAI_HUB_PINCODE : destinationInput;
  const destinationRecord = useMemo(
    () => lookupPincode(effectiveDestPin, directory),
    [effectiveDestPin, directory]
  );

  const parsedWeight = parseFloat(weightInput);
  const parsedCft = parseFloat(cftInput);
  const parsedDeclared = parseFloat(declaredValueInput);
  const parsedDistanceKm = parseFloat(distanceKmInput);

  const normalizedSizeRows: BoxSizeRow[] = useMemo(
    () =>
      sizeRows.slice(0, MAX_SIZE_ROWS).map((r, idx) => ({
        id: r.id,
        label: r.label.trim() || `Box Size ${idx + 1}`,
        boxes: Math.max(1, parseInt(r.boxes, 10) || 1),
        lengthCm: parseFloat(r.lengthCm) || 0,
        breadthCm: parseFloat(r.breadthCm) || 0,
        heightCm: parseFloat(r.heightCm) || 0,
      })),
    [sizeRows]
  );

  const totalBoxesCount = useMemo(
    () => normalizedSizeRows.reduce((sum, r) => sum + r.boxes, 0),
    [normalizedSizeRows]
  );

  const totalDimVolKg = useMemo(
    () =>
      Math.round(
        normalizedSizeRows.reduce((sum, r) => sum + computeSizeRowVolumetricKg(r).totalKg, 0) * 100
      ) / 100,
    [normalizedSizeRows]
  );

  const isTwoWheeler = serviceMode === 'two_wheeler';
  const isDocument = serviceMode === 'document';

  const estimate: TariffEstimateResult | null = useMemo(() => {
    if (!originRecord || !destinationRecord) return null;
    if (!originRecord.serviceable || !destinationRecord.serviceable) return null;

    if (isTwoWheeler) {
      if (!Number.isFinite(parsedDistanceKm) || parsedDistanceKm <= 0) return null;
    } else if (!isDocument) {
      const deadWt = Number.isFinite(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0;
      const hasDims = totalDimVolKg > 0;
      const hasCft = Number.isFinite(parsedCft) && parsedCft > 0;
      if (deadWt <= 0 && !hasDims && !hasCft) return null;
    }

    return calculateQuotationTariff(
      {
        serviceMode,
        originPincode: originRecord.pincode,
        destinationPincode: destinationRecord.pincode,
        deadWeightKg: Number.isFinite(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0,
        boxes: totalBoxesCount,
        sizeRows: isDocument || isTwoWheeler ? undefined : normalizedSizeRows,
        cftVolume: Number.isFinite(parsedCft) ? parsedCft : undefined,
        declaredValueInr: Number.isFinite(parsedDeclared) ? parsedDeclared : undefined,
        includeEwayBill,
        includeTransitInsurance: includeInsurance,
        twoWheelerDistanceKm: Number.isFinite(parsedDistanceKm) ? parsedDistanceKm : 15,
        twoWheelerVehicle,
        twoWheelerDirection,
      },
      originRecord,
      destinationRecord
    );
  }, [
    originRecord,
    destinationRecord,
    serviceMode,
    isTwoWheeler,
    isDocument,
    parsedWeight,
    totalBoxesCount,
    normalizedSizeRows,
    totalDimVolKg,
    parsedCft,
    parsedDeclared,
    includeEwayBill,
    includeInsurance,
    parsedDistanceKm,
    twoWheelerVehicle,
    twoWheelerDirection,
  ]);

  const handleCategoryChange = (nextTab: CategoryTab) => {
    setActivePresetId('');
    setCategoryTab(nextTab);
    if (nextTab === 'forward') {
      setServiceMode('heavy_surface');
      if (originInput === '712204') setOriginInput('421302');
      if (!destinationInput || destinationInput === MUMBAI_HUB_PINCODE) {
        setDestinationInput('380054');
      }
    } else if (nextTab === 'reverse') {
      setServiceMode('reverse_heavy');
      setDestinationInput(MUMBAI_HUB_PINCODE);
    } else {
      setServiceMode('two_wheeler');
      setOriginInput('400001');
      setDestinationInput('400703');
    }
  };

  const handleAddSizeRow = () => {
    if (sizeRows.length >= MAX_SIZE_ROWS) return;
    setActivePresetId('');
    setSizeRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length + 1}`,
        label: `Box Size ${prev.length + 1}`,
        boxes: '1',
        lengthCm: '',
        breadthCm: '',
        heightCm: '',
      },
    ]);
  };

  const handleUpdateSizeRow = (
    id: string,
    field: keyof Omit<SizeRowInput, 'id'>,
    value: string
  ) => {
    setActivePresetId('');
    setSizeRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleRemoveSizeRow = (id: string) => {
    if (sizeRows.length <= 1) return;
    setActivePresetId('');
    setSizeRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSelectMode = (nextMode: QuotationServiceMode) => {
    setActivePresetId('');
    setServiceMode(nextMode);
    if (nextMode === 'document') {
      setWeightInput('0.5');
      setSizeRows([
        { id: 'row-1', label: 'Document Packet', boxes: '1', lengthCm: '', breadthCm: '', heightCm: '' },
      ]);
      setCftInput('');
    } else if (nextMode === 'surface_express' && (parseFloat(weightInput) > 10 || !weightInput)) {
      setWeightInput('7');
    } else if (nextMode === 'air' && (!weightInput || parseFloat(weightInput) < 1)) {
      setWeightInput('5');
    } else if (nextMode === 'reverse_parcel') {
      setWeightInput('5');
    } else if (
      (nextMode === 'heavy_surface' || nextMode === 'reverse_heavy') &&
      (!weightInput || parseFloat(weightInput) < 10)
    ) {
      setWeightInput('25');
    }
  };

  const handleSelectPreset = (preset: PresetScenario) => {
    setActivePresetId(preset.id);
    setCategoryTab(preset.tab);
    setServiceMode(preset.serviceMode);
    setOriginInput(preset.origin);
    setDestinationInput(preset.destination);
    setWeightInput(preset.weightKg);
    setSizeRows([
      {
        id: 'row-1',
        label: 'Box Size 1',
        boxes: preset.boxes,
        lengthCm: preset.lengthCm,
        breadthCm: preset.breadthCm,
        heightCm: preset.heightCm,
      },
    ]);
    setCftInput(preset.cftVolume);
    setDeclaredValueInput(preset.declaredValue);
    setIncludeEwayBill(preset.includeEwayBill);
    setIncludeInsurance(preset.includeInsurance);
    if (preset.distanceKm) setDistanceKmInput(preset.distanceKm);
    if (preset.vehicle) setTwoWheelerVehicle(preset.vehicle);
    if (preset.direction) setTwoWheelerDirection(preset.direction);
  };

  const handleSwapLocations = () => {
    if (categoryTab === 'reverse') return;
    setActivePresetId('');
    setOriginInput(destinationInput);
    setDestinationInput(originInput);
  };

  const handlePincodeInput = (value: string, setter: (v: string) => void) => {
    setActivePresetId('');
    setter(value.replace(/\D/g, '').slice(0, 6));
  };

  const handleApplyToForm = () => {
    if (!estimate) return;
    const weightSummary = isTwoWheeler
      ? `${estimate.chargeableWeightKg} Km (${twoWheelerVehicle})`
      : `${estimate.chargeableWeightKg.toFixed(2)} kg (${estimate.chargeableBasis})`;

    const addons: string[] = [];
    if (estimate.heavyRebateApplied) addons.push('>100 Kg Rebate Applied (-Rs. 2/Kg)');
    if (estimate.ewayBillApplied) addons.push('E-Way Bill FOV (0.3%)');
    if (estimate.insuranceApplied) addons.push('On-Demand Transit Insurance');

    const summaryNote =
      `Quotation Ref ${QUOTATION_REF} · ${estimate.serviceTitle} | ${estimate.origin.district} (${estimate.origin.pincode}) -> ${estimate.destination.district} (${estimate.destination.pincode})` +
      ` | ${weightSummary} | Est. Landed Cost: ${formatInr(estimate.totalLandedCost)} (Incl. GST) | Est. TAT: ${estimate.tatLabel}` +
      (addons.length ? ` | Options: ${addons.join(', ')}` : '');

    const firstRow = sizeRows[0];
    onApplyToQuote({
      pickupPincode: estimate.origin.pincode,
      deliveryPincode: estimate.destination.pincode,
      weightText: weightSummary,
      deadWeightKg: weightInput.trim() || String(estimate.deadWeightKg),
      boxes: String(estimate.boxes),
      lengthCm: firstRow?.lengthCm.trim() || '',
      breadthCm: firstRow?.breadthCm.trim() || '',
      heightCm: firstRow?.heightCm.trim() || '',
      sizeRows: isDocument || isTwoWheeler ? [] : sizeRows,
      materialDetails: materialDetailsInput.trim(),
      shipmentType: mapModeToQuoteType(estimate.serviceMode),
      summaryNote,
    });
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 3000);
  };

  const handleDownloadQuotePdf = () => {
    if (!estimate) return;
    downloadManadQuotePdf({
      shipmentType: estimate.serviceTitle,
      pickupLabel: `${estimate.origin.district}, ${estimate.origin.stateName} (${estimate.origin.pincode})`,
      deliveryLabel: `${estimate.destination.district}, ${estimate.destination.stateName} (${estimate.destination.pincode})`,
      deadWeightKg: estimate.deadWeightKg,
      totalBoxes: estimate.boxes,
      sizeRows: estimate.sizeRows,
      totalVolumetricKg: estimate.volumetricWeightKg,
      chargeableWeightKg: estimate.chargeableWeightKg,
      chargeableBasisLabel: estimate.chargeableBasis,
      materialDetails: materialDetailsInput.trim() || undefined,
      estimate,
    });
  };

  const renderPincodeStatus = (
    raw: string,
    record: ReturnType<typeof lookupPincode>,
    role: string
  ) => {
    const clean = raw.trim();
    if (!clean) {
      return (
        <span className="font-body text-body-sm text-supporting-grey">
          Enter a 6-digit Indian {role} pincode.
        </span>
      );
    }
    if (clean.length < 6) {
      return (
        <span className="font-body text-body-sm text-supporting-grey">
          {6 - clean.length} more digit{6 - clean.length === 1 ? '' : 's'} required.
        </span>
      );
    }
    if (!record) {
      return (
        <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-error">
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            error
          </span>
          <span>
            Pincode <span className="font-mono tabular-nums">{clean}</span> not found in directory.
          </span>
        </span>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-body-sm">
        <span className="font-semibold text-deep-navy">
          {record.district}, {record.stateCode}
        </span>
        <span className="text-supporting-grey" aria-hidden="true">·</span>
        <span className="text-light-on-surface-variant">{record.zone}</span>
        <span className="text-supporting-grey" aria-hidden="true">·</span>
        <span
          className={`font-semibold ${
            record.classification === 'ODA' ? 'text-warning' : 'text-success'
          }`}
        >
          {record.classification === 'ODA' ? 'ODA Location' : 'Standard Pincode'}
        </span>
        <span className="text-supporting-grey" aria-hidden="true">·</span>
        <span className="text-success font-medium">
          {record.serviceable ? 'Serviceable (Y)' : 'Non-Serviceable (N)'}
        </span>
      </div>
    );
  };

  return (
    <div
      id="rate-calculator"
      className="scroll-mt-24 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant shadow-lg overflow-hidden mb-12"
    >
      {/* Header strip */}
      <div className="px-6 sm:px-8 py-5 bg-deep-navy text-pure-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-body text-label-sm text-golden-yellow uppercase tracking-wider">
            <span>PAN India Forward, Reverse &amp; Hyperlocal Tariff Calculator</span>
            <span className="text-dark-outline" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-dark-on-surface-variant">
              Ref. {QUOTATION_REF}
            </span>
          </div>
          <h3 className="font-headline text-headline-md text-pure-white">
            Instant Courier, Air, Heavy Surface &amp; Reverse Pickup Estimator
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-body-sm text-dark-on-surface-variant">
          <span>
            {directoryCount
              ? `${directoryCount.toLocaleString('en-IN')} Serviceable Pincodes`
              : 'Loading Pincode Directory…'}
          </span>
          <a
            href="/assets/aistudio/Manad_Logistic_Services_Standard_Quotation_2026_c28d0e82.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-golden-yellow hover:underline font-medium whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              description
            </span>
            <span>Standard Quotation (PDF)</span>
          </a>
          <a
            href="/assets/aistudio/Serviceble_Pin_code_List_c6470e2f.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-golden-yellow hover:underline font-medium whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              location_on
            </span>
            <span>Pincode List (PDF)</span>
          </a>
        </div>
      </div>

      {/* Main calculator body */}
      <div className="p-6 sm:p-8 flex flex-col gap-6">
        {/* Category Switcher + Sample Presets */}
        <div className="flex flex-col gap-4 pb-5 border-b border-light-outline-variant">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Tariff Category"
              className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-light-background border border-light-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={categoryTab === 'forward'}
                onClick={() => handleCategoryChange('forward')}
                className={`px-4 py-2 rounded-md font-body text-label-md font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  categoryTab === 'forward'
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-deep-navy hover:bg-light-primary-container'
                }`}
              >
                Part A · Forward Dispatch (PAN India)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={categoryTab === 'reverse'}
                onClick={() => handleCategoryChange('reverse')}
                className={`px-4 py-2 rounded-md font-body text-label-md font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  categoryTab === 'reverse'
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-deep-navy hover:bg-light-primary-container'
                }`}
              >
                Part B · Reverse Pickup (To Mumbai)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={categoryTab === 'two_wheeler'}
                onClick={() => handleCategoryChange('two_wheeler')}
                className={`px-4 py-2 rounded-md font-body text-label-md font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  categoryTab === 'two_wheeler'
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-deep-navy hover:bg-light-primary-container'
                }`}
              >
                Same-Day 2-Wheeler (MMR)
              </button>
            </div>

            <span className="font-body text-body-sm text-light-on-surface-variant">
              3% Cash Back Volume Rebate applies at monthly billing ≥ Rs. 2,00,000/-
            </span>
          </div>

          {/* Service Sub-Mode selector for Forward or Reverse */}
          {categoryTab === 'forward' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {FORWARD_MODES.map((m) => {
                const selected = serviceMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMode(m.id)}
                    className={`p-3 rounded-lg border text-left transition-colors duration-150 flex flex-col gap-0.5 ${
                      selected
                        ? 'bg-light-primary-container border-light-primary text-deep-navy'
                        : 'bg-light-surface-container-lowest border-light-outline-variant text-deep-navy hover:border-light-primary'
                    }`}
                  >
                    <span className="font-body text-label-md font-semibold">{m.label}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {m.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {categoryTab === 'reverse' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {REVERSE_MODES.map((m) => {
                const selected = serviceMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMode(m.id)}
                    className={`p-3 rounded-lg border text-left transition-colors duration-150 flex flex-col gap-0.5 ${
                      selected
                        ? 'bg-light-primary-container border-light-primary text-deep-navy'
                        : 'bg-light-surface-container-lowest border-light-outline-variant text-deep-navy hover:border-light-primary'
                    }`}
                  >
                    <span className="font-body text-label-md font-semibold">{m.label}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {m.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Sample presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-body text-label-md text-light-on-surface-variant mr-1">
              Quick Scenarios:
            </span>
            {PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-3 py-1.5 rounded-md font-body text-label-sm transition-colors duration-150 whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-deep-navy text-pure-white border-deep-navy'
                      : 'bg-light-background text-deep-navy border-light-outline-variant hover:border-light-primary hover:bg-light-primary-container'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Inputs + Results 2-Column Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left column: Inputs */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Pincodes */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="calc-origin"
                  className="font-body text-label-md text-deep-navy flex items-center justify-between"
                >
                  <span>
                    {categoryTab === 'reverse'
                      ? 'Reverse Pickup Origin Pincode *'
                      : 'Origin (Pickup) Pincode *'}
                  </span>
                  {categoryTab !== 'reverse' && (
                    <button
                      type="button"
                      onClick={handleSwapLocations}
                      className="inline-flex items-center gap-1 text-light-primary hover:text-deep-navy font-body text-label-sm whitespace-nowrap shrink-0"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        swap_vert
                      </span>
                      <span>Swap Route</span>
                    </button>
                  )}
                </label>
                <input
                  id="calc-origin"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={originInput}
                  onChange={(e) => handlePincodeInput(e.target.value, setOriginInput)}
                  placeholder="e.g. 421302"
                  className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-mono tabular-nums text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                />
                {renderPincodeStatus(originInput, originRecord, 'origin')}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="calc-destination" className="font-body text-label-md text-deep-navy">
                  {categoryTab === 'reverse'
                    ? 'Return Destination (Mumbai Hub)'
                    : 'Destination (Delivery) Pincode *'}
                </label>
                <input
                  id="calc-destination"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  disabled={categoryTab === 'reverse'}
                  value={effectiveDestPin}
                  onChange={(e) => handlePincodeInput(e.target.value, setDestinationInput)}
                  placeholder="e.g. 380054"
                  className={`w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant font-mono tabular-nums text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none ${
                    categoryTab === 'reverse'
                      ? 'bg-light-background text-light-on-surface-variant cursor-not-allowed'
                      : 'bg-light-surface-container-lowest text-deep-navy'
                  }`}
                />
                {renderPincodeStatus(effectiveDestPin, destinationRecord, 'destination')}
              </div>
            </div>

            {isTwoWheeler ? (
              <div className="p-4 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-md text-deep-navy">2-Wheeler Type</span>
                    <select
                      id="calc-2w-vehicle"
                      value={twoWheelerVehicle}
                      onChange={(e) => {
                        setActivePresetId('');
                        setTwoWheelerVehicle(e.target.value as TwoWheelerVehicle);
                      }}
                      className="w-full px-3 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                    >
                      <option value="bike">Bike (Rs. 15–20/Km)</option>
                      <option value="scooty">Scooty (Rs. 20–25/Km)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-md text-deep-navy">Trip Type</span>
                    <select
                      id="calc-2w-direction"
                      value={twoWheelerDirection}
                      onChange={(e) => {
                        setActivePresetId('');
                        setTwoWheelerDirection(e.target.value as TwoWheelerDirection);
                      }}
                      className="w-full px-3 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                    >
                      <option value="forward">Forward Delivery</option>
                      <option value="reverse">Reverse Pickup</option>
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">
                    Route Distance in Km — Enter Manually (Mumbai / Navi Mumbai / Thane) *
                  </span>
                  <input
                    id="calc-2w-distance"
                    type="number"
                    min={1}
                    step="1"
                    value={distanceKmInput}
                    onChange={(e) => {
                      setActivePresetId('');
                      setDistanceKmInput(e.target.value);
                    }}
                    placeholder="Enter distance manually in Km (e.g. 32)"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                  <div className="p-2.5 rounded-md bg-light-primary-container text-light-on-primary-container font-body text-body-sm flex items-start gap-2">
                    <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
                      info
                    </span>
                    <span>
                      <strong>Note:</strong> Please enter the pickup-to-delivery distance manually in kilometers. Up to 20 Km flat Rs. 300/- · 21–40 Km &amp; &gt;40 Km billed per Km by vehicle.
                    </span>
                  </div>
                </label>
              </div>
            ) : (
              <>
                {/* Dead Weight & Total Boxes Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-md text-deep-navy">
                      Total Dead Weight (Kg) *
                    </span>
                    <input
                      id="calc-weight"
                      type="number"
                      min={0}
                      step={isDocument ? '0.1' : '0.5'}
                      value={weightInput}
                      onChange={(e) => {
                        setActivePresetId('');
                        setWeightInput(e.target.value);
                      }}
                      placeholder="Enter weight in Kg"
                      className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-mono tabular-nums text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                    />
                  </label>

                  <div className="flex flex-col gap-1.5">
                    <span className="font-body text-label-md text-deep-navy">Total Boxes (From Size Rows)</span>
                    <div className="px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-background text-deep-navy font-mono tabular-nums text-mono-md flex items-center justify-between">
                      <span>{totalBoxesCount} Box{totalBoxesCount === 1 ? '' : 'es'}</span>
                      <span className="text-body-sm text-supporting-grey">
                        {sizeRows.length}/{MAX_SIZE_ROWS} rows
                      </span>
                    </div>
                  </div>
                </div>

                {/* Multi-Row Box Dimensions OR CFT (Up to 10 Rows, hidden on Documents) */}
                {!isDocument && (
                  <div className="p-4 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-body text-label-md text-deep-navy block">
                          Box Sizes &amp; Volumetric Weight (Up to 10 Rows)
                        </span>
                        <span className="font-mono text-body-sm text-supporting-grey">
                          Formula: (L × B × H ÷ 4500) × Boxes · or 7 Kg/ft³
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddSizeRow}
                        disabled={sizeRows.length >= MAX_SIZE_ROWS}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary font-body text-label-sm font-semibold hover:bg-deep-navy transition-colors disabled:opacity-50 whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          add
                        </span>
                        <span>Add Size Row ({sizeRows.length}/{MAX_SIZE_ROWS})</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {sizeRows.map((row, idx) => {
                        const rowCalc = computeSizeRowVolumetricKg({
                          boxes: parseInt(row.boxes, 10) || 0,
                          lengthCm: parseFloat(row.lengthCm) || 0,
                          breadthCm: parseFloat(row.breadthCm) || 0,
                          heightCm: parseFloat(row.heightCm) || 0,
                        });
                        return (
                          <div
                            key={row.id}
                            className="p-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                aria-label={`Row ${idx + 1} box size label`}
                                value={row.label}
                                onChange={(e) => handleUpdateSizeRow(row.id, 'label', e.target.value)}
                                placeholder={`Box Size ${idx + 1} (e.g. Small / Large Carton)`}
                                className="flex-1 min-w-0 px-2 py-1 rounded border border-light-outline-variant text-deep-navy font-body text-body-sm focus:border-light-primary focus:outline-none"
                              />
                              <span className="font-mono text-label-sm text-light-primary font-semibold whitespace-nowrap tabular-nums">
                                Vol: {rowCalc.totalKg.toFixed(2)} Kg
                              </span>
                              {sizeRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSizeRow(row.id)}
                                  aria-label={`Remove size row ${idx + 1}`}
                                  className="text-light-error hover:bg-light-error-container p-1 rounded transition-colors"
                                >
                                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                    close
                                  </span>
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-4 gap-2">
                              <label className="flex flex-col gap-0.5">
                                <span className="font-body text-label-sm text-light-on-surface-variant">
                                  Boxes
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  step={1}
                                  value={row.boxes}
                                  onChange={(e) => handleUpdateSizeRow(row.id, 'boxes', e.target.value)}
                                  className="w-full px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="font-body text-label-sm text-light-on-surface-variant">
                                  L (cm)
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.5"
                                  value={row.lengthCm}
                                  onChange={(e) => handleUpdateSizeRow(row.id, 'lengthCm', e.target.value)}
                                  placeholder="cm"
                                  className="w-full px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="font-body text-label-sm text-light-on-surface-variant">
                                  B (cm)
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.5"
                                  value={row.breadthCm}
                                  onChange={(e) => handleUpdateSizeRow(row.id, 'breadthCm', e.target.value)}
                                  placeholder="cm"
                                  className="w-full px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="font-body text-label-sm text-light-on-surface-variant">
                                  H (cm)
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.5"
                                  value={row.heightCm}
                                  onChange={(e) => handleUpdateSizeRow(row.id, 'heightCm', e.target.value)}
                                  placeholder="cm"
                                  className="w-full px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <label className="flex items-center justify-between gap-3 pt-1 border-t border-light-outline-variant">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        Or enter Total Volume in ft³ (CFT × 7 Kg):
                      </span>
                      <input
                        id="calc-cft"
                        type="number"
                        min={0}
                        step="0.5"
                        value={cftInput}
                        onChange={(e) => {
                          setActivePresetId('');
                          setCftInput(e.target.value);
                        }}
                        placeholder="ft³"
                        className="w-28 px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                      />
                    </label>

                    {estimate && estimate.volumetricWeightKg > 0 && (
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Combined volumetric weight ({totalBoxesCount} Box{totalBoxesCount === 1 ? '' : 'es'}):{' '}
                        <span className="font-mono tabular-nums font-semibold text-deep-navy">
                          {formatWeight(estimate.volumetricWeightKg)}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Separate Tab: Material Specification / Details (Independent of Box Sizes) */}
            <div className="rounded-lg border border-golden-yellow overflow-hidden bg-light-surface-container-lowest">
              <div className="px-4 py-2 bg-deep-navy text-pure-white flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-body text-label-md font-bold text-golden-yellow">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    inventory_2
                  </span>
                  <span>Material Specification / Details</span>
                </span>
                <span className="font-body text-label-sm text-dark-on-surface-variant">
                  Separate Tab · Shown on Quote PDF &amp; Inquiry
                </span>
              </div>
              <div className="p-4 bg-warning-container/25">
                <textarea
                  id="calc-material-details"
                  rows={2}
                  aria-label="Material Specification / Details"
                  value={materialDetailsInput}
                  onChange={(e) => {
                    setActivePresetId('');
                    setMaterialDetailsInput(e.target.value);
                  }}
                  placeholder="Describe commodity / material type, packing (corrugated box, pallet, drum), HSN or fragile handling notes…"
                  className="w-full px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-body text-body-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                />
              </div>
            </div>

            {/* Part D: Invoice Value, E-Way Bill FOV (0.3%) & Transit Insurance (0.5%) */}
            <div className="p-4 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-deep-navy">
                  Declared Invoice Value in INR (Optional · FOV &amp; Insurance)
                </span>
                <input
                  id="calc-declared-value"
                  type="number"
                  min={0}
                  step="500"
                  value={declaredValueInput}
                  onChange={(e) => {
                    setActivePresetId('');
                    const nextVal = e.target.value;
                    setDeclaredValueInput(nextVal);
                    const num = parseFloat(nextVal);
                    if (Number.isFinite(num) && num > EWAY_BILL_THRESHOLD_INR) {
                      setIncludeEwayBill(true);
                    }
                  }}
                  placeholder={`Auto E-Way Bill FOV above Rs. ${EWAY_BILL_THRESHOLD_INR.toLocaleString('en-IN')}`}
                  className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-mono tabular-nums text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                />
              </label>

              <div className="flex flex-col gap-2 font-body text-body-sm text-deep-navy">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={
                      includeEwayBill ||
                      (Number.isFinite(parsedDeclared) && parsedDeclared > EWAY_BILL_THRESHOLD_INR)
                    }
                    onChange={(e) => setIncludeEwayBill(e.target.checked)}
                    className="w-4 h-4 rounded border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <span>E-Way Bill Processing (+0.3% FOV on Invoice Value)</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeInsurance}
                    onChange={(e) => setIncludeInsurance(e.target.checked)}
                    className="w-4 h-4 rounded border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <span>On-Demand Transit Insurance (Min. Rs. 75/- or 0.5%)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Right column: Cost Working & EDD Output */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {estimate ? (
              <>
                {/* Advisory banner when weight/zone exceeds selected light slab */}
                {estimate.slabWarning && (
                  <div
                    role="status"
                    className="p-4 rounded-lg bg-warning-container text-on-warning-container flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-body text-body-sm"
                  >
                    <div className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
                        info
                      </span>
                      <span>{estimate.slabWarning}</span>
                    </div>
                    {estimate.suggestedSwitchMode && estimate.suggestedSwitchLabel && (
                      <button
                        type="button"
                        onClick={() => handleSelectMode(estimate.suggestedSwitchMode!)}
                        className="px-3.5 py-2 rounded-md bg-deep-navy text-pure-white font-body text-label-sm font-semibold whitespace-nowrap shrink-0 hover:bg-light-primary transition-colors"
                      >
                        {estimate.suggestedSwitchLabel}
                      </button>
                    )}
                  </div>
                )}

                {/* Top KPI Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-lg bg-light-primary-container border border-light-outline-variant flex flex-col gap-1">
                    <span className="font-body text-label-sm text-light-on-primary-container uppercase tracking-wider">
                      Total Estimated Cost (Incl. GST)
                    </span>
                    <span className="font-headline text-headline-md font-mono tabular-nums text-deep-navy">
                      {formatInr(estimate.totalLandedCost)}
                    </span>
                    <span className="font-body text-body-sm text-light-on-primary-container">
                      {estimate.effectiveUnitRateLabel}
                    </span>
                  </div>

                  <div className="p-4 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-1">
                    <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                      Estimated Transit (TAT)
                    </span>
                    <span className="font-headline text-title-lg text-deep-navy">
                      {estimate.tatLabel}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant font-mono tabular-nums">
                      Est. EDD: {estimate.eddWindowText}
                    </span>
                  </div>

                  <div className="p-4 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-1">
                    <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                      {isTwoWheeler ? 'Billed Distance' : 'Chargeable Weight'}
                    </span>
                    <span className="font-headline text-title-lg font-mono tabular-nums text-deep-navy">
                      {isTwoWheeler
                        ? `${estimate.chargeableWeightKg} Km`
                        : formatWeight(estimate.chargeableWeightKg)}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {estimate.chargeableBasis}
                      {estimate.minChargeableWeightKg > 0 && !isTwoWheeler
                        ? ` (Min. ${estimate.minChargeableWeightKg} Kg)`
                        : ''}
                    </span>
                  </div>
                </div>

                {/* Route Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-deep-navy">
                    <span className="font-semibold">
                      {estimate.origin.district} ({estimate.origin.pincode}) →{' '}
                      {estimate.destination.district} ({estimate.destination.pincode})
                    </span>
                    <span className="text-supporting-grey" aria-hidden="true">·</span>
                    <span>{estimate.serviceTitle}</span>
                    <span className="text-supporting-grey" aria-hidden="true">·</span>
                    <span>{estimate.zonePairLabel}</span>
                  </div>

                  {estimate.heavyRebateApplied && (
                    <span className="font-semibold text-success">
                      &gt;100 Kg Rebate Applied (-{formatInr(estimate.heavyRebateTotal)})
                    </span>
                  )}
                </div>

                {/* Cost Working Table */}
                <div className="rounded-lg border border-light-outline-variant overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-deep-navy text-pure-white font-body text-label-md">
                        <th className="py-3 px-4 font-semibold">#</th>
                        <th className="py-3 px-4 font-semibold">Charge Description</th>
                        <th className="py-3 px-4 font-semibold">Rate / Calculation Basis</th>
                        <th className="py-3 px-4 font-semibold text-right">Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant font-body text-body-sm text-deep-navy bg-light-surface-container-lowest">
                      {estimate.lineItems.map((item, idx) => (
                        <tr key={item.label}>
                          <td className="py-2.5 px-4 font-mono tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-4 font-medium">{item.label}</td>
                          <td className="py-2.5 px-4 text-light-on-surface-variant">{item.basis}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">
                            {item.amount.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                        </tr>
                      ))}

                      <tr className="bg-light-background font-semibold">
                        <td className="py-2.5 px-4" colSpan={3}>
                          Sub-Total (Taxable Freight Value)
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {estimate.subTotal.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>

                      {estimate.gstType === 'IGST' ? (
                        <tr>
                          <td className="py-2.5 px-4 font-mono tabular-nums">
                            {estimate.lineItems.length + 1}
                          </td>
                          <td className="py-2.5 px-4 font-medium">
                            IGST @ 18% ({estimate.routeType}: {estimate.origin.stateCode} to{' '}
                            {estimate.destination.stateCode})
                          </td>
                          <td className="py-2.5 px-4 text-light-on-surface-variant">
                            18% on {formatInr(estimate.subTotal)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">
                            {estimate.igstAmount.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                        </tr>
                      ) : (
                        <>
                          <tr>
                            <td className="py-2.5 px-4 font-mono tabular-nums">
                              {estimate.lineItems.length + 1}
                            </td>
                            <td className="py-2.5 px-4 font-medium">
                              CGST @ 9% (Intra-State: {estimate.origin.stateCode})
                            </td>
                            <td className="py-2.5 px-4 text-light-on-surface-variant">
                              9% on {formatInr(estimate.subTotal)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">
                              {estimate.cgstAmount.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 px-4 font-mono tabular-nums">
                              {estimate.lineItems.length + 2}
                            </td>
                            <td className="py-2.5 px-4 font-medium">
                              SGST @ 9% (Intra-State: {estimate.origin.stateCode})
                            </td>
                            <td className="py-2.5 px-4 text-light-on-surface-variant">
                              9% on {formatInr(estimate.subTotal)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">
                              {estimate.sgstAmount.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                          </tr>
                        </>
                      )}

                      <tr className="bg-light-primary-container text-deep-navy font-bold text-body-md">
                        <td className="py-3 px-4" colSpan={3}>
                          TOTAL ESTIMATED LANDED COST (INCL. GST)
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatInr(estimate.totalLandedCost)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Quotation terms & Apply button */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pt-1">
                  <div className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant max-w-xl">
                    <span>
                      Share forward booking &amp; parcel photos by 12:00 PM for same-day pickup (reverse pickups arranged within 2 working days).
                    </span>
                    <span>
                      3% Volume Cashback ({formatInr(estimate.volumeCashbackPotential)} on this shipment) eligible at monthly billing ≥ Rs.{' '}
                      {VOLUME_CASHBACK_THRESHOLD_INR.toLocaleString('en-IN')}/- settled within 15 days.
                      {!estimate.insuranceApplied &&
                        " Uninsured shipments book at Owner's Risk (carrier liability capped at Rs. 2,500/- or material cost)."}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {appliedFlash && (
                      <span className="font-body text-body-sm text-success font-semibold whitespace-nowrap">
                        Applied to form
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleDownloadQuotePdf}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-md border border-deep-navy bg-light-surface-container-lowest text-deep-navy font-body font-semibold hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-150 whitespace-nowrap shrink-0"
                    >
                      <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                        picture_as_pdf
                      </span>
                      <span className="font-body text-label-md">Download Quote PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyToForm}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-golden-yellow text-on-golden-yellow font-body font-semibold shadow-sm hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-150 whitespace-nowrap shrink-0"
                    >
                      <span className="font-body text-label-md">Use Estimate in Quote Form</span>
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        arrow_downward
                      </span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-8 rounded-lg bg-light-background border border-light-outline-variant text-center flex flex-col items-center gap-2">
                <span
                  className="material-symbols-outlined text-headline-lg text-light-primary"
                  aria-hidden="true"
                >
                  calculate
                </span>
                <h4 className="font-headline text-title-md text-deep-navy">
                  Enter Valid 6-Digit Origin &amp; Destination Pincodes and Weight
                </h4>
                <p className="font-body text-body-sm text-light-on-surface-variant max-w-md">
                  Choose Forward Dispatch, Reverse Pickup to Mumbai, or Same-Day 2-Wheeler MMR and enter serviceable pincodes to calculate exact rates and transit timelines.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
