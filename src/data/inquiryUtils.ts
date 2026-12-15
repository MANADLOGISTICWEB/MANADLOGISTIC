import type { ShipmentType } from './logisticsData.ts';
import {
  type BoxSizeRow,
  computeSizeRowVolumetricKg,
  MAX_SIZE_ROWS,
} from './tariffEngine.ts';

export type InquiryStatus = 'New' | 'Quoted' | 'Booked' | 'Closed';

export const INQUIRY_STATUS_OPTIONS: InquiryStatus[] = ['New', 'Quoted', 'Booked', 'Closed'];

export interface CustomerInquiry {
  referenceId: string;
  name: string;
  mobile: string;
  email: string;
  shipmentType: ShipmentType;
  pickup: string;
  delivery: string;
  weight: string;
  boxes: string;
  lengthCm: string;
  breadthCm: string;
  heightCm: string;
  dimensionsText: string;
  sizeRows?: BoxSizeRow[];
  volumetricWeightKg?: number;
  chargeableWeightKg?: number;
  estimatedCostInr?: number;
  materialDetails?: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
  updatedAt: string;
}

const VALID_SHIPMENT_TYPES: ReadonlySet<ShipmentType> = new Set([
  'Document',
  'Parcel',
  'Cargo',
  'International',
]);

function cleanField(val: unknown, maxLen: number): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function formatDimensionsSummary(
  lengthCm: string,
  breadthCm: string,
  heightCm: string
): string {
  const l = cleanField(lengthCm, 20);
  const b = cleanField(breadthCm, 20);
  const h = cleanField(heightCm, 20);
  if (l && b && h) return `${l} × ${b} × ${h} cm`;
  const parts = [l ? `L:${l}` : '', b ? `B:${b}` : '', h ? `H:${h}` : ''].filter(Boolean);
  return parts.length > 0 ? `${parts.join(' × ')} cm` : '';
}

export function formatSizeRowsSummary(rows: BoxSizeRow[]): string {
  const valid = rows.filter((r) => r.lengthCm > 0 && r.breadthCm > 0 && r.heightCm > 0);
  if (valid.length === 0) return '';
  return valid
    .slice(0, MAX_SIZE_ROWS)
    .map((r) => `${r.boxes}×(${r.lengthCm}×${r.breadthCm}×${r.heightCm}cm)`)
    .join('; ');
}

