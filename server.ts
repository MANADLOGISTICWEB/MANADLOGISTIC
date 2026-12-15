import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  type CustomerInquiry,
  INQUIRY_STATUS_OPTIONS,
  type InquiryStatus,
  sanitizeInquiryInput,
} from './src/data/inquiryUtils.ts';
import {
  buildEntryFromTemplateFields,
  createSeedShipments,
  decodeSpreadsheetBytes,
  isValidTrackingId,
  normalizeAwb,
  parseTrackingCsv,
  type ShipmentTrackingEntry,
  type TrackingMilestone,
  type TrackingStatusTone,
} from './src/data/trackingUtils.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const TRACKING_FILE = path.resolve(DATA_DIR, 'tracking_store.json');
const INQUIRIES_FILE = path.resolve(DATA_DIR, 'inquiries_store.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin_auth.json');
const BUILTIN_TEMPLATE_CSV = path.resolve(
  process.cwd(),
  'public',
  'assets',
  'aistudio',
  'MANAD_Tracking_Upload_Template_919d6338.csv'
);

// Token signing secret stays strictly in server memory / process.env
const TOKEN_SECRET =
  process.env.TRACKING_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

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

// Server-side Supabase client (prefers service role key for authenticated staff writes)
const SUPABASE_URL = parseSafeSupabaseUrl(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
);
const SUPABASE_KEY = parseSafeSupabaseKey(
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY
);

const supabaseServer: SupabaseClient | null = (() => {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    return createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (err) {
    console.warn('Skipping server Supabase initialization:', err);
    return null;
  }
})();

interface SupabaseShipmentRow {
  awb: string;
  aliases: string[];
  parcel_picked_up_date: string;
  from_contact_name: string;
  from_address: string;
  from_city: string;
  from_pincode: string;
  from_phone_number: string;
  to_contact_name: string;
  to_address: string;
  to_city: string;
  to_pincode: string;
  to_phone_number: string;
  material: string;
  courier_partner: string;
  boxes: string;
  service_mode: string;
  zone: string;
  oda_location: string;
  eta: string;
  remarks: string;
  current_status: string;
  custody_confirmed_by: string;
  origin: string;
  destination: string;
  route: string;
  current_location: string;
  last_updated: string;
  booking_date: string;
  status_tone: string;
  status_icon: string;
  milestones: TrackingMilestone[];
  updated_at: string;
}

