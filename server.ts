import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createDjangoAdminPreviewRouter } from './server/djangoAdminPreview.ts';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Ensure backend directory exists and open SQLite database
const dbPath = path.resolve('backend/db.sqlite3');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);

// Ensure core Django-compatible tables and auxiliary tables exist
db.exec(`
  CREATE TABLE IF NOT EXISTS forms_signup (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    full_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    is_phone_verified INTEGER DEFAULT 0,
    password TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    is_staff INTEGER DEFAULT 0,
    is_superuser INTEGER DEFAULT 0,
    admin_sections TEXT DEFAULT '[]',
    role TEXT DEFAULT 'user'
  );

  CREATE TABLE IF NOT EXISTS forms_otpcode (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    username TEXT DEFAULT '',
    phone TEXT NOT NULL,
    purpose TEXT NOT NULL,
    code TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    payload_json TEXT DEFAULT '',
    attempts INTEGER DEFAULT 0,
    is_verified INTEGER DEFAULT 0,
    consumed INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    verified_at TEXT
  );

  CREATE TABLE IF NOT EXISTS forms_mainregistration (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL,
    mosque_name TEXT NOT NULL,
    mosque_id INTEGER NOT NULL,
    mosque_Capacity INTEGER NOT NULL,
    mosque_postalcode TEXT NOT NULL,
    mosque_address TEXT NOT NULL,
    mosque_phone TEXT DEFAULT '',
    created_phone TEXT DEFAULT '',
    create_date TEXT
  );

  CREATE TABLE IF NOT EXISTS forms_personinfo (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL,
    servan_number INTEGER NOT NULL,
    fullname_servan TEXT NOT NULL,
    person_role TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS forms_buildinginformation (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL,
    total_land_area INTEGER NOT NULL,
    total_bulding_area INTEGER NOT NULL,
    user_type TEXT NOT NULL,
    structure_type TEXT NOT NULL,
    structure_age INTEGER NOT NULL,
    structure_meterage INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS forms_trusteesboard (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL,
    number_TrusteesBoard INTEGER NOT NULL,
    boss_fullname TEXT NOT NULL,
    boss_nationalcode TEXT NOT NULL,
    boss_phone TEXT NOT NULL,
    boss_birthday TEXT NOT NULL,
    secretary_fullname TEXT NOT NULL,
    secretary_nationalcode TEXT NOT NULL,
    secretary_phone TEXT NOT NULL,
    secretary_birthday TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS forms_question (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL,
    bimeHavades INTEGER DEFAULT 0,
    dakhelRahn INTEGER DEFAULT 0,
    dakhelVagozar INTEGER DEFAULT 0,
    kharejMalek INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS Insurance_coverage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    signup_id INTEGER NOT NULL,
    mosque_id INTEGER,
    vahanele_motori INTEGER DEFAULT 0,
    hazine_pezezhki INTEGER DEFAULT 0,
    jange_az_sanavi INTEGER DEFAULT 0,
    tabareh_66 INTEGER DEFAULT 0,
    masouliat_ashkhas_sevom INTEGER DEFAULT 0,
    tedad_diyat INTEGER DEFAULT 0,
    mamooriat_kharej INTEGER DEFAULT 0,
    masouliat_mojri INTEGER DEFAULT 0,
    gharamat_roozane INTEGER DEFAULT 0,
    hazine_kargoshay INTEGER DEFAULT 0,
    tabareh_66_person REAL DEFAULT 0,
    tabareh_66_total REAL DEFAULT 0,
    mamooriat_kharej_person REAL DEFAULT 0,
    mamooriat_kharej_total REAL DEFAULT 0,
    gharamat_roozane_person REAL DEFAULT 0,
    gharamat_roozane_total REAL DEFAULT 0,
    hazine_kargoshay_person REAL DEFAULT 0,
    hazine_kargoshay_total REAL DEFAULT 0,
    die_increase INTEGER DEFAULT 0,
    die_increase_option TEXT DEFAULT '2'
  );

  CREATE TABLE IF NOT EXISTS Insurance_insurance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    signup_id INTEGER NOT NULL,
    coverage_id INTEGER NOT NULL,
    tracking_code TEXT,
    premium_quote INTEGER,
    status TEXT DEFAULT 'pending_review',
    policy_image TEXT,
    policy_file_name TEXT,
    transaction_id TEXT,
    quote_received_at TEXT,
    payment_date TEXT,
    issued_at TEXT,
    valid_until TEXT,
    endorsement_requested INTEGER DEFAULT 0,
    endorsement_notes TEXT,
    created_at TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS Insurance_loginbanner (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    image TEXT NOT NULL,
    link TEXT DEFAULT '',
    "order" INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS Insurance_loginannouncement (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    "order" INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS payment_payment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    insurance_data_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    status TEXT DEFAULT 'pending',
    authority TEXT,
    ref_id TEXT,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS Insurance_document (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    insurance_id INTEGER,
    name TEXT,
    doc_type TEXT,
    file_size TEXT,
    data_url TEXT,
    status TEXT DEFAULT 'pending',
    rejection_reason TEXT,
    uploaded_at TEXT
  );

  CREATE TABLE IF NOT EXISTS Insurance_endorsementrequest (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    insurance_id INTEGER,
    requested_by_id INTEGER,
    endorsement_number TEXT,
    request_type TEXT,
    details TEXT,
    attached_document TEXT,
    status TEXT DEFAULT 'pending',
    admin_notes TEXT,
    premium_difference INTEGER DEFAULT 0,
    created_at TEXT,
    reviewed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS Insurance_notification (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    insurance_id INTEGER,
    title TEXT,
    message TEXT,
    notif_type TEXT,
    channel TEXT,
    sms_number TEXT,
    email_address TEXT,
    sender TEXT,
    is_read INTEGER DEFAULT 0,
    created_at TEXT
  );
`);

// Ensure auxiliary columns exist if DB was originally created by Django migrations
try {
  const userCols = db.prepare('PRAGMA table_info(forms_signup)').all().map((c: any) => c.name);
  if (!userCols.includes('is_staff')) {
    db.exec('ALTER TABLE forms_signup ADD COLUMN is_staff INTEGER DEFAULT 0');
  }
  if (!userCols.includes('is_superuser')) {
    db.exec('ALTER TABLE forms_signup ADD COLUMN is_superuser INTEGER DEFAULT 0');
  }
  if (!userCols.includes('admin_sections')) {
    db.exec("ALTER TABLE forms_signup ADD COLUMN admin_sections TEXT DEFAULT '[]'");
  }
  if (!userCols.includes('role')) {
    db.exec("ALTER TABLE forms_signup ADD COLUMN role TEXT DEFAULT 'user'");
  }
  if (!userCols.includes('full_name')) {
    db.exec("ALTER TABLE forms_signup ADD COLUMN full_name TEXT DEFAULT ''");
  }
  if (!userCols.includes('phone')) {
    db.exec("ALTER TABLE forms_signup ADD COLUMN phone TEXT DEFAULT ''");
  }
  if (!userCols.includes('is_phone_verified')) {
    db.exec('ALTER TABLE forms_signup ADD COLUMN is_phone_verified INTEGER DEFAULT 0');
  }
  // Ensure existing staff superusers created before is_superuser column retain superuser rights
  const superCnt = db.prepare('SELECT COUNT(*) AS cnt FROM forms_signup WHERE is_superuser = 1').get() as any;
  if (Number(superCnt?.cnt || 0) === 0) {
    db.exec('UPDATE forms_signup SET is_superuser = 1 WHERE is_staff = 1');
  }
} catch (e) {
  console.warn('Signup columns migration check:', e);
}

// Migrate existing forms_mainregistration table to remove UNIQUE NOT NULL from created_phone
try {
  const mainTableSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'forms_mainregistration'")
    .get() as any;
  if (mainTableSql?.sql && /created_phone\s+TEXT\s+UNIQUE/i.test(String(mainTableSql.sql))) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN TRANSACTION;
      CREATE TABLE forms_mainregistration_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        registration_id INTEGER NOT NULL,
        mosque_name TEXT NOT NULL,
        mosque_id INTEGER NOT NULL,
        mosque_Capacity INTEGER NOT NULL,
        mosque_postalcode TEXT NOT NULL,
        mosque_address TEXT NOT NULL,
        mosque_phone TEXT DEFAULT '',
        created_phone TEXT DEFAULT '',
        create_date TEXT
      );
      INSERT INTO forms_mainregistration_new
        (id, registration_id, mosque_name, mosque_id, mosque_Capacity, mosque_postalcode, mosque_address, mosque_phone, created_phone, create_date)
      SELECT id, registration_id, mosque_name, mosque_id, mosque_Capacity, mosque_postalcode, mosque_address, mosque_phone, COALESCE(created_phone, ''), create_date
      FROM forms_mainregistration;
      DROP TABLE forms_mainregistration;
      ALTER TABLE forms_mainregistration_new RENAME TO forms_mainregistration;
      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }
} catch (e) {
  console.warn('MainRegistration created_phone migration check:', e);
}

