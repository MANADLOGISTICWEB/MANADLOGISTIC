import { CustomerInquiry, InquiryStatus } from './inquiryUtils';
import { normalizeAwb, ShipmentTrackingEntry } from './trackingUtils';

const BUILTIN_TEMPLATE_URL = '/assets/aistudio/MANAD_Tracking_Upload_Template_919d6338.csv';
const LOCAL_TRACKING_KEY = 'manad_tracking_records_v1';
const LOCAL_INQUIRIES_KEY = 'manad_customer_inquiries_v1';

let cachedTemplateRecordsPromise: Promise<ShipmentTrackingEntry[]> | null = null;

export async function loadBuiltInTemplateShipments(): Promise<ShipmentTrackingEntry[]> {
  if (!cachedTemplateRecordsPromise) {
    cachedTemplateRecordsPromise = (async () => {
      const res = await fetch(BUILTIN_TEMPLATE_URL);
      if (!res.ok) return [];
      const buf = new Uint8Array(await res.arrayBuffer());
      const { decodeSpreadsheetBytes, parseTrackingCsv } = await import('./trackingUtils');
      const text = decodeSpreadsheetBytes(buf);
      const parsed = parseTrackingCsv(text);
      return parsed.records;
    })().catch(() => []);
  }
  return cachedTemplateRecordsPromise;
}

export function readLocalTrackingStore(): Record<string, ShipmentTrackingEntry> {
  try {
    const raw = window.localStorage.getItem(LOCAL_TRACKING_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeLocalTrackingEntries(entries: ShipmentTrackingEntry[]): void {
  try {
    const map = readLocalTrackingStore();
    for (const item of entries) {
      map[normalizeAwb(item.awb)] = item;
    }
    window.localStorage.setItem(LOCAL_TRACKING_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function removeLocalTrackingEntry(awb: string): void {
  try {
    const map = readLocalTrackingStore();
    delete map[normalizeAwb(awb)];
    window.localStorage.setItem(LOCAL_TRACKING_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function lookupLocalTracking(cleanAwb: string): ShipmentTrackingEntry | null {
  const map = readLocalTrackingStore();
  if (map[cleanAwb]) return map[cleanAwb];
  return (
    Object.values(map).find((entry) =>
      (entry.aliases || []).some((a) => normalizeAwb(a) === cleanAwb)
    ) || null
  );
}

export function readLocalInquiries(): CustomerInquiry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_INQUIRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomerInquiry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalInquiry(entry: CustomerInquiry): void {
  try {
    const existing = readLocalInquiries().filter(
      (i) => i.referenceId.toUpperCase() !== entry.referenceId.toUpperCase()
    );
    existing.unshift(entry);
    window.localStorage.setItem(LOCAL_INQUIRIES_KEY, JSON.stringify(existing.slice(0, 500)));
  } catch {
    // ignore
  }
}

export function updateLocalInquiryStatus(referenceId: string, status: InquiryStatus): void {
  try {
    const items = readLocalInquiries().map((i) =>
      i.referenceId.toUpperCase() === referenceId.toUpperCase()
        ? { ...i, status, updatedAt: new Date().toISOString() }
        : i
    );
    window.localStorage.setItem(LOCAL_INQUIRIES_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function deleteLocalInquiry(referenceId: string): void {
  try {
    const items = readLocalInquiries().filter(
      (i) => i.referenceId.toUpperCase() !== referenceId.toUpperCase()
    );
    window.localStorage.setItem(LOCAL_INQUIRIES_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}
