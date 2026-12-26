import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { CustomerInquiry, InquiryStatus } from '../data/inquiryUtils';
import type { ShipmentType } from '../data/logisticsData';
import type { BoxSizeRow } from '../data/tariffEngine';
import {
  normalizeAwb,
  type ShipmentTrackingEntry,
  type TrackingMilestone,
  type TrackingStatusTone,
} from '../data/trackingUtils';

function parseSafeSupabaseUrl(raw: string | undefined): string | null {
  const cleaned = (raw || '').trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned || /^MY_/i.test(cleaned) || /placeholder|your[-_]/i.test(cleaned)) {
    return null;
  }
  const withScheme =
    /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(cleaned) ? `https://${cleaned}` : cleaned;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.'))) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function parseSafeSupabaseKey(raw: string | undefined): string | null {
  const cleaned = (raw || '').trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned || /^MY_/i.test(cleaned) || /placeholder|your[-_]/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function createSafeSupabaseClient(
  rawUrl: string | undefined,
  rawKey: string | undefined
): SupabaseClient | null {
  const validUrl = parseSafeSupabaseUrl(rawUrl);
  const validKey = parseSafeSupabaseKey(rawKey);
  if (!validUrl || !validKey) return null;
  try {
    return createClient(validUrl, validKey);
  } catch (err) {
    console.warn('Skipping Supabase client initialization:', err);
    return null;
  }
}

export const supabase: SupabaseClient | null = createSafeSupabaseClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const isSupabaseConfigured = Boolean(supabase);

const AUTHORIZED_STAFF_EMAIL = 'manadexpress.courierandcargo@gmail.com';
export const ACCESS_DENIED_MESSAGE =
  'Access Denied: You are not authorized to access the Staff Dispatch Portal.';

export function isAuthorizedStaffEmail(email: string | null | undefined): boolean {
  return (email || '').trim().toLowerCase() === AUTHORIZED_STAFF_EMAIL;
}

async function assertAuthorizedStaffSession(): Promise<Session> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data } = await supabase.auth.getSession();
  const activeSession = data.session;
  if (!activeSession || !isAuthorizedStaffEmail(activeSession.user?.email)) {
    if (activeSession) {
      await supabase.auth.signOut();
    }
    throw new Error(ACCESS_DENIED_MESSAGE);
  }
  return activeSession;
}

export const PUBLIC_SHIPMENT_COLUMNS = [
  'awb',
  'aliases',
  'parcel_picked_up_date',
  'from_contact_name',
  'from_address',
  'from_city',
  'from_pincode',
  'to_contact_name',
  'to_address',
  'to_city',
  'to_pincode',
  'material',
  'courier_partner',
  'boxes',
  'service_mode',
  'zone',
  'oda_location',
  'eta',
  'remarks',
  'current_status',
  'custody_confirmed_by',
  'origin',
  'destination',
  'route',
  'current_location',
  'last_updated',
  'booking_date',
  'status_tone',
  'status_icon',
  'milestones',
  'updated_at',
].join(', ');

export interface SupabaseShipmentRow {
  awb: string;
  aliases?: string[] | null;
  parcel_picked_up_date?: string | null;
  from_contact_name?: string | null;
  from_address?: string | null;
  from_city?: string | null;
  from_pincode?: string | null;
  from_phone_number?: string | null;
  to_contact_name?: string | null;
  to_address?: string | null;
  to_city?: string | null;
  to_pincode?: string | null;
  to_phone_number?: string | null;
  material?: string | null;
  courier_partner?: string | null;
  boxes?: string | null;
  service_mode?: string | null;
  zone?: string | null;
  oda_location?: string | null;
  eta?: string | null;
  remarks?: string | null;
  current_status?: string | null;
  custody_confirmed_by?: string | null;
  origin?: string | null;
  destination?: string | null;
  route?: string | null;
  current_location?: string | null;
  last_updated?: string | null;
  booking_date?: string | null;
  status_tone?: string | null;
  status_icon?: string | null;
  milestones?: unknown;
  updated_at?: string | null;
}

