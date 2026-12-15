import crypto from 'crypto';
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
    res.json({ ok: true });
  });

  // Public customer lookup: exact Tracking ID / AWB match (including // multi-AWB aliases)
  app.get('/api/tracking', (req: Request, res: Response) => {
    const rawAwb = typeof req.query.awb === 'string' ? req.query.awb : '';
    const cleanAwb = normalizeAwb(rawAwb);
    if (!cleanAwb) {
      res.status(400).json({ found: false, message: 'Tracking ID / AWB is required.' });
      return;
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

    res.json({ found: true, record });
  });

  // Dispatch auth status
  app.get('/api/tracking/admin/status', (req: Request, res: Response) => {
    res.json({
      authMode: getAuthMode(),
      authenticated: verifyBearerToken(req.headers.authorization),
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
  app.get('/api/tracking/admin/list', requireDispatchAuth, (_req: Request, res: Response) => {
    const store = readStore();
    const list = Object.values(store)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 500);
    res.json({ records: list, total: Object.keys(store).length });
  });

  // Staff CSV upload or single/batch upsert
  app.post('/api/tracking/admin/upload', requireDispatchAuth, (req: Request, res: Response) => {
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
    });
  });

  // Delete an AWB entry
  app.delete('/api/tracking/admin/:awb', requireDispatchAuth, (req: Request, res: Response) => {
    const awbParam = Array.isArray(req.params.awb) ? req.params.awb[0] : req.params.awb;
    const key = normalizeAwb(awbParam || '');
    const store = readStore();
    if (!key || !store[key]) {
      res.status(404).json({ error: 'AWB record not found.' });
      return;
    }
    delete store[key];
    writeStore(store);
    res.json({ deleted: key, totalRecords: Object.keys(store).length });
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
