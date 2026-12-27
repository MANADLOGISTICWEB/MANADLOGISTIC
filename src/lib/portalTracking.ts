import {
  deriveToneAndIcon,
  normalizeAwb,
  type ShipmentTrackingEntry,
  type TrackingMilestone,
} from '../data/trackingUtils';

const PORTAL_TIMEOUT_MS = 5000;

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

function sanitizePortalBaseUrl(raw: string | undefined): string | null {
  const cleaned = (raw || '').trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  if (
    !cleaned ||
    cleaned.includes('<') ||
    cleaned.includes('>') ||
    /^MY_/i.test(cleaned) ||
    /your[-_]portal|placeholder/i.test(cleaned)
  ) {
    return null;
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.'))) {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return null;
  }
}

export const PORTAL_API_BASE_URL = sanitizePortalBaseUrl(
  import.meta.env.VITE_PORTAL_API_BASE_URL
);

export const isPortalTrackingConfigured = Boolean(PORTAL_API_BASE_URL);

function asString(value: unknown, maxLen = 240): string {
  if (typeof value === 'string') {
    return value.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value).slice(0, maxLen);
  }
  return '';
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function formatPortalDate(raw: string): string {
  const clean = asString(raw, 80);
  if (!clean) return '';

  // Preserve already-friendly short date labels (e.g. "01 Oct 2026" or "01-10-2026")
  if (/^\d{1,2}\s+[A-Za-z]{3}/.test(clean) || /^\d{2}[-/]\d{2}[-/]\d{4}$/.test(clean)) {
    return clean;
  }

  const parsedMs = Date.parse(clean);
  if (Number.isNaN(parsedMs)) {
    return clean;
  }

  const d = new Date(parsedMs);
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[d.getMonth()] ?? 'Jan';
  const yyyy = d.getFullYear();

  const hasTime = /T\d{2}:\d{2}|\d{1,2}:\d{2}/.test(clean);
  if (hasTime) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (hh !== '00' || mm !== '00') {
      return `${dd} ${mmm} ${yyyy}, ${hh}:${mm}`;
    }
  }

  return `${dd} ${mmm} ${yyyy}`;
}

interface NormalizedScan {
  status: string;
  location: string;
  rawDate: string;
  formattedDate: string;
  epochMs: number | null;
}

function normalizeScans(rawScans: unknown): NormalizedScan[] {
  if (!Array.isArray(rawScans)) return [];

  const parsed: NormalizedScan[] = [];
  for (const item of rawScans.slice(0, 200)) {
    const rec = asRecord(item);
    if (!rec) continue;

    const status =
      asString(rec.status, 140) ||
      asString(rec.activity, 140) ||
      asString(rec.description, 140) ||
      asString(rec.remark, 140) ||
      asString(rec.message, 140) ||
      'Tracking Scan';

    const location =
      asString(rec.location, 140) ||
      asString(rec.hub, 140) ||
      asString(rec.city, 140) ||
      asString(rec.scanLocation, 140) ||
      '';

    const rawDate =
      asString(rec.date, 80) ||
      asString(rec.timestamp, 80) ||
      asString(rec.scanDate, 80) ||
      asString(rec.scan_date, 80) ||
      asString(rec.datetime, 80) ||
      asString(rec.time, 80) ||
      asString(rec.createdAt, 80) ||
      asString(rec.created_at, 80);

    const ms = rawDate ? Date.parse(rawDate) : NaN;
    parsed.push({
      status,
      location,
      rawDate,
      formattedDate: formatPortalDate(rawDate),
      epochMs: Number.isNaN(ms) ? null : ms,
    });
  }

  const allHaveTimestamps = parsed.length > 1 && parsed.every((s) => s.epochMs !== null);
  if (allHaveTimestamps) {
    parsed.sort((a, b) => (a.epochMs ?? 0) - (b.epochMs ?? 0));
  }

  return parsed;
}

function hasDetailFields(detail: unknown): boolean {
  if (typeof detail === 'string') return detail.trim().length > 0;
  const rec = asRecord(detail);
  if (!rec) return false;
  return Boolean(
    asString(rec.contactName ?? rec.name) ||
      asString(rec.address ?? rec.street) ||
      asString(rec.city) ||
      asString(rec.pincode ?? rec.pin)
  );
}