try {
  const insCols = db.prepare('PRAGMA table_info(Insurance_insurance)').all().map((c: any) => c.name);
  if (!insCols.includes('tracking_code')) {
    db.exec('ALTER TABLE Insurance_insurance ADD COLUMN tracking_code TEXT');
  }
  if (insCols.includes('policy_number')) {
    try {
      db.exec('ALTER TABLE Insurance_insurance DROP COLUMN policy_number');
    } catch (dropErr) {
      console.warn('Could not drop legacy policy_number column:', dropErr);
    }
  }
  if (!insCols.includes('endorsement_requested')) {
    db.exec('ALTER TABLE Insurance_insurance ADD COLUMN endorsement_requested INTEGER DEFAULT 0');
  }
  if (!insCols.includes('endorsement_notes')) {
    db.exec('ALTER TABLE Insurance_insurance ADD COLUMN endorsement_notes TEXT');
  }
  if (!insCols.includes('policy_file_name')) {
    db.exec('ALTER TABLE Insurance_insurance ADD COLUMN policy_file_name TEXT');
  }
} catch (e) {
  console.warn('Insurance columns migration check:', e);
}

// Seed 3 initial single-line login announcements if table is empty
try {
  const annCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM Insurance_loginannouncement')
    .get() as any;
  if (Number(annCountRow?.cnt || 0) === 0) {
    const insertAnn = db.prepare(
      `INSERT INTO Insurance_loginannouncement (text, "order", is_active, created_at)
       VALUES (?, ?, 1, datetime('now'))`
    );
    insertAnn.run(
      'ثبت‌نام و صدور آنلاین بیمه‌نامه جامع مساجد و اماکن متبرکه برای سال جاری آغاز شد.',
      1
    );
    insertAnn.run(
      'مساجد دارای بیمه‌نامه فعال می‌توانند درخواست الحاقیه خود را از بخش «بیمه‌های من» ثبت نمایند.',
      2
    );
    insertAnn.run(
      'پشتیبانی و پاسخگویی به نمایندگان محترم مساجد در روزهای کاری از ساعت ۸ تا ۱۶ فعال است.',
      3
    );
  }
} catch (e) {
  console.warn('Login announcements seed check:', e);
}

// Ephemeral per-process signing key (no hardcoded secret fallback)
const SESSION_SIGNING_KEY = crypto.randomBytes(32);
const SESSION_COOKIE_NAME = 'mosque_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function normalizeDigits(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
}

function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(12).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 16);
  const iterations = 100000;
  const derivedKey = crypto.pbkdf2Sync(plainPassword, salt, iterations, 32, 'sha256').toString('base64');
  return `pbkdf2_sha256$${iterations}$${salt}$${derivedKey}`;
}

function verifyPassword(plainPassword: string, storedHash: string): boolean {
  if (!plainPassword || !storedHash || !storedHash.startsWith('pbkdf2_sha256$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 4) return false;
  const iterations = parseInt(parts[1], 10);
  const salt = parts[2];
  const targetHash = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1000 || !salt || !targetHash) {
    return false;
  }
  try {
    const derived = crypto.pbkdf2Sync(plainPassword, salt, iterations, 32, 'sha256');
    const expected = Buffer.from(targetHash, 'base64');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function signSessionToken(uid: number, username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, username, exp: Date.now() + SESSION_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { uid: number; username: string } | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.uid !== 'number' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, username: String(parsed.username || '') };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function getAuthenticatedUser(req: express.Request): any | null {
  const authHeader = req.headers.authorization || '';
  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE_NAME] || '';
  }
  if (!token) return null;

  const claims = verifySessionToken(token);
  if (!claims) return null;

  const row = db.prepare('SELECT * FROM forms_signup WHERE id = ?').get(claims.uid) as any;
  return row || null;
}

function requireAuth(req: express.Request, res: express.Response): any | null {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'ابتدا وارد حساب کاربری خود شوید.' });
    return null;
  }
  return user;
}

function requireAdmin(req: express.Request, res: express.Response): any | null {
  const user = requireAuth(req, res);
  if (!user) return null;
  if (!user.is_staff && user.role !== 'auditor') {
    res.status(403).json({ error: 'دسترسی مدیریتی برای این حساب فعال نیست.' });
    return null;
  }
  return user;
}

function getOwnedMosque(mosqueIdRaw: unknown, userId: number): any | null {
  const mid = parseInt(normalizeDigits(mosqueIdRaw), 10);
  if (!Number.isFinite(mid) || mid <= 0) return null;
  return db
    .prepare('SELECT * FROM forms_mainregistration WHERE id = ? AND registration_id = ?')
    .get(mid, userId);
}

function generateUniqueTrackingCode(): string {
  const stmt = db.prepare('SELECT id FROM Insurance_insurance WHERE tracking_code = ? LIMIT 1');
  for (let i = 0; i < 30; i += 1) {
    const candidate = String(crypto.randomInt(1_000_000, 10_000_000));
    if (!stmt.get(candidate)) {
      return candidate;
    }
  }
  return String(crypto.randomInt(10_000_000, 100_000_000));
}

function sanitizeSafeUrl(raw: unknown): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^(\/|https?:\/\/)/i.test(val)) return val;
  return '';
}

// -------------------------------------------------------------
// Public Banners, CSRF & Authentication Endpoints
// -------------------------------------------------------------

app.get('/api/banners/', (_req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT id, title, image, link, "order"
         FROM Insurance_loginbanner
         WHERE is_active = 1
         ORDER BY "order" ASC, id DESC`
      )
      .all() as any[];

    const banners = rows
      .map((r) => ({
        id: Number(r.id),
        title: String(r.title || ''),
        image_url: sanitizeSafeUrl(r.image),
        link: sanitizeSafeUrl(r.link),
        order: Number(r.order || 0),
      }))
      .filter((b) => Boolean(b.image_url));

    res.json({ banners });
  } catch (err: any) {
    console.error('Fetch banners error:', err);
    res.status(500).json({ error: 'خطا در دریافت بنرها', banners: [] });
  }
});

app.get('/api/announcements/', (_req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT id, text, "order"
         FROM Insurance_loginannouncement
         WHERE is_active = 1
         ORDER BY "order" ASC, id DESC`
      )
      .all() as any[];

    const announcements = rows
      .map((r) => ({
        id: Number(r.id),
        text: String(r.text || '')
          .replace(/[\r\n]+/g, ' ')
          .trim(),
        order: Number(r.order || 0),
      }))
      .filter((a) => Boolean(a.text));

    res.json({ announcements });
  } catch (err: any) {
    console.error('Fetch announcements error:', err);
    res.status(500).json({ error: 'خطا در دریافت اطلاعیه‌ها', announcements: [] });
  }
});

app.get('/api/csrf/', (_req, res) => {
  res.json({ csrfToken: crypto.randomBytes(24).toString('hex') });
});

// Serve uploaded official insurance policy files safely (PDF / PNG / JPG / WEBP)
const POLICY_MEDIA_DIR = path.resolve('backend/media/insurance_policies');
fs.mkdirSync(POLICY_MEDIA_DIR, { recursive: true });

app.get('/media/insurance_policies/:filename', (req, res) => {
  const rawName = String(req.params.filename || '').trim();
  if (!/^[a-zA-Z0-9._-]{1,120}$/.test(rawName)) {
    return res.status(400).send('نام فایل نامعتبر است.');
  }
  const ext = path.extname(rawName).toLowerCase();
  const mimeByExt: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
  };
  const contentType = mimeByExt[ext];
  if (!contentType) {
    return res.status(403).send('نوع فایل مجاز نیست.');
  }
  const resolved = path.resolve(POLICY_MEDIA_DIR, rawName);
  if (!resolved.startsWith(POLICY_MEDIA_DIR + path.sep)) {
    return res.status(403).send('مسیر فایل نامعتبر است.');
  }
  if (!fs.existsSync(resolved)) {
    return res.status(404).send('فایل بیمه‌نامه یافت نشد.');
  }
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `inline; filename="${rawName}"`);
  return res.sendFile(resolved);
});

const OTP_TTL_SECONDS = 120;
const OTP_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_HOUR = 5;
const ALLOWED_OTP_HOSTS = new Set(['console.melipayamak.com']);

function normalizeIranMobile(raw: unknown): string {
  let digits = normalizeDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('98') && digits.length === 12) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

function isValidIranMobile(phone: string): boolean {
  return /^09\d{9}$/.test(phone);
}