export function sanitizeInquiryInput(raw: Record<string, unknown>): {
  ok: true;
  data: Omit<CustomerInquiry, 'referenceId' | 'status' | 'createdAt' | 'updatedAt'>;
} | {
  ok: false;
  error: string;
} {
  const name = cleanField(raw.name, 100);
  const mobile = cleanField(raw.mobile, 30);
  const email = cleanField(raw.email, 120);
  const rawType = cleanField(raw.shipmentType, 30) as ShipmentType;
  const shipmentType: ShipmentType = VALID_SHIPMENT_TYPES.has(rawType) ? rawType : 'Parcel';
  const pickup = cleanField(raw.pickup, 100);
  const delivery = cleanField(raw.delivery, 100);
  const weight = cleanField(raw.weight, 60);
  const boxes = cleanField(raw.boxes, 20);
  const lengthCm = cleanField(raw.lengthCm, 20);
  const breadthCm = cleanField(raw.breadthCm, 20);
  const heightCm = cleanField(raw.heightCm, 20);
  const materialDetails = cleanField(raw.materialDetails, 300);
  const message = cleanField(raw.message, 600);

  if (!name || !mobile || !email || !pickup || !delivery) {
    return {
      ok: false,
      error: 'Please complete all required fields marked with * before submitting.',
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      error: 'Please enter a valid email address so our desk can send rate options.',
    };
  }

  const digitsOnly = mobile.replace(/\D/g, '');
  if (digitsOnly.length < 10) {
    return {
      ok: false,
      error: 'Please enter a valid mobile number with at least 10 digits.',
    };
  }

  const sanitizedSizeRows: BoxSizeRow[] = [];
  if (Array.isArray(raw.sizeRows)) {
    for (let i = 0; i < Math.min(raw.sizeRows.length, MAX_SIZE_ROWS); i += 1) {
      const item = raw.sizeRows[i] as Partial<BoxSizeRow> | undefined;
      if (!item || typeof item !== 'object') continue;
      const rBoxes = Number(item.boxes ?? 1);
      const l = Number(item.lengthCm ?? 0);
      const b = Number(item.breadthCm ?? 0);
      const h = Number(item.heightCm ?? 0);
      const label = cleanField(item.label, 60) || `Box Size ${i + 1}`;
      if (!Number.isFinite(rBoxes) || rBoxes < 1 || rBoxes > 10000) continue;
      if (
        (l && (!Number.isFinite(l) || l < 0 || l > 10000)) ||
        (b && (!Number.isFinite(b) || b < 0 || b > 10000)) ||
        (h && (!Number.isFinite(h) || h < 0 || h > 10000))
      ) {
        return {
          ok: false,
          error: `Row ${i + 1}: Box dimensions must be positive numbers in cm.`,
        };
      }
      sanitizedSizeRows.push({
        id: cleanField(item.id, 30) || `row-${i + 1}`,
        label,
        boxes: Math.floor(rBoxes),
        lengthCm: l > 0 ? l : 0,
        breadthCm: b > 0 ? b : 0,
        heightCm: h > 0 ? h : 0,
      });
    }
  }

  if (boxes) {
    const parsedBoxes = Number(boxes);
    if (!Number.isFinite(parsedBoxes) || parsedBoxes < 1 || parsedBoxes > 10000) {
      return {
        ok: false,
        error: 'Number of boxes must be a valid positive number (1–10,000).',
      };
    }
  }

  for (const [label, dim] of [
    ['Length', lengthCm],
    ['Breadth', breadthCm],
    ['Height', heightCm],
  ] as const) {
    if (dim) {
      const n = Number(dim);
      if (!Number.isFinite(n) || n <= 0 || n > 10000) {
        return {
          ok: false,
          error: `${label} dimension must be a valid positive number in cm.`,
        };
      }
    }
  }

  const totalBoxesFromRows = sanitizedSizeRows.reduce((sum, r) => sum + r.boxes, 0);
  const totalVolFromRows = sanitizedSizeRows.reduce(
    (sum, r) => sum + computeSizeRowVolumetricKg(r).totalKg,
    0
  );

  const rawVol = Number(raw.volumetricWeightKg);
  const rawChargeable = Number(raw.chargeableWeightKg);
  const rawEstimated = Number(raw.estimatedCostInr);

  const dimensionsText =
    sanitizedSizeRows.length > 0
      ? formatSizeRowsSummary(sanitizedSizeRows)
      : formatDimensionsSummary(lengthCm, breadthCm, heightCm);

  return {
    ok: true,
    data: {
      name,
      mobile,
      email,
      shipmentType,
      pickup,
      delivery,
      weight,
      boxes: boxes || (totalBoxesFromRows > 0 ? String(totalBoxesFromRows) : '1'),
      lengthCm,
      breadthCm,
      heightCm,
      dimensionsText,
      sizeRows: sanitizedSizeRows.length > 0 ? sanitizedSizeRows : undefined,
      volumetricWeightKg:
        Number.isFinite(rawVol) && rawVol > 0
          ? Math.round(rawVol * 100) / 100
          : Math.round(totalVolFromRows * 100) / 100,
      chargeableWeightKg:
        Number.isFinite(rawChargeable) && rawChargeable > 0
          ? Math.round(rawChargeable * 100) / 100
          : undefined,
      estimatedCostInr:
        Number.isFinite(rawEstimated) && rawEstimated > 0
          ? Math.round(rawEstimated * 100) / 100
          : undefined,
      materialDetails: materialDetails || undefined,
      message,
    },
  };
}

