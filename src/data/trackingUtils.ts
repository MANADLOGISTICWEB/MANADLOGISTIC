export interface TrackingMilestone {
  state: 'completed' | 'current' | 'upcoming';
  stateLabel: string;
  timestamp: string;
  title: string;
  location: string;
}

export type TrackingStatusTone = 'success' | 'primary' | 'warning';

export interface ShipmentTrackingEntry {
  awb: string;
  aliases?: string[];
  parcelPickedUpDate: string;
  fromContactName: string;
  fromAddress: string;
  fromCity: string;
  fromPincode: string;
  fromPhoneNumber: string;
  toContactName: string;
  toAddress: string;
  toCity: string;
  toPincode: string;
  toPhoneNumber: string;
  material: string;
  courierPartner: string;
  boxes: string;
  serviceMode: string;
  zone: string;
  odaLocation: string;
  eta: string;
  remarks: string;
  currentStatus: string;
  custodyConfirmedBy: string;

  // Derived fields for search, card layout, and milestones
  origin: string;
  destination: string;
  route: string;
  currentLocation: string;
  lastUpdated: string;
  bookingDate: string;
  statusTone: TrackingStatusTone;
  statusIcon: string;
  milestones: TrackingMilestone[];
  updatedAt: string;
  isSample?: boolean;
  source?: 'portal' | 'manual';
  hasFromDetails?: boolean;
  hasToDetails?: boolean;
}

/**
 * Exact 22-column header layout matching
 * /public/assets/aistudio/MANAD_Tracking_Upload_Template_919d6338.csv
 */
export const TRACKING_CSV_HEADERS = [
  'Parcel Picked up Date',
  'from_contact_name',
  'from_address',
  'from_City',
  'from_pincode',
  'from_phone_number',
  'to_contact_name',
  'to_address',
  'to_city',
  'to_pincode',
  'to_phone_number',
  'Material',
  'Channel Partner or Carrier',
  'TRACK ID',
  'Number of Parcel',
  'Service Type',
  'ZONE',
  'Location ( ODA / Standard)',
  'Expected Date of Delivary',
  'Remark',
  'Status',
  'Name and Number who confirmed the Custody of the Material at the time of delivery',
] as const;

export type TrackingCsvHeader = (typeof TRACKING_CSV_HEADERS)[number];

export function normalizeAwb(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toUpperCase();
}

export function extractTrackingAliases(trackId: string): string[] {
  const parts = trackId
    .split(/\s*(?:\/\/|[;,])\s*/)
    .map((part) => normalizeAwb(part))
    .filter((part) => part.length >= 3);
  return Array.from(new Set(parts));
}