function maskPhone(phone: string): string {
  const p = normalizeIranMobile(phone);
  return p.length === 11 ? `${p.slice(0, 4)}***${p.slice(7)}` : p;
}

function hashOtpSalted(phone: string, purpose: string, code: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const digest = crypto.createHmac('sha256', salt).update(`${phone}:${purpose}:${code}`).digest('hex');
  return `${salt}$${digest}`;
}

function verifyOtpSalted(phone: string, purpose: string, code: string, stored: string): boolean {
  const sep = stored.indexOf('$');
  if (sep <= 0) return false;
  const salt = stored.slice(0, sep);
  const expectedHex = stored.slice(sep + 1);
  const actualHex = crypto.createHmac('sha256', salt).update(`${phone}:${purpose}:${code}`).digest('hex');
  const a = Buffer.from(actualHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

async function sendOtpViaMelipayamak(
  phone: string
): Promise<{ code?: string; error?: string; status: number }> {
  const rawUrl = (process.env.MELIPAYAMAK_OTP_URL || '').trim();
  if (!rawUrl) {
    return {
      error: 'سرویس پیامک OTP روی سرور پیکربندی نشده است (متغیر MELIPAYAMAK_OTP_URL).',
      status: 503,
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { error: 'آدرس سرویس پیامک OTP نامعتبر است.', status: 500 };
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_OTP_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { error: 'آدرس سرویس پیامک OTP مجاز نیست.', status: 500 };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const resp = await fetch(parsed.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ to: phone }),
      signal: controller.signal,
    });
    const body = (await resp.json().catch(() => ({}))) as any;
    if (!resp.ok) {
      const msg = String(body?.status || body?.message || '').trim();
      return { error: msg || 'ارسال پیامک کد تأیید ناموفق بود.', status: 502 };
    }
    const codeDigits = normalizeDigits(body?.code || '').replace(/\D/g, '');
    if (!codeDigits) {
      const msg = String(body?.status || '').trim();
      return { error: msg || 'پاسخ معتبری از سرویس پیامک دریافت نشد.', status: 502 };
    }
    return { code: codeDigits, status: 200 };
  } catch {
    return {
      error: 'خطا در ارتباط با سرویس پیامک ملی‌پیامک. لطفاً کمی بعد دوباره تلاش کنید.',
      status: 502,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function issueOtpChallenge(params: {
  phone: string;
  purpose: 'signup' | 'login' | 'reset_password';
  userId?: number | null;
  username?: string;
  payload?: Record<string, unknown>;
}): Promise<{ ok: boolean; error?: string; status: number }> {
  const phone = normalizeIranMobile(params.phone);
  if (!isValidIranMobile(phone)) {
    return { ok: false, error: 'شماره تلفن همراه باید ۱۱ رقم و با ۰۹ شروع شود.', status: 400 };
  }

  const nowMs = Date.now();
  const latest = db
    .prepare(
      'SELECT created_at FROM forms_otpcode WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1'
    )
    .get(phone, params.purpose) as any;

  if (latest?.created_at) {
    const elapsedSec = (nowMs - Date.parse(String(latest.created_at))) / 1000;
    if (Number.isFinite(elapsedSec) && elapsedSec < OTP_COOLDOWN_SECONDS) {
      const wait = Math.max(1, Math.ceil(OTP_COOLDOWN_SECONDS - elapsedSec));
      return {
        ok: false,
        error: `لطفاً ${wait} ثانیه صبر کنید و دوباره درخواست کد دهید.`,
        status: 429,
      };
    }
  }

  const oneHourAgoIso = new Date(nowMs - 3600 * 1000).toISOString();
  const recentCntRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM forms_otpcode WHERE phone = ? AND created_at >= ?')
    .get(phone, oneHourAgoIso) as any;
  if (Number(recentCntRow?.cnt || 0) >= OTP_MAX_PER_HOUR) {
    return {
      ok: false,
      error: 'تعداد درخواست‌های کد تأیید بیش از حد مجاز است. لطفاً یک ساعت دیگر تلاش کنید.',
      status: 429,
    };
  }

  const sms = await sendOtpViaMelipayamak(phone);
  if (!sms.code) {
    return { ok: false, error: sms.error || 'ارسال پیامک ناموفق بود.', status: sms.status };
  }

  // Invalidate previous unconsumed codes for same phone and purpose
  db.prepare(
    'UPDATE forms_otpcode SET consumed = 1 WHERE phone = ? AND purpose = ? AND consumed = 0'
  ).run(phone, params.purpose);

  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + OTP_TTL_SECONDS * 1000).toISOString();
  const codeHash = hashOtpSalted(phone, params.purpose, sms.code);
  db.prepare(
    `INSERT INTO forms_otpcode
      (user_id, username, phone, purpose, code, code_hash, payload_json, attempts, is_verified, consumed, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)`
  ).run(
    params.userId ?? null,
    params.username || '',
    phone,
    params.purpose,
    sms.code,
    codeHash,
    params.payload ? JSON.stringify(params.payload) : '',
    createdAt,
    expiresAt
  );

  return { ok: true, status: 200 };
}

function verifyOtpChallenge(
  phoneRaw: unknown,
  purpose: 'signup' | 'login' | 'reset_password',
  submittedCodeRaw: unknown
): { ok: boolean; row?: any; error?: string; status: number } {
  const phone = normalizeIranMobile(phoneRaw);
  const codeDigits = normalizeDigits(submittedCodeRaw).replace(/\D/g, '');
  if (!isValidIranMobile(phone) || !codeDigits) {
    return { ok: false, error: 'شماره موبایل یا کد تأیید نامعتبر است.', status: 400 };
  }

  const otpRow = db
    .prepare(
      'SELECT * FROM forms_otpcode WHERE phone = ? AND purpose = ? AND consumed = 0 ORDER BY id DESC LIMIT 1'
    )
    .get(phone, purpose) as any;

  if (!otpRow) {
    return {
      ok: false,
      error: 'کد تأیید فعالی برای این شماره یافت نشد. لطفاً دوباره کد دریافت کنید.',
      status: 400,
    };
  }

  const nowMs = Date.now();
  if (nowMs > Date.parse(String(otpRow.expires_at))) {
    db.prepare('UPDATE forms_otpcode SET consumed = 1 WHERE id = ?').run(otpRow.id);
    return {
      ok: false,
      error: 'مدت اعتبار کد تأیید به پایان رسیده است. لطفاً کد جدید دریافت کنید.',
      status: 400,
    };
  }

  const attempts = Number(otpRow.attempts || 0);
  if (attempts >= OTP_MAX_ATTEMPTS) {
    db.prepare('UPDATE forms_otpcode SET consumed = 1 WHERE id = ?').run(otpRow.id);
    return {
      ok: false,
      error: 'تعداد تلاش‌های ناموفق بیش از حد مجاز بود. لطفاً کد جدید دریافت کنید.',
      status: 429,
    };
  }

  if (!verifyOtpSalted(phone, purpose, codeDigits, String(otpRow.code_hash || ''))) {
    const nextAttempts = attempts + 1;
    const lockNow = nextAttempts >= OTP_MAX_ATTEMPTS ? 1 : 0;
    db.prepare('UPDATE forms_otpcode SET attempts = ?, consumed = ? WHERE id = ?').run(
      nextAttempts,
      lockNow,
      otpRow.id
    );
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
    if (remaining === 0) {
      return {
        ok: false,
        error: 'کد تأیید بیش از حد اشتباه وارد شد. لطفاً کد جدید دریافت کنید.',
        status: 429,
      };
    }
    return {
      ok: false,
      error: `کد تأیید وارد شده اشتباه است (${remaining} تلاش باقی‌مانده).`,
      status: 400,
    };
  }

  db.prepare(
    'UPDATE forms_otpcode SET is_verified = 1, consumed = 1, verified_at = ? WHERE id = ?'
  ).run(new Date(nowMs).toISOString(), otpRow.id);

  return { ok: true, row: otpRow, status: 200 };
}

function serializePortalUser(row: any, fallbackPhone = '') {
  return {
    id: String(row.id),
    username: row.username,
    fullName: row.full_name || row.username,
    phone: row.phone || fallbackPhone || '',
    isPhoneVerified: Boolean(Number(row.is_phone_verified || 0)),
    email: row.email,
    role: row.is_staff || row.role === 'auditor' ? 'auditor' : 'user',
  };
}

// Step 1 of Signup: validate all 4 required fields and send OTP via Melipayamak
app.post('/account/signin/', async (req, res) => {
  try {
    const fullName = String(req.body?.fullName || req.body?.full_name || '').trim();
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    const phone = normalizeIranMobile(req.body?.phone || '');
    const email = String(req.body?.email || '').trim() || `${username}@mosque.ir`;

    if (!fullName) {
      return res.status(400).json({ error: 'نام و نام خانوادگی نماینده مسجد الزامی است.' });
    }
    if (!username) {
      return res.status(400).json({ error: 'نام کاربری الزامی است.' });
    }
    if (username.length > 20) {
      return res.status(400).json({ error: 'نام کاربری نباید بیشتر از ۲۰ کاراکتر باشد.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'رمز عبور الزامی است و باید حداقل ۶ کاراکتر باشد.' });
    }
    if (!isValidIranMobile(phone)) {
      return res.status(400).json({ error: 'شماره تلفن همراه الزامی است و باید ۱۱ رقم و با ۰۹ شروع شود.' });
    }

    const existingUser = db
      .prepare('SELECT id FROM forms_signup WHERE username = ? OR email = ?')
      .get(username, email);
    if (existingUser) {
      return res.status(400).json({ error: 'این نام کاربری یا ایمیل قبلاً در سامانه ثبت شده است.' });
    }
    const existingPhone = db
      .prepare("SELECT id FROM forms_signup WHERE phone = ? AND phone != ''")
      .get(phone);
    if (existingPhone) {
      return res.status(400).json({ error: 'این شماره تلفن همراه قبلاً در سامانه ثبت شده است.' });
    }

    const hashedPassword = hashPassword(password);
    const issued = await issueOtpChallenge({
      phone,
      purpose: 'signup',
      userId: null,
      username,
      payload: { full_name: fullName, username, password_hash: hashedPassword, phone, email },
    });
    if (!issued.ok) {
      return res.status(issued.status).json({ error: issued.error });
    }

    return res.json({
      success: true,
      requiresOtp: true,
      phone,
      maskedPhone: maskPhone(phone),
      expiresIn: OTP_TTL_SECONDS,
      resendAfter: OTP_COOLDOWN_SECONDS,
      csrfToken: crypto.randomBytes(24).toString('hex'),
      message: 'کد تأیید پیامکی به شماره تلفن همراه شما ارسال شد.',
    });
  } catch (err: any) {
    console.error('Signin OTP error:', err);
    return res.status(500).json({ error: err.message || 'خطا در ثبت‌نام' });
  }
});

// Step 2 of Signup: verify OTP and create user account
app.post('/account/verify-signup-otp/', (req, res) => {
  try {
    const phone = normalizeIranMobile(req.body?.phone || '');
    const code = String(req.body?.code || '').trim();

    const verified = verifyOtpChallenge(phone, 'signup', code);
    if (!verified.ok || !verified.row) {
      return res.status(verified.status).json({ error: verified.error });
    }

    let pending: any = {};
    try {
      pending = JSON.parse(String(verified.row.payload_json || '{}'));
    } catch {
      pending = {};
    }

    const username = String(pending.username || '').trim();
    const passwordHash = String(pending.password_hash || '').trim();
    const fullName = String(pending.full_name || '').trim();
    const email = String(pending.email || `${username}@mosque.ir`).trim();

    if (!username || !passwordHash) {
      return res.status(400).json({ error: 'اطلاعات ثبت‌نام منقضی شده است. لطفاً دوباره ثبت‌نام کنید.' });
    }

    const dup = db
      .prepare("SELECT id FROM forms_signup WHERE username = ? OR email = ? OR (phone = ? AND phone != '')")
      .get(username, email, phone);
    if (dup) {
      return res.status(400).json({ error: 'این نام کاربری یا شماره تلفن همراه قبلاً ثبت شده است.' });
    }

    const info = db
      .prepare(
        'INSERT INTO forms_signup (username, full_name, phone, is_phone_verified, password, email, is_staff, role) VALUES (?, ?, ?, 1, ?, ?, 0, ?)'
      )
      .run(username, fullName, phone, passwordHash, email, 'user');
    const newId = Number(info.lastInsertRowid);

    db.prepare('UPDATE forms_otpcode SET user_id = ?, username = ? WHERE id = ?').run(
      newId,
      username,
      verified.row.id
    );

    const token = signSessionToken(newId, username);
    setSessionCookie(req, res, token);

    const createdRow = db.prepare('SELECT * FROM forms_signup WHERE id = ?').get(newId) as any;
    return res.json({
      success: true,
      user: serializePortalUser(createdRow),
      token,
      csrfToken: crypto.randomBytes(24).toString('hex'),
      message: 'شماره موبایل تأیید شد و ثبت‌نام با موفقیت انجام گردید.',
    });
  } catch (err: any) {
    console.error('Verify signup OTP error:', err);
    return res.status(500).json({ error: err.message || 'خطا در تأیید کد' });
  }
});

// Send OTP for login or password reset
app.post('/account/otp/send/', async (req, res) => {
  try {
    const phone = normalizeIranMobile(req.body?.phone || '');
    const purpose = String(req.body?.purpose || '').trim();
    if (purpose !== 'login' && purpose !== 'reset_password') {
      return res.status(400).json({ error: 'نوع درخواست کد تأیید نامعتبر است.' });
    }
    if (!isValidIranMobile(phone)) {
      return res.status(400).json({ error: 'شماره تلفن همراه باید ۱۱ رقم و با ۰۹ شروع شود.' });
    }

    const userRow = db
      .prepare("SELECT id, username FROM forms_signup WHERE phone = ? AND phone != '' LIMIT 1")
      .get(phone) as any;
    if (!userRow) {
      return res.status(404).json({ error: 'حساب کاربری با این شماره تلفن همراه یافت نشد.' });
    }

    const issued = await issueOtpChallenge({
      phone,
      purpose,
      userId: Number(userRow.id),
      username: String(userRow.username),
    });
    if (!issued.ok) {
      return res.status(issued.status).json({ error: issued.error });
    }

    return res.json({
      success: true,
      phone,
      maskedPhone: maskPhone(phone),
      expiresIn: OTP_TTL_SECONDS,
      resendAfter: OTP_COOLDOWN_SECONDS,
      message: 'کد تأیید پیامکی با موفقیت ارسال شد.',
    });
  } catch (err: any) {
    console.error('Send OTP error:', err);
    return res.status(500).json({ error: err.message || 'خطا در ارسال کد تأیید' });
  }
});

// Verify OTP and log in
app.post('/account/otp/login/', (req, res) => {
  try {
    const phone = normalizeIranMobile(req.body?.phone || '');
    const code = String(req.body?.code || '').trim();

    const verified = verifyOtpChallenge(phone, 'login', code);
    if (!verified.ok || !verified.row) {
      return res.status(verified.status).json({ error: verified.error });
    }

    const userRow = db
      .prepare("SELECT * FROM forms_signup WHERE phone = ? AND phone != '' LIMIT 1")
      .get(phone) as any;
    if (!userRow) {
      return res.status(404).json({ error: 'حساب کاربری با این شماره یافت نشد.' });
    }

    db.prepare('UPDATE forms_signup SET is_phone_verified = 1 WHERE id = ?').run(userRow.id);
    db.prepare('UPDATE forms_otpcode SET user_id = ?, username = ? WHERE id = ?').run(
      userRow.id,
      userRow.username,
      verified.row.id
    );

    const token = signSessionToken(Number(userRow.id), userRow.username);
    setSessionCookie(req, res, token);

    const firstMosque = db
      .prepare('SELECT created_phone FROM forms_mainregistration WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
      .get(userRow.id) as any;

    return res.json({
      success: true,
      user: serializePortalUser({ ...userRow, is_phone_verified: 1 }, firstMosque?.created_phone || ''),
      token,
      csrfToken: crypto.randomBytes(24).toString('hex'),
      message: 'ورود با رمز یکبار مصرف موفقیت‌آمیز بود.',
    });
  } catch (err: any) {
    console.error('OTP login error:', err);
    return res.status(500).json({ error: err.message || 'خطا در ورود با کد یکبار مصرف' });
  }
});

// Confirm password reset using OTP
app.post('/account/password-reset/confirm/', (req, res) => {
  try {
    const phone = normalizeIranMobile(req.body?.phone || '');
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || req.body?.new_password || '').trim();
    const confirmPassword = String(req.body?.confirmPassword || req.body?.confirm_password || '').trim();

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'رمز عبور جدید و تکرار آن مطابقت ندارند.' });
    }

    const verified = verifyOtpChallenge(phone, 'reset_password', code);
    if (!verified.ok || !verified.row) {
      return res.status(verified.status).json({ error: verified.error });
    }

    const userRow = db
      .prepare("SELECT * FROM forms_signup WHERE phone = ? AND phone != '' LIMIT 1")
      .get(phone) as any;
    if (!userRow) {
      return res.status(404).json({ error: 'حساب کاربری با این شماره یافت نشد.' });
    }

    db.prepare('UPDATE forms_signup SET password = ?, is_phone_verified = 1 WHERE id = ?').run(
      hashPassword(newPassword),
      userRow.id
    );
    db.prepare('UPDATE forms_otpcode SET user_id = ?, username = ? WHERE id = ?').run(
      userRow.id,
      userRow.username,
      verified.row.id
    );

    return res.json({
      success: true,
      message: 'رمز عبور جدید با موفقیت ثبت شد. اکنون می‌توانید وارد شوید.',
    });
  } catch (err: any) {
    console.error('Password reset error:', err);
    return res.status(500).json({ error: err.message || 'خطا در بازیابی رمز عبور' });
  }
});

app.post('/account/login/', (req, res) => {
  try {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    if (!username || !password) {
      return res.status(400).json({ error: 'نام کاربری و کلمه عبور الزامی است.' });
    }

    const row = db.prepare('SELECT * FROM forms_signup WHERE username = ?').get(username) as any;
    if (!row) {
      return res.status(404).json({ error: 'کاربری با این مشخصات یافت نشد. لطفاً ابتدا ثبت‌نام کنید.' });
    }

    if (!verifyPassword(password, row.password)) {
      return res.status(401).json({ error: 'رمز عبور وارد شده اشتباه است.' });
    }

    const token = signSessionToken(Number(row.id), row.username);
    setSessionCookie(req, res, token);

    const firstMosque = db
      .prepare('SELECT created_phone FROM forms_mainregistration WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
      .get(row.id) as any;

    res.json({
      success: true,
      user: serializePortalUser(row, firstMosque?.created_phone || ''),
      token,
      csrfToken: crypto.randomBytes(24).toString('hex'),
      message: 'ورود موفقیت‌آمیز بود',
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message || 'خطا در ورود' });
  }
});

app.post('/account/logout/', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ success: true, message: 'با موفقیت خارج شدید' });
});