export interface SupabaseInquiryRow {
  reference_id: string;
  name: string;
  mobile: string;
  email: string;
  shipment_type: string;
  pickup: string;
  delivery: string;
  weight?: string | null;
  boxes?: string | null;
  length_cm?: string | null;
  breadth_cm?: string | null;
  height_cm?: string | null;
  dimensions_text?: string | null;
  size_rows?: unknown;
  volumetric_weight_kg?: number | null;
  chargeable_weight_kg?: number | null;
  estimated_cost_inr?: number | null;
  material_details?: string | null;
  message?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export function mapSupabaseRowToEntry(row: SupabaseShipmentRow): ShipmentTrackingEntry {
  const tone: TrackingStatusTone =
    row.status_tone === 'success' || row.status_tone === 'warning' ? row.status_tone : 'primary';

  const rawMilestones = Array.isArray(row.milestones)
    ? (row.milestones as TrackingMilestone[])
    : [];

  return {
    awb: row.awb,
    aliases: Array.isArray(row.aliases) && row.aliases.length > 0 ? row.aliases : [row.awb],
    parcelPickedUpDate: row.parcel_picked_up_date || '',
    fromContactName: row.from_contact_name || '',
    fromAddress: row.from_address || '',
    fromCity: row.from_city || '',
    fromPincode: row.from_pincode || '',
    fromPhoneNumber: row.from_phone_number || '',
    toContactName: row.to_contact_name || '',
    toAddress: row.to_address || '',
    toCity: row.to_city || '',
    toPincode: row.to_pincode || '',
    toPhoneNumber: row.to_phone_number || '',
    material: row.material || '',
    courierPartner: row.courier_partner || 'MANAD LG',
    boxes: row.boxes || '1',
    serviceMode: row.service_mode || 'Express',
    zone: row.zone || 'West',
    odaLocation: row.oda_location || 'Standard',
    eta: row.eta || 'In Progress',
    remarks: row.remarks || '',
    currentStatus: row.current_status || 'Booked',
    custodyConfirmedBy: row.custody_confirmed_by || '',
    origin: row.origin || '',
    destination: row.destination || '',
    route: row.route || '',
    currentLocation: row.current_location || '',
    lastUpdated: row.last_updated || '',
    bookingDate: row.booking_date || '',
    statusTone: tone,
    statusIcon: row.status_icon || 'local_shipping',
    milestones: rawMilestones,
    updatedAt: row.updated_at || new Date().toISOString(),
    isSample: false,
  };
}

export function entryToSupabaseRow(entry: ShipmentTrackingEntry): SupabaseShipmentRow {
  const cleanAwb = normalizeAwb(entry.awb);
  const aliases =
    Array.isArray(entry.aliases) && entry.aliases.length > 0
      ? Array.from(new Set(entry.aliases.map((a) => normalizeAwb(a)).filter(Boolean)))
      : [cleanAwb];

  return {
    awb: cleanAwb,
    aliases,
    parcel_picked_up_date: entry.parcelPickedUpDate || '',
    from_contact_name: entry.fromContactName || '',
    from_address: entry.fromAddress || '',
    from_city: entry.fromCity || '',
    from_pincode: entry.fromPincode || '',
    from_phone_number: entry.fromPhoneNumber || '',
    to_contact_name: entry.toContactName || '',
    to_address: entry.toAddress || '',
    to_city: entry.toCity || '',
    to_pincode: entry.toPincode || '',
    to_phone_number: entry.toPhoneNumber || '',
    material: entry.material || '',
    courier_partner: entry.courierPartner || 'MANAD LG',
    boxes: entry.boxes || '1',
    service_mode: entry.serviceMode || 'Express',
    zone: entry.zone || 'West',
    oda_location: entry.odaLocation || 'Standard',
    eta: entry.eta || 'In Progress',
    remarks: entry.remarks || '',
    current_status: entry.currentStatus || 'Booked',
    custody_confirmed_by: entry.custodyConfirmedBy || '',
    origin: entry.origin || '',
    destination: entry.destination || '',
    route: entry.route || '',
    current_location: entry.currentLocation || '',
    last_updated: entry.lastUpdated || '',
    booking_date: entry.bookingDate || '',
    status_tone: entry.statusTone || 'primary',
    status_icon: entry.statusIcon || 'local_shipping',
    milestones: Array.isArray(entry.milestones) ? entry.milestones : [],
    updated_at: entry.updatedAt || new Date().toISOString(),
  };
}

function mapSupabaseRowToInquiry(row: SupabaseInquiryRow): CustomerInquiry {
  const validType: ShipmentType =
    row.shipment_type === 'Document' ||
    row.shipment_type === 'Parcel' ||
    row.shipment_type === 'Cargo' ||
    row.shipment_type === 'International'
      ? row.shipment_type
      : 'Parcel';

  const validStatus: InquiryStatus =
    row.status === 'New' ||
    row.status === 'Quoted' ||
    row.status === 'Booked' ||
    row.status === 'Closed'
      ? row.status
      : 'New';

  return {
    referenceId: row.reference_id,
    name: row.name,
    mobile: row.mobile,
    email: row.email,
    shipmentType: validType,
    pickup: row.pickup,
    delivery: row.delivery,
    weight: row.weight || '',
    boxes: row.boxes || '1',
    lengthCm: row.length_cm || '',
    breadthCm: row.breadth_cm || '',
    heightCm: row.height_cm || '',
    dimensionsText: row.dimensions_text || '',
    sizeRows: Array.isArray(row.size_rows) ? (row.size_rows as BoxSizeRow[]) : undefined,
    volumetricWeightKg:
      typeof row.volumetric_weight_kg === 'number' ? row.volumetric_weight_kg : undefined,
    chargeableWeightKg:
      typeof row.chargeable_weight_kg === 'number' ? row.chargeable_weight_kg : undefined,
    estimatedCostInr:
      typeof row.estimated_cost_inr === 'number' ? row.estimated_cost_inr : undefined,
    materialDetails: row.material_details || undefined,
    message: row.message || '',
    status: validStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function lookupPublicShipmentInSupabase(
  cleanAwb: string
): Promise<ShipmentTrackingEntry | null> {
  if (!supabase) return null;

  // Prefer the PII-free public view first; fall back to shipments table if view is absent
  for (const relation of ['shipments_public', 'shipments'] as const) {
    const { data: exactRow, error: exactErr } = await supabase
      .from(relation)
      .select(PUBLIC_SHIPMENT_COLUMNS)
      .eq('awb', cleanAwb)
      .maybeSingle();

    if (!exactErr && exactRow) {
      return mapSupabaseRowToEntry(exactRow as unknown as SupabaseShipmentRow);
    }

    const { data: aliasRow, error: aliasErr } = await supabase
      .from(relation)
      .select(PUBLIC_SHIPMENT_COLUMNS)
      .contains('aliases', [cleanAwb])
      .limit(1)
      .maybeSingle();

    if (!aliasErr && aliasRow) {
      return mapSupabaseRowToEntry(aliasRow as unknown as SupabaseShipmentRow);
    }

    // If relation succeeded (table/view exists) and just had no row, no need to retry
    if (!exactErr && !aliasErr) {
      return null;
    }
  }

  return null;
}

export async function getStaffSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const activeSession = data.session;
  if (!activeSession) return null;
  if (!isAuthorizedStaffEmail(activeSession.user?.email)) {
    await supabase.auth.signOut();
    return null;
  }
  return activeSession;
}

export async function signInStaffWithSupabase(email: string, password: string): Promise<Session> {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!isAuthorizedStaffEmail(normalizedEmail)) {
    throw new Error(ACCESS_DENIED_MESSAGE);
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });
  if (error || !data.session) {
    throw new Error(error?.message || 'Invalid staff email or password.');
  }
  if (!isAuthorizedStaffEmail(data.session.user?.email)) {
    await supabase.auth.signOut();
    throw new Error(ACCESS_DENIED_MESSAGE);
  }
  return data.session;
}