function cleanCell(raw: string | undefined, maxLen = 400): string {
  if (!raw) return '';
  return raw.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatExcelSerial(serial: number): string {
  if (!Number.isFinite(serial) || serial < 25000 || serial > 80000) {
    return String(serial);
  }
  const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  const d = new Date(utcMs);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[d.getUTCMonth()] ?? 'Jan';
  const yyyy = d.getUTCFullYear();
  return `${dd} ${mmm} ${yyyy}`;
}

export function normalizeDateCell(raw: string): string {
  const trimmed = cleanCell(raw, 60);
  if (!trimmed) return '';
  if (/^\d{5}$/.test(trimmed)) {
    const num = Number(trimmed);
    if (num >= 35000 && num <= 70000) {
      return formatExcelSerial(num);
    }
  }
  return trimmed;
}

export function extractLocationAndDateFromRemark(
  remark: string,
  fallbackLocation: string,
  fallbackDate: string
): { location: string; dateLabel: string } {
  const clean = cleanCell(remark, 240);
  if (!clean) {
    return { location: fallbackLocation, dateLabel: fallbackDate };
  }
  const parts = clean.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  let dateLabel = fallbackDate;
  let location = fallbackLocation;

  if (parts.length >= 2 && /^\d{1,2}\s+[A-Za-z]{3}/.test(parts[0])) {
    dateLabel = parts[0];
    location = parts[1];
  } else if (parts.length >= 2) {
    location = parts[0];
  } else {
    location = clean;
  }

  return { location, dateLabel };
}

export function deriveToneAndIcon(statusText: string): {
  tone: TrackingStatusTone;
  icon: string;
  stageIndex: number;
  isRto: boolean;
} {
  const s = statusText.toLowerCase();
  if (s.includes('rto') || s.includes('return')) {
    return { tone: 'warning', icon: 'assignment_return', stageIndex: 4, isRto: true };
  }
  if (
    s.includes('hold') ||
    s.includes('delay') ||
    s.includes('fail') ||
    s.includes('exception') ||
    s.includes('cancel')
  ) {
    return { tone: 'warning', icon: 'warning', stageIndex: 2, isRto: false };
  }
  if (s.includes('deliver')) {
    return { tone: 'success', icon: 'task_alt', stageIndex: 4, isRto: false };
  }
  if (s.includes('out for')) {
    return { tone: 'success', icon: 'local_shipping', stageIndex: 3, isRto: false };
  }
  if (s.includes('transit') || s.includes('hub') || s.includes('custom') || s.includes('dispatch')) {
    return { tone: 'primary', icon: 'local_shipping', stageIndex: 2, isRto: false };
  }
  if (s.includes('pick') || s.includes('book') || s.includes('manifest')) {
    return { tone: 'primary', icon: 'inventory_2', stageIndex: 1, isRto: false };
  }
  return { tone: 'primary', icon: 'local_shipping', stageIndex: 2, isRto: false };
}

export function buildMilestones(params: {
  currentStatus: string;
  origin: string;
  destination: string;
  currentLocation: string;
  bookingDate: string;
  lastUpdated: string;
  eta: string;
  courierPartner?: string;
}): TrackingMilestone[] {
  const { stageIndex, isRto } = deriveToneAndIcon(params.currentStatus);
  const originLabel = params.origin || 'Origin Hub';
  const destLabel = params.destination || 'Destination Pincode';
  const locLabel = params.currentLocation || destLabel;
  const partnerLabel = params.courierPartner || 'MANAD Carrier';

  const makeState = (idx: number): { state: TrackingMilestone['state']; label: string } => {
    if (stageIndex >= 4) {
      return { state: 'completed', label: 'Completed' };
    }
    if (idx < stageIndex) {
      return { state: 'completed', label: 'Completed' };
    }
    if (idx === stageIndex) {
      return { state: 'current', label: 'Current Stage' };
    }
    return { state: 'upcoming', label: 'Upcoming' };
  };

  const s0 = makeState(0);
  const s1 = makeState(1);
  const s2 = makeState(2);
  const s3 = makeState(3);

  return [
    {
      state: s0.state,
      stateLabel: s0.label,
      timestamp: params.bookingDate || 'Picked Up',
      title: 'Parcel Picked Up',
      location: originLabel,
    },
    {
      state: s1.state,
      stateLabel: s1.label,
      timestamp: params.bookingDate || 'Dispatched',
      title: 'Carrier Handover',
      location: `${partnerLabel} (${originLabel})`,
    },
    {
      state: s2.state,
      stateLabel: s2.label,
      timestamp: stageIndex >= 2 ? params.lastUpdated || 'Active' : 'Scheduled',
      title: stageIndex === 3 ? 'Out for Delivery' : isRto ? 'Return Transit' : 'Transit & Hub Scan',
      location: locLabel,
    },
    {
      state: s3.state,
      stateLabel: s3.label,
      timestamp: stageIndex >= 4 ? params.lastUpdated || params.eta : params.eta || 'Scheduled',
      title: isRto ? 'RTO - Delivered' : stageIndex >= 4 ? 'Delivery Completed' : 'Expected Delivery',
      location: isRto ? locLabel : destLabel,
    },
  ];
}

export function formatCityPin(city: string, pincode: string, fallback: string): string {
  const cleanCity = cleanCell(city, 80);
  const cleanPin = cleanCell(pincode, 20);
  const hasValidPin = cleanPin && cleanPin.toUpperCase() !== 'NA';
  if (cleanCity && hasValidPin) return `${cleanCity} (${cleanPin})`;
  if (cleanCity) return cleanCity;
  if (hasValidPin) return cleanPin;
  return fallback;
}

export function buildEntryFromTemplateFields(input: {
  parcelPickedUpDate?: string;
  fromContactName?: string;
  fromAddress?: string;
  fromCity?: string;
  fromPincode?: string;
  fromPhoneNumber?: string;
  toContactName?: string;
  toAddress?: string;
  toCity?: string;
  toPincode?: string;
  toPhoneNumber?: string;
  material?: string;
  courierPartner?: string;
  awb: string;
  boxes?: string;
  serviceMode?: string;
  zone?: string;
  odaLocation?: string;
  eta?: string;
  remarks?: string;
  currentStatus?: string;
  custodyConfirmedBy?: string;
  isSample?: boolean;
}): ShipmentTrackingEntry {
  const awb = normalizeAwb(input.awb);
  const aliases = extractTrackingAliases(awb);
  const parcelPickedUpDate = normalizeDateCell(input.parcelPickedUpDate || '');
  const fromContactName = cleanCell(input.fromContactName, 100);
  const fromAddress = cleanCell(input.fromAddress, 320);
  const fromCity = cleanCell(input.fromCity, 80) || 'Mumbai';
  const fromPincode = cleanCell(input.fromPincode, 20);
  const fromPhoneNumber = cleanCell(input.fromPhoneNumber, 60);
  const toContactName = cleanCell(input.toContactName, 100);
  const toAddress = cleanCell(input.toAddress, 320);
  const toCity = cleanCell(input.toCity, 80) || 'Destination';
  const toPincode = cleanCell(input.toPincode, 20);
  const toPhoneNumber = cleanCell(input.toPhoneNumber, 60);
  const material = cleanCell(input.material, 240) || 'Parcel';
  const courierPartner = cleanCell(input.courierPartner, 80) || 'MANAD LG';
  const boxes = cleanCell(input.boxes, 20) || '1';
  const serviceMode = cleanCell(input.serviceMode, 80) || 'Express';
  const zone = cleanCell(input.zone, 40) || 'West';
  const odaLocation = cleanCell(input.odaLocation, 40) || 'Standard';
  const eta = normalizeDateCell(input.eta || '') || 'In Progress';
  const remarks = cleanCell(input.remarks, 240);
  const currentStatus = cleanCell(input.currentStatus, 80) || 'Booked';
  const custodyConfirmedBy = cleanCell(input.custodyConfirmedBy, 140);

  const origin = formatCityPin(fromCity, fromPincode, 'Origin Hub');
  const destination = formatCityPin(toCity, toPincode, 'Destination');
  const extracted = extractLocationAndDateFromRemark(
    remarks,
    currentStatus.toLowerCase().includes('deliver') ? destination : origin,
    parcelPickedUpDate || eta
  );

  const { tone, icon } = deriveToneAndIcon(currentStatus);

  return {
    awb,
    aliases,
    parcelPickedUpDate: parcelPickedUpDate || 'Scheduled',
    fromContactName,
    fromAddress,
    fromCity,
    fromPincode,
    fromPhoneNumber,
    toContactName,
    toAddress,
    toCity,
    toPincode,
    toPhoneNumber,
    material,
    courierPartner,
    boxes,
    serviceMode,
    zone,
    odaLocation,
    eta,
    remarks,
    currentStatus,
    custodyConfirmedBy,
    origin,
    destination,
    route: `${origin} → ${destination}`,
    currentLocation: extracted.location,
    lastUpdated: extracted.dateLabel || parcelPickedUpDate || eta,
    bookingDate: parcelPickedUpDate || eta,
    statusTone: tone,
    statusIcon: icon,
    milestones: buildMilestones({
      currentStatus,
      origin,
      destination,
      currentLocation: extracted.location,
      bookingDate: parcelPickedUpDate || 'Picked Up',
      lastUpdated: extracted.dateLabel || eta,
      eta,
      courierPartner,
    }),
    updatedAt: new Date().toISOString(),
    isSample: Boolean(input.isSample),
  };
}

/**
 * Fallback showcase records taken directly from the built-in
 * MANAD_Tracking_Upload_Template_919d6338.csv so offline / static renders match the sheet.
 */
export function createSeedShipments(): ShipmentTrackingEntry[] {
  return [
    buildEntryFromTemplateFields({
      parcelPickedUpDate: '01-10-2026',
      fromContactName: 'Sagar Khapare',
      fromAddress:
        'Boparais Martial Security Pvt Ltd, Shop No 217 & 218, Bharat Industrial Estate, Near Asian Paints, LBS Marg, Bhandup West, 400078',
      fromCity: 'Mumbai',
      fromPincode: '400078',
      fromPhoneNumber: '8425049940',
      toContactName: 'Shilpa Borde',
      toAddress:
        'HDFC BANK Ltd, 1st Floor, Sandoz House, Shivsagar Estate, Dr. Anni Besant Road, Worli Mumbai, 400018',
      toCity: 'Mumbai',
      toPincode: '400018',
      toPhoneNumber: '9320055939',
      material: 'Document',
      courierPartner: 'MANAD LG',
      awb: 'CRN0110202601',
      boxes: '1',
      serviceMode: 'Same Day Delivery',
      zone: 'West',
      odaLocation: 'Standard',
      eta: '46296',
      remarks: '01 Oct - Mumbai - Delivered',
      currentStatus: 'Delivery Completed',
      custodyConfirmedBy: 'Delivered under confirmation with Ganesh T',
      isSample: true,
    }),
    buildEntryFromTemplateFields({
      parcelPickedUpDate: '01-10-2026',
      fromContactName: 'Amrish Pathak',
      fromAddress:
        'HDFC BANK LTD, Branch Code - 3337 // Ground Floor, Khedut Shahkari Sangh, Main Bazar, Madhi - Taluka - Bardoli, Dist. Surat 394340',
      fromCity: 'Madhi',
      fromPincode: '394340',
      fromPhoneNumber: '9727784466',
      toContactName: 'Sagar Khapare',
      toAddress:
        'Boparais Martial Security Pvt Ltd, Shop No 217 & 218, Bharat Industrial Estate, Near Asian Paints, LBS Marg, Bhandup West, 400078',
      toCity: 'Mumbai',
      toPincode: '400078',
      toPhoneNumber: '8425049940',
      material: 'Reverse - Faulty Monitor',
      courierPartner: 'Delhivery',
      awb: '10396510048672 // 10396510048683',
      boxes: '2',
      serviceMode: 'Express',
      zone: 'West',
      odaLocation: 'ODA',
      eta: '46303',
      remarks: '05 Oct - Mumbai_Bhandup_D - Delivered',
      currentStatus: 'Delivery Completed',
      custodyConfirmedBy: 'Sagar Khapare - 8425049940',
      isSample: true,
    }),
    buildEntryFromTemplateFields({
      parcelPickedUpDate: '01-10-2026',
      fromContactName: 'Sagar Khapare',
      fromAddress:
        'Boparais Martial Security Pvt Ltd, Gala No 33, Bharat Industrial Estate, Near Asian Paints, LBS Marg, Bhandup West, 400078',
      fromCity: 'Mumbai',
      fromPincode: '400078',
      fromPhoneNumber: '8425049940',
      toContactName: 'Sanket Technical',
      toAddress:
        'NUWAMA GROUP Nuvama Wealth and Investment Limited Rohit Chambers, 4th Floor, Unit No 33, Janmabhoomi Marg, Fort, Mumbai, Maharashtra 400001',
      toCity: 'Mumbai',
      toPincode: '400001',
      toPhoneNumber: '9356819499',
      material: '4 CHANNEL DVR (CP PLUS) - 01 (ME) & 2 TB HDD SEAGATE - 01 (ME)',
      courierPartner: 'MANAD LG',
      awb: 'CRN0110202602',
      boxes: '1',
      serviceMode: 'Same Day Delivery',
      zone: 'West',
      odaLocation: 'Standard',
      eta: '46296',
      remarks: '01 Oct - Mumbai - RTO Delivered',
      currentStatus: 'RTO - Delivered',
      custodyConfirmedBy: 'Delivered under confirmation with Ganesh T',
      isSample: true,
    }),
  ];
}

export function decodeSpreadsheetBytes(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function parseCsvRows(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

function normalizeHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

const HEADER_ALIAS_MAP: Record<string, TrackingCsvHeader> = {
  // Exact 22 MANAD template normalized keys
  parcelpickedupdate: 'Parcel Picked up Date',
  pickupdate: 'Parcel Picked up Date',
  bookingdate: 'Parcel Picked up Date',
  bookedon: 'Parcel Picked up Date',
  date: 'Parcel Picked up Date',

  fromcontactname: 'from_contact_name',
  fromname: 'from_contact_name',
  sendername: 'from_contact_name',

  fromaddress: 'from_address',
  senderaddress: 'from_address',
  pickupaddress: 'from_address',

  fromcity: 'from_City',
  origin: 'from_City',
  origincity: 'from_City',
  pickupcity: 'from_City',

  frompincode: 'from_pincode',
  originpincode: 'from_pincode',

  fromphonenumber: 'from_phone_number',
  fromphone: 'from_phone_number',

  tocontactname: 'to_contact_name',
  toname: 'to_contact_name',
  consigneename: 'to_contact_name',

  toaddress: 'to_address',
  deliveryaddress: 'to_address',

  tocity: 'to_city',
  destination: 'to_city',
  destinationcity: 'to_city',
  deliverycity: 'to_city',

  topincode: 'to_pincode',
  destinationpincode: 'to_pincode',

  tophonenumber: 'to_phone_number',
  tophone: 'to_phone_number',

  material: 'Material',
  item: 'Material',
  contents: 'Material',

  channelpartnerorcarrier: 'Channel Partner or Carrier',
  channelpartner: 'Channel Partner or Carrier',
  courierpartner: 'Channel Partner or Carrier',
  courier: 'Channel Partner or Carrier',
  carrier: 'Channel Partner or Carrier',
  partner: 'Channel Partner or Carrier',

  trackid: 'TRACK ID',
  trackingid: 'TRACK ID',
  trackingno: 'TRACK ID',
  trackingnumber: 'TRACK ID',
  awb: 'TRACK ID',
  awbno: 'TRACK ID',
  docketno: 'TRACK ID',
  lrno: 'TRACK ID',

  numberofparcel: 'Number of Parcel',
  numberofparcels: 'Number of Parcel',
  noofparcel: 'Number of Parcel',
  boxes: 'Number of Parcel',
  parcels: 'Number of Parcel',
  pkgs: 'Number of Parcel',

  servicetype: 'Service Type',
  servicemode: 'Service Type',
  service: 'Service Type',
  mode: 'Service Type',

  zone: 'ZONE',

  locationodastandard: 'Location ( ODA / Standard)',
  odastandard: 'Location ( ODA / Standard)',
  locationtype: 'Location ( ODA / Standard)',
  oda: 'Location ( ODA / Standard)',

  expecteddateofdelivary: 'Expected Date of Delivary',
  expecteddateofdelivery: 'Expected Date of Delivary',
  expecteddeliverydate: 'Expected Date of Delivary',
  estimateddelivery: 'Expected Date of Delivary',
  eta: 'Expected Date of Delivary',
  edd: 'Expected Date of Delivary',

  remark: 'Remark',
  remarks: 'Remark',
  notes: 'Remark',
  currentlocation: 'Remark',

  status: 'Status',
  currentstatus: 'Status',

  nameandnumberwhoconfirmedthecustodyofthematerialatthetimeofdelivery:
    'Name and Number who confirmed the Custody of the Material at the time of delivery',
  custodyconfirmedby:
    'Name and Number who confirmed the Custody of the Material at the time of delivery',
  custody:
    'Name and Number who confirmed the Custody of the Material at the time of delivery',
  pod: 'Name and Number who confirmed the Custody of the Material at the time of delivery',
};

export interface CsvParseResult {
  records: ShipmentTrackingEntry[];
  skippedRows: number;
  scientificNotationCount: number;
  errors: string[];
}

function formatCellUnknown(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const dd = String(val.getUTCDate()).padStart(2, '0');
    const mmm = MONTHS_SHORT[val.getUTCMonth()] ?? 'Jan';
    const yyyy = val.getUTCFullYear();
    return `${dd} ${mmm} ${yyyy}`;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    if (Number.isInteger(val) && val >= 35000 && val <= 70000) {
      return formatExcelSerial(val);
    }
    return String(val);
  }
  return cleanCell(String(val));
}

export function isValidTrackingId(awb: string): boolean {
  return /^[A-Z0-9][A-Z0-9.+\-_/ ]{2,63}$/.test(awb);
}

export function isScientificNotationId(awb: string): boolean {
  return /^\d+(\.\d+)?E\+\d+$/i.test(awb.trim());
}

export function parseTrackingTableRows(rawRows: unknown[][]): CsvParseResult {
  const rows = rawRows
    .map((r) => r.map((cell) => formatCellUnknown(cell)))
    .filter((r) => r.some((cell) => cell.length > 0));

  if (rows.length < 2) {
    return {
      records: [],
      skippedRows: 0,
      scientificNotationCount: 0,
      errors: ['Sheet must include a header row and at least one shipment row.'],
    };
  }

  const rawHeaders = rows[0];
  const colToField: Array<TrackingCsvHeader | null> = rawHeaders.map((h) => {
    const key = normalizeHeaderKey(h);
    return HEADER_ALIAS_MAP[key] ?? null;
  });

  if (!colToField.includes('TRACK ID')) {
    return {
      records: [],
      skippedRows: rows.length - 1,
      scientificNotationCount: 0,
      errors: ['Missing required "TRACK ID" (or "AWB") column header in row 1.'],
    };
  }

  const records: ShipmentTrackingEntry[] = [];
  const errors: string[] = [];
  let skippedRows = 0;
  let scientificNotationCount = 0;
  const maxRows = Math.min(rows.length, 2001);

  for (let i = 1; i < maxRows; i += 1) {
    const row = rows[i];
    const mapped: Partial<Record<TrackingCsvHeader, string>> = {};
    for (let c = 0; c < colToField.length; c += 1) {
      const target = colToField[c];
      if (target) {
        mapped[target] = cleanCell(row[c]);
      }
    }

    const awb = normalizeAwb(mapped['TRACK ID'] ?? '');
    if (!awb || !isValidTrackingId(awb)) {
      skippedRows += 1;
      if (errors.length < 5) {
        errors.push(`Row ${i + 1}: Invalid or missing TRACK ID ("${mapped['TRACK ID'] ?? ''}").`);
      }
      continue;
    }

    if (isScientificNotationId(awb)) {
      scientificNotationCount += 1;
    }

    records.push(
      buildEntryFromTemplateFields({
        parcelPickedUpDate: mapped['Parcel Picked up Date'],
        fromContactName: mapped.from_contact_name,
        fromAddress: mapped.from_address,
        fromCity: mapped.from_City,
        fromPincode: mapped.from_pincode,
        fromPhoneNumber: mapped.from_phone_number,
        toContactName: mapped.to_contact_name,
        toAddress: mapped.to_address,
        toCity: mapped.to_city,
        toPincode: mapped.to_pincode,
        toPhoneNumber: mapped.to_phone_number,
        material: mapped.Material,
        courierPartner: mapped['Channel Partner or Carrier'],
        awb,
        boxes: mapped['Number of Parcel'],
        serviceMode: mapped['Service Type'],
        zone: mapped.ZONE,
        odaLocation: mapped['Location ( ODA / Standard)'],
        eta: mapped['Expected Date of Delivary'],
        remarks: mapped.Remark,
        currentStatus: mapped.Status,
        custodyConfirmedBy:
          mapped[
            'Name and Number who confirmed the Custody of the Material at the time of delivery'
          ],
        isSample: false,
      })
    );
  }

  return { records, skippedRows, scientificNotationCount, errors };
}

export function parseTrackingCsv(csvText: string): CsvParseResult {
  const rows = parseCsvRows(csvText);
  return parseTrackingTableRows(rows);
}

function escapeCsvCell(val: string): string {
  const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportShipmentsToCsv(entries: ShipmentTrackingEntry[]): string {
  const headerLine = TRACKING_CSV_HEADERS.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = entries.map((e) => {
    const vals = [
      e.parcelPickedUpDate,
      e.fromContactName,
      e.fromAddress,
      e.fromCity,
      e.fromPincode,
      e.fromPhoneNumber,
      e.toContactName,
      e.toAddress,
      e.toCity,
      e.toPincode,
      e.toPhoneNumber,
      e.material,
      e.courierPartner,
      e.awb,
      e.boxes,
      e.serviceMode,
      e.zone,
      e.odaLocation,
      e.eta,
      e.remarks,
      e.currentStatus,
      e.custodyConfirmedBy,
    ];
    return vals.map((v) => escapeCsvCell(v || '')).join(',');
  });
  return [headerLine, ...dataLines].join('\r\n');
}