// -------------------------------------------------------------
// User Data Fetch (Authenticated & Isolated per user account)
// -------------------------------------------------------------

app.get('/api/user-data/', (req, res) => {
  const userRow = requireAuth(req, res);
  if (!userRow) return;

  try {
    const signupId = Number(userRow.id);
    const mosquesRows = db
      .prepare('SELECT * FROM forms_mainregistration WHERE registration_id = ? ORDER BY id DESC')
      .all(signupId) as any[];

    const mosques = mosquesRows.map((m) => ({
      id: String(m.id),
      mosque_name: m.mosque_name,
      mosque_id: String(m.mosque_id),
      mosque_Capacity: Number(m.mosque_Capacity || 0),
      mosque_postalcode: m.mosque_postalcode || '',
      mosque_address: m.mosque_address || '',
      mosque_phone: m.mosque_phone || '',
      created_phone: m.created_phone || '',
      province: 'تهران',
      city: 'تهران',
      create_date: m.create_date || '',
    }));

    const personsMap: Record<string, any[]> = {};
    const buildingsMap: Record<string, any> = {};
    const trusteesMap: Record<string, any> = {};
    const questionnairesMap: Record<string, any> = {};
    const coveragesMap: Record<string, any> = {};

    for (const m of mosquesRows) {
      const mid = String(m.id);

      const pRows = db
        .prepare('SELECT * FROM forms_personinfo WHERE registration_id = ? ORDER BY id ASC')
        .all(m.id) as any[];
      personsMap[mid] = pRows.map((p) => ({
        id: String(p.id),
        servan_number: p.servan_number || 1,
        fullname_servan: p.fullname_servan || '',
        person_role: p.person_role || 'خادم ثابت',
      }));

      const bRow = db
        .prepare('SELECT * FROM forms_buildinginformation WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
        .get(m.id) as any;
      if (bRow) {
        buildingsMap[mid] = {
          total_land_area: bRow.total_land_area || 0,
          total_bulding_area: bRow.total_bulding_area || 0,
          user_type: bRow.user_type || 'مذهبی و عبادی',
          structure_type: bRow.structure_type || 'اسکلت بتنی',
          structure_age: bRow.structure_age || 0,
          structure_meterage: bRow.structure_meterage || bRow.total_bulding_area || 0,
        };
      }

      const tRow = db
        .prepare('SELECT * FROM forms_trusteesboard WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
        .get(m.id) as any;
      if (tRow) {
        trusteesMap[mid] = {
          number_TrusteesBoard: tRow.number_TrusteesBoard || 5,
          boss_fullname: tRow.boss_fullname || '',
          boss_nationalcode: tRow.boss_nationalcode || '',
          boss_phone: tRow.boss_phone || '',
          boss_birthday: tRow.boss_birthday || '',
          secretary_fullname: tRow.secretary_fullname || '',
          secretary_nationalcode: tRow.secretary_nationalcode || '',
          secretary_phone: tRow.secretary_phone || '',
          secretary_birthday: tRow.secretary_birthday || '',
        };
      }

      const qRow = db
        .prepare('SELECT * FROM forms_question WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
        .get(m.id) as any;
      if (qRow) {
        questionnairesMap[mid] = {
          bimeHavades: Boolean(qRow.bimeHavades),
          dakhelRahn: Boolean(qRow.dakhelRahn),
          dakhelVagozar: Boolean(qRow.dakhelVagozar),
          kharejMalek: Boolean(qRow.kharejMalek),
          fireExtinguishers: true,
          emergencyExit: true,
        };
      }

      const covRow = db
        .prepare('SELECT * FROM Insurance_coverage WHERE signup_id = ? AND mosque_id = ? ORDER BY id DESC LIMIT 1')
        .get(signupId, m.id) as any;
      if (covRow) {
        coveragesMap[mid] = {
          vahanele_motori: Boolean(covRow.vahanele_motori),
          hazine_pezezhki: Boolean(covRow.hazine_pezezhki),
          jange_az_sanavi: Boolean(covRow.jange_az_sanavi),
          masouliat_ashkhas_sevom: Boolean(covRow.masouliat_ashkhas_sevom),
          tedad_diyat: Boolean(covRow.tedad_diyat),
          masouliat_mojri: Boolean(covRow.masouliat_mojri),
          tabareh_66: Boolean(covRow.tabareh_66),
          tabareh_66_person: Number(covRow.tabareh_66_person || 0),
          tabareh_66_total: Number(covRow.tabareh_66_total || 0),
          mamooriat_kharej: Boolean(covRow.mamooriat_kharej),
          mamooriat_kharej_person: Number(covRow.mamooriat_kharej_person || 0),
          mamooriat_kharej_total: Number(covRow.mamooriat_kharej_total || 0),
          gharamat_roozane: Boolean(covRow.gharamat_roozane),
          gharamat_roozane_person: Number(covRow.gharamat_roozane_person || 0),
          gharamat_roozane_total: Number(covRow.gharamat_roozane_total || 0),
          hazine_kargoshay: Boolean(covRow.hazine_kargoshay),
          hazine_kargoshay_person: Number(covRow.hazine_kargoshay_person || 0),
          hazine_kargoshay_total: Number(covRow.hazine_kargoshay_total || 0),
          die_increase: Boolean(covRow.die_increase),
          die_increase_option: covRow.die_increase_option || '2',
        };
      }
    }

    const insurancesRows = db
      .prepare(
        `SELECT ins.*, cov.mosque_id as cov_mosque_id
         FROM Insurance_insurance ins
         LEFT JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
         WHERE ins.signup_id = ?
         ORDER BY ins.id DESC`
      )
      .all(signupId) as any[];

    res.json({
      user: {
        id: String(userRow.id),
        username: userRow.username,
        email: userRow.email,
        phone: userRow.phone || mosquesRows[0]?.created_phone || '',
        fullName: userRow.full_name || userRow.username,
        isPhoneVerified: Boolean(Number(userRow.is_phone_verified || 0)),
        role: userRow.is_staff || userRow.role === 'auditor' ? 'auditor' : 'user',
      },
      mosques,
      persons: personsMap,
      buildings: buildingsMap,
      trustees: trusteesMap,
      questionnaires: questionnairesMap,
      coverages: coveragesMap,
      rawInsurances: insurancesRows,
    });
  } catch (err: any) {
    console.error('Fetch user data error:', err);
    res.status(500).json({ error: err.message || 'خطا در بارگذاری اطلاعات کاربر' });
  }
});

// -------------------------------------------------------------
// Mosque & Form Persistence Endpoints (Authenticated + Ownership)
// -------------------------------------------------------------

app.post('/account/mainform/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const uid = Number(user.id);
    const {
      mosqueId,
      mosque_name,
      mosque_id,
      mosque_Capacity,
      mosque_postalcode,
      mosque_address,
      mosque_phone,
      created_phone,
    } = req.body || {};

    const cleanName = String(mosque_name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ error: 'نام مسجد الزامی است.' });
    }

    const codeNum = parseInt(normalizeDigits(mosque_id), 10) || Math.floor(100000 + Math.random() * 900000);
    const capacityNum = Math.max(10, parseInt(normalizeDigits(mosque_Capacity), 10) || 100);
    const postal = normalizeDigits(mosque_postalcode).replace(/\D/g, '').slice(0, 11).padEnd(10, '0');
    const phoneFixed = normalizeDigits(mosque_phone).replace(/\D/g, '').slice(0, 11);
    const mobile = normalizeDigits(created_phone).replace(/\D/g, '').slice(0, 11);
    if (mobile.length > 0 && mobile.length < 11) {
      return res.status(400).json({ error: 'در صورت وارد کردن شماره تلفن همراه نماینده، باید ۱۱ رقمی باشد.' });
    }

    let targetId = mosqueId ? parseInt(normalizeDigits(mosqueId), 10) : null;
    if (targetId && Number.isFinite(targetId)) {
      const owned = getOwnedMosque(targetId, uid);
      if (!owned) {
        return res.status(404).json({ error: 'مسجد مورد نظر یافت نشد.' });
      }
      db.prepare(
        `UPDATE forms_mainregistration
         SET mosque_name = ?, mosque_id = ?, mosque_Capacity = ?, mosque_postalcode = ?, mosque_address = ?, mosque_phone = ?, created_phone = ?
         WHERE id = ? AND registration_id = ?`
      ).run(cleanName, codeNum, capacityNum, postal, String(mosque_address || '').trim(), phoneFixed, mobile, targetId, uid);
    } else {
      const result = db
        .prepare(
          `INSERT INTO forms_mainregistration
           (registration_id, mosque_name, mosque_id, mosque_Capacity, mosque_postalcode, mosque_address, mosque_phone, created_phone, create_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        )
        .run(uid, cleanName, codeNum, capacityNum, postal, String(mosque_address || '').trim(), phoneFixed, mobile);
      targetId = Number(result.lastInsertRowid);
    }

    res.json({
      success: true,
      mosqueId: String(targetId),
      mosque_id: String(codeNum),
      message: 'اطلاعات مسجد با موفقیت در پایگاه داده ذخیره شد.',
    });
  } catch (err: any) {
    if (String(err?.message || '').includes('UNIQUE')) {
      return res.status(400).json({ error: 'این شماره تلفن همراه قبلاً برای مسجد دیگری ثبت شده است.' });
    }
    console.error('Save mainform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره اطلاعات مسجد' });
  }
});

app.post('/account/personform/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const owned = getOwnedMosque(req.body?.mosqueId, Number(user.id));
    if (!owned) {
      return res.status(400).json({ error: 'ابتدا اطلاعات مسجد را وارد نمایید.' });
    }

    const mid = Number(owned.id);
    const persons = Array.isArray(req.body?.persons) ? req.body.persons : [];

    db.prepare('DELETE FROM forms_personinfo WHERE registration_id = ?').run(mid);
    const insertStmt = db.prepare(
      'INSERT INTO forms_personinfo (registration_id, servan_number, fullname_servan, person_role) VALUES (?, ?, ?, ?)'
    );

    persons.forEach((p: any, idx: number) => {
      const fullname = String(p?.fullname_servan || '').trim();
      if (!fullname) return;
      insertStmt.run(
        mid,
        Math.max(1, parseInt(normalizeDigits(p?.servan_number), 10) || idx + 1),
        fullname,
        String(p?.person_role || 'خادم').trim()
      );
    });

    res.json({ success: true, message: 'اطلاعات خادمین مسجد ذخیره شد.' });
  } catch (err: any) {
    console.error('Save personform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره اطلاعات خادمین' });
  }
});

app.post('/account/buildform/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const owned = getOwnedMosque(req.body?.mosqueId, Number(user.id));
    if (!owned) {
      return res.status(400).json({ error: 'ابتدا اطلاعات مسجد را وارد نمایید.' });
    }

    const mid = Number(owned.id);
    const totalLand = Math.max(50, Math.min(10000, parseInt(normalizeDigits(req.body?.total_land_area), 10) || 500));
    const totalBuilding = Math.max(50, Math.min(10000, parseInt(normalizeDigits(req.body?.total_bulding_area), 10) || 400));
    const meterage = Math.max(40, Math.min(10000, parseInt(normalizeDigits(req.body?.structure_meterage), 10) || totalBuilding));
    const age = Math.max(0, Math.min(60, parseInt(normalizeDigits(req.body?.structure_age), 10) || 10));
    const userType = String(req.body?.user_type || 'مذهبی و عبادی').trim();
    const structureType = String(req.body?.structure_type || 'اسکلت بتنی').trim();

    const existing = db.prepare('SELECT id FROM forms_buildinginformation WHERE registration_id = ?').get(mid);
    if (existing) {
      db.prepare(
        `UPDATE forms_buildinginformation
         SET total_land_area = ?, total_bulding_area = ?, user_type = ?, structure_type = ?, structure_age = ?, structure_meterage = ?
         WHERE registration_id = ?`
      ).run(totalLand, totalBuilding, userType, structureType, age, meterage, mid);
    } else {
      db.prepare(
        `INSERT INTO forms_buildinginformation
         (registration_id, total_land_area, total_bulding_area, user_type, structure_type, structure_age, structure_meterage)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(mid, totalLand, totalBuilding, userType, structureType, age, meterage);
    }

    res.json({ success: true, message: 'اطلاعات ساختمان ذخیره شد.' });
  } catch (err: any) {
    console.error('Save buildform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره اطلاعات ساختمان' });
  }
});

