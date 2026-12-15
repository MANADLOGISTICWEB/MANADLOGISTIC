import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ShipmentTrackingEntry,
  TrackingMilestone,
  TrackingStatusTone,
} from '../data/trackingUtils';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export const isClientSupabaseConfigured = Boolean(supabase);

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

export async function lookupPublicShipmentInSupabase(
  cleanAwb: string
): Promise<ShipmentTrackingEntry | null> {
  if (!supabase) return null;

  const { data: exactRow, error: exactErr } = await supabase
    .from('shipments')
    .select(PUBLIC_SHIPMENT_COLUMNS)
    .eq('awb', cleanAwb)
    .maybeSingle();

  if (!exactErr && exactRow) {
    return mapSupabaseRowToEntry(exactRow as unknown as SupabaseShipmentRow);
  }

  const { data: aliasRow, error: aliasErr } = await supabase
    .from('shipments')
    .select(PUBLIC_SHIPMENT_COLUMNS)
    .contains('aliases', [cleanAwb])
    .limit(1)
    .maybeSingle();

  if (!aliasErr && aliasRow) {
    return mapSupabaseRowToEntry(aliasRow as unknown as SupabaseShipmentRow);
  }

  return null;
}
