export type IndiaZone =
  | 'Central'
  | 'East'
  | 'North 1'
  | 'North 2'
  | 'North East'
  | 'South 1'
  | 'South 2'
  | 'West';

export type QuotationServiceMode =
  | 'heavy_surface'
  | 'surface_express'
  | 'air'
  | 'document'
  | 'reverse_parcel'
  | 'reverse_heavy'
  | 'two_wheeler';

export type TwoWheelerVehicle = 'bike' | 'scooty';
export type TwoWheelerDirection = 'forward' | 'reverse';

export interface PincodeRecord {
  pincode: string;
  stateCode: string;
  stateName: string;
  district: string;
  serviceable: boolean;
  classification: 'Standard' | 'ODA';
  zone: IndiaZone;
  source: 'directory' | 'seed';
}

export interface LineItemBreakdown {
  label: string;
  basis: string;
  amount: number;
}

export const MAX_SIZE_ROWS = 10;

export interface BoxSizeRow {
  id: string;
  label: string;
  boxes: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

export interface ComputedBoxSizeRow extends BoxSizeRow {
  perBoxVolumetricKg: number;
  rowVolumetricKg: number;
}

export function computeSizeRowVolumetricKg(row: {
  boxes: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}): { perBoxKg: number; totalKg: number } {
  const qty = Math.max(0, Math.floor(Number.isFinite(row.boxes) ? row.boxes : 0));
  const l = row.lengthCm > 0 && Number.isFinite(row.lengthCm) ? row.lengthCm : 0;
  const b = row.breadthCm > 0 && Number.isFinite(row.breadthCm) ? row.breadthCm : 0;
  const h = row.heightCm > 0 && Number.isFinite(row.heightCm) ? row.heightCm : 0;
  const perBoxKg = l > 0 && b > 0 && h > 0 ? (l * b * h) / 4500 : 0;
  return {
    perBoxKg: Math.round(perBoxKg * 100) / 100,
    totalKg: Math.round(perBoxKg * qty * 100) / 100,
  };
}

export interface TariffInput {
  serviceMode: QuotationServiceMode;
  originPincode: string;
  destinationPincode: string;
  deadWeightKg: number;
  boxes: number;
  sizeRows?: BoxSizeRow[];
  lengthCm?: number;
  breadthCm?: number;
  heightCm?: number;
  cftVolume?: number;
  declaredValueInr?: number;
  includeEwayBill?: boolean;
  includeTransitInsurance?: boolean;
  twoWheelerDistanceKm?: number;
  twoWheelerVehicle?: TwoWheelerVehicle;
  twoWheelerDirection?: TwoWheelerDirection;
}

export interface TariffEstimateResult {
  serviceMode: QuotationServiceMode;
  serviceTitle: string;
  origin: PincodeRecord;
  destination: PincodeRecord;
  routeType: 'Intra-State' | 'Inter-State' | 'Hyperlocal (MMR)';
  zonePairLabel: string;
  boxes: number;
  sizeRows: ComputedBoxSizeRow[];
  deadWeightKg: number;
  perBoxVolumetricKg: number;
  volumetricDimKg: number;
  volumetricCftKg: number;
  volumetricWeightKg: number;
  minChargeableWeightKg: number;
  chargeableBasis:
    | 'Actual Dead Wt'
    | 'Volumetric Wt (L×B×H÷4500)'
    | 'Volumetric Wt (7 Kg/CFT)'
    | 'Minimum Slab'
    | 'Distance Slab';
  chargeableWeightKg: number;
  effectiveUnitRateLabel: string;
  heavyRebateApplied: boolean;
  heavyRebateTotal: number;
  lineItems: LineItemBreakdown[];
  basicFreightForRebate: number;
  volumeCashbackPotential: number;
  subTotal: number;
  gstType: 'IGST' | 'CGST+SGST';
  igstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalGst: number;
  totalLandedCost: number;
  tatLabel: string;
  eddWindowText: string;
  odaApplied: boolean;
  odaAmount: number;
  ewayBillApplied: boolean;
  insuranceApplied: boolean;
  slabWarning: string | null;
  suggestedSwitchMode?: QuotationServiceMode;
  suggestedSwitchLabel?: string;
}

export const QUOTATION_REF = 'MLSPL/STD-QUOTE/2026';
export const FUEL_SURCHARGE_RATE = 0.15;
export const GST_RATE = 0.18;
export const VOLUME_CASHBACK_RATE = 0.03;
export const VOLUME_CASHBACK_THRESHOLD_INR = 200000;
export const EWAY_BILL_THRESHOLD_INR = 50000;
export const EWAY_BILL_FOV_RATE = 0.003;
export const INSURANCE_MIN_INR = 75;
export const INSURANCE_RATE = 0.005;
export const HEAVY_ODA_MIN_INR = 750;
export const HEAVY_ODA_PER_KG_INR = 5;
export const EXPRESS_AIR_ODA_FLAT_INR = 600;
export const HEAVY_CONSIGNMENT_THRESHOLD_KG = 100;
export const HEAVY_CONSIGNMENT_REBATE_PER_KG = 2;

export const MUMBAI_HUB_PINCODE = '400001';

// Part C: PAN India Zone & State Classification
const STATE_INFO: Record<string, { name: string; zone: IndiaZone }> = {
  CG: { name: 'Chhattisgarh', zone: 'Central' },
  MP: { name: 'Madhya Pradesh', zone: 'Central' },

  BR: { name: 'Bihar', zone: 'East' },
  JH: { name: 'Jharkhand', zone: 'East' },
  WB: { name: 'West Bengal', zone: 'East' },

  DL: { name: 'Delhi', zone: 'North 1' },
  CH: { name: 'Chandigarh', zone: 'North 1' },
  HR: { name: 'Haryana', zone: 'North 1' },
  PB: { name: 'Punjab', zone: 'North 1' },
  UP: { name: 'Uttar Pradesh', zone: 'North 1' },
  UK: { name: 'Uttarakhand', zone: 'North 1' },
  RJ: { name: 'Rajasthan', zone: 'North 1' },

  HP: { name: 'Himachal Pradesh', zone: 'North 2' },
  JK: { name: 'Jammu & Kashmir', zone: 'North 2' },
  LA: { name: 'Ladakh', zone: 'North 2' },

  AS: { name: 'Assam', zone: 'North East' },
  ML: { name: 'Meghalaya', zone: 'North East' },
  MZ: { name: 'Mizoram', zone: 'North East' },
  OR: { name: 'Odisha', zone: 'North East' },
  SK: { name: 'Sikkim', zone: 'North East' },
  AR: { name: 'Arunachal Pradesh', zone: 'North East' },
  MN: { name: 'Manipur', zone: 'North East' },
  NL: { name: 'Nagaland', zone: 'North East' },
  TR: { name: 'Tripura', zone: 'North East' },
  AN: { name: 'Andaman & Nicobar', zone: 'North East' },

  AP: { name: 'Andhra Pradesh', zone: 'South 1' },
  KA: { name: 'Karnataka', zone: 'South 1' },
  TN: { name: 'Tamil Nadu', zone: 'South 1' },
  TS: { name: 'Telangana', zone: 'South 1' },
  PU: { name: 'Puducherry', zone: 'South 1' },

  KL: { name: 'Kerala', zone: 'South 2' },

  MH: { name: 'Maharashtra', zone: 'West' },
  GJ: { name: 'Gujarat', zone: 'West' },
  DN: { name: 'Dadra & Nagar Haveli', zone: 'West' },
  DD: { name: 'Daman & Diu', zone: 'West' },
  GA: { name: 'Goa', zone: 'West' },
};

// Part A.2: Zone-to-Zone Heavy Surface Per-Kg Rate Matrix (INR / Kg — Min. 20 Kg)
export const PART_A_ZONE_MATRIX: Record<IndiaZone, Record<IndiaZone, number>> = {
  West: {
    Central: 28,
    East: 33,
    'North 1': 28,
    'North 2': 30,
    'North East': 47,
    'South 1': 29,
    'South 2': 31,
    West: 23,
  },
  Central: {
    Central: 23,
    East: 30,
    'North 1': 28,
    'North 2': 30,
    'North East': 47,
    'South 1': 30,
    'South 2': 31,
    West: 28,
  },
  East: {
    Central: 30,
    East: 23,
    'North 1': 26,
    'North 2': 28,
    'North East': 47,
    'South 1': 30,
    'South 2': 31,
    West: 30,
  },
  'North 1': {
    Central: 28,
    East: 26,
    'North 1': 23,
    'North 2': 26,
    'North East': 47,
    'South 1': 30,
    'South 2': 31,
    West: 28,
  },
  'North 2': {
    Central: 30,
    East: 28,
    'North 1': 26,
    'North 2': 23,
    'North East': 47,
    'South 1': 31,
    'South 2': 33,
    West: 30,
  },
  'North East': {
    Central: 47,
    East: 47,
    'North 1': 47,
    'North 2': 47,
    'North East': 47,
    'South 1': 47,
    'South 2': 47,
    West: 47,
  },
  'South 1': {
    Central: 30,
    East: 30,
    'North 1': 30,
    'North 2': 31,
    'North East': 47,
    'South 1': 23,
    'South 2': 26,
    West: 29,
  },
  'South 2': {
    Central: 31,
    East: 31,
    'North 1': 31,
    'North 2': 33,
    'North East': 47,
    'South 1': 26,
    'South 2': 23,
    West: 31,
  },
};

// Part B.1: Heavy Reverse (> 5 Kg, Min. Chargeable 20 Kg) PAN India to Mumbai (Rs./Kg)
export const PART_B_REVERSE_RATES: Record<IndiaZone, number> = {
  Central: 35,
  East: 36,
  'North 1': 35,
  'North 2': 38,
  'North East': 46,
  'South 1': 33,
  'South 2': 36,
  West: 30,
};

export type RawPincodeTuple = [string, string, number, number];
export type PincodeDirectoryMap = Record<string, RawPincodeTuple>;

const SEED_RAW_PINCODES: PincodeDirectoryMap = {
  '421302': ['MH', 'Thane', 1, 0],
  '421503': ['MH', 'Thane', 1, 1],
  '400001': ['MH', 'Mumbai', 1, 0],
  '400703': ['MH', 'Thane', 1, 0],
  '411001': ['MH', 'Pune', 1, 0],
  '380054': ['GJ', 'Ahmedabad', 1, 0],
  '110001': ['DL', 'New Delhi', 1, 0],
  '560001': ['KA', 'Bangalore', 1, 0],
  '500001': ['TS', 'Hyderabad', 1, 0],
  '600001': ['TN', 'Chennai', 1, 0],
  '682001': ['KL', 'Ernakulam', 1, 0],
  '700001': ['WB', 'Kolkata', 1, 0],
  '712204': ['WB', 'Hooghly', 1, 1],
  '452001': ['MP', 'Indore', 1, 0],
  '781001': ['AS', 'Kamrup', 1, 0],
  '751001': ['OR', 'Khorda', 1, 0],
  '190001': ['JK', 'Srinagar', 1, 0],
};

let directoryCache: PincodeDirectoryMap | null = null;
let directoryPromise: Promise<PincodeDirectoryMap> | null = null;

export async function loadPincodeDirectory(): Promise<PincodeDirectoryMap> {
  if (directoryCache) {
    return directoryCache;
  }
  if (!directoryPromise) {
    directoryPromise = fetch('/data/pincodes.json')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch pincode directory (${res.status})`);
        }
        return res.json() as Promise<PincodeDirectoryMap>;
      })
      .then((data) => {
        directoryCache = data;
        return data;
      })
      .catch(() => {
        directoryCache = SEED_RAW_PINCODES;
        return SEED_RAW_PINCODES;
      });
  }
  return directoryPromise;
}

export function lookupPincode(
  rawInput: string,
  directory: PincodeDirectoryMap | null
): PincodeRecord | null {
  const clean = rawInput.trim();
  if (!/^\d{6}$/.test(clean)) {
    return null;
  }

  const fromDir = directory?.[clean];
  const fromSeed = SEED_RAW_PINCODES[clean];
  const tuple = fromDir ?? fromSeed;

  if (!tuple) {
    return null;
  }

  const [stateCode, district, serviceableFlag, odaFlag] = tuple;
  const meta = STATE_INFO[stateCode] ?? { name: stateCode, zone: 'West' as IndiaZone };

  return {
    pincode: clean,
    stateCode,
    stateName: meta.name,
    district: district || meta.name,
    serviceable: serviceableFlag === 1,
    classification: odaFlag === 1 ? 'ODA' : 'Standard',
    zone: meta.zone,
    source: fromDir ? 'directory' : 'seed',
  };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function addWorkingDays(startDate: Date, workingDays: number): Date {
  const d = new Date(startDate.getTime());
  let remaining = workingDays;
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) {
      remaining -= 1;
    }
  }
  return d;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

function computeForwardSurfaceTat(
  origin: PincodeRecord,
  destination: PincodeRecord,
  hasOda: boolean
): { minDays: number; maxDays: number } {
  let minDays = 4;
  let maxDays = 6;

  if (origin.stateCode === destination.stateCode) {
    const sameDist =
      origin.district.trim().toLowerCase() === destination.district.trim().toLowerCase();
    minDays = sameDist ? 1 : 2;
    maxDays = sameDist ? 2 : 3;
  } else if (origin.zone === destination.zone) {
    minDays = 3;
    maxDays = 4;
  } else if (origin.zone === 'North East' || destination.zone === 'North East') {
    minDays = 7;
    maxDays = 10;
  } else if (origin.zone === 'North 2' || destination.zone === 'North 2') {
    minDays = 6;
    maxDays = 8;
  } else {
    const rate = PART_A_ZONE_MATRIX[origin.zone][destination.zone];
    if (rate >= 31) {
      minDays = 5;
      maxDays = 7;
    } else {
      minDays = 4;
      maxDays = 5;
    }
  }

  return {
    minDays: minDays + (hasOda ? 1 : 0),
    maxDays: maxDays + (hasOda ? 2 : 0),
  };
}

function computeReverseTat(origin: PincodeRecord): { minDays: number; maxDays: number } {
  const isOda = origin.classification === 'ODA';
  let minDays = 7;
  let maxDays = 8;

  if (origin.stateCode === 'MH') {
    minDays = 5;
    maxDays = 6;
  } else if (origin.zone === 'North East') {
    minDays = 8;
    maxDays = 10;
  }

  return {
    minDays: minDays + (isOda ? 2 : 0),
    maxDays: maxDays + (isOda ? 2 : 0),
  };
}

export function calculateQuotationTariff(
  input: TariffInput,
  origin: PincodeRecord,
  destination: PincodeRecord
): TariffEstimateResult {
  const deadWeightKg = Math.max(0, Number.isFinite(input.deadWeightKg) ? input.deadWeightKg : 0);

  let boxes = Math.max(1, Math.floor(input.boxes || 1));
  let perBoxVolumetricKg = 0;
  let volumetricDimKg = 0;
  let computedSizeRows: ComputedBoxSizeRow[] = [];

  if (Array.isArray(input.sizeRows) && input.sizeRows.length > 0) {
    const cappedRows = input.sizeRows.slice(0, MAX_SIZE_ROWS);
    let sumBoxes = 0;
    let sumVolKg = 0;

    computedSizeRows = cappedRows.map((row, idx) => {
      const rowBoxes = Math.max(1, Math.floor(Number.isFinite(row.boxes) ? row.boxes : 1));
      const l = row.lengthCm > 0 && Number.isFinite(row.lengthCm) ? row.lengthCm : 0;
      const b = row.breadthCm > 0 && Number.isFinite(row.breadthCm) ? row.breadthCm : 0;
      const h = row.heightCm > 0 && Number.isFinite(row.heightCm) ? row.heightCm : 0;
      const rawPerBox = l > 0 && b > 0 && h > 0 ? (l * b * h) / 4500 : 0;
      const rowVol = rawPerBox * rowBoxes;
      sumBoxes += rowBoxes;
      sumVolKg += rowVol;
      return {
        id: row.id || `row-${idx + 1}`,
        label: row.label || `Box Size ${idx + 1}`,
        boxes: rowBoxes,
        lengthCm: l,
        breadthCm: b,
        heightCm: h,
        perBoxVolumetricKg: roundCurrency(rawPerBox),
        rowVolumetricKg: roundCurrency(rowVol),
      };
    });

    boxes = Math.max(1, sumBoxes);
    volumetricDimKg = roundCurrency(sumVolKg);
    perBoxVolumetricKg = roundCurrency(volumetricDimKg / boxes);
  } else {
    const l = input.lengthCm && input.lengthCm > 0 ? input.lengthCm : 0;
    const b = input.breadthCm && input.breadthCm > 0 ? input.breadthCm : 0;
    const h = input.heightCm && input.heightCm > 0 ? input.heightCm : 0;
    perBoxVolumetricKg = l > 0 && b > 0 && h > 0 ? roundCurrency((l * b * h) / 4500) : 0;
    volumetricDimKg = roundCurrency(perBoxVolumetricKg * boxes);
    if (l > 0 && b > 0 && h > 0) {
      computedSizeRows = [
        {
          id: 'row-1',
          label: 'Box Size 1',
          boxes,
          lengthCm: l,
          breadthCm: b,
          heightCm: h,
          perBoxVolumetricKg,
          rowVolumetricKg: volumetricDimKg,
        },
      ];
    }
  }

  const cft = input.cftVolume && input.cftVolume > 0 ? input.cftVolume : 0;
  const volumetricCftKg = roundCurrency(cft * 7);
  const volumetricWeightKg = Math.max(volumetricDimKg, volumetricCftKg);

  const rawHighestWeight = Math.max(deadWeightKg, volumetricWeightKg);

  const declaredValue =
    input.declaredValueInr && input.declaredValueInr > 0 ? input.declaredValueInr : 0;
  const ewayBillApplied = Boolean(
    input.includeEwayBill || declaredValue > EWAY_BILL_THRESHOLD_INR
  );
  const insuranceApplied = Boolean(input.includeTransitInsurance && declaredValue > 0);

  const lineItems: LineItemBreakdown[] = [];
  let serviceTitle = '';
  let routeType: TariffEstimateResult['routeType'] =
    origin.stateCode === destination.stateCode ? 'Intra-State' : 'Inter-State';
  let zonePairLabel = `${origin.zone} → ${destination.zone}`;
  let minChargeableWeightKg = 0;
  let chargeableWeightKg = rawHighestWeight;
  let chargeableBasis: TariffEstimateResult['chargeableBasis'] = 'Actual Dead Wt';
  let effectiveUnitRateLabel = '';
  let heavyRebateApplied = false;
  let heavyRebateTotal = 0;
  let basicFreightForRebate = 0;
  let odaApplied = false;
  let odaAmount = 0;
  let minDays = 3;
  let maxDays = 4;
  let tatLabel = '';
  let slabWarning: string | null = null;
  let suggestedSwitchMode: QuotationServiceMode | undefined;
  let suggestedSwitchLabel: string | undefined;

  const determineWeightBasis = (minSlab: number) => {
    minChargeableWeightKg = minSlab;
    chargeableWeightKg = Math.max(rawHighestWeight, minSlab);
    if (rawHighestWeight < minSlab) {
      chargeableBasis = 'Minimum Slab';
    } else if (volumetricCftKg > deadWeightKg && volumetricCftKg >= volumetricDimKg) {
      chargeableBasis = 'Volumetric Wt (7 Kg/CFT)';
    } else if (volumetricDimKg > deadWeightKg) {
      chargeableBasis = 'Volumetric Wt (L×B×H÷4500)';
    } else {
      chargeableBasis = 'Actual Dead Wt';
    }
  };

  if (input.serviceMode === 'heavy_surface') {
    serviceTitle = 'Heavy Surface Cargo (Part A.2)';
    determineWeightBasis(20);
    const matrixRate = PART_A_ZONE_MATRIX[origin.zone][destination.zone];
    heavyRebateApplied = chargeableWeightKg > HEAVY_CONSIGNMENT_THRESHOLD_KG;
    const effectiveRate = heavyRebateApplied
      ? matrixRate - HEAVY_CONSIGNMENT_REBATE_PER_KG
      : matrixRate;
    heavyRebateTotal = heavyRebateApplied
      ? roundCurrency(chargeableWeightKg * HEAVY_CONSIGNMENT_REBATE_PER_KG)
      : 0;

    const basicFreight = roundCurrency(chargeableWeightKg * effectiveRate);
    basicFreightForRebate = basicFreight;
    effectiveUnitRateLabel = heavyRebateApplied
      ? `Rs. ${effectiveRate}/Kg (Matrix Rs. ${matrixRate} - Rs. 2 rebate >100 Kg)`
      : `Rs. ${effectiveRate.toFixed(2)} / Kg`;

    lineItems.push({
      label: `Basic Surface Freight (${zonePairLabel})`,
      basis: `${chargeableWeightKg.toFixed(2)} Kg (${chargeableBasis}) × Rs. ${effectiveRate}/Kg${
        heavyRebateApplied ? ` [Rs. ${matrixRate} - Rs. 2 >100 Kg Rebate]` : ''
      }`,
      amount: basicFreight,
    });

    const fuel = roundCurrency(basicFreight * FUEL_SURCHARGE_RATE);
    lineItems.push({
      label: 'Fuel Surcharge',
      basis: `15% on Basic Freight (Rs. ${basicFreight.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
      })})`,
      amount: fuel,
    });

    odaApplied = destination.classification === 'ODA';
    odaAmount = odaApplied
      ? roundCurrency(Math.max(HEAVY_ODA_MIN_INR, chargeableWeightKg * HEAVY_ODA_PER_KG_INR))
      : 0;
    lineItems.push({
      label: `ODA Delivery Charge (${destination.district} — ${destination.pincode})`,
      basis: odaApplied
        ? `ODA Location (Min. Rs. ${HEAVY_ODA_MIN_INR}/- or Rs. ${HEAVY_ODA_PER_KG_INR}/- per Kg)`
        : 'Standard Pincode (No ODA Applicable)',
      amount: odaAmount,
    });

    const tat = computeForwardSurfaceTat(origin, destination, odaApplied);
    minDays = tat.minDays;
    maxDays = tat.maxDays;
    tatLabel = `${minDays} to ${maxDays} Working Days`;
  } else if (input.serviceMode === 'surface_express') {
    serviceTitle = 'Parcel by Surface Express (Part A.1)';
    determineWeightBasis(5);

    const isNorthEastDest = destination.zone === 'North East';
    const withinMh = origin.stateCode === 'MH' && destination.stateCode === 'MH';
    const base0To5 = withinMh ? 230 : 270;
    const extraKg = Math.max(0, chargeableWeightKg - 5);
    const extraCharge = roundCurrency(extraKg * 35);
    const basicFreight = roundCurrency(base0To5 + extraCharge);
    basicFreightForRebate = basicFreight;

    if (isNorthEastDest) {
      slabWarning =
        'Surface Express 0–5 Kg slab excludes North East destinations (incl. Odisha). Switch to Heavy Surface Cargo (Rs. 47/Kg, Min. 20 Kg) or Parcel by Air Service for North East routes.';
      suggestedSwitchMode = 'heavy_surface';
      suggestedSwitchLabel = 'Switch to Heavy Surface (Rs. 47/Kg)';
    } else if (chargeableWeightKg > 10) {
      slabWarning =
        'Surface Express light-weight slab is valid up to 10 Kg. For shipments above 10 Kg, Heavy Surface Cargo (Min. 20 Kg) is the standard quotation slab.';
      suggestedSwitchMode = 'heavy_surface';
      suggestedSwitchLabel = 'Switch to Heavy Surface Cargo';
    }

    effectiveUnitRateLabel = withinMh
      ? 'Rs. 230 (0–5 Kg MH Base) + Rs. 35/Kg (>5 Kg)'
      : 'Rs. 270 (0–5 Kg Non-MH Base) + Rs. 35/Kg (>5 Kg)';

    lineItems.push({
      label: withinMh
        ? 'Surface Express Base (Within Maharashtra, 0–5 Kg)'
        : 'Surface Express Base (States other than MH, 0–5 Kg)',
      basis: withinMh ? 'Within Maharashtra 0–5 Kg Flat Base' : 'Rest of India (excl. NE) 0–5 Kg Base',
      amount: base0To5,
    });

    if (extraKg > 0) {
      lineItems.push({
        label: 'Additional Weight Slab (Above 5 Kg up to 10 Kg)',
        basis: `${extraKg.toFixed(2)} Kg × Rs. 35.00 / Kg`,
        amount: extraCharge,
      });
    }

    const fuel = roundCurrency(basicFreight * FUEL_SURCHARGE_RATE);
    lineItems.push({
      label: 'Fuel Charges',
      basis: '15% on Surface Express Freight',
      amount: fuel,
    });

    odaApplied = destination.classification === 'ODA';
    odaAmount = odaApplied ? EXPRESS_AIR_ODA_FLAT_INR : 0;
    lineItems.push({
      label: `ODA Location Surcharge (${destination.pincode})`,
      basis: odaApplied
        ? `ODA Location (+ Rs. ${EXPRESS_AIR_ODA_FLAT_INR}/- Flat Additional)`
        : 'Standard Pincode (No ODA Applicable)',
      amount: odaAmount,
    });

    const tat = computeForwardSurfaceTat(origin, destination, odaApplied);
    minDays = Math.max(1, tat.minDays - 1);
    maxDays = Math.max(2, tat.maxDays - 1);
    tatLabel = `${minDays} to ${maxDays} Working Days`;
  } else if (input.serviceMode === 'air') {
    serviceTitle = 'Parcel by Air Service (Part A.1)';
    determineWeightBasis(3);
    const rate = 175;
    const basicFreight = roundCurrency(chargeableWeightKg * rate);
    basicFreightForRebate = basicFreight;
    effectiveUnitRateLabel = 'Rs. 175.00 / Kg (Min. 3 Kg)';

    lineItems.push({
      label: 'Air Parcel Freight (PAN India)',
      basis: `${chargeableWeightKg.toFixed(2)} Kg (${chargeableBasis}) × Rs. 175.00 / Kg`,
      amount: basicFreight,
    });

    const fuel = roundCurrency(basicFreight * FUEL_SURCHARGE_RATE);
    lineItems.push({
      label: 'Fuel Charges',
      basis: '15% on Air Freight',
      amount: fuel,
    });

    odaApplied = destination.classification === 'ODA';
    odaAmount = odaApplied ? EXPRESS_AIR_ODA_FLAT_INR : 0;
    lineItems.push({
      label: `ODA Location Surcharge (${destination.pincode})`,
      basis: odaApplied
        ? `ODA Location (+ Rs. ${EXPRESS_AIR_ODA_FLAT_INR}/- Flat Additional)`
        : 'Standard Pincode (No ODA Applicable)',
      amount: odaAmount,
    });

    minDays = origin.zone === 'North East' || destination.zone === 'North East' ? 2 : 1;
    maxDays = origin.zone === 'North East' || destination.zone === 'North East' ? 3 : 2;
    if (odaApplied) {
      minDays += 1;
      maxDays += 1;
    }
    tatLabel = `${minDays} to ${maxDays} Working Days`;
  } else if (input.serviceMode === 'document') {
    serviceTitle = 'Documents / Letters (Part A.1)';
    minChargeableWeightKg = 0.5;
    const units = deadWeightKg > 0.5 ? Math.ceil(deadWeightKg / 0.5) : 1;
    chargeableWeightKg = deadWeightKg > 0 ? deadWeightKg : 0.5;
    chargeableBasis = 'Minimum Slab';
    const basicFreight = roundCurrency(units * 140);
    basicFreightForRebate = basicFreight;
    effectiveUnitRateLabel = 'Rs. 140.00 / 500 Gms (+ GST)';

    if (deadWeightKg > 0.5) {
      slabWarning =
        'Document / Letter flat rate applies up to 500 Gms (0.5 Kg). Multiple 500g units applied — consider Parcel by Air or Surface Express for heavier packets.';
      suggestedSwitchMode = 'air';
      suggestedSwitchLabel = 'Switch to Parcel by Air';
    }

    lineItems.push({
      label: 'Documents / Letters (Up to 500 Gms)',
      basis:
        units === 1
          ? 'PAN India Flat Rate (Up to 500 Gms)'
          : `${units} × 500 Gms slabs @ Rs. 140.00`,
      amount: basicFreight,
    });

    minDays = origin.zone === 'North East' || destination.zone === 'North East' ? 3 : 1;
    maxDays = origin.zone === 'North East' || destination.zone === 'North East' ? 5 : 3;
    tatLabel = `${minDays} to ${maxDays} Working Days`;
  } else if (input.serviceMode === 'reverse_parcel') {
    serviceTitle = 'Reverse Pickup Parcel 0–5 Kg (Part B.1)';
    determineWeightBasis(5);
    const isMhOrigin = origin.stateCode === 'MH';
    const isNorthEastOrigin = origin.zone === 'North East';
    const baseRate = isMhOrigin ? 320 : 380;
    basicFreightForRebate = baseRate;
    effectiveUnitRateLabel = isMhOrigin
      ? 'Rs. 320.00 Flat (Within MH to Mumbai)'
      : 'Rs. 380.00 Flat (Rest of India to Mumbai)';
    zonePairLabel = `${origin.zone} (${origin.stateCode}) → Mumbai (West)`;

    if (isNorthEastOrigin || chargeableWeightKg > 5) {
      slabWarning = isNorthEastOrigin
        ? '0–5 Kg Reverse slab excludes North East pickup locations. Switch to Heavy Reverse (> 5 Kg, Min. 20 Kg) at Rs. 46/Kg.'
        : 'Weight exceeds 5 Kg for the 0–5 Kg Reverse Parcel slab. Switch to Heavy Reverse (> 5 Kg, Min. 20 Kg) for shipments above 5 Kg.';
      suggestedSwitchMode = 'reverse_heavy';
      suggestedSwitchLabel = 'Switch to Heavy Reverse (> 5 Kg)';
    }

    lineItems.push({
      label: isMhOrigin
        ? 'Reverse Base Rate (Within Maharashtra to Mumbai)'
        : 'Reverse Base Rate (Other States to Mumbai)',
      basis: '0 to 5 Kg (Min. 5 Kg) Flat Reverse Rate',
      amount: baseRate,
    });

    const fuel = roundCurrency(baseRate * FUEL_SURCHARGE_RATE);
    lineItems.push({
      label: 'Diesel Fuel Surcharge',
      basis: '15% on Reverse Base Rate',
      amount: fuel,
    });

    odaApplied = origin.classification === 'ODA';
    odaAmount = odaApplied
      ? roundCurrency(Math.max(HEAVY_ODA_MIN_INR, chargeableWeightKg * HEAVY_ODA_PER_KG_INR))
      : 0;
    lineItems.push({
      label: `ODA Pickup Charge (${origin.district} — ${origin.pincode})`,
      basis: odaApplied
        ? `ODA Pickup (Min. Rs. ${HEAVY_ODA_MIN_INR}/- or Rs. ${HEAVY_ODA_PER_KG_INR}/- per Kg)`
        : 'Standard Pickup Pincode (No ODA Applicable)',
      amount: odaAmount,
    });

    const revTat = computeReverseTat(origin);
    minDays = revTat.minDays;
    maxDays = revTat.maxDays;
    tatLabel = `${minDays} to ${maxDays} Working Days`;
  } else if (input.serviceMode === 'reverse_heavy') {
    serviceTitle = 'Heavy Reverse Pickup > 5 Kg (Part B.1)';
    determineWeightBasis(20);
    const rate = PART_B_REVERSE_RATES[origin.zone];
    const basicFreight = roundCurrency(chargeableWeightKg * rate);
    basicFreightForRebate = basicFreight;
    effectiveUnitRateLabel = `Rs. ${rate.toFixed(2)} / Kg (${origin.zone} to Mumbai)`;
    zonePairLabel = `${origin.zone} (${origin.stateCode}) → Mumbai (West)`;

    lineItems.push({
      label: `Heavy Reverse Freight (${origin.zone} to Mumbai)`,
      basis: `${chargeableWeightKg.toFixed(2)} Kg (${chargeableBasis}) × Rs. ${rate.toFixed(
        2
      )} / Kg`,
      amount: basicFreight,
    });

    const fuel = roundCurrency(basicFreight * FUEL_SURCHARGE_RATE);
    lineItems.push({
      label: 'Diesel Fuel Surcharge',
      basis: '15% on Reverse Freight',
      amount: fuel,
    });

    odaApplied = origin.classification === 'ODA';
    odaAmount = odaApplied
      ? roundCurrency(Math.max(HEAVY_ODA_MIN_INR, chargeableWeightKg * HEAVY_ODA_PER_KG_INR))
      : 0;
    lineItems.push({
      label: `ODA Pickup Charge (${origin.district} — ${origin.pincode})`,
      basis: odaApplied
        ? `ODA Pickup (Min. Rs. ${HEAVY_ODA_MIN_INR}/- or Rs. ${HEAVY_ODA_PER_KG_INR}/- per Kg)`
        : 'Standard Pickup Pincode (No ODA Applicable)',
      amount: odaAmount,
    });

    const revTat = computeReverseTat(origin);
    minDays = revTat.minDays;
    maxDays = revTat.maxDays;
    tatLabel = `${minDays} to ${maxDays} Working Days`;
  } else {
    // two_wheeler
    const direction = input.twoWheelerDirection === 'reverse' ? 'Reverse Pickup' : 'Forward Delivery';
    const vehicle = input.twoWheelerVehicle === 'scooty' ? 'Scooty' : 'Bike';
    const km = Math.max(1, Number.isFinite(input.twoWheelerDistanceKm) ? Number(input.twoWheelerDistanceKm) : 15);
    serviceTitle = `Same-Day 2-Wheeler ${direction} — ${vehicle} (Part A.3 / B.2)`;
    routeType = 'Hyperlocal (MMR)';
    zonePairLabel = 'Mumbai / Navi Mumbai / Thane Area';
    chargeableBasis = 'Distance Slab';
    chargeableWeightKg = km;

    const baseUpTo20 = 300;
    const km21To40 = km > 20 ? Math.min(km, 40) - 20 : 0;
    const rate21To40 = vehicle === 'Scooty' ? 20 : 15;
    const charge21To40 = roundCurrency(km21To40 * rate21To40);

    const kmAbove40 = km > 40 ? km - 40 : 0;
    const rateAbove40 = vehicle === 'Scooty' ? 25 : 20;
    const chargeAbove40 = roundCurrency(kmAbove40 * rateAbove40);

    const basicFreight = roundCurrency(baseUpTo20 + charge21To40 + chargeAbove40);
    basicFreightForRebate = basicFreight;
    effectiveUnitRateLabel = `Base Rs. 300 (≤20 Km) + ${vehicle} Km Slabs`;

    lineItems.push({
      label: `Base Minimum Charge (Up to 20 Km · ${vehicle})`,
      basis: 'Flat Base Charge (First 20 Km)',
      amount: baseUpTo20,
    });

    if (km21To40 > 0) {
      lineItems.push({
        label: `Distance Slab 21–40 Km (${vehicle})`,
        basis: `${km21To40} Km × Rs. ${rate21To40}/Km`,
        amount: charge21To40,
      });
    }

    if (kmAbove40 > 0) {
      lineItems.push({
        label: `Distance Slab Above 40 Km (${vehicle})`,
        basis: `${kmAbove40} Km × Rs. ${rateAbove40}/Km`,
        amount: chargeAbove40,
      });
    }

    const fuel = roundCurrency(basicFreight * FUEL_SURCHARGE_RATE);
    lineItems.push({
      label: 'Fuel Surcharge',
      basis: '15% on Base Distance Freight',
      amount: fuel,
    });

    minDays = 0;
    maxDays = 0;
    tatLabel = 'Same Day (Within MMR)';
  }

  // Part D: E-Way Bill FOV (0.3% of Invoice Value)
  if (ewayBillApplied && declaredValue > 0) {
    const fov = roundCurrency(declaredValue * EWAY_BILL_FOV_RATE);
    lineItems.push({
      label: 'E-Way Bill Processing (FOV Charge)',
      basis: `0.3% on Declared Invoice Value (Rs. ${declaredValue.toLocaleString('en-IN')})`,
      amount: fov,
    });
  }

  // Part D: Optional On-Demand Transit Insurance (Min. Rs. 75/- or 0.5%)
  if (insuranceApplied && declaredValue > 0) {
    const ins = roundCurrency(Math.max(INSURANCE_MIN_INR, declaredValue * INSURANCE_RATE));
    lineItems.push({
      label: 'Transit Insurance (On Demand — Carrier Risk)',
      basis: `Min. Rs. ${INSURANCE_MIN_INR}/- or 0.5% on Rs. ${declaredValue.toLocaleString('en-IN')}`,
      amount: ins,
    });
  }

  const subTotal = roundCurrency(lineItems.reduce((sum, item) => sum + item.amount, 0));

  const isIntraState =
    routeType === 'Hyperlocal (MMR)' || origin.stateCode === destination.stateCode;
  const gstType: TariffEstimateResult['gstType'] = isIntraState ? 'CGST+SGST' : 'IGST';

  const igstAmount = gstType === 'IGST' ? roundCurrency(subTotal * GST_RATE) : 0;
  const cgstAmount = gstType === 'CGST+SGST' ? roundCurrency(subTotal * (GST_RATE / 2)) : 0;
  const sgstAmount = gstType === 'CGST+SGST' ? roundCurrency(subTotal * (GST_RATE / 2)) : 0;
  const totalGst = roundCurrency(igstAmount + cgstAmount + sgstAmount);
  const totalLandedCost = roundCurrency(subTotal + totalGst);

  const today = new Date();
  const eddWindowText =
    minDays === 0 && maxDays === 0
      ? `Same Day (${formatShortDate(today)})`
      : `${formatShortDate(addWorkingDays(today, minDays))} – ${formatShortDate(
          addWorkingDays(today, maxDays)
        )}`;

  const volumeCashbackPotential = roundCurrency(basicFreightForRebate * VOLUME_CASHBACK_RATE);

  return {
    serviceMode: input.serviceMode,
    serviceTitle,
    origin,
    destination,
    routeType,
    zonePairLabel,
    boxes,
    sizeRows: computedSizeRows,
    deadWeightKg,
    perBoxVolumetricKg,
    volumetricDimKg,
    volumetricCftKg,
    volumetricWeightKg,
    minChargeableWeightKg,
    chargeableBasis,
    chargeableWeightKg,
    effectiveUnitRateLabel,
    heavyRebateApplied,
    heavyRebateTotal,
    lineItems,
    basicFreightForRebate,
    volumeCashbackPotential,
    subTotal,
    gstType,
    igstAmount,
    cgstAmount,
    sgstAmount,
    totalGst,
    totalLandedCost,
    tatLabel,
    eddWindowText,
    odaApplied,
    odaAmount,
    ewayBillApplied,
    insuranceApplied,
    slabWarning,
    suggestedSwitchMode,
    suggestedSwitchLabel,
  };
}

export function formatInr(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatWeight(kg: number): string {
  return `${kg.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Kg`;
}