app.post('/account/boardform/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const owned = getOwnedMosque(req.body?.mosqueId, Number(user.id));
    if (!owned) {
      return res.status(400).json({ error: 'ابتدا اطلاعات مسجد را وارد نمایید.' });
    }

    const mid = Number(owned.id);
    const numMembers = Math.max(1, Math.min(15, parseInt(normalizeDigits(req.body?.number_TrusteesBoard), 10) || 5));
    const bossName = String(req.body?.boss_fullname || '').trim();
    const bossNational = normalizeDigits(req.body?.boss_nationalcode).replace(/\D/g, '').slice(0, 10);
    const bossPhone = normalizeDigits(req.body?.boss_phone).replace(/\D/g, '').slice(0, 11);
    const bossBirthday = normalizeDigits(req.body?.boss_birthday) || '1970-01-01';
    const secName = String(req.body?.secretary_fullname || '').trim();
    const secNational = normalizeDigits(req.body?.secretary_nationalcode).replace(/\D/g, '').slice(0, 10);
    const secPhone = normalizeDigits(req.body?.secretary_phone).replace(/\D/g, '').slice(0, 11);
    const secBirthday = normalizeDigits(req.body?.secretary_birthday) || '1970-01-01';

    const existing = db.prepare('SELECT id FROM forms_trusteesboard WHERE registration_id = ?').get(mid);
    if (existing) {
      db.prepare(
        `UPDATE forms_trusteesboard
         SET number_TrusteesBoard = ?, boss_fullname = ?, boss_nationalcode = ?, boss_phone = ?, boss_birthday = ?,
             secretary_fullname = ?, secretary_nationalcode = ?, secretary_phone = ?, secretary_birthday = ?
         WHERE registration_id = ?`
      ).run(numMembers, bossName, bossNational, bossPhone, bossBirthday, secName, secNational, secPhone, secBirthday, mid);
    } else {
      db.prepare(
        `INSERT INTO forms_trusteesboard
         (registration_id, number_TrusteesBoard, boss_fullname, boss_nationalcode, boss_phone, boss_birthday,
          secretary_fullname, secretary_nationalcode, secretary_phone, secretary_birthday)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(mid, numMembers, bossName, bossNational, bossPhone, bossBirthday, secName, secNational, secPhone, secBirthday);
    }

    res.json({ success: true, message: 'اطلاعات هیأت امنا ذخیره شد.' });
  } catch (err: any) {
    console.error('Save boardform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره هیأت امنا' });
  }
});

app.post('/account/questionform/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const owned = getOwnedMosque(req.body?.mosqueId, Number(user.id));
    if (!owned) {
      return res.status(400).json({ error: 'ابتدا اطلاعات مسجد را وارد نمایید.' });
    }

    const mid = Number(owned.id);
    const bimeHavades = req.body?.bimeHavades ? 1 : 0;
    const dakhelRahn = req.body?.dakhelRahn ? 1 : 0;
    const dakhelVagozar = req.body?.dakhelVagozar ? 1 : 0;
    const kharejMalek = req.body?.kharejMalek ? 1 : 0;

    const existing = db.prepare('SELECT id FROM forms_question WHERE registration_id = ?').get(mid);
    if (existing) {
      db.prepare(
        `UPDATE forms_question
         SET bimeHavades = ?, dakhelRahn = ?, dakhelVagozar = ?, kharejMalek = ?
         WHERE registration_id = ?`
      ).run(bimeHavades, dakhelRahn, dakhelVagozar, kharejMalek, mid);
    } else {
      db.prepare(
        `INSERT INTO forms_question (registration_id, bimeHavades, dakhelRahn, dakhelVagozar, kharejMalek)
         VALUES (?, ?, ?, ?, ?)`
      ).run(mid, bimeHavades, dakhelRahn, dakhelVagozar, kharejMalek);
    }

    res.json({ success: true, message: 'پرسشنامه ایمنی مسجد با موفقیت ذخیره شد.' });
  } catch (err: any) {
    console.error('Save questionform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره پرسشنامه ایمنی' });
  }
});

// -------------------------------------------------------------
// Insurance & Payment Endpoints (Authenticated + Ownership)
// -------------------------------------------------------------

app.post('/insurance/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const uid = Number(user.id);
    const owned = getOwnedMosque(req.body?.mosqueId, uid);
    if (!owned) {
      return res.status(400).json({ error: 'ابتدا اطلاعات مسجد را وارد نمایید' });
    }
    const mid = Number(owned.id);
    const coverage = req.body?.coverage || {};
    const isEndorsement = Boolean(req.body?.isEndorsement);
    const submitRequest = Boolean(req.body?.submitRequest);

    const paidPolicy = db
      .prepare(
        `SELECT ins.id, ins.status FROM Insurance_insurance ins
         JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
         WHERE ins.signup_id = ? AND cov.mosque_id = ?
           AND ins.status IN ('paid', 'issuing', 'payment_completed', 'issued')
         ORDER BY ins.id DESC LIMIT 1`
      )
      .get(uid, mid) as any;

    if (paidPolicy) {
      return res.status(403).json({
        error:
          'حق بیمه این مسجد پرداخت شده و پرونده در صف صدور یا فعال است. امکان افزودن پوشش جدید وجود ندارد و تغییرات فقط از طریق درخواست الحاقیه امکان‌پذیر است.',
      });
    }

    const existingCov = db
      .prepare('SELECT id FROM Insurance_coverage WHERE signup_id = ? AND mosque_id = ? ORDER BY id DESC LIMIT 1')
      .get(uid, mid) as any;

    let coverageId: number;
    if (existingCov && !submitRequest && !isEndorsement) {
      db.prepare(
        `UPDATE Insurance_coverage
         SET vahanele_motori = ?, hazine_pezezhki = ?, jange_az_sanavi = ?, tabareh_66 = ?,
             masouliat_ashkhas_sevom = ?, tedad_diyat = ?, masouliat_mojri = ?, gharamat_roozane = ?,
             hazine_kargoshay = ?, tabareh_66_person = ?, tabareh_66_total = ?,
             gharamat_roozane_person = ?, gharamat_roozane_total = ?,
             hazine_kargoshay_person = ?, hazine_kargoshay_total = ?,
             die_increase = ?, die_increase_option = ?,
             mamooriat_kharej = ?, mamooriat_kharej_person = ?, mamooriat_kharej_total = ?
         WHERE id = ?`
      ).run(
        coverage.vahanele_motori ? 1 : 0,
        coverage.hazine_pezezhki ? 1 : 0,
        coverage.jange_az_sanavi ? 1 : 0,
        coverage.tabareh_66 ? 1 : 0,
        coverage.masouliat_ashkhas_sevom ? 1 : 0,
        coverage.tedad_diyat ? 1 : 0,
        coverage.masouliat_mojri ? 1 : 0,
        coverage.gharamat_roozane ? 1 : 0,
        coverage.hazine_kargoshay ? 1 : 0,
        Number(coverage.tabareh_66_person || 0),
        Number(coverage.tabareh_66_total || 0),
        Number(coverage.gharamat_roozane_person || 0),
        Number(coverage.gharamat_roozane_total || 0),
        Number(coverage.hazine_kargoshay_person || 0),
        Number(coverage.hazine_kargoshay_total || 0),
        coverage.die_increase ? 1 : 0,
        String(coverage.die_increase_option || '2'),
        coverage.mamooriat_kharej ? 1 : 0,
        Number(coverage.mamooriat_kharej_person || 0),
        Number(coverage.mamooriat_kharej_total || 0),
        existingCov.id
      );
      coverageId = Number(existingCov.id);
    } else {
      const covResult = db
        .prepare(
          `INSERT INTO Insurance_coverage (
            signup_id, mosque_id, vahanele_motori, hazine_pezezhki, jange_az_sanavi, tabareh_66,
            masouliat_ashkhas_sevom, tedad_diyat, masouliat_mojri, gharamat_roozane, hazine_kargoshay,
            tabareh_66_person, tabareh_66_total, gharamat_roozane_person, gharamat_roozane_total,
            hazine_kargoshay_person, hazine_kargoshay_total, die_increase, die_increase_option,
            mamooriat_kharej, mamooriat_kharej_person, mamooriat_kharej_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          uid,
          mid,
          coverage.vahanele_motori ? 1 : 0,
          coverage.hazine_pezezhki ? 1 : 0,
          coverage.jange_az_sanavi ? 1 : 0,
          coverage.tabareh_66 ? 1 : 0,
          coverage.masouliat_ashkhas_sevom ? 1 : 0,
          coverage.tedad_diyat ? 1 : 0,
          coverage.masouliat_mojri ? 1 : 0,
          coverage.gharamat_roozane ? 1 : 0,
          coverage.hazine_kargoshay ? 1 : 0,
          Number(coverage.tabareh_66_person || 0),
          Number(coverage.tabareh_66_total || 0),
          Number(coverage.gharamat_roozane_person || 0),
          Number(coverage.gharamat_roozane_total || 0),
          Number(coverage.hazine_kargoshay_person || 0),
          Number(coverage.hazine_kargoshay_total || 0),
          coverage.die_increase ? 1 : 0,
          String(coverage.die_increase_option || '2'),
          coverage.mamooriat_kharej ? 1 : 0,
          Number(coverage.mamooriat_kharej_person || 0),
          Number(coverage.mamooriat_kharej_total || 0)
        );
      coverageId = Number(covResult.lastInsertRowid);
    }

    let insuranceId: number | null = null;
    let trackingCode: string | null = null;
    if (submitRequest || isEndorsement) {
      const status = isEndorsement ? 'payment_completed' : 'pending_review';
      trackingCode = generateUniqueTrackingCode();
      const insResult = db
        .prepare(
          `INSERT INTO Insurance_insurance (
            signup_id, coverage_id, tracking_code, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
        )
        .run(uid, coverageId, trackingCode, status);
      insuranceId = Number(insResult.lastInsertRowid);
    }

    res.json({
      success: true,
      coverageId: String(coverageId),
      insuranceId: insuranceId ? String(insuranceId) : null,
      trackingCode,
      message: isEndorsement ? 'الحاقیه با موفقیت ثبت شد' : 'پوشش‌های بیمه با موفقیت ثبت شد',
    });
  } catch (err: any) {
    console.error('Insurance save error:', err);
    res.status(500).json({ error: err.message || 'خطا در ثبت پوشش بیمه' });
  }
});

app.get('/insurance/alldata/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const owned = getOwnedMosque(req.query.mosque_id, Number(user.id));
    if (!owned) {
      return res.status(404).json({ error: 'مسجد پیدا نشد' });
    }
    const mid = Number(owned.id);
    const persons = db.prepare('SELECT * FROM forms_personinfo WHERE registration_id = ?').all(mid);
    const building = db.prepare('SELECT * FROM forms_buildinginformation WHERE registration_id = ?').all(mid);
    const trustees = db.prepare('SELECT * FROM forms_trusteesboard WHERE registration_id = ?').all(mid);

    res.json({
      data: {
        'اطلاعات مسجد': owned,
        'اطلاعات خادمین': persons,
        'اطلاعات هیات امنا': trustees,
        'اطلاعات ساختمان': building,
      },
    });
  } catch (err: any) {
    console.error('alldata_json error:', err);
    res.status(500).json({ error: err.message || 'خطا در دریافت داده‌ها' });
  }
});

app.post('/pay/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const uid = Number(user.id);
    const { insuranceId, mosqueId, amount } = req.body || {};
    const refId = `SHAP-${Math.floor(1000000 + Math.random() * 9000000)}`;
    const authority = `A000000000000000000000000000${Math.floor(100000 + Math.random() * 900000)}`;

    let insRow: any = null;
    if (insuranceId) {
      const insId = parseInt(normalizeDigits(insuranceId), 10);
      if (Number.isFinite(insId)) {
        insRow = db
          .prepare('SELECT * FROM Insurance_insurance WHERE id = ? AND signup_id = ?')
          .get(insId, uid);
      }
    }
    if (!insRow && mosqueId) {
      const mid = parseInt(normalizeDigits(mosqueId), 10);
      if (Number.isFinite(mid)) {
        insRow = db
          .prepare(
            `SELECT ins.* FROM Insurance_insurance ins
             JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
             WHERE ins.signup_id = ? AND cov.mosque_id = ?
             ORDER BY ins.id DESC LIMIT 1`
          )
          .get(uid, mid);
      }
    }

    if (!insRow) {
      return res.status(404).json({ error: 'پرونده بیمه‌ای معتبری برای پرداخت یافت نشد.' });
    }

    if (['paid', 'issuing', 'payment_completed', 'issued'].includes(String(insRow.status || ''))) {
      return res.status(400).json({
        error: 'حق بیمه این پرونده قبلاً پرداخت شده و در صف صدور قرار دارد.',
      });
    }

    const insId = Number(insRow.id);
    db.prepare(
      `INSERT INTO payment_payment (insurance_data_id, amount, status, authority, ref_id, created_at)
       VALUES (?, ?, 'paid', ?, ?, datetime('now'))`
    ).run(insId, Math.max(0, Number(amount || insRow.premium_quote || 0)), authority, refId);

    db.prepare(
      `UPDATE Insurance_insurance
       SET status = 'issuing', payment_date = datetime('now'), transaction_id = ?
       WHERE id = ? AND signup_id = ?`
    ).run(refId, insId, uid);

    db.prepare(
      `INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
       VALUES (?, ?, 'پرداخت موفق و در حال صدور بیمه‌نامه', ?, 'payment', 'all', 'ستاد بیمه مساجد', datetime('now'))`
    ).run(
      uid,
      insId,
      'پرداخت حق بیمه با موفقیت انجام شد و وضعیت پرونده به «در حال صدور» تغییر یافت.'
    );

    res.json({
      success: true,
      refId,
      authority,
      status: 'issuing',
      message: 'پرداخت با موفقیت انجام شد و پرونده به وضعیت «در حال صدور» تغییر یافت.',
    });
  } catch (err: any) {
    console.error('Pay error:', err);
    res.status(500).json({ error: err.message || 'خطا در پرداخت' });
  }
});

app.post('/api/endorsement/pay/', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const endId = parseInt(normalizeDigits(req.body?.endorsementId), 10);
    if (!Number.isFinite(endId)) {
      return res.status(400).json({ error: 'شناسه الحاقیه الزامی است' });
    }

    const endRow = db
      .prepare('SELECT * FROM Insurance_endorsementrequest WHERE id = ? AND requested_by_id = ?')
      .get(endId, Number(user.id)) as any;
    if (!endRow) {
      return res.status(404).json({ error: 'الحاقیه پیدا نشد' });
    }

    const refId = `SHAP-END-${Math.floor(1000000 + Math.random() * 9000000)}`;
    const authority = `A000000000000000000000000000${Math.floor(100000 + Math.random() * 900000)}`;

    if (endRow.insurance_id) {
      db.prepare(
        `INSERT INTO payment_payment (insurance_data_id, amount, status, authority, ref_id, created_at)
         VALUES (?, ?, 'paid', ?, ?, datetime('now'))`
      ).run(endRow.insurance_id, endRow.premium_difference || 0, authority, refId);
    }

    db.prepare(
      `UPDATE Insurance_endorsementrequest
       SET status = 'payment_completed_pending_registration', reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(endId);

    res.json({ success: true, refId, message: 'پرداخت با موفقیت انجام شد.' });
  } catch (err: any) {
    console.error('Endorsement pay error:', err);
    res.status(500).json({ error: err.message || 'خطا در پرداخت الحاقیه' });
  }
});

// -------------------------------------------------------------
// Admin-Protected Endpoints (Preview Server Parity)
// -------------------------------------------------------------

app.post('/api/admin/update-record/', (req, res) => {
  const adminUser = requireAdmin(req, res);
  if (!adminUser) return;

  try {
    const { table, id, data } = req.body || {};
    const tableToSectionKey: Record<string, string> = {
      forms_signup: 'forms-signup',
      forms_mainregistration: 'forms-mainregistration',
      forms_personinfo: 'forms-personinfo',
      forms_buildinginformation: 'forms-buildinginformation',
      forms_trusteesboard: 'forms-trusteesboard',
      forms_question: 'forms-question',
      Insurance_coverage: 'insurance-coverage',
      Insurance_insurance: 'insurance-insurance',
      Insurance_endorsementrequest: 'insurance-endorsementrequest',
      Insurance_document: 'insurance-document',
      Insurance_notification: 'insurance-notification',
      Insurance_loginbanner: 'insurance-loginbanner',
      Insurance_loginannouncement: 'insurance-loginannouncement',
      payment_payment: 'payment-payment',
    };

    if (typeof table !== 'string' || !Object.prototype.hasOwnProperty.call(tableToSectionKey, table)) {
      return res.status(400).json({ error: 'جدول نامعتبر است' });
    }

    const isSuperuser = Number(adminUser.is_superuser) === 1;
    if (!isSuperuser) {
      let allowedSections: string[] = [];
      try {
        const parsed = JSON.parse(String(adminUser.admin_sections || '[]'));
        if (Array.isArray(parsed)) allowedSections = parsed.map(String);
      } catch {
        allowedSections = [];
      }
      if (!allowedSections.includes(tableToSectionKey[table])) {
        return res.status(403).json({ error: 'شما مجوز ویرایش این بخش را ندارید.' });
      }
    }

    const recId = parseInt(normalizeDigits(id), 10);
    if (!Number.isFinite(recId) || recId <= 0) {
      return res.status(400).json({ error: 'شناسه رکورد نامعتبر است' });
    }

    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'داده ارسالی نامعتبر است' });
    }

    // Allowlist columns strictly against real SQLite schema and protect sensitive/privilege columns
    const protectedCols = new Set(['id', 'password']);
    if (table === 'forms_signup' && !isSuperuser) {
      protectedCols.add('is_staff');
      protectedCols.add('is_superuser');
      protectedCols.add('admin_sections');
      protectedCols.add('role');
    }
    const validCols = new Set(
      (db.prepare(`PRAGMA table_info("${table}")`).all() as any[])
        .map((c) => String(c.name))
        .filter((c) => !protectedCols.has(c))
    );

    const keys = Object.keys(data).filter((k) => validCols.has(k));
    if (keys.length === 0) {
      return res.json({ success: true });
    }

    const setClauses = keys.map((k) => `"${k}" = ?`).join(', ');
    const values = keys.map((k) => {
      const val = (data as Record<string, unknown>)[k];
      if (typeof val === 'boolean') return val ? 1 : 0;
      return val as any;
    });
    values.push(recId);

    db.prepare(`UPDATE "${table}" SET ${setClauses} WHERE id = ?`).run(...values);
    res.json({ success: true, message: 'تغییرات با موفقیت در دیتابیس ثبت شد' });
  } catch (err: any) {
    console.error('Update record error:', err);
    res.status(500).json({ error: err.message || 'خطا در به‌روزرسانی رکورد' });
  }
});