export async function signOutStaffFromSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function listShipmentsFromSupabase(): Promise<ShipmentTrackingEntry[]> {
  if (!supabase) return [];
  await assertAuthorizedStaffSession();
  const { data, error } = await supabase
    .from('shipments')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(500);

  if (error) {
    throw new Error(`Could not load shipments from Supabase: ${error.message}`);
  }
  return (data || []).map((row) => mapSupabaseRowToEntry(row as unknown as SupabaseShipmentRow));
}

export async function upsertShipmentsToSupabase(
  entries: ShipmentTrackingEntry[]
): Promise<{ uploadedCount: number; totalRecords: number }> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  await assertAuthorizedStaffSession();
  const deduped = new Map<string, SupabaseShipmentRow>();
  for (const item of entries) {
    const row = entryToSupabaseRow(item);
    if (row.awb) {
      deduped.set(row.awb, row);
    }
  }
  const rows = Array.from(deduped.values());

  for (let i = 0; i < rows.length; i += 250) {
    const chunk = rows.slice(i, i + 250);
    const { error } = await supabase.from('shipments').upsert(chunk, { onConflict: 'awb' });
    if (error) {
      throw new Error(`Supabase upload failed: ${error.message}`);
    }
  }

  const { count } = await supabase
    .from('shipments')
    .select('awb', { count: 'exact', head: true });

  return {
    uploadedCount: rows.length,
    totalRecords: count ?? rows.length,
  };
}