function extractDetailFields(detail: unknown): {
  contactName: string;
  address: string;
  city: string;
  pincode: string;
} {
  if (typeof detail === 'string') {
    return { contactName: '', address: asString(detail, 280), city: '', pincode: '' };
  }
  const rec = asRecord(detail);
  if (!rec) {
    return { contactName: '', address: '', city: '', pincode: '' };
  }
  return {
    contactName: asString(rec.contactName ?? rec.contact_name ?? rec.name, 100),
    address: asString(rec.address ?? rec.street ?? rec.fullAddress, 320),
    city: asString(rec.city, 80),
    pincode: asString(rec.pincode ?? rec.pin ?? rec.zip, 20),
  };
}

function buildPortalMilestones(params: {
  scans: NormalizedScan[];
  currentStatus: string;
  originCity: string;
  destinationCity: string;
  pickedUpDate: string;
  eta: string;
  lastUpdated: string;
  carrierLabel: string;
}): TrackingMilestone[] {
  const { stageIndex, isRto } = deriveToneAndIcon(params.currentStatus);
  const { scans } = params;

  const findFirst = (pattern: RegExp): NormalizedScan | undefined =>
    scans.find((s) => pattern.test(s.status));

  const findLast = (pattern: RegExp): NormalizedScan | undefined => {
    for (let i = scans.length - 1; i >= 0; i -= 1) {
      if (pattern.test(scans[i].status)) return scans[i];
    }
    return undefined;
  };

  const pickupScan =
    findFirst(/pick\s*up|picked|collect|manifest|book|order\s*placed/i) ?? scans[0];

  const handoverScan =
    findFirst(/handover|hand\s*over|dispatch|linehaul|depart|carrier|awb|manifest/i) ??
    (scans.length > 1 ? scans[1] : undefined);

  const transitScan =
    findLast(/out\s*for|ofd|transit|hub|sort|facilit|arriv|reach|in\s*scan|rto|return|attempt|bag/i) ??
    (scans.length > 2 ? scans[scans.length - 1] : undefined);

  const deliveryScan = findLast(
    /delivered|delivery\s+completed|rto.*deliver|\bpod\b|consignment\s+completed/i
  );

  const originLabel = params.originCity || 'Origin Hub';
  const destLabel = params.destinationCity || 'Destination Hub';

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
      timestamp: pickupScan?.formattedDate || params.pickedUpDate || 'Picked Up',
      title: 'Parcel Picked Up',
      location: pickupScan?.location || originLabel,
    },
    {
      state: s1.state,
      stateLabel: s1.label,
      timestamp: handoverScan?.formattedDate || params.pickedUpDate || 'Dispatched',
      title: 'Carrier Handover',
      location: handoverScan?.location || `${params.carrierLabel} (${originLabel})`,
    },
    {
      state: s2.state,
      stateLabel: s2.label,
      timestamp:
        transitScan?.formattedDate || (stageIndex >= 2 ? params.lastUpdated || 'Active' : 'Scheduled'),
      title: isRto ? 'Return Transit' : 'Transit & Hub Scan',
      location: transitScan?.location || (stageIndex >= 2 ? destLabel : originLabel),
    },
    {
      state: s3.state,
      stateLabel: s3.label,
      timestamp:
        deliveryScan?.formattedDate ||
        (stageIndex >= 4 ? params.lastUpdated || params.eta : params.eta || 'Scheduled'),
      title: isRto ? 'RTO - Delivered' : 'Delivery Completed',
      location: deliveryScan?.location || destLabel,
    },
  ];
}

