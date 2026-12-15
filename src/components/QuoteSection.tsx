import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  buildCustomerMailtoHref,
  buildCustomerWhatsAppHref,
  formatSizeRowsSummary,
  sanitizeInquiryInput,
} from '../data/inquiryUtils';
import { saveLocalInquiry } from '../data/localStore';
import { ShipmentType } from '../data/logisticsData';
import { downloadManadQuotePdf } from '../data/quotePdfGenerator';
import {
  BoxSizeRow,
  calculateQuotationTariff,
  ComputedBoxSizeRow,
  computeSizeRowVolumetricKg,
  formatInr,
  loadPincodeDirectory,
  lookupPincode,
  MAX_SIZE_ROWS,
  PincodeDirectoryMap,
  QuotationServiceMode,
  TariffEstimateResult,
} from '../data/tariffEngine';
import { CalculatorPrefillPayload, SizeRowInput, TariffCalculator } from './TariffCalculator';

interface QuoteSectionProps {
  selectedService: ShipmentType;
  onServiceChange: (service: ShipmentType) => void;
}

interface SubmittedEnquiry {
  referenceId: string;
  name: string;
  mobile: string;
  email: string;
  shipmentType: ShipmentType;
  pickup: string;
  delivery: string;
  weight: string;
  boxes: string;
  dimensionsText: string;
  sizeRows: ComputedBoxSizeRow[];
  volumetricWeightKg: number;
  chargeableWeightKg: number;
  estimatedCostInr?: number;
  materialDetails?: string;
  message: string;
}

const DEFAULT_SIZE_ROW: SizeRowInput = {
  id: 'q-row-1',
  label: 'Box Size 1',
  boxes: '1',
  lengthCm: '',
  breadthCm: '',
  heightCm: '',
};