export async function deleteShipmentFromSupabase(awb: string): Promise<void> {
  if (!supabase) return;
  await assertAuthorizedStaffSession();
  const clean = normalizeAwb(awb);
  const { error } = await supabase.from('shipments').delete().eq('awb', clean);
  if (error) {
    throw new Error(`Could not delete AWB from Supabase: ${error.message}`);
  }
}

export async function submitInquiryToSupabase(
  payload: Omit<CustomerInquiry, 'referenceId' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<{ referenceId: string; createdAt: string }> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const bytes = new Uint32Array(1);
  window.crypto.getRandomValues(bytes);
  const suffix = 100000 + (bytes[0] % 900000);
  const referenceId = `MND-ENQ-${suffix}`;
  const nowIso = new Date().toISOString();

  const row: SupabaseInquiryRow = {
    reference_id: referenceId,
    name: payload.name,
    mobile: payload.mobile,
    email: payload.email,
    shipment_type: payload.shipmentType,
    pickup: payload.pickup,
    delivery: payload.delivery,
    weight: payload.weight || '',
    boxes: payload.boxes || '1',
    length_cm: payload.lengthCm || '',
    breadth_cm: payload.breadthCm || '',
    height_cm: payload.heightCm || '',
    dimensions_text: payload.dimensionsText || '',
    size_rows: payload.sizeRows || [],
    volumetric_weight_kg: payload.volumetricWeightKg ?? 0,
    chargeable_weight_kg: payload.chargeableWeightKg ?? 0,
    estimated_cost_inr: payload.estimatedCostInr ?? 0,
    material_details: payload.materialDetails || '',
    message: payload.message || '',
    status: 'New',
    created_at: nowIso,
    updated_at: nowIso,
  };

  const { error } = await supabase.from('inquiries').insert(row);
  if (error) {
    throw new Error(`Could not submit enquiry to Supabase: ${error.message}`);
  }

  return { referenceId, createdAt: nowIso };
}

export async function listInquiriesFromSupabase(): Promise<CustomerInquiry[]> {
  if (!supabase) return [];
  await assertAuthorizedStaffSession();
  const { data, error } = await supabase
    .from('inquiries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(300);

  if (error) {
    throw new Error(`Could not load customer inquiries from Supabase: ${error.message}`);
  }
  return (data || []).map((row) => mapSupabaseRowToInquiry(row as unknown as SupabaseInquiryRow));
}

export async function updateInquiryStatusInSupabase(
  referenceId: string,
  status: InquiryStatus
): Promise<void> {
  if (!supabase) return;
  await assertAuthorizedStaffSession();
  const { error } = await supabase
    .from('inquiries')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('reference_id', referenceId);

  if (error) {
    throw new Error(`Could not update inquiry status: ${error.message}`);
  }
}

export async function deleteInquiryFromSupabase(referenceId: string): Promise<void> {
  if (!supabase) return;
  await assertAuthorizedStaffSession();
  const { error } = await supabase.from('inquiries').delete().eq('reference_id', referenceId);
  if (error) {
    throw new Error(`Could not delete inquiry: ${error.message}`);
  }
}