export function adaptPortalResponseToEntry(
  rawBody: unknown,
  fallbackAwb: string
): ShipmentTrackingEntry | null {
  const root = asRecord(rawBody);
  if (!root || root.found !== true) {
    return null;
  }

  const payload =
    asRecord(root.shipment) ||
    asRecord(root.record) ||
    asRecord(root.data) ||
    asRecord(root.tracking) ||
    root;

  const awb = normalizeAwb(
    asString(payload.awb ?? payload.trackingId ?? payload.tracking_id ?? payload.awbNumber, 64) ||
      fallbackAwb
  );
  if (!awb) return null;

  const scans = normalizeScans(payload.scans ?? root.scans ?? payload.events ?? payload.history);
  const firstPickupScan =
    scans.find((s) => /pick\s*up|picked|collect|manifest|book/i.test(s.status)) ?? scans[0];
  const latestScan = scans.length > 0 ? scans[scans.length - 1] : undefined;

  const originCity = asString(
    payload.originCity ?? payload.origin_city ?? payload.origin ?? payload.fromCity ?? payload.from_city,
    80
  );
  const destinationCity = asString(
    payload.destinationCity ??
      payload.destination_city ??
      payload.destination ??
      payload.toCity ??
      payload.to_city,
    80
  );

  const pickedUpDate =
    firstPickupScan?.formattedDate ||
    formatPortalDate(
      asString(
        payload.pickedUpDate ??
          payload.parcelPickedUpDate ??
          payload.pickupDate ??
          payload.bookingDate,
        80
      )
    ) ||
    'Scheduled';

  const eta =
    formatPortalDate(
      asString(
        payload.expectedDelivery ??
          payload.expected_delivery ??
          payload.eta ??
          payload.edd ??
          payload.estimatedDelivery,
        80
      )
    ) || 'In Progress';

  const currentStatus =
    asString(payload.currentStatus ?? payload.status ?? payload.current_status, 80) ||
    latestScan?.status ||
    'In Transit';

  const statusRemark =
    asString(payload.statusRemark ?? payload.status_remark ?? payload.remarks ?? payload.remark, 240) ||
    latestScan?.status ||
    '';

  const lastUpdated =
    formatPortalDate(
      asString(payload.lastUpdated ?? payload.last_updated ?? payload.updatedAt ?? payload.updated_at, 80)
    ) ||
    latestScan?.formattedDate ||
    pickedUpDate;

  const courierPartner =
    asString(
      payload.courierPartner ?? payload.carrierName ?? payload.carrier ?? payload.courier,
      80
    ) || 'MANAD Express';

  const serviceMode =
    asString(payload.serviceMode ?? payload.serviceType ?? payload.service, 80) || 'Express';

  const boxes = asString(payload.boxes ?? payload.parcels ?? payload.pieces, 20);
  const zone = asString(payload.zone, 40);
  const odaLocation = asString(payload.odaLocation ?? payload.oda_location, 40);
  const material = asString(payload.material ?? payload.contents, 240);
  const custodyConfirmedBy = asString(payload.custodyConfirmedBy ?? payload.pod, 140);

  const rawFromDetails = payload.fromDetails ?? payload.from_details;
  const rawToDetails = payload.toDetails ?? payload.to_details;
  const hasFrom = hasDetailFields(rawFromDetails);
  const hasTo = hasDetailFields(rawToDetails);
  const fromObj = extractDetailFields(rawFromDetails);
  const toObj = extractDetailFields(rawToDetails);

  const originLabel = originCity || fromObj.city || 'Origin Hub';
  const destinationLabel = destinationCity || toObj.city || 'Destination';
  const route =
    originCity && destinationCity
      ? `${originCity} → ${destinationCity}`
      : `${originLabel} → ${destinationLabel}`;

  const { tone, icon } = deriveToneAndIcon(currentStatus);

  return {
    awb,
    aliases: [awb],
    parcelPickedUpDate: pickedUpDate,
    fromContactName: fromObj.contactName,
    fromAddress: fromObj.address,
    fromCity: originCity || fromObj.city,
    fromPincode: fromObj.pincode,
    fromPhoneNumber: '',
    toContactName: toObj.contactName,
    toAddress: toObj.address,
    toCity: destinationCity || toObj.city,
    toPincode: toObj.pincode,
    toPhoneNumber: '',
    material,
    courierPartner,
    boxes,
    serviceMode,
    zone,
    odaLocation,
    eta,
    remarks: statusRemark,
    currentStatus,
    custodyConfirmedBy,
    origin: originLabel,
    destination: destinationLabel,
    route,
    currentLocation: latestScan?.location || destinationLabel,
    lastUpdated,
    bookingDate: pickedUpDate,
    statusTone: tone,
    statusIcon: icon,
    milestones: buildPortalMilestones({
      scans,
      currentStatus,
      originCity: originLabel,
      destinationCity: destinationLabel,
      pickedUpDate,
      eta,
      lastUpdated,
      carrierLabel: courierPartner,
    }),
    updatedAt: new Date().toISOString(),
    isSample: false,
    source: 'portal',
    hasFromDetails: hasFrom,
    hasToDetails: hasTo,
  };
}

export async function lookupLivePortalShipment(
  cleanAwb: string
): Promise<ShipmentTrackingEntry | null> {
  if (!PORTAL_API_BASE_URL || !cleanAwb) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), PORTAL_TIMEOUT_MS);

  try {
    const endpoint = `${PORTAL_API_BASE_URL}/api/public/track?q=${encodeURIComponent(cleanAwb)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (response.status === 404 || !response.ok) {
      return null;
    }

    const data: unknown = await response.json();
    return adaptPortalResponseToEntry(data, cleanAwb);
  } catch {
    // Portal unreachable, timed out, CORS blocked, or invalid payload — silently fall back
    return null;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