export function QuoteSection({ selectedService, onServiceChange }: QuoteSectionProps) {
  const [directory, setDirectory] = useState<PincodeDirectoryMap | null>(null);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [shipmentType, setShipmentType] = useState<ShipmentType>(selectedService);
  const [pickup, setPickup] = useState('');
  const [delivery, setDelivery] = useState('');
  const [weight, setWeight] = useState('');
  const [materialDetails, setMaterialDetails] = useState('');
  const [sizeRows, setSizeRows] = useState<SizeRowInput[]>([DEFAULT_SIZE_ROW]);
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedEnquiry, setSubmittedEnquiry] = useState<SubmittedEnquiry | null>(null);

  useEffect(() => {
    setShipmentType(selectedService);
  }, [selectedService]);

  useEffect(() => {
    let active = true;
    loadPincodeDirectory().then((data) => {
      if (active) setDirectory(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const normalizedSizeRows: BoxSizeRow[] = useMemo(
    () =>
      sizeRows.slice(0, MAX_SIZE_ROWS).map((r, idx) => ({
        id: r.id,
        label: r.label.trim() || `Box Size ${idx + 1}`,
        boxes: Math.max(1, parseInt(r.boxes, 10) || 1),
        lengthCm: Math.max(0, parseFloat(r.lengthCm) || 0),
        breadthCm: Math.max(0, parseFloat(r.breadthCm) || 0),
        heightCm: Math.max(0, parseFloat(r.heightCm) || 0),
      })),
    [sizeRows]
  );

  const computedSizeRows: ComputedBoxSizeRow[] = useMemo(
    () =>
      normalizedSizeRows.map((row) => {
        const vol = computeSizeRowVolumetricKg(row);
        return {
          ...row,
          perBoxVolumetricKg: vol.perBoxKg,
          rowVolumetricKg: vol.totalKg,
        };
      }),
    [normalizedSizeRows]
  );

  const totalBoxesCount = useMemo(
    () => normalizedSizeRows.reduce((sum, r) => sum + r.boxes, 0),
    [normalizedSizeRows]
  );

  const totalVolumetricKg = useMemo(
    () =>
      Math.round(
        computedSizeRows.reduce((sum, r) => sum + r.rowVolumetricKg, 0) * 100
      ) / 100,
    [computedSizeRows]
  );

  const parsedDeadWeightKg = useMemo(() => {
    const num = parseFloat(weight.replace(/[^\d.]/g, ''));
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [weight]);

  const chargeableWeightKg = useMemo(
    () => Math.round(Math.max(parsedDeadWeightKg, totalVolumetricKg) * 100) / 100,
    [parsedDeadWeightKg, totalVolumetricKg]
  );

  const chargeableBasisLabel =
    totalVolumetricKg > parsedDeadWeightKg && totalVolumetricKg > 0
      ? 'Volumetric Wt (L x B x H / 4500)'
      : 'Actual Dead Wt';

  const pickupRecord = useMemo(() => lookupPincode(pickup, directory), [pickup, directory]);
  const deliveryRecord = useMemo(() => lookupPincode(delivery, directory), [delivery, directory]);

  const liveQuoteEstimate: TariffEstimateResult | null = useMemo(() => {
    if (shipmentType === 'International') return null;
    if (!pickupRecord || !deliveryRecord) return null;
    if (!pickupRecord.serviceable || !deliveryRecord.serviceable) return null;
    if (shipmentType !== 'Document' && parsedDeadWeightKg <= 0 && totalVolumetricKg <= 0) {
      return null;
    }

    const serviceMode: QuotationServiceMode =
      shipmentType === 'Document'
        ? 'document'
        : shipmentType === 'Cargo'
          ? 'heavy_surface'
          : chargeableWeightKg > 10
            ? 'heavy_surface'
            : 'surface_express';

    return calculateQuotationTariff(
      {
        serviceMode,
        originPincode: pickupRecord.pincode,
        destinationPincode: deliveryRecord.pincode,
        deadWeightKg: parsedDeadWeightKg,
        boxes: totalBoxesCount,
        sizeRows: shipmentType === 'Document' ? undefined : normalizedSizeRows,
      },
      pickupRecord,
      deliveryRecord
    );
  }, [
    shipmentType,
    pickupRecord,
    deliveryRecord,
    parsedDeadWeightKg,
    totalVolumetricKg,
    chargeableWeightKg,
    totalBoxesCount,
    normalizedSizeRows,
  ]);

  const handleAddSizeRow = () => {
    if (sizeRows.length >= MAX_SIZE_ROWS) return;
    setSizeRows((prev) => [
      ...prev,
      {
        id: `q-row-${Date.now()}-${prev.length + 1}`,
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
    setSizeRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleRemoveSizeRow = (id: string) => {
    if (sizeRows.length <= 1) return;
    setSizeRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleApplyCalculatorEstimate = (payload: CalculatorPrefillPayload) => {
    setPickup(payload.pickupPincode);
    setDelivery(payload.deliveryPincode);
    setWeight(payload.deadWeightKg || payload.weightText);
    if (payload.materialDetails) {
      setMaterialDetails(payload.materialDetails);
    }
    if (payload.sizeRows && payload.sizeRows.length > 0) {
      setSizeRows(payload.sizeRows.slice(0, MAX_SIZE_ROWS).map((r) => ({ ...r })));
    } else {
      setSizeRows([
        {
          id: 'q-row-1',
          label: 'Box Size 1',
          boxes: payload.boxes || '1',
          lengthCm: payload.lengthCm || '',
          breadthCm: payload.breadthCm || '',
          heightCm: payload.heightCm || '',
        },
      ]);
    }
    setMessage(payload.summaryNote);
    setShipmentType(payload.shipmentType);
    onServiceChange(payload.shipmentType);
    setErrorMessage(null);

    const formEl = document.getElementById('enquiry-form');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleDownloadFormPdf = (overrideRefId?: string) => {
    if (!pickup.trim() || !delivery.trim()) {
      setErrorMessage('Enter Pickup and Delivery location / pincode to generate the Quote PDF.');
      return;
    }
    setErrorMessage(null);

    const effectiveEstimate = liveQuoteEstimate;
    const pickupLabel = effectiveEstimate
      ? `${effectiveEstimate.origin.district}, ${effectiveEstimate.origin.stateName} (${effectiveEstimate.origin.pincode})`
      : pickup.trim();
    const deliveryLabel = effectiveEstimate
      ? `${effectiveEstimate.destination.district}, ${effectiveEstimate.destination.stateName} (${effectiveEstimate.destination.pincode})`
      : delivery.trim();

    downloadManadQuotePdf({
      quoteRef: overrideRefId || submittedEnquiry?.referenceId,
      customerName: name.trim() || undefined,
      customerMobile: mobile.trim() || undefined,
      customerEmail: email.trim() || undefined,
      shipmentType,
      pickupLabel,
      deliveryLabel,
      deadWeightKg: parsedDeadWeightKg,
      totalBoxes: totalBoxesCount,
      sizeRows: computedSizeRows,
      totalVolumetricKg,
      chargeableWeightKg: effectiveEstimate?.chargeableWeightKg ?? chargeableWeightKg,
      chargeableBasisLabel: effectiveEstimate?.chargeableBasis ?? chargeableBasisLabel,
      materialDetails: materialDetails.trim() || undefined,
      notes: message.trim() || undefined,
      estimate: effectiveEstimate,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const firstRow = normalizedSizeRows[0];
    const validation = sanitizeInquiryInput({
      name,
      mobile,
      email,
      shipmentType,
      pickup,
      delivery,
      weight,
      boxes: String(totalBoxesCount),
      lengthCm: firstRow && firstRow.lengthCm > 0 ? String(firstRow.lengthCm) : '',
      breadthCm: firstRow && firstRow.breadthCm > 0 ? String(firstRow.breadthCm) : '',
      heightCm: firstRow && firstRow.heightCm > 0 ? String(firstRow.heightCm) : '',
      sizeRows: normalizedSizeRows,
      volumetricWeightKg: totalVolumetricKg,
      chargeableWeightKg: liveQuoteEstimate?.chargeableWeightKg ?? chargeableWeightKg,
      estimatedCostInr: liveQuoteEstimate?.totalLandedCost,
      materialDetails,
      message,
    });

    if (!validation.ok) {
      setErrorMessage(validation.error);
      setSubmittedEnquiry(null);
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    try {
      let referenceId = `MND-ENQ-${Math.floor(100000 + Math.random() * 900000)}`;
      const nowIso = new Date().toISOString();

      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validation.data),
        });
        const data = (await res.json()) as {
          referenceId?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Could not submit enquiry.');
        }
        if (data.referenceId) {
          referenceId = data.referenceId;
        }
      } catch (apiErr) {
        // If server validation returned a 4xx error, surface it to the user
        if (apiErr instanceof Error && !/Failed to fetch|NetworkError/i.test(apiErr.message)) {
          // Only rethrow explicit validation errors; network failures fall back to local backup
          if (!/Unexpected token/i.test(apiErr.message)) {
            throw apiErr;
          }
        }
      }

      saveLocalInquiry({
        referenceId,
        ...validation.data,
        status: 'New',
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      setSubmittedEnquiry({
        referenceId,
        name: validation.data.name,
        mobile: validation.data.mobile,
        email: validation.data.email,
        shipmentType: validation.data.shipmentType,
        pickup: validation.data.pickup,
        delivery: validation.data.delivery,
        weight: validation.data.weight,
        boxes: validation.data.boxes,
        dimensionsText:
          validation.data.dimensionsText || formatSizeRowsSummary(normalizedSizeRows),
        sizeRows: computedSizeRows,
        volumetricWeightKg: totalVolumetricKg,
        chargeableWeightKg: liveQuoteEstimate?.chargeableWeightKg ?? chargeableWeightKg,
        estimatedCostInr: liveQuoteEstimate?.totalLandedCost,
        materialDetails: validation.data.materialDetails,
        message: validation.data.message,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not submit enquiry right now. Please retry or use WhatsApp Enquiry.'
      );
      setSubmittedEnquiry(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="quote-form"
      className="py-16 lg:py-20 bg-light-surface-container-lowest border-y border-light-outline-variant"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <TariffCalculator onApplyToQuote={handleApplyCalculatorEstimate} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <span className="font-body text-label-md text-light-primary uppercase tracking-wider">
                Get a Shipping Quote
              </span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-deep-navy text-balance">
                Request Courier &amp; Cargo Rates for Your Shipment
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                Add up to 10 box size rows to calculate volumetric weight automatically, submit your request to our dispatch desk, or download a formatted Quote PDF directly.
              </p>
            </div>

            <div className="p-6 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span
                  className="material-symbols-outlined text-light-primary text-title-lg shrink-0"
                  aria-hidden="true"
                >
                  chat
                </span>
                <div>
                  <h3 className="font-headline text-title-md text-deep-navy">
                    Prefer WhatsApp or Direct Email?
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Reach our booking desk directly at{' '}
                    <span className="font-mono text-deep-navy">+91 93215 29749</span> /{' '}
                    <span className="font-mono text-deep-navy">91672 49945</span> or{' '}
                    <span className="font-mono text-deep-navy">mangesh.tawari@manadexpress.in</span>.
                  </p>
                </div>
              </div>
              <a
                href="https://wa.me/919321529749"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-success text-on-success font-body font-semibold hover:brightness-95 transition-all duration-150"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  forum
                </span>
                <span className="font-body text-label-lg">Chat on WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              id="enquiry-form"
              onSubmit={handleSubmit}
              className="scroll-mt-24 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant shadow-lg p-6 sm:p-8 flex flex-col gap-5"
              noValidate
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">Customer Name *</span>
                  <input
                    id="q-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">Mobile Number *</span>
                  <input
                    id="q-mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+91 9XXXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-mono text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">Email Address *</span>
                  <input
                    id="q-email"
                    type="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">Shipment Type *</span>
                  <select
                    id="q-type"
                    value={shipmentType}
                    onChange={(e) => {
                      const val = e.target.value as ShipmentType;
                      setShipmentType(val);
                      onServiceChange(val);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  >
                    <option value="Document">Document</option>
                    <option value="Parcel">Parcel</option>
                    <option value="Cargo">Cargo</option>
                    <option value="International">International</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">Pickup Pincode *</span>
                  <input
                    id="q-pickup"
                    type="text"
                    inputMode="numeric"
                    required
                    value={pickup}
                    onChange={(e) => setPickup(e.target.value)}
                    placeholder="e.g. 400001"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-mono text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">
                    Delivery Pincode / Country *
                  </span>
                  <input
                    id="q-delivery"
                    type="text"
                    required
                    value={delivery}
                    onChange={(e) => setDelivery(e.target.value)}
                    placeholder="e.g. 560001 or UAE"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-mono text-mono-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">
                    Total Boxes (Sum of Size Rows)
                  </span>
                  <div className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-background text-deep-navy font-mono tabular-nums text-mono-md flex items-center justify-between">
                    <span>
                      {totalBoxesCount} Box{totalBoxesCount === 1 ? '' : 'es'}
                    </span>
                    <span className="text-body-sm text-supporting-grey">
                      {sizeRows.length}/{MAX_SIZE_ROWS} rows
                    </span>
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-md text-deep-navy">
                    Approximate Dead Weight (kg)
                  </span>
                  <input
                    id="q-weight"
                    type="text"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="e.g. 25 or 80 kg"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </label>
              </div>

              {/* Separate Tab: Material Specification / Details (Independent of Box Sizes) */}
              <div className="rounded-lg border border-golden-yellow overflow-hidden bg-light-surface-container-lowest">
                <div className="px-4 py-2.5 bg-deep-navy text-pure-white flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-body text-label-md font-bold text-golden-yellow">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      inventory_2
                    </span>
                    <span>Material Specification / Details</span>
                  </span>
                  <span className="font-body text-label-sm text-dark-on-surface-variant">
                    Separate Tab · Logged with Inquiry &amp; Quote PDF
                  </span>
                </div>
                <div className="p-4 bg-warning-container/25">
                  <textarea
                    id="q-material-details"
                    rows={2}
                    aria-label="Material Specification / Details"
                    value={materialDetails}
                    onChange={(e) => setMaterialDetails(e.target.value)}
                    placeholder="Describe goods / commodity specification, packing type (carton, wooden crate, pallet), HSN category, or handling instructions…"
                    className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </div>
              </div>

              {/* Multi-Row Box Sizes & Volumetric Calculation (Up to 10 Rows) */}
              <div className="p-4 rounded-lg bg-light-background border border-light-outline-variant flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-body text-label-md text-deep-navy block">
                      Box Size Rows &amp; Volumetric Calculation (Up to {MAX_SIZE_ROWS} Rows)
                    </span>
                    <span className="font-mono text-body-sm text-supporting-grey">
                      Per-row &amp; total volumetric weight: (L × B × H ÷ 4500) × Boxes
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
                    <span>
                      Add Size Row ({sizeRows.length}/{MAX_SIZE_ROWS})
                    </span>
                  </button>
                </div>

                <div className="flex flex-col gap-2.5">
                  {sizeRows.map((row, idx) => {
                    const rowVol = computeSizeRowVolumetricKg({
                      boxes: parseInt(row.boxes, 10) || 0,
                      lengthCm: parseFloat(row.lengthCm) || 0,
                      breadthCm: parseFloat(row.breadthCm) || 0,
                      heightCm: parseFloat(row.heightCm) || 0,
                    });
                    return (
                      <div
                        key={row.id}
                        className="p-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                            <span className="font-mono text-label-sm text-supporting-grey">
                              #{idx + 1}
                            </span>
                            <input
                              type="text"
                              aria-label={`Quote size row ${idx + 1} label`}
                              value={row.label}
                              onChange={(e) =>
                                handleUpdateSizeRow(row.id, 'label', e.target.value)
                              }
                              placeholder={`Box Size ${idx + 1} (e.g. Small / Large Carton)`}
                              className="flex-1 min-w-0 px-2.5 py-1 rounded border border-light-outline-variant text-deep-navy font-body text-body-sm focus:border-light-primary focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-label-sm text-light-primary font-semibold tabular-nums whitespace-nowrap">
                              Vol: {rowVol.totalKg.toFixed(2)} Kg
                            </span>
                            {sizeRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSizeRow(row.id)}
                                aria-label={`Remove quote size row ${idx + 1}`}
                                className="p-1 rounded text-light-error hover:bg-light-error-container transition-colors"
                              >
                                <span
                                  className="material-symbols-outlined text-body-md"
                                  aria-hidden="true"
                                >
                                  close
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <label className="flex flex-col gap-1">
                            <span className="font-body text-label-sm text-light-on-surface-variant">
                              Boxes
                            </span>
                            <input
                              id={idx === 0 ? 'q-boxes' : undefined}
                              type="number"
                              min={1}
                              max={10000}
                              step={1}
                              value={row.boxes}
                              onChange={(e) =>
                                handleUpdateSizeRow(row.id, 'boxes', e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="font-body text-label-sm text-light-on-surface-variant">
                              Length (cm)
                            </span>
                            <input
                              id={idx === 0 ? 'q-dim-l' : undefined}
                              type="number"
                              min={0}
                              step="0.5"
                              value={row.lengthCm}
                              onChange={(e) =>
                                handleUpdateSizeRow(row.id, 'lengthCm', e.target.value)
                              }
                              placeholder="cm"
                              className="w-full px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="font-body text-label-sm text-light-on-surface-variant">
                              Breadth (cm)
                            </span>
                            <input
                              id={idx === 0 ? 'q-dim-b' : undefined}
                              type="number"
                              min={0}
                              step="0.5"
                              value={row.breadthCm}
                              onChange={(e) =>
                                handleUpdateSizeRow(row.id, 'breadthCm', e.target.value)
                              }
                              placeholder="cm"
                              className="w-full px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="font-body text-label-sm text-light-on-surface-variant">
                              Height (cm)
                            </span>
                            <input
                              id={idx === 0 ? 'q-dim-h' : undefined}
                              type="number"
                              min={0}
                              step="0.5"
                              value={row.heightCm}
                              onChange={(e) =>
                                handleUpdateSizeRow(row.id, 'heightCm', e.target.value)
                              }
                              placeholder="cm"
                              className="w-full px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy font-mono tabular-nums text-body-sm focus:border-light-primary focus:outline-none"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Volumetric & Freight Summary Banner */}
                <div className="p-3 rounded-md bg-light-primary-container text-light-on-primary-container flex flex-wrap items-center justify-between gap-2.5 text-body-sm">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                    <span>
                      Boxes: <strong>{totalBoxesCount}</strong>
                    </span>
                    <span>
                      Dead Wt: <strong>{parsedDeadWeightKg.toFixed(2)} Kg</strong>
                    </span>
                    <span>
                      Volumetric Wt: <strong>{totalVolumetricKg.toFixed(2)} Kg</strong>
                    </span>
                    <span>
                      Chargeable: <strong>{chargeableWeightKg.toFixed(2)} Kg</strong>
                    </span>
                  </div>
                  {liveQuoteEstimate && (
                    <span className="font-mono font-bold text-deep-navy tabular-nums">
                      Est. Cost (Incl. GST): {formatInr(liveQuoteEstimate.totalLandedCost)}
                    </span>
                  )}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-deep-navy">Message</span>
                <textarea
                  id="q-message"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share item nature, declared invoice value, or preferred pickup window"
                  className="w-full px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-deep-navy placeholder:text-supporting-grey font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                />
              </label>

              {submittedEnquiry && (
                <div
                  role="status"
                  className="p-4 rounded-md bg-success-container text-on-success-container font-body text-body-md flex flex-col gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className="material-symbols-outlined text-title-lg shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    <div className="flex flex-col gap-1">
                      <span className="font-semibold">
                        Enquiry submitted! Reference ID: {submittedEnquiry.referenceId}
                      </span>
                      <span className="text-body-sm">
                        {submittedEnquiry.name} · {submittedEnquiry.shipmentType} (
                        {submittedEnquiry.pickup} → {submittedEnquiry.delivery})
                        {submittedEnquiry.materialDetails
                          ? ` · Material: ${submittedEnquiry.materialDetails}`
                          : ''}{' '}
                        · {submittedEnquiry.boxes} Box{submittedEnquiry.boxes === '1' ? '' : 'es'}
                        {submittedEnquiry.volumetricWeightKg > 0
                          ? ` · Vol: ${submittedEnquiry.volumetricWeightKg.toFixed(2)} Kg`
                          : ''}
                        {submittedEnquiry.estimatedCostInr
                          ? ` · Est. Cost: ${formatInr(submittedEnquiry.estimatedCostInr)}`
                          : ''}
                        . Logged in our Staff Inquiries Inbox.
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDownloadFormPdf(submittedEnquiry.referenceId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-deep-navy text-pure-white font-body text-label-sm font-semibold hover:bg-light-primary transition-all"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        picture_as_pdf
                      </span>
                      <span>Download Official Quote PDF</span>
                    </button>
                    <a
                      href={buildCustomerWhatsAppHref(submittedEnquiry)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-success text-on-success font-body text-label-sm font-semibold hover:brightness-95 transition-all"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        forum
                      </span>
                      <span>Also Send on WhatsApp</span>
                    </a>
                    <a
                      href={buildCustomerMailtoHref(submittedEnquiry)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-lowest text-deep-navy border border-light-outline-variant font-body text-label-sm font-semibold hover:bg-light-background transition-all"
                    >
                      <span
                        className="material-symbols-outlined text-title-md text-light-primary"
                        aria-hidden="true"
                      >
                        mail
                      </span>
                      <span>Open in Email App</span>
                    </a>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="p-4 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
                    error
                  </span>
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-md bg-golden-yellow text-on-golden-yellow font-body font-semibold shadow-sm hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-all duration-150 whitespace-nowrap disabled:opacity-60"
                >
                  <span className="font-body text-label-lg">
                    {submitting ? 'Submitting Enquiry…' : 'Submit Enquiry'}
                  </span>
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    send
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadFormPdf()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-md bg-deep-navy text-pure-white font-body font-semibold hover:bg-light-primary transition-all duration-150 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    picture_as_pdf
                  </span>
                  <span className="font-body text-label-lg">Download Quote PDF</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