// -------------------------------------------------------------
// Health & Chatbot Endpoints
// -------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', server: 'Mosque Insurance Portal Full-Stack Integrated' });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body || {};
    if (!message) {
      return res.status(400).json({ error: 'پیام الزامی است.' });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `شما «مشاور هوشمند بیمه مساجد» در سامانه رسمی متمرکز بیمه اماکن متبرکه کشور هستید.
وظیفه شما راهنمایی در مورد فرمول‌های محاسبه، شرایط قفل بیمه‌نامه ۳۶۵ روزه، الحاقیه و مدارک است.
پاسخ‌ها را کاملاً رسمی، دلگرم‌کننده و به زبان فارسی شیوا ارائه دهید.`;

    const chat = ai.chats.create({
      model: 'gemini-3.8-flash',
      config: { systemInstruction },
    });

    const response = await chat.sendMessage({ message });
    res.json({ reply: response.text });
  } catch {
    res.status(500).json({
      error: 'خطا در سرویس هوش مصنوعی',
      reply: 'در صورت نیاز به راهنمایی در خصوص فرمول‌ها و پوشش‌های بیمه، پوشش‌های پیش‌فرض در بخش محاسبه‌گر در دسترس هستند.',
    });
  }
});

async function startServer() {
  app.use(
    createDjangoAdminPreviewRouter({
      db,
      signingKey: SESSION_SIGNING_KEY,
      hashPassword,
      verifyPassword,
    })
  );

  const httpServer = http.createServer(app);
  const disableHmr = process.env.DISABLE_HMR === 'true';

  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: disableHmr ? false : { server: httpServer },
      ws: { server: httpServer },
    },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