function escapeCsvCell(val: string): string {
  const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportInquiriesToCsv(entries: CustomerInquiry[]): string {
  const headers = [
    'Reference_ID',
    'Date_Time',
    'Status',
    'Customer_Name',
    'Mobile',
    'Email',
    'Shipment_Type',
    'Pickup_Pincode',
    'Delivery_Location',
    'Number_of_Boxes',
    'Size_Rows_cm',
    'Volumetric_Wt_Kg',
    'Chargeable_Wt_Kg',
    'Estimated_Cost_INR',
    'Approximate_Weight',
    'Material_Specification_Details',
    'Message',
  ];
  const lines = entries.map((item) =>
    [
      item.referenceId,
      item.createdAt,
      item.status,
      item.name,
      item.mobile,
      item.email,
      item.shipmentType,
      item.pickup,
      item.delivery,
      item.boxes || '1',
      item.dimensionsText || '',
      item.volumetricWeightKg ? item.volumetricWeightKg.toFixed(2) : '',
      item.chargeableWeightKg ? item.chargeableWeightKg.toFixed(2) : '',
      item.estimatedCostInr ? item.estimatedCostInr.toFixed(2) : '',
      item.weight || '',
      item.materialDetails || '',
      item.message || '',
    ]
      .map((v) => escapeCsvCell(v))
      .join(',')
  );
  return [headers.join(','), ...lines].join('\r\n');
}

export function buildCustomerWhatsAppHref(inquiry: {
  referenceId: string;
  name: string;
  mobile: string;
  email: string;
  shipmentType: string;
  pickup: string;
  delivery: string;
  weight?: string;
  boxes?: string;
  dimensionsText?: string;
  volumetricWeightKg?: number;
  estimatedCostInr?: number;
  materialDetails?: string;
  message?: string;
}): string {
  const lines = [
    `MANAD Quote Enquiry (${inquiry.referenceId})`,
    `Name: ${inquiry.name}`,
    `Mobile: ${inquiry.mobile} | Email: ${inquiry.email}`,
    `Service: ${inquiry.shipmentType}`,
    `Route: ${inquiry.pickup} -> ${inquiry.delivery}`,
    inquiry.materialDetails ? `Material Specification / Details: ${inquiry.materialDetails}` : '',
    `Boxes: ${inquiry.boxes || '1'}${inquiry.dimensionsText ? ` | Sizes: ${inquiry.dimensionsText}` : ''}`,
    inquiry.volumetricWeightKg ? `Volumetric Wt: ${inquiry.volumetricWeightKg.toFixed(2)} Kg` : '',
    inquiry.weight ? `Dead Weight: ${inquiry.weight}` : '',
    inquiry.estimatedCostInr
      ? `Est. Landed Cost: Rs. ${inquiry.estimatedCostInr.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : '',
    inquiry.message ? `Notes: ${inquiry.message}` : '',
  ].filter(Boolean);
  return `https://wa.me/919321529749?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildCustomerMailtoHref(inquiry: {
  referenceId: string;
  name: string;
  mobile: string;
  email: string;
  shipmentType: string;
  pickup: string;
  delivery: string;
  weight?: string;
  boxes?: string;
  dimensionsText?: string;
  volumetricWeightKg?: number;
  estimatedCostInr?: number;
  materialDetails?: string;
  message?: string;
}): string {
  const subject = `MANAD Quote Enquiry ${inquiry.referenceId} - ${inquiry.name} (${inquiry.pickup} to ${inquiry.delivery})`;
  const body = [
    `Reference ID: ${inquiry.referenceId}`,
    `Customer Name: ${inquiry.name}`,
    `Mobile: ${inquiry.mobile}`,
    `Email: ${inquiry.email}`,
    `Shipment Type: ${inquiry.shipmentType}`,
    `Pickup: ${inquiry.pickup}`,
    `Delivery: ${inquiry.delivery}`,
    inquiry.materialDetails ? `Material Specification / Details: ${inquiry.materialDetails}` : '',
    `Number of Boxes: ${inquiry.boxes || '1'}`,
    inquiry.dimensionsText ? `Size Rows: ${inquiry.dimensionsText}` : '',
    inquiry.volumetricWeightKg ? `Volumetric Weight: ${inquiry.volumetricWeightKg.toFixed(2)} Kg` : '',
    inquiry.weight ? `Approximate Weight: ${inquiry.weight}` : '',
    inquiry.estimatedCostInr
      ? `Est. Cost (Incl. GST): Rs. ${inquiry.estimatedCostInr.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : '',
    inquiry.message ? `Message: ${inquiry.message}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return `mailto:mangesh.tawari@manadexpress.in?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