function entryToSupabaseRow(entry: ShipmentTrackingEntry): SupabaseShipmentRow {
  return {
    awb: normalizeAwb(entry.awb),
    aliases:
      Array.isArray(entry.aliases) && entry.aliases.length > 0
        ? entry.aliases.map((a) => normalizeAwb(a))
        : [normalizeAwb(entry.awb)],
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

function supabaseRowToEntry(row: SupabaseShipmentRow): ShipmentTrackingEntry {
  const tone: TrackingStatusTone =
    row.status_tone === 'success' || row.status_tone === 'warning' ? row.status_tone : 'primary';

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
    milestones: Array.isArray(row.milestones) ? row.milestones : [],
    updatedAt: row.updated_at || new Date().toISOString(),
    isSample: false,
  };
}

function sanitizePublicRecord(entry: ShipmentTrackingEntry): ShipmentTrackingEntry {
  return {
    ...entry,
    fromPhoneNumber: '',
    toPhoneNumber: '',
  };
}

interface AdminAuthRecord {
  salt: string;
  hash: string;
  createdAt: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function buildInitialStoreFromTemplate(): Record<string, ShipmentTrackingEntry> {
  const initial: Record<string, ShipmentTrackingEntry> = {};
  if (fs.existsSync(BUILTIN_TEMPLATE_CSV)) {
    try {
      const bytes = fs.readFileSync(BUILTIN_TEMPLATE_CSV);
      const text = decodeSpreadsheetBytes(new Uint8Array(bytes));
      const parsed = parseTrackingCsv(text);
      for (const s of parsed.records) {
        initial[normalizeAwb(s.awb)] = s;
      }
      if (Object.keys(initial).length > 0) {
        return initial;
      }
    } catch (err) {
      console.warn('Could not load built-in template CSV, using fallback samples:', err);
    }
  }
  for (const s of createSeedShipments()) {
    initial[normalizeAwb(s.awb)] = s;
  }
  return initial;
}

function isLegacySampleOnlyStore(store: Record<string, ShipmentTrackingEntry>): boolean {
  const keys = Object.keys(store);
  if (keys.length === 0) return true;
  return keys.every((k) => k === 'MND-DEL-849201' || k === 'MND-INT-302944');
}

function readStore(): Record<string, ShipmentTrackingEntry> {
  ensureDataDir();
  if (!fs.existsSync(TRACKING_FILE)) {
    const initial = buildInitialStoreFromTemplate();
    fs.writeFileSync(TRACKING_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(TRACKING_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, ShipmentTrackingEntry>;
    if (!parsed || typeof parsed !== 'object' || isLegacySampleOnlyStore(parsed)) {
      const seeded = buildInitialStoreFromTemplate();
      fs.writeFileSync(TRACKING_FILE, JSON.stringify(seeded, null, 2), 'utf8');
      return seeded;
    }
    return parsed;
  } catch {
    return buildInitialStoreFromTemplate();
  }
}

function writeStore(store: Record<string, ShipmentTrackingEntry>): void {
  ensureDataDir();
  const tmpFile = `${TRACKING_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, TRACKING_FILE);
}

function readInquiriesStore(): CustomerInquiry[] {
  ensureDataDir();
  if (!fs.existsSync(INQUIRIES_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(INQUIRIES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomerInquiry[]) : [];
  } catch {
    return [];
  }
}

function writeInquiriesStore(items: CustomerInquiry[]): void {
  ensureDataDir();
  const tmpFile = `${INQUIRIES_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(items.slice(0, 2000), null, 2), 'utf8');
  fs.renameSync(tmpFile, INQUIRIES_FILE);
}

function getEnvPasscode(): string {
  return (process.env.STAFF_UPLOAD_PIN || '').trim();
}

function readClaimedAuth(): AdminAuthRecord | null {
  ensureDataDir();
  if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
  try {
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AdminAuthRecord;
    if (parsed?.salt && parsed?.hash) return parsed;
    return null;
  } catch {
    return null;
  }
}

function getAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (getEnvPasscode().length > 0) return 'env';
  if (readClaimedAuth()) return 'claimed';
  return 'unclaimed';
}

function hashPasswordScrypt(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, saltHex, 64);
}

function verifyPassword(candidate: string): boolean {
  const envPin = getEnvPasscode();
  if (envPin.length > 0) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPin).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const claimed = readClaimedAuth();
  if (!claimed) return false;
  const derived = hashPasswordScrypt(candidate, claimed.salt);
  const stored = Buffer.from(claimed.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function issueToken(): string {
  const payload = JSON.stringify({
    role: 'dispatch_staff',
    exp: Date.now() + TOKEN_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex'),
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyBearerToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      exp?: number;
      role?: string;
    };
    return Boolean(decoded?.role === 'dispatch_staff' && decoded.exp && decoded.exp > Date.now());
  } catch {
    return false;
  }
}

function requireDispatchAuth(req: Request, res: Response, next: NextFunction): void {
  if (!verifyBearerToken(req.headers.authorization)) {
    res.status(401).json({ error: 'Staff sign-in required to upload or modify tracking records.' });
    return;
  }
  next();
}

function sanitizeTrackingPayload(raw: Partial<ShipmentTrackingEntry>): ShipmentTrackingEntry | null {
  const awb = normalizeAwb(String(raw.awb || ''));
  if (!awb || !isValidTrackingId(awb)) {
    return null;
  }

  return buildEntryFromTemplateFields({
    parcelPickedUpDate: String(raw.parcelPickedUpDate ?? raw.bookingDate ?? ''),
    fromContactName: String(raw.fromContactName ?? ''),
    fromAddress: String(raw.fromAddress ?? ''),
    fromCity: String(raw.fromCity ?? raw.origin ?? 'Mumbai'),
    fromPincode: String(raw.fromPincode ?? ''),
    fromPhoneNumber: String(raw.fromPhoneNumber ?? ''),
    toContactName: String(raw.toContactName ?? ''),
    toAddress: String(raw.toAddress ?? ''),
    toCity: String(raw.toCity ?? raw.destination ?? 'Destination'),
    toPincode: String(raw.toPincode ?? ''),
    toPhoneNumber: String(raw.toPhoneNumber ?? ''),
    material: String(raw.material ?? ''),
    courierPartner: String(raw.courierPartner ?? 'MANAD LG'),
    awb,
    boxes: String(raw.boxes ?? '1'),
    serviceMode: String(raw.serviceMode ?? 'Express'),
    zone: String(raw.zone ?? 'West'),
    odaLocation: String(raw.odaLocation ?? 'Standard'),
    eta: String(raw.eta ?? 'In Progress'),
    remarks: String(raw.remarks ?? ''),
    currentStatus: String(raw.currentStatus ?? 'Booked'),
    custodyConfirmedBy: String(raw.custodyConfirmedBy ?? ''),
    isSample: false,
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      storage: supabaseServer ? 'supabase' : 'local',
    });
  });

  // Public customer lookup: exact Tracking ID / AWB match (including // multi-AWB aliases)
  app.get('/api/tracking', async (req: Request, res: Response) => {
    const rawAwb = typeof req.query.awb === 'string' ? req.query.awb : '';
    const cleanAwb = normalizeAwb(rawAwb);
    if (!cleanAwb) {
      res.status(400).json({ found: false, message: 'Tracking ID / AWB is required.' });
      return;
    }

    if (supabaseServer) {
      try {
        const { data: exactRow, error: exactErr } = await supabaseServer
          .from('shipments')
          .select('*')
          .eq('awb', cleanAwb)
          .maybeSingle();

        if (!exactErr && exactRow) {
          res.json({
            found: true,
            source: 'supabase',
            record: sanitizePublicRecord(supabaseRowToEntry(exactRow as SupabaseShipmentRow)),
          });
          return;
        }

        const { data: aliasRow, error: aliasErr } = await supabaseServer
          .from('shipments')
          .select('*')
          .contains('aliases', [cleanAwb])
          .limit(1)
          .maybeSingle();

        if (!aliasErr && aliasRow) {
          res.json({
            found: true,
            source: 'supabase',
            record: sanitizePublicRecord(supabaseRowToEntry(aliasRow as SupabaseShipmentRow)),
          });
          return;
        }
      } catch (err) {
        console.warn('Supabase lookup fallback to local store:', err);
      }
    }

    const store = readStore();
    const record =
      store[cleanAwb] ||
      Object.values(store).find((entry) => entry.aliases?.includes(cleanAwb));
    if (!record) {
      res.status(404).json({
        found: false,
        message: `No shipment found for "${cleanAwb}". Verify the Tracking ID or contact +91 93215 29749.`,
      });
      return;
    }

    res.json({ found: true, source: 'local', record: sanitizePublicRecord(record) });
  });

  // Dispatch auth status
  app.get('/api/tracking/admin/status', (req: Request, res: Response) => {
    res.json({
      authMode: getAuthMode(),
      authenticated: verifyBearerToken(req.headers.authorization),
      storageMode: supabaseServer ? 'supabase' : 'local',
    });
  });

  // First-run staff password setup when STAFF_UPLOAD_PIN env var is not configured
  app.post('/api/tracking/admin/claim', (req: Request, res: Response) => {
    if (getAuthMode() !== 'unclaimed') {
      res.status(409).json({
        error: 'Dispatch password is already configured. Please sign in instead.',
      });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({
        error: 'Please choose a staff passcode between 6 and 100 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt).toString('hex');
    ensureDataDir();
    fs.writeFileSync(
      ADMIN_AUTH_FILE,
      JSON.stringify({ salt, hash, createdAt: new Date().toISOString() }, null, 2),
      { encoding: 'utf8', flag: 'wx' }
    );

    res.json({
      token: issueToken(),
      authMode: 'claimed',
    });
  });

  // Staff sign in
  app.post('/api/tracking/admin/login', (req: Request, res: Response) => {
    if (getAuthMode() === 'unclaimed') {
      res.status(400).json({ error: 'Set up your staff upload password first.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyPassword(password)) {
      res.status(401).json({ error: 'Invalid staff passcode.' });
      return;
    }

    res.json({
      token: issueToken(),
      authMode: getAuthMode(),
    });
  });

  // Staff list of all active tracking entries
  app.get('/api/tracking/admin/list', requireDispatchAuth, async (_req: Request, res: Response) => {
    if (supabaseServer) {
      try {
        const { data, error } = await supabaseServer
          .from('shipments')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(500);

        if (error) {
          res.status(502).json({
            error: `Supabase query failed: ${error.message}`,
          });
          return;
        }

        const list = (data || []).map((row) => supabaseRowToEntry(row as SupabaseShipmentRow));
        res.json({ records: list, total: list.length, storageMode: 'supabase' });
        return;
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Could not read shipments from Supabase.',
        });
        return;
      }
    }

    const store = readStore();
    const list = Object.values(store)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 500);
    res.json({ records: list, total: Object.keys(store).length, storageMode: 'local' });
  });

  // Staff CSV upload or single/batch upsert
  app.post('/api/tracking/admin/upload', requireDispatchAuth, async (req: Request, res: Response) => {
    let incoming: ShipmentTrackingEntry[] = [];
    let skippedRows = 0;
    let errors: string[] = [];

    if (typeof req.body?.csvText === 'string' && req.body.csvText.trim()) {
      const parsed = parseTrackingCsv(req.body.csvText);
      incoming = parsed.records;
      skippedRows = parsed.skippedRows;
      errors = parsed.errors;
    } else if (Array.isArray(req.body?.records)) {
      for (const rawItem of req.body.records.slice(0, 2000)) {
        const clean = sanitizeTrackingPayload(rawItem);
        if (clean) {
          incoming.push(clean);
        } else {
          skippedRows += 1;
        }
      }
    } else {
      res.status(400).json({ error: 'Provide either csvText or records array.' });
      return;
    }

    if (incoming.length === 0) {
      res.status(400).json({
        error: errors[0] || 'No valid shipment rows found in upload.',
        errors,
      });
      return;
    }

    if (supabaseServer) {
      try {
        const deduped = new Map<string, SupabaseShipmentRow>();
        for (const item of incoming) {
          const row = entryToSupabaseRow(item);
          deduped.set(row.awb, row);
        }
        const rows = Array.from(deduped.values());

        for (let i = 0; i < rows.length; i += 250) {
          const chunk = rows.slice(i, i + 250);
          const { error } = await supabaseServer
            .from('shipments')
            .upsert(chunk, { onConflict: 'awb' });
          if (error) {
            res.status(502).json({
              error: `Supabase upload failed: ${error.message}`,
            });
            return;
          }
        }

        const { count } = await supabaseServer
          .from('shipments')
          .select('awb', { count: 'exact', head: true });

        res.json({
          uploadedCount: rows.length,
          createdCount: rows.length,
          updatedCount: 0,
          skippedRows,
          errors,
          totalRecords: count ?? rows.length,
          storageMode: 'supabase',
        });
        return;
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Failed to save shipments to Supabase.',
        });
        return;
      }
    }

    const store = readStore();
    let createdCount = 0;
    let updatedCount = 0;

    for (const item of incoming) {
      const key = normalizeAwb(item.awb);
      if (store[key]) {
        updatedCount += 1;
      } else {
        createdCount += 1;
      }
      store[key] = item;
    }

    writeStore(store);

    res.json({
      uploadedCount: incoming.length,
      createdCount,
      updatedCount,
      skippedRows,
      errors,
      totalRecords: Object.keys(store).length,
      storageMode: 'local',
    });
  });

  // Delete an AWB entry
  app.delete('/api/tracking/admin/:awb', requireDispatchAuth, async (req: Request, res: Response) => {
    const awbParam = Array.isArray(req.params.awb) ? req.params.awb[0] : req.params.awb;
    const key = normalizeAwb(awbParam || '');
    if (!key) {
      res.status(400).json({ error: 'AWB key is required.' });
      return;
    }

    if (supabaseServer) {
      const { error } = await supabaseServer.from('shipments').delete().eq('awb', key);
      if (error) {
        res.status(502).json({ error: `Supabase delete failed: ${error.message}` });
        return;
      }
      const { count } = await supabaseServer
        .from('shipments')
        .select('awb', { count: 'exact', head: true });
      res.json({ deleted: key, totalRecords: count ?? 0, storageMode: 'supabase' });
      return;
    }

    const store = readStore();
    if (!store[key]) {
      res.status(404).json({ error: 'AWB record not found.' });
      return;
    }
    delete store[key];
    writeStore(store);
    res.json({ deleted: key, totalRecords: Object.keys(store).length, storageMode: 'local' });
  });

  // Public customer quote inquiry submission
  app.post('/api/inquiries', (req: Request, res: Response) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const validated = sanitizeInquiryInput(body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const nowIso = new Date().toISOString();
    const suffix = crypto.randomInt(100000, 999999);
    const referenceId = `MND-ENQ-${suffix}`;

    const entry: CustomerInquiry = {
      referenceId,
      ...validated.data,
      status: 'New',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const existing = readInquiriesStore();
    existing.unshift(entry);
    writeInquiriesStore(existing);

    res.status(201).json({
      success: true,
      referenceId: entry.referenceId,
      createdAt: entry.createdAt,
    });
  });

  // Staff inbox: list submitted customer quote inquiries
  app.get('/api/inquiries/admin/list', requireDispatchAuth, (_req: Request, res: Response) => {
    const items = readInquiriesStore();
    res.json({ inquiries: items, total: items.length });
  });

  // Staff inbox: update inquiry status (New / Quoted / Booked / Closed)
  app.patch('/api/inquiries/admin/:id', requireDispatchAuth, (req: Request, res: Response) => {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const refId = String(idParam || '').trim().toUpperCase();
    const nextStatus = String(req.body?.status || '').trim() as InquiryStatus;

    if (!INQUIRY_STATUS_OPTIONS.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid inquiry status.' });
      return;
    }

    const items = readInquiriesStore();
    const idx = items.findIndex((i) => i.referenceId.toUpperCase() === refId);
    if (idx === -1) {
      res.status(404).json({ error: 'Inquiry reference not found.' });
      return;
    }

    items[idx] = {
      ...items[idx],
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    writeInquiriesStore(items);
    res.json({ inquiry: items[idx] });
  });

  // Staff inbox: remove an inquiry record
  app.delete('/api/inquiries/admin/:id', requireDispatchAuth, (req: Request, res: Response) => {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const refId = String(idParam || '').trim().toUpperCase();
    const items = readInquiriesStore();
    const next = items.filter((i) => i.referenceId.toUpperCase() !== refId);
    if (next.length === items.length) {
      res.status(404).json({ error: 'Inquiry reference not found.' });
      return;
    }
    writeInquiriesStore(next);
    res.json({ deleted: refId, total: next.length });
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MANAD Logistic Services server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
