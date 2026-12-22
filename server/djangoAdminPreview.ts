import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  buildAllUsersWorkbookBuffer,
  buildInsuranceWorkbookBuffer,
} from './excelExports.ts';

interface AdminModelDef {
  key: string;
  app: string;
  appLabel: string;
  table: string;
  label: string;
  searchColumns: string[];
  listColumns: string[];
}

interface AdminPreviewDeps {
  db: DatabaseSync;
  signingKey: Buffer;
  hashPassword: (plain: string) => string;
  verifyPassword: (plain: string, stored: string) => boolean;
}

interface AdminAccess {
  username: string;
  uid: number | null;
  isSuperuser: boolean;
  allowedSections: Set<string>;
  rawToken: string;
}

const ADMIN_COOKIE_NAME = 'django_admin_session';
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const POLICY_MEDIA_DIR = path.resolve('backend/media/insurance_policies');
const MAX_POLICY_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const REGISTERED_MODELS: AdminModelDef[] = [
  {
    key: 'forms-signup',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_signup',
    label: 'کاربران پرتال (Signup)',
    searchColumns: ['username', 'full_name', 'phone', 'email'],
    listColumns: ['id', 'username', 'full_name', 'phone', 'is_phone_verified', 'email', 'is_staff', 'is_superuser', 'role'],
  },
  {
    key: 'forms-otpcode',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_otpcode',
    label: 'کدهای تأیید پیامکی (OTP)',
    searchColumns: ['username', 'phone', 'code'],
    listColumns: ['id', 'username', 'phone', 'purpose', 'code', 'is_verified', 'consumed', 'attempts', 'created_at'],
  },
  {
    key: 'forms-mainregistration',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_mainregistration',
    label: 'لیست مساجد (MainRegistration)',
    searchColumns: ['mosque_name', 'mosque_id', 'created_phone', 'mosque_postalcode'],
    listColumns: ['id', 'mosque_name', 'mosque_id', 'registration_id', 'mosque_Capacity', 'created_phone', 'create_date'],
  },
  {
    key: 'forms-personinfo',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_personinfo',
    label: 'لیست خادمین (PersonInfo)',
    searchColumns: ['fullname_servan', 'person_role'],
    listColumns: ['id', 'registration_id', 'servan_number', 'fullname_servan', 'person_role'],
  },
  {
    key: 'forms-buildinginformation',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_buildinginformation',
    label: 'اطلاعات ساختمان (BuildingInformation)',
    searchColumns: ['structure_type', 'user_type'],
    listColumns: ['id', 'registration_id', 'total_land_area', 'total_bulding_area', 'structure_type', 'structure_age'],
  },
  {
    key: 'forms-trusteesboard',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_trusteesboard',
    label: 'هیأت امنا (TrusteesBoard)',
    searchColumns: ['boss_fullname', 'boss_phone', 'secretary_fullname'],
    listColumns: ['id', 'registration_id', 'number_TrusteesBoard', 'boss_fullname', 'boss_phone', 'secretary_fullname'],
  },
  {
    key: 'forms-question',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_question',
    label: 'پرسشنامه ایمنی (question)',
    searchColumns: ['registration_id'],
    listColumns: ['id', 'registration_id', 'bimeHavades', 'dakhelRahn', 'dakhelVagozar', 'kharejMalek'],
  },
  {
    key: 'insurance-insurance',
    app: 'Insurance',
    appLabel: 'بیمه‌نامه‌ها و پوشش‌ها',
    table: 'Insurance_insurance',
    label: 'بیمه‌نامه‌های مساجد (Insurance)',
    searchColumns: ['tracking_code', 'status', 'transaction_id'],
    listColumns: ['id', 'tracking_code', 'signup_id', 'status', 'policy_image', 'premium_quote', 'issued_at', 'valid_until', 'created_at'],
  },
  {
    key: 'insurance-loginbanner',
    app: 'Insurance',
    appLabel: 'بیمه‌نامه‌ها و پوشش‌ها',
    table: 'Insurance_loginbanner',
    label: 'بنرهای اسلایدر صفحه ورود (LoginBanner)',
    searchColumns: ['title', 'image', 'link'],
    listColumns: ['id', 'title', 'image', 'link', 'order', 'is_active', 'created_at'],
  },
  {
    key: 'insurance-loginannouncement',
    app: 'Insurance',
    appLabel: 'بیمه‌نامه‌ها و پوشش‌ها',
    table: 'Insurance_loginannouncement',
    label: 'اطلاعیه‌های صفحه ورود (LoginAnnouncement)',
    searchColumns: ['text'],
    listColumns: ['id', 'text', 'order', 'is_active', 'created_at'],
  },
  {
    key: 'insurance-coverage',
    app: 'Insurance',
    appLabel: 'بیمه‌نامه‌ها و پوشش‌ها',
    table: 'Insurance_coverage',
    label: 'پوشش‌های بیمه (Coverage)',
    searchColumns: ['signup_id', 'mosque_id'],
    listColumns: ['id', 'signup_id', 'mosque_id', 'vahanele_motori', 'hazine_pezezhki', 'tabareh_66', 'die_increase'],
  },
  {
    key: 'insurance-document',
    app: 'Insurance',
    appLabel: 'بیمه‌نامه‌ها و پوشش‌ها',
    table: 'Insurance_document',
    label: 'مدارک ضمیمه‌شده (InsuranceDocument)',
    searchColumns: ['name', 'doc_type', 'status'],
    listColumns: ['id', 'insurance_id', 'name', 'doc_type', 'file_size', 'status', 'uploaded_at'],
  },
  {
    key: 'insurance-endorsementrequest',
    app: 'Insurance',
    appLabel: 'بیمه‌نامه‌ها و پوشش‌ها',
    table: 'Insurance_endorsementrequest',
    label: 'درخواست‌های الحاقیه (EndorsementRequest)',
    searchColumns: ['endorsement_number', 'request_type', 'status', 'details'],
    listColumns: ['id', 'insurance_id', 'requested_by_id', 'endorsement_number', 'request_type', 'status', 'premium_difference'],
  },
  {
    key: 'insurance-notification',
    app: 'Insurance',
    appLabel: 'بیمه‌نامه‌ها و پوشش‌ها',
    table: 'Insurance_notification',
    label: 'اعلان‌ها و پیامک‌ها (Notification)',
    searchColumns: ['title', 'message', 'sms_number'],
    listColumns: ['id', 'user_id', 'insurance_id', 'title', 'notif_type', 'channel', 'is_read', 'created_at'],
  },
  {
    key: 'payment-payment',
    app: 'payment',
    appLabel: 'پرداخت‌ها و تراکنش‌ها',
    table: 'payment_payment',
    label: 'پرداخت‌ها و تراکنش‌ها (Payment)',
    searchColumns: ['status', 'ref_id', 'authority'],
    listColumns: ['id', 'insurance_data_id', 'amount', 'status', 'ref_id', 'authority', 'created_at'],
  },
];

const MODEL_BY_KEY = new Map<string, AdminModelDef>(REGISTERED_MODELS.map((m) => [m.key, m]));
const ALL_MODEL_KEYS = new Set<string>(REGISTERED_MODELS.map((m) => m.key));

const INSURANCE_STATUS_LABELS: Record<string, { label: string; bg: string; color: string }> = {
  pending_review: { label: 'در انتظار بررسی', bg: '#fef3c7', color: '#92400e' },
  action_required: { label: 'نیاز به اصلاح مدارک', bg: '#ffedd5', color: '#9a3412' },
  approved: { label: 'تأیید شده (آماده پرداخت)', bg: '#dbeafe', color: '#1e40af' },
  paid: { label: 'پرداخت شده (در صف صدور)', bg: '#dcfce7', color: '#166534' },
  issuing: { label: 'در صف صدور', bg: '#dbeafe', color: '#1e3a8a' },
  payment_completed: { label: 'پرداخت شده (در صف صدور)', bg: '#dcfce7', color: '#166534' },
  issued: { label: 'بیمه‌نامه فعال', bg: '#d1fae5', color: '#065f46' },
  rejected: { label: 'رد شده', bg: '#fee2e2', color: '#991b1b' },
  failed: { label: 'ناموفق', bg: '#fee2e2', color: '#991b1b' },
};

function escapeHtml(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeBannerUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^(\/|https?:\/\/)/i.test(trimmed);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

function parseAllowedSections(raw: unknown): Set<string> {
  if (!raw) return new Set();
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.map((x) => String(x)).filter((k) => ALL_MODEL_KEYS.has(k)));
  } catch {
    return new Set();
  }
}

function parseSelectedIds(raw: unknown): number[] {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const item of list) {
    const n = parseInt(String(item || ''), 10);
    if (Number.isFinite(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

function detectPolicyFileFromDataUrl(
  dataUrl: string
): { ext: string; buffer: Buffer } | { error: string } {
  const match = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) {
    return { error: 'فرمت فایل ارسالی نامعتبر است.' };
  }
  const mime = match[1].toLowerCase();
  const allowedMimes: Record<string, string> = {
    'application/pdf': '.pdf',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/webp': '.webp',
  };
  const ext = allowedMimes[mime];
  if (!ext) {
    return { error: 'فقط فایل‌های PDF، PNG، JPG و WEBP مجاز هستند.' };
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) {
    return { error: 'فایل انتخاب‌شده خالی است.' };
  }
  if (buffer.length > MAX_POLICY_FILE_BYTES) {
    return { error: 'حداکثر حجم مجاز فایل بیمه‌نامه ۱۰ مگابایت است.' };
  }

  // Verify magic bytes so spoofed MIME types are rejected
  const isPdf = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (ext === '.pdf' && !isPdf) ||
    (ext === '.png' && !isPng) ||
    (ext === '.jpg' && !isJpg) ||
    (ext === '.webp' && !isWebp)
  ) {
    return { error: 'محتوای فایل با نوع انتخاب‌شده مطابقت ندارد.' };
  }

  return { ext, buffer };
}

function getActionsForModel(modelKey: string, isSuperuser: boolean): Array<{ value: string; label: string }> {
  const actions: Array<{ value: string; label: string }> = [];
  if (modelKey === 'insurance-insurance') {
    actions.push(
      { value: 'mark_issued', label: 'تأیید و صدور نهایی بیمه‌نامه‌های انتخاب‌شده (فعال‌سازی)' },
      { value: 'mark_approved', label: 'تأیید پرونده‌های انتخاب‌شده (آماده پرداخت)' },
      { value: 'mark_rejected', label: 'رد پرونده‌های انتخاب‌شده' }
    );
    if (isSuperuser) {
      actions.push({
        value: 'export_excel',
        label: 'خروجی اکسل کامل بیمه‌نامه‌های انتخاب‌شده (هر کد رهگیری یک شیت)',
      });
    }
  } else if (modelKey === 'insurance-endorsementrequest') {
    actions.push(
      { value: 'approve_endorsements', label: 'تأیید و صدور رسمی درخواست‌های الحاقیه انتخاب‌شده' },
      { value: 'reject_endorsements', label: 'رد درخواست‌های الحاقیه انتخاب‌شده' }
    );
  } else if (modelKey === 'insurance-document') {
    actions.push(
      { value: 'verify_documents', label: 'تأیید مدارک انتخاب‌شده' },
      { value: 'reject_documents', label: 'رد مدارک انتخاب‌شده' }
    );
  } else if (modelKey === 'insurance-loginbanner' || modelKey === 'insurance-loginannouncement') {
    actions.push(
      { value: 'activate_selected', label: 'فعال‌سازی موارد انتخاب‌شده' },
      { value: 'deactivate_selected', label: 'غیرفعال‌سازی موارد انتخاب‌شده' }
    );
  } else if (modelKey === 'forms-signup') {
    if (isSuperuser) {
      actions.push(
        {
          value: 'export_users_excel',
          label: 'خروجی اکسل کامل کاربران انتخاب‌شده (مساجد، ساختمان، خادمین، هیأت امنا، پرسشنامه)',
        },
        { value: 'grant_staff_access', label: 'اعطای دسترسی ورود به پنل ادمین (کارمند)' },
        { value: 'revoke_admin_access', label: 'لغو دسترسی پنل ادمین برای کاربران انتخاب‌شده' }
      );
    }
  }
  actions.push({ value: 'delete_selected', label: 'حذف رکوردهای انتخاب‌شده' });
  return actions;
}

export function createDjangoAdminPreviewRouter(deps: AdminPreviewDeps): express.Router {
  const { db, signingKey, hashPassword, verifyPassword } = deps;
  const router = express.Router({ caseSensitive: true, strict: true });

  fs.mkdirSync(POLICY_MEDIA_DIR, { recursive: true });

  function signAdminToken(username: string, uid: number | null, isEnvSuperuser: boolean): string {
    const payload = Buffer.from(
      JSON.stringify({
        sub: username,
        uid,
        envSuper: isEnvSuperuser,
        exp: Date.now() + ADMIN_SESSION_TTL_MS,
      })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', signingKey).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyAdminToken(
    token: string
  ): { username: string; uid: number | null; envSuper: boolean } | null {
    const dot = token.indexOf('.');
    if (dot <= 0) return null;
    const payload = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expected = crypto.createHmac('sha256', signingKey).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
      return {
        username: String(parsed.sub || ''),
        uid: typeof parsed.uid === 'number' ? parsed.uid : null,
        envSuper: Boolean(parsed.envSuper),
      };
    } catch {
      return null;
    }
  }

  function makeCsrfToken(sessionHint: string): string {
    const nonce = crypto.randomBytes(12).toString('hex');
    const mac = crypto
      .createHmac('sha256', signingKey)
      .update(`${sessionHint}:${nonce}`)
      .digest('hex');
    return `${nonce}.${mac}`;
  }

  function verifyCsrfToken(token: unknown, sessionHint: string): boolean {
    if (typeof token !== 'string') return false;
    const dot = token.indexOf('.');
    if (dot <= 0) return false;
    const nonce = token.slice(0, dot);
    const mac = token.slice(dot + 1);
    const expected = crypto
      .createHmac('sha256', signingKey)
      .update(`${sessionHint}:${nonce}`)
      .digest('hex');
    return timingSafeStringEqual(mac, expected);
  }

  function verifySameOrigin(req: express.Request): boolean {
    const origin = req.headers.origin;
    if (!origin) return true;
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    if (!host) return false;
    try {
      const parsed = new URL(origin);
      return parsed.host === host;
    } catch {
      return false;
    }
  }

  function setAdminCookie(req: express.Request, res: express.Response, token: string): void {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const parts = [
      `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      `Max-Age=${Math.floor(ADMIN_SESSION_TTL_MS / 1000)}`,
    ];
    if (isHttps) {
      parts.push('Secure', 'SameSite=None', 'Partitioned');
    } else {
      parts.push('SameSite=Lax');
    }
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function clearAdminCookie(req: express.Request, res: express.Response): void {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const parts = [`${ADMIN_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
    if (isHttps) {
      parts.push('Secure', 'SameSite=None', 'Partitioned');
    } else {
      parts.push('SameSite=Lax');
    }
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function getAdminAccess(req: express.Request): AdminAccess | null {
    const cookies = parseCookies(req.headers.cookie);
    const raw = cookies[ADMIN_COOKIE_NAME];
    if (!raw) return null;
    const verified = verifyAdminToken(raw);
    if (!verified || !verified.username) return null;

    if (verified.envSuper) {
      return {
        username: verified.username,
        uid: null,
        isSuperuser: true,
        allowedSections: new Set(ALL_MODEL_KEYS),
        rawToken: raw,
      };
    }

    const row = db
      .prepare('SELECT id, username, is_staff, is_superuser, admin_sections FROM forms_signup WHERE username = ?')
      .get(verified.username) as any;
    if (!row || (!Number(row.is_staff) && !Number(row.is_superuser))) {
      return null;
    }

    const isSuperuser = Boolean(Number(row.is_superuser));
    const allowedSections = isSuperuser
      ? new Set(ALL_MODEL_KEYS)
      : parseAllowedSections(row.admin_sections);

    return {
      username: String(row.username),
      uid: Number(row.id),
      isSuperuser,
      allowedSections,
      rawToken: raw,
    };
  }

  function canAccessModel(access: AdminAccess, modelKey: string): boolean {
    if (modelKey === 'forms-otpcode') {
      return access.isSuperuser;
    }
    return access.isSuperuser || access.allowedSections.has(modelKey);
  }

  function hasEnvSuperuser(): boolean {
    return Boolean(
      (process.env.DJANGO_ADMIN_USERNAME || '').trim() &&
        (process.env.DJANGO_ADMIN_PASSWORD || '').trim()
    );
  }

  function hasDbSuperuser(): boolean {
    const row = db
      .prepare('SELECT id FROM forms_signup WHERE is_superuser = 1 OR is_staff = 1 LIMIT 1')
      .get() as any;
    return Boolean(row);
  }

  function needsInitialSetup(): boolean {
    return !hasEnvSuperuser() && !hasDbSuperuser();
  }

  function authenticateAdminUser(
    username: string,
    password: string
  ): { username: string; uid: number | null; envSuper: boolean } | null {
    const envUser = (process.env.DJANGO_ADMIN_USERNAME || '').trim();
    const envPass = (process.env.DJANGO_ADMIN_PASSWORD || '').trim();
    if (envUser && envPass) {
      if (timingSafeStringEqual(username, envUser) && timingSafeStringEqual(password, envPass)) {
        return { username: envUser, uid: null, envSuper: true };
      }
    }

    const row = db
      .prepare(
        'SELECT id, username, password, is_staff, is_superuser FROM forms_signup WHERE username = ? AND (is_staff = 1 OR is_superuser = 1)'
      )
      .get(username) as any;
    if (row && verifyPassword(password, String(row.password || ''))) {
      return { username: String(row.username), uid: Number(row.id), envSuper: false };
    }

    return null;
  }

  function getTableColumns(table: string): string[] {
    const rows = db.prepare(`PRAGMA table_info("${table}")`).all() as any[];
    return rows
      .map((r) => String(r.name))
      .filter((c) => c !== 'password' && c !== 'code_hash' && c !== 'payload_json');
  }

  function renderPage(
    title: string,
    bodyHtml: string,
    access?: AdminAccess | null,
    csrfToken?: string
  ): string {
    const logoutForm = access
      ? `<form method="post" action="/Admin/logout/" style="display:inline;margin:0">
           <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrfToken || '')}" />
           <button type="submit" class="btn-link">خروج</button>
         </form>`
      : '';
    const roleTag = access
      ? access.isSuperuser
        ? 'ادمین کل (سوپریوزر)'
        : 'کارمند ادمین'
      : '';
    return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} | مدیریت بیمه مساجد</title>
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Vazirmatn', Tahoma, sans-serif; background: #f8fafc; color: #1e293b; font-size: 14px; }
    header { background: #0f4c3a; color: #fff; padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    header a { color: #fde68a; text-decoration: none; font-weight: 700; }
    .user-tools { display: flex; align-items: center; gap: 12px; font-size: 13px; flex-wrap: wrap; }
    .btn-link { background: rgba(255,255,255,0.14); color: #fff; border: 1px solid rgba(255,255,255,0.28); padding: 5px 11px; border-radius: 6px; cursor: pointer; font-family: inherit; font-size: 12px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
    .btn-link:hover { background: rgba(255,255,255,0.24); text-decoration: none; }
    .btn-excel { background: #15803d; color: #fff; border: 1px solid #166534; padding: 6px 12px; border-radius: 7px; font-weight: 700; font-size: 12px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; font-family: inherit; }
    .btn-excel:hover { background: #166534; text-decoration: none; color: #fff; }
    .container { max-width: 1280px; margin: 24px auto; padding: 0 16px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; margin-bottom: 20px; box-shadow: 0 1px 2px rgba(15,23,42,0.04); }
    .card-header { background: #1e604c; color: #fff; padding: 10px 16px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: right; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; font-size: 13px; }
    th { background: #f1f5f9; font-weight: 700; font-size: 12px; color: #475569; white-space: nowrap; }
    tr:hover td { background: #f8fafc; }
    a { color: #0f766e; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .btn { display: inline-block; padding: 8px 16px; border-radius: 8px; border: none; background: #0f4c3a; color: #fff; font-family: inherit; font-weight: 600; cursor: pointer; font-size: 13px; text-decoration: none; }
    .btn:hover { background: #0b3a2c; text-decoration: none; color: #fff; }
    .btn-danger { background: #b91c1c; }
    .btn-danger:hover { background: #991b1b; }
    .btn-secondary { background: #e2e8f0; color: #1e293b; }
    .btn-secondary:hover { background: #cbd5e1; color: #0f172a; }
    .btn-amber { background: #f59e0b; color: #111827; font-weight: 700; }
    .btn-amber:hover { background: #d97706; color: #111827; }
    .input, select.input { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: inherit; font-size: 13px; background: #fff; color: #1e293b; }
    .alert-err { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
    .alert-ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
    .breadcrumbs { margin-bottom: 16px; font-size: 13px; color: #64748b; }
    .form-row { margin-bottom: 14px; }
    .form-row label { display: block; font-weight: 600; margin-bottom: 4px; font-size: 13px; color: #334155; }
    .scroll-x { overflow-x: auto; }
    .action-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 14px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
    .perm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 10px; margin-top: 10px; }
    .perm-item { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f8fafc; cursor: pointer; font-size: 12px; }
    .perm-item:hover { background: #ecfdf5; border-color: #a7f3d0; }
    .quick-bar { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
  </style>
</head>
<body>
  <header>
    <div><a href="/Admin/">پنل مدیریت سامانه بیمه مساجد (Django Admin)</a></div>
    <div class="user-tools">
      <a href="/">مشاهده سایت</a>
      ${access ? `<span>${escapeHtml(roleTag)}: <b>${escapeHtml(access.username)}</b></span>${logoutForm}` : ''}
    </div>
  </header>
  <div class="container">
    ${bodyHtml}
  </div>
</body>
</html>`;
  }

  // Redirect lowercase /admin and bare /Admin to /Admin/
  router.get('/admin', (_req, res) => res.redirect('/Admin/'));
  router.get('/admin/', (_req, res) => res.redirect('/Admin/'));
  router.get('/Admin', (_req, res) => res.redirect('/Admin/'));

  // Login / First-run superuser claim page
  router.get('/Admin/login/', (req, res) => {
    const existing = getAdminAccess(req);
    if (existing) return res.redirect('/Admin/');

    const csrf = makeCsrfToken('login');
    const setupMode = needsInitialSetup();
    const errMsg = req.query.err ? String(req.query.err) : '';
    const infoMsg = req.query.msg ? String(req.query.msg) : '';

    const html = renderPage(
      setupMode ? 'راه‌اندازی حساب سوپریوزر' : 'ورود به پنل مدیریت',
      `<div class="card" style="max-width:440px;margin:40px auto;">
        <div class="card-header">${setupMode ? 'ایجاد اولین حساب سوپریوزر پنل /Admin/' : 'ورود به پنل مدیریت (/Admin/)'}</div>
        <div style="padding:20px;">
          ${errMsg ? `<div class="alert-err">${escapeHtml(errMsg)}</div>` : ''}
          ${infoMsg ? `<div class="alert-ok">${escapeHtml(infoMsg)}</div>` : ''}
          ${
            setupMode
              ? `<p style="font-size:12px;color:#475569;margin-top:0;">
                   هنوز هیچ حساب سوپریوزری در دیتابیس محلی ثبت نشده است. نام کاربری و رمز عبور سوپریوزر را تعیین کنید تا پنل فعال شود.
                 </p>`
              : ''
          }
          <form method="post" action="${setupMode ? '/Admin/setup/' : '/Admin/login/'}">
            <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
            <div class="form-row">
              <label for="username">نام کاربری</label>
              <input id="username" name="username" class="input" required autocomplete="username" />
            </div>
            ${
              setupMode
                ? `<div class="form-row">
                     <label for="email">ایمیل (اختیاری)</label>
                     <input id="email" name="email" type="email" class="input" placeholder="admin@bimemasajed.com" />
                   </div>`
                : ''
            }
            <div class="form-row">
              <label for="password">رمز عبور</label>
              <input id="password" name="password" type="password" class="input" required autocomplete="${setupMode ? 'new-password' : 'current-password'}" />
            </div>
            <button type="submit" class="btn" style="width:100%;">${setupMode ? 'ثبت سوپریوزر و ورود' : 'ورود به پنل ادمین'}</button>
          </form>
        </div>
      </div>`
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // One-time superuser setup
  router.post('/Admin/setup/', (req, res) => {
    if (!verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, 'login')) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    if (!needsInitialSetup()) {
      return res.redirect('/Admin/login/?err=' + encodeURIComponent('حساب سوپریوزر قبلاً تنظیم شده است.'));
    }

    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    const email = String(req.body?.email || '').trim() || `${username}@bimemasajed.com`;
    if (!username || password.length < 6) {
      return res.redirect(
        '/Admin/login/?err=' + encodeURIComponent('نام کاربری و رمز عبور حداقل ۶ کاراکتری الزامی است.')
      );
    }

    try {
      const hashed = hashPassword(password);
      const existing = db
        .prepare('SELECT id FROM forms_signup WHERE username = ?')
        .get(username) as any;
      let uid: number;
      if (existing) {
        db.prepare(
          'UPDATE forms_signup SET password = ?, email = ?, is_staff = 1, is_superuser = 1, role = ? WHERE id = ?'
        ).run(hashed, email, 'auditor', existing.id);
        uid = Number(existing.id);
      } else {
        const result = db
          .prepare(
            "INSERT INTO forms_signup (username, password, email, is_staff, is_superuser, admin_sections, role) VALUES (?, ?, ?, 1, 1, '[]', ?)"
          )
          .run(username, hashed, email, 'auditor');
        uid = Number(result.lastInsertRowid);
      }

      const token = signAdminToken(username, uid, false);
      setAdminCookie(req, res, token);
      return res.redirect('/Admin/');
    } catch (err: any) {
      return res.redirect(
        '/Admin/login/?err=' + encodeURIComponent(err?.message || 'خطا در ایجاد حساب سوپریوزر')
      );
    }
  });

  // Login submit
  router.post('/Admin/login/', (req, res) => {
    if (!verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, 'login')) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();

    const authed = authenticateAdminUser(username, password);
    if (!authed) {
      return res.redirect(
        '/Admin/login/?err=' + encodeURIComponent('نام کاربری یا رمز عبور نادرست است یا دسترسی ادمین ندارید.')
      );
    }

    const token = signAdminToken(authed.username, authed.uid, authed.envSuper);
    setAdminCookie(req, res, token);
    return res.redirect('/Admin/');
  });

  // Logout
  router.post('/Admin/logout/', (req, res) => {
    const access = getAdminAccess(req);
    if (!verifySameOrigin(req) || !access || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    clearAdminCookie(req, res);
    return res.redirect('/Admin/login/?msg=' + encodeURIComponent('با موفقیت از پنل مدیریت خارج شدید.'));
  });

  // -------------------------------------------------------------
  // Superuser-Only Excel Export Endpoints
  // -------------------------------------------------------------
  router.get('/Admin/export/insurances-excel/', async (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');
    if (!access.isSuperuser) {
      return res.status(403).send('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل است.');
    }

    try {
      const q = String(req.query.q || '').trim();
      const status = String(req.query.status || '').trim();
      const idsParam = String(req.query.ids || '').trim();
      const ids = idsParam ? parseSelectedIds(idsParam.split(',')) : [];
      const buf = await buildInsuranceWorkbookBuffer(db, {
        ids: ids.length > 0 ? ids : undefined,
        q: q || undefined,
        status: status || undefined,
      });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="mosque_insurances_export.xlsx"');
      return res.send(buf);
    } catch (err: any) {
      console.error('Excel insurances export error:', err);
      return res.status(500).send('خطا در تولید فایل اکسل بیمه‌نامه‌ها');
    }
  });

  router.get('/Admin/export/users-excel/', async (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');
    if (!access.isSuperuser) {
      return res.status(403).send('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل کاربران است.');
    }

    try {
      const idsParam = String(req.query.ids || '').trim();
      const userIds = idsParam ? parseSelectedIds(idsParam.split(',')) : [];
      const buf = await buildAllUsersWorkbookBuffer(db, {
        userIds: userIds.length > 0 ? userIds : undefined,
      });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="all_users_mosques_export.xlsx"');
      return res.send(buf);
    } catch (err: any) {
      console.error('Excel users export error:', err);
      return res.status(500).send('خطا در تولید فایل اکسل کاربران');
    }
  });

  // Admin index dashboard
  router.get('/Admin/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');

    const csrf = makeCsrfToken(access.rawToken);
    const visibleModels = REGISTERED_MODELS.filter((m) => canAccessModel(access, m.key));
    const grouped = new Map<string, AdminModelDef[]>();
    for (const model of visibleModels) {
      const list = grouped.get(model.appLabel) || [];
      list.push(model);
      grouped.set(model.appLabel, list);
    }

    const superuserToolbar = access.isSuperuser
      ? `<div class="quick-bar">
           <a href="/Admin/export/insurances-excel/" class="btn-excel">خروجی اکسل کامل همه بیمه‌نامه‌ها (هر کد رهگیری یک شیت)</a>
           <a href="/Admin/export/users-excel/" class="btn-excel" style="background:#0f4c3a;border-color:#0b3a2c;">خروجی اکسل کامل همه کاربران و مساجد</a>
           <a href="/Admin/forms-signup/" class="btn btn-amber">مدیریت کاربران و تعیین سطوح دسترسی</a>
         </div>`
      : `<div class="alert-ok" style="background:#eff6ff;color:#1e3a8a;border-color:#bfdbfe;">
           شما با سطح دسترسی <b>کارمند ادمین</b> وارد شده‌اید و صرفاً بخش‌های مجاز تعیین‌شده توسط سوپریوزر نمایش داده می‌شوند.
         </div>`;

    const sectionsHtml =
      visibleModels.length === 0
        ? `<div class="alert-err">هنوز هیچ بخشی برای حساب کاربری شما فعال نشده است. لطفاً با سوپریوزر تماس بگیرید.</div>`
        : Array.from(grouped.entries())
            .map(([appLabel, models]) => {
              const rowsHtml = models
                .map((m) => {
                  const countRow = db.prepare(`SELECT COUNT(*) as cnt FROM "${m.table}"`).get() as any;
                  const count = Number(countRow?.cnt || 0);
                  return `<tr>
                    <td><a href="/Admin/${encodeURIComponent(m.key)}/"><b>${escapeHtml(m.label)}</b></a></td>
                    <td style="width:120px;"><span class="badge">${escapeHtml(count)} رکورد</span></td>
                    <td style="width:160px;"><a href="/Admin/${encodeURIComponent(m.key)}/">مشاهده و مدیریت</a></td>
                  </tr>`;
                })
                .join('');
              return `<div class="card">
                <div class="card-header"><span>${escapeHtml(appLabel)}</span></div>
                <table><tbody>${rowsHtml}</tbody></table>
              </div>`;
            })
            .join('');

    const html = renderPage(
      'داشبورد مدیریت',
      `<h2 style="margin-top:0;">داشبورد مدیریت بیمه‌نامه‌ها، کاربران، مساجد و پرداخت‌ها</h2>
       ${superuserToolbar}
       ${sectionsHtml}`,
      access,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Add Staff/Portal User form (Superuser only)
  router.get('/Admin/forms-signup/add/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');
    if (!access.isSuperuser) {
      return res.status(403).send('فقط سوپریوزر مجاز به ایجاد کاربر جدید و تعیین سطح دسترسی است.');
    }

    const csrf = makeCsrfToken(access.rawToken);
    const err = String(req.query.err || '').trim();
    const permCheckboxes = REGISTERED_MODELS.map(
      (m) => `<label class="perm-item">
        <input type="checkbox" name="admin_sections" value="${escapeHtml(m.key)}" />
        <span>${escapeHtml(m.label)}</span>
      </label>`
    ).join('');

    const html = renderPage(
      'ایجاد کاربر / کارمند ادمین جدید',
      `<div class="breadcrumbs"><a href="/Admin/">خانه</a> / <a href="/Admin/forms-signup/">کاربران پرتال</a> / <b>افزودن کاربر جدید</b></div>
       ${err ? `<div class="alert-err">${escapeHtml(err)}</div>` : ''}
       <div class="card">
         <div class="card-header"><span>افزودن کاربر جدید و تعیین سطح دسترسی پنل ادمین</span></div>
         <div style="padding:20px;">
           <form method="post" action="/Admin/forms-signup/add/">
             <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
             <div class="form-row">
               <label for="f_username">نام کاربری</label>
               <input id="f_username" name="username" class="input" required dir="ltr" />
             </div>
             <div class="form-row">
               <label for="f_email">ایمیل</label>
               <input id="f_email" name="email" type="email" class="input" required dir="ltr" />
             </div>
             <div class="form-row">
               <label for="f_password">رمز عبور (حداقل ۶ کاراکتر)</label>
               <input id="f_password" name="password" type="password" class="input" required minlength="6" dir="ltr" />
             </div>
             <div class="form-row" style="padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
               <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:8px;">
                 <input type="checkbox" name="is_staff" value="1" />
                 <span>دسترسی ورود به پنل ادمین (/Admin/)</span>
               </label>
               <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                 <input type="checkbox" name="is_superuser" value="1" />
                 <span>ادمین کل / سوپریوزر (دسترسی کامل به تمام بخش‌ها، خروجی اکسل و مدیریت دسترسی‌ها)</span>
               </label>
             </div>
             <div class="form-row">
               <label>دسترسی به بخش‌های مشخص (برای کارمند ادمین):</label>
               <div class="perm-grid">${permCheckboxes}</div>
             </div>
             <div style="display:flex;gap:10px;margin-top:16px;">
               <button type="submit" class="btn">ذخیره کاربر</button>
               <a href="/Admin/forms-signup/" class="btn btn-secondary">انصراف</a>
             </div>
           </form>
         </div>
       </div>`,
      access,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  router.post('/Admin/forms-signup/add/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    if (!access.isSuperuser) {
      return res.status(403).send('فقط سوپریوزر مجاز به ایجاد کاربر جدید است.');
    }

    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '').trim();
    const isSuper = req.body?.is_superuser ? 1 : 0;
    const isStaff = isSuper || req.body?.is_staff ? 1 : 0;
    const rawSections = Array.isArray(req.body?.admin_sections)
      ? req.body.admin_sections
      : req.body?.admin_sections
        ? [req.body.admin_sections]
        : [];
    const safeSections = Array.from(parseAllowedSections(rawSections));

    if (!username || !email || password.length < 6) {
      return res.redirect(
        '/Admin/forms-signup/add/?err=' +
          encodeURIComponent('نام کاربری، ایمیل و رمز عبور حداقل ۶ کاراکتری الزامی است.')
      );
    }

    const dup = db
      .prepare('SELECT id FROM forms_signup WHERE username = ? OR email = ? LIMIT 1')
      .get(username, email) as any;
    if (dup) {
      return res.redirect(
        '/Admin/forms-signup/add/?err=' + encodeURIComponent('این نام کاربری یا ایمیل قبلاً ثبت شده است.')
      );
    }

    const hashed = hashPassword(password);
    db.prepare(
      'INSERT INTO forms_signup (username, password, email, is_staff, is_superuser, admin_sections, role) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(username, hashed, email, isStaff, isSuper, JSON.stringify(safeSections), isStaff ? 'auditor' : 'user');

    return res.redirect(
      '/Admin/forms-signup/?msg=' + encodeURIComponent(`کاربر "${username}" با موفقیت ایجاد شد.`)
    );
  });

  // Update User Permissions (Superuser only)
  router.post('/Admin/forms-signup/:id/permissions/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    if (!access.isSuperuser) {
      return res.status(403).send('فقط سوپریوزر مجاز به تغییر سطوح دسترسی است.');
    }

    const recId = parseInt(String(req.params.id || ''), 10);
    if (!Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('کاربر یافت نشد.');
    }
    const targetUser = db
      .prepare('SELECT id, username, is_superuser FROM forms_signup WHERE id = ?')
      .get(recId) as any;
    if (!targetUser) {
      return res.status(404).send('کاربر یافت نشد.');
    }

    const nextSuper = req.body?.is_superuser ? 1 : 0;
    const nextStaff = nextSuper || req.body?.is_staff ? 1 : 0;
    const rawSections = Array.isArray(req.body?.admin_sections)
      ? req.body.admin_sections
      : req.body?.admin_sections
        ? [req.body.admin_sections]
        : [];
    const safeSections = Array.from(parseAllowedSections(rawSections));

    // Prevent revoking the last remaining superuser
    if (Number(targetUser.is_superuser) === 1 && nextSuper === 0) {
      const otherSupers = db
        .prepare('SELECT COUNT(*) AS cnt FROM forms_signup WHERE is_superuser = 1 AND id != ?')
        .get(recId) as any;
      if (Number(otherSupers?.cnt || 0) === 0 && !hasEnvSuperuser()) {
        return res.redirect(
          `/Admin/forms-signup/${recId}/change/?err=` +
            encodeURIComponent('امکان لغو دسترسی آخرین سوپریوزر سامانه وجود ندارد.')
        );
      }
    }

    db.prepare(
      'UPDATE forms_signup SET is_staff = ?, is_superuser = ?, admin_sections = ?, role = ? WHERE id = ?'
    ).run(nextStaff, nextSuper, JSON.stringify(safeSections), nextStaff ? 'auditor' : 'user', recId);

    return res.redirect(
      `/Admin/forms-signup/${recId}/change/?msg=` +
        encodeURIComponent('سطح دسترسی پنل ادمین و بخش‌های مجاز با موفقیت ذخیره شد.')
    );
  });

  // Upload Official Policy File + Optional Immediate Issue (Insurance)
  router.post('/Admin/insurance-insurance/:id/upload-policy/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    if (!canAccessModel(access, 'insurance-insurance')) {
      return res.status(403).send('شما به بخش بیمه‌نامه‌ها دسترسی ندارید.');
    }

    const recId = parseInt(String(req.params.id || ''), 10);
    if (!Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('بیمه‌نامه یافت نشد.');
    }
    const insRow = db.prepare('SELECT * FROM Insurance_insurance WHERE id = ?').get(recId) as any;
    if (!insRow) {
      return res.status(404).send('بیمه‌نامه مورد نظر وجود ندارد.');
    }

    const rawDataUrl = String(req.body?.file_data_url || '').trim();
    const rawOriginalName = String(req.body?.file_name || '')
      .replace(/[^a-zA-Z0-9\u0600-\u06FF._ -]/g, '')
      .trim()
      .slice(0, 120);
    const approveAndIssue = req.body?.approve_and_issue === '1';

    let storedUrl = String(insRow.policy_image || '');
    let storedFileName = String(insRow.policy_file_name || '');

    if (rawDataUrl) {
      const parsed = detectPolicyFileFromDataUrl(rawDataUrl);
      if ('error' in parsed) {
        return res.redirect(
          `/Admin/insurance-insurance/${recId}/change/?err=` + encodeURIComponent(parsed.error)
        );
      }
      const safeDiskName = `policy_${recId}_${crypto.randomBytes(6).toString('hex')}${parsed.ext}`;
      const targetPath = path.resolve(POLICY_MEDIA_DIR, safeDiskName);
      if (!targetPath.startsWith(POLICY_MEDIA_DIR + path.sep)) {
        return res.status(403).send('مسیر ذخیره‌سازی نامعتبر است.');
      }
      fs.writeFileSync(targetPath, parsed.buffer);
      storedUrl = `/media/insurance_policies/${safeDiskName}`;
      storedFileName = rawOriginalName || `Bimeh_${insRow.tracking_code || recId}${parsed.ext}`;
    } else if (!approveAndIssue) {
      return res.redirect(
        `/Admin/insurance-insurance/${recId}/change/?err=` +
          encodeURIComponent('لطفاً فایل PDF یا تصویر بیمه‌نامه را انتخاب کنید.')
      );
    }

    if (approveAndIssue) {
      db.prepare(
        `UPDATE Insurance_insurance
         SET policy_image = ?, policy_file_name = ?, status = 'issued',
             issued_at = COALESCE(issued_at, datetime('now')),
             valid_until = COALESCE(valid_until, datetime('now', '+365 days')),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(storedUrl, storedFileName, recId);

      // Notify the mosque representative in their portal
      db.prepare(
        `INSERT INTO Insurance_notification
         (user_id, insurance_id, title, message, notif_type, channel, sender, is_read, created_at)
         VALUES (?, ?, ?, ?, 'status_change', 'all', 'سامانه بیمه مساجد', 0, datetime('now'))`
      ).run(
        insRow.signup_id,
        recId,
        'صدور و بارگذاری بیمه‌نامه رسمی مسجد',
        `بیمه‌نامه رسمی با کد رهگیری ${insRow.tracking_code || recId} تأیید و صادر شد و فایل رسمی آن در بخش «بیمه‌های من» قابل دانلود است.`
      );
    } else {
      db.prepare(
        `UPDATE Insurance_insurance
         SET policy_image = ?, policy_file_name = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(storedUrl, storedFileName, recId);
    }

    return res.redirect(
      `/Admin/insurance-insurance/${recId}/change/?msg=` +
        encodeURIComponent(
          approveAndIssue
            ? 'بیمه‌نامه تأیید و صادر شد و فایل رسمی با موفقیت در پورتال کاربر قرار گرفت.'
            : 'فایل رسمی بیمه‌نامه با موفقیت بارگذاری و ذخیره شد.'
        )
    );
  });

  // Bulk Action Handler for EVERY model
  router.post('/Admin/:modelKey/action/', async (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    if (!model) return res.status(404).send('مدل مورد نظر یافت نشد.');
    if (!canAccessModel(access, model.key)) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }

    const action = String(req.body?.action || '').trim();
    const ids = parseSelectedIds(req.body?.selected_ids);
    if (!action) {
      return res.redirect(
        `/Admin/${encodeURIComponent(model.key)}/?err=` + encodeURIComponent('لطفاً یک عملیات گروهی انتخاب کنید.')
      );
    }
    if (ids.length === 0) {
      return res.redirect(
        `/Admin/${encodeURIComponent(model.key)}/?err=` + encodeURIComponent('لطفاً حداقل یک رکورد را انتخاب کنید.')
      );
    }

    const placeholders = ids.map(() => '?').join(', ');

    // Excel export bulk actions (Superuser only)
    if (model.key === 'insurance-insurance' && action === 'export_excel') {
      if (!access.isSuperuser) {
        return res.status(403).send('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل است.');
      }
      const buf = await buildInsuranceWorkbookBuffer(db, { ids });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="selected_insurances_export.xlsx"');
      return res.send(buf);
    }

    if (model.key === 'forms-signup' && action === 'export_users_excel') {
      if (!access.isSuperuser) {
        return res.status(403).send('فقط ادمین کل (سوپریوزر) مجاز به دریافت خروجی اکسل است.');
      }
      const buf = await buildAllUsersWorkbookBuffer(db, { userIds: ids });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="selected_users_export.xlsx"');
      return res.send(buf);
    }

    let message = 'عملیات گروهی با موفقیت انجام شد.';

    if (model.key === 'insurance-insurance') {
      if (action === 'mark_approved') {
        db.prepare(
          `UPDATE Insurance_insurance SET status = 'approved', quote_received_at = datetime('now'), updated_at = datetime('now') WHERE id IN (${placeholders})`
        ).run(...ids);
        message = `${ids.length} پرونده بیمه‌ای تأیید (آماده پرداخت) شد.`;
      } else if (action === 'mark_issued') {
        db.prepare(
          `UPDATE Insurance_insurance
           SET status = 'issued',
               issued_at = COALESCE(issued_at, datetime('now')),
               valid_until = COALESCE(valid_until, datetime('now', '+365 days')),
               updated_at = datetime('now')
           WHERE id IN (${placeholders})`
        ).run(...ids);
        message = `${ids.length} بیمه‌نامه تأیید و صادر نهایی شد.`;
      } else if (action === 'mark_rejected') {
        db.prepare(
          `UPDATE Insurance_insurance SET status = 'rejected', updated_at = datetime('now') WHERE id IN (${placeholders})`
        ).run(...ids);
        message = `${ids.length} پرونده بیمه‌ای رد شد.`;
      } else if (action === 'delete_selected') {
        db.prepare(`DELETE FROM Insurance_insurance WHERE id IN (${placeholders})`).run(...ids);
        message = `${ids.length} رکورد حذف شد.`;
      }
    } else if (model.key === 'insurance-endorsementrequest') {
      if (action === 'approve_endorsements') {
        for (const eid of ids) {
          const endRow = db
            .prepare('SELECT id, insurance_id, endorsement_number FROM Insurance_endorsementrequest WHERE id = ?')
            .get(eid) as any;
          if (!endRow) continue;
          const endNum = endRow.endorsement_number || `الحاقیه - #${eid}`;
          db.prepare(
            `UPDATE Insurance_endorsementrequest SET status = 'approved', endorsement_number = ?, reviewed_at = datetime('now') WHERE id = ?`
          ).run(endNum, eid);
        }
        message = `${ids.length} درخواست الحاقیه تأیید و صادر شد.`;
      } else if (action === 'reject_endorsements') {
        db.prepare(
          `UPDATE Insurance_endorsementrequest SET status = 'rejected', reviewed_at = datetime('now') WHERE id IN (${placeholders})`
        ).run(...ids);
        message = `${ids.length} درخواست الحاقیه رد شد.`;
      } else if (action === 'delete_selected') {
        db.prepare(`DELETE FROM Insurance_endorsementrequest WHERE id IN (${placeholders})`).run(...ids);
        message = `${ids.length} رکورد حذف شد.`;
      }
    } else if (model.key === 'insurance-document') {
      if (action === 'verify_documents') {
        db.prepare(
          `UPDATE Insurance_document SET status = 'verified', rejection_reason = '' WHERE id IN (${placeholders})`
        ).run(...ids);
        message = `${ids.length} مدرک تأیید شد.`;
      } else if (action === 'reject_documents') {
        db.prepare(`UPDATE Insurance_document SET status = 'rejected' WHERE id IN (${placeholders})`).run(...ids);
        message = `${ids.length} مدرک رد شد.`;
      } else if (action === 'delete_selected') {
        db.prepare(`DELETE FROM Insurance_document WHERE id IN (${placeholders})`).run(...ids);
        message = `${ids.length} مدرک حذف شد.`;
      }
    } else if (model.key === 'insurance-loginbanner' || model.key === 'insurance-loginannouncement') {
      if (action === 'activate_selected') {
        db.prepare(`UPDATE "${model.table}" SET is_active = 1 WHERE id IN (${placeholders})`).run(...ids);
        message = `${ids.length} مورد فعال شد.`;
      } else if (action === 'deactivate_selected') {
        db.prepare(`UPDATE "${model.table}" SET is_active = 0 WHERE id IN (${placeholders})`).run(...ids);
        message = `${ids.length} مورد غیرفعال شد.`;
      } else if (action === 'delete_selected') {
        db.prepare(`DELETE FROM "${model.table}" WHERE id IN (${placeholders})`).run(...ids);
        message = `${ids.length} مورد حذف شد.`;
      }
    } else if (model.key === 'forms-signup') {
      if (action === 'grant_staff_access') {
        if (!access.isSuperuser) return res.status(403).send('فقط سوپریوزر مجاز است.');
        db.prepare(`UPDATE forms_signup SET is_staff = 1, role = 'auditor' WHERE id IN (${placeholders})`).run(...ids);
        message = `دسترسی ورود به پنل ادمین برای ${ids.length} کاربر فعال شد. برای انتخاب بخش‌های مجاز، وارد صفحه ویرایش کاربر شوید.`;
      } else if (action === 'revoke_admin_access') {
        if (!access.isSuperuser) return res.status(403).send('فقط سوپریوزر مجاز است.');
        const safeIds = ids.filter((id) => id !== access.uid);
        if (safeIds.length > 0) {
          const sph = safeIds.map(() => '?').join(', ');
          db.prepare(
            `UPDATE forms_signup SET is_staff = 0, is_superuser = 0, admin_sections = '[]', role = 'user' WHERE id IN (${sph})`
          ).run(...safeIds);
        }
        message = `دسترسی پنل ادمین برای ${safeIds.length} کاربر لغو شد.`;
      } else if (action === 'delete_selected') {
        const safeIds = ids.filter((id) => id !== access.uid);
        if (safeIds.length > 0) {
          const sph = safeIds.map(() => '?').join(', ');
          db.prepare(`DELETE FROM forms_signup WHERE id IN (${sph})`).run(...safeIds);
        }
        message = `${safeIds.length} کاربر حذف شد.`;
      }
    } else if (action === 'delete_selected') {
      db.prepare(`DELETE FROM "${model.table}" WHERE id IN (${placeholders})`).run(...ids);
      message = `${ids.length} رکورد حذف شد.`;
    }

    return res.redirect(`/Admin/${encodeURIComponent(model.key)}/?msg=${encodeURIComponent(message)}`);
  });

  // Model list view
  router.get('/Admin/:modelKey/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    if (!model) {
      return res.status(404).send('مدل مورد نظر یافت نشد.');
    }
    if (!canAccessModel(access, model.key)) {
      return res.status(403).send('شما به این بخش از پنل مدیریت دسترسی ندارید.');
    }

    const csrf = makeCsrfToken(access.rawToken);
    const q = String(req.query.q || '').trim();
    const statusFilter = String(req.query.status || '').trim();
    const msg = String(req.query.msg || '').trim();
    const err = String(req.query.err || '').trim();
    const tableCols = getTableColumns(model.table);
    const displayCols = model.listColumns.filter((c) => tableCols.includes(c));
    const safeSearchCols = model.searchColumns.filter((c) => tableCols.includes(c));

    const whereClauses: string[] = [];
    const params: any[] = [];
    if (q && safeSearchCols.length > 0) {
      whereClauses.push(`(${safeSearchCols.map((c) => `CAST("${c}" AS TEXT) LIKE ?`).join(' OR ')})`);
      params.push(...safeSearchCols.map(() => `%${q}%`));
    }
    if (model.key === 'insurance-insurance' && statusFilter) {
      whereClauses.push('status = ?');
      params.push(statusFilter);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM "${model.table}" ${whereSql} ORDER BY id DESC LIMIT 200`)
      .all(...params) as any[];

    const headerCells =
      `<th style="width:36px;text-align:center;"><input type="checkbox" id="select-all-rows" title="انتخاب همه" /></th>` +
      displayCols.map((c) => `<th>${escapeHtml(c)}</th>`).join('') +
      '<th>عملیات</th>';

    const bodyRows =
      rows.length === 0
        ? `<tr><td colspan="${displayCols.length + 2}" style="text-align:center;color:#64748b;padding:24px;">رکوردی یافت نشد.</td></tr>`
        : rows
            .map((row) => {
              const cells = displayCols
                .map((col, idx) => {
                  if (idx === 0) {
                    return `<td><a href="/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(row.id))}/change/"><b>#${escapeHtml(row[col])}</b></a></td>`;
                  }
                  if (model.key === 'insurance-insurance' && col === 'status') {
                    const meta = INSURANCE_STATUS_LABELS[String(row[col] || '')];
                    if (meta) {
                      return `<td><span style="background:${meta.bg};color:${meta.color};padding:3px 8px;border-radius:6px;font-weight:700;font-size:11px;white-space:nowrap;">${escapeHtml(meta.label)}</span></td>`;
                    }
                  }
                  if (model.key === 'insurance-insurance' && col === 'policy_image') {
                    const url = String(row[col] || '').trim();
                    if (url && isSafeBannerUrl(url)) {
                      return `<td><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="background:#dcfce7;color:#166534;padding:3px 8px;border-radius:6px;font-weight:700;font-size:11px;">فایل بارگذاری شده</a></td>`;
                    }
                    return `<td><span style="background:#fef3c7;color:#92400e;padding:3px 8px;border-radius:6px;font-size:11px;">در انتظار آپلود</span></td>`;
                  }
                  if (model.key === 'forms-signup' && (col === 'is_staff' || col === 'is_superuser' || col === 'is_phone_verified')) {
                    const yes = Number(row[col]) === 1;
                    return `<td><span style="background:${yes ? '#d1fae5' : '#f1f5f9'};color:${yes ? '#065f46' : '#64748b'};padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;">${yes ? 'بله' : 'خیر'}</span></td>`;
                  }
                  if (model.key === 'forms-otpcode' && col === 'code') {
                    return `<td><span style="font-family:monospace;font-size:13px;font-weight:700;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;padding:3px 10px;border-radius:6px;direction:ltr;display:inline-block;">${escapeHtml(row[col] ?? '—')}</span></td>`;
                  }
                  if (model.key === 'forms-otpcode' && col === 'purpose') {
                    const pMap: Record<string, string> = {
                      signup: 'تأیید ثبت‌نام',
                      login: 'ورود یکبار مصرف',
                      reset_password: 'بازیابی رمز عبور',
                    };
                    return `<td>${escapeHtml(pMap[String(row[col] || '')] || String(row[col] || '—'))}</td>`;
                  }
                  if (model.key === 'forms-otpcode' && (col === 'is_verified' || col === 'consumed')) {
                    const yes = Number(row[col]) === 1;
                    const label = col === 'is_verified' ? (yes ? 'تأیید شده' : 'تأیید نشده') : (yes ? 'بله' : 'فعال');
                    return `<td><span style="background:${yes ? (col === 'is_verified' ? '#d1fae5' : '#e2e8f0') : '#fef3c7'};color:${yes ? (col === 'is_verified' ? '#065f46' : '#475569') : '#92400e'};padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;">${label}</span></td>`;
                  }
                  const val = escapeHtml(row[col] ?? '—');
                  return `<td>${val}</td>`;
                })
                .join('');

              const actionLinkLabel =
                model.key === 'insurance-insurance'
                  ? 'تأیید / آپلود بیمه‌نامه'
                  : model.key === 'forms-signup' && access.isSuperuser
                    ? 'ویرایش / سطح دسترسی'
                    : 'ویرایش / جزئیات';

              return `<tr>
                <td style="text-align:center;"><input type="checkbox" class="row-select-cb" name="selected_ids" value="${escapeHtml(String(row.id))}" /></td>
                ${cells}
                <td style="white-space:nowrap;"><a href="/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(row.id))}/change/" style="font-weight:700;">${actionLinkLabel}</a></td>
              </tr>`;
            })
            .join('');

    const extraHeaderBtns: string[] = [];
    if (model.key === 'insurance-loginbanner') {
      extraHeaderBtns.push(
        `<a href="/Admin/insurance-loginbanner/add/" class="btn-link" style="background:#f59e0b;color:#111827;border-color:#f59e0b;font-weight:700;">+ افزودن بنر جدید</a>`
      );
    } else if (model.key === 'insurance-loginannouncement') {
      extraHeaderBtns.push(
        `<a href="/Admin/insurance-loginannouncement/add/" class="btn-link" style="background:#f59e0b;color:#111827;border-color:#f59e0b;font-weight:700;">+ افزودن اطلاعیه جدید</a>`
      );
    } else if (model.key === 'forms-signup' && access.isSuperuser) {
      extraHeaderBtns.push(
        `<a href="/Admin/forms-signup/add/" class="btn-link" style="background:#f59e0b;color:#111827;border-color:#f59e0b;font-weight:700;">+ افزودن کاربر / کارمند</a>`,
        `<a href="/Admin/export/users-excel/" class="btn-excel">خروجی اکسل همه کاربران و مساجد</a>`
      );
    } else if (model.key === 'insurance-insurance' && access.isSuperuser) {
      const exportParams = new URLSearchParams();
      if (q) exportParams.set('q', q);
      if (statusFilter) exportParams.set('status', statusFilter);
      const exportHref = `/Admin/export/insurances-excel/${exportParams.toString() ? '?' + exportParams.toString() : ''}`;
      extraHeaderBtns.push(
        `<a href="${escapeHtml(exportHref)}" class="btn-excel">خروجی اکسل این کوئری (هر کد رهگیری یک شیت)</a>`
      );
    }

    const statusFilterHtml =
      model.key === 'insurance-insurance'
        ? `<select name="status" class="input" style="width:185px;">
             <option value="">همه وضعیت‌ها</option>
             <option value="issuing" ${statusFilter === 'issuing' ? 'selected' : ''}>در صف صدور (پرداخت شده)</option>
             <option value="paid" ${statusFilter === 'paid' ? 'selected' : ''}>پرداخت شده</option>
             <option value="payment_completed" ${statusFilter === 'payment_completed' ? 'selected' : ''}>پرداخت تکمیل‌شده</option>
             <option value="issued" ${statusFilter === 'issued' ? 'selected' : ''}>بیمه‌نامه فعال</option>
             <option value="pending_review" ${statusFilter === 'pending_review' ? 'selected' : ''}>در انتظار بررسی</option>
             <option value="approved" ${statusFilter === 'approved' ? 'selected' : ''}>تأیید شده</option>
             <option value="rejected" ${statusFilter === 'rejected' ? 'selected' : ''}>رد شده</option>
           </select>`
        : '';

    const actionsList = getActionsForModel(model.key, access.isSuperuser);
    const actionsOptionsHtml = actionsList
      .map((a) => `<option value="${escapeHtml(a.value)}">${escapeHtml(a.label)}</option>`)
      .join('');

    const html = renderPage(
      model.label,
      `<div class="breadcrumbs"><a href="/Admin/">خانه</a> / ${escapeHtml(model.appLabel)} / <b>${escapeHtml(model.label)}</b></div>
       ${msg ? `<div class="alert-ok">${escapeHtml(msg)}</div>` : ''}
       ${err ? `<div class="alert-err">${escapeHtml(err)}</div>` : ''}
       <div class="card">
         <div class="card-header">
           <span>${escapeHtml(model.label)} (${escapeHtml(rows.length)} رکورد)</span>
           <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
             ${extraHeaderBtns.join('')}
             <form method="get" action="/Admin/${encodeURIComponent(model.key)}/" style="display:flex;gap:6px;margin:0;flex-wrap:wrap;align-items:center;">
               ${statusFilterHtml}
               <input name="q" value="${escapeHtml(q)}" placeholder="جستجو..." class="input" style="width:200px;background:#fff;" />
               <button type="submit" class="btn-link">جستجو / فیلتر</button>
             </form>
           </div>
         </div>

         <form method="post" action="/Admin/${encodeURIComponent(model.key)}/action/" id="bulk-action-form">
           <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
           <div class="action-bar">
             <label for="bulk-action-select" style="font-size:12px;font-weight:700;color:#334155;">عملیات گروهی:</label>
             <select id="bulk-action-select" name="action" class="input" style="width:auto;min-width:260px;">
               <option value="">--------- انتخاب عملیات ---------</option>
               ${actionsOptionsHtml}
             </select>
             <button type="submit" class="btn" style="padding:7px 14px;font-size:12px;">اجرا</button>
             <span id="selected-counter" style="font-size:12px;color:#475569;margin-right:auto;">۰ رکورد انتخاب شده</span>
           </div>

           <div class="scroll-x">
             <table>
               <thead><tr>${headerCells}</tr></thead>
               <tbody>${bodyRows}</tbody>
             </table>
           </div>
         </form>
       </div>
       <script>
         (function(){
           var master = document.getElementById('select-all-rows');
           var boxes = Array.prototype.slice.call(document.querySelectorAll('.row-select-cb'));
           var counter = document.getElementById('selected-counter');
           function updateCount(){
             var n = boxes.filter(function(b){ return b.checked; }).length;
             if(counter) counter.textContent = n + ' از ' + boxes.length + ' رکورد انتخاب شده';
           }
           if(master){
             master.addEventListener('change', function(){
               boxes.forEach(function(b){ b.checked = master.checked; });
               updateCount();
             });
           }
           boxes.forEach(function(b){
             b.addEventListener('change', function(){
               if(master) master.checked = boxes.length > 0 && boxes.every(function(x){ return x.checked; });
               updateCount();
             });
           });
           updateCount();
         })();
       </script>`,
      access,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Add LoginBanner form (GET)
  router.get('/Admin/insurance-loginbanner/add/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');
    if (!canAccessModel(access, 'insurance-loginbanner')) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }

    const csrf = makeCsrfToken(access.rawToken);
    const err = String(req.query.err || '').trim();

    const html = renderPage(
      'افزودن بنر جدید اسلایدر',
      `<div class="breadcrumbs"><a href="/Admin/">خانه</a> / <a href="/Admin/insurance-loginbanner/">بنرهای اسلایدر صفحه ورود</a> / <b>افزودن بنر جدید</b></div>
       ${err ? `<div class="alert-err">${escapeHtml(err)}</div>` : ''}
       <div class="card">
         <div class="card-header"><span>افزودن بنر جدید اسلایدر صفحه ورود (نسبت پیشنهادی ۴ به ۱ — مثلاً 800×200)</span></div>
         <div style="padding:20px;">
           <form method="post" action="/Admin/insurance-loginbanner/add/">
             <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
             <div class="form-row">
               <label for="f_title">عنوان بنر</label>
               <input id="f_title" name="title" class="input" required placeholder="مثلاً: پوشش جامع حوادث و آتش‌سوزی مساجد" />
             </div>
             <div class="form-row">
               <label for="f_image">نشانی تصویر بنر (URL با http/https یا مسیر /)</label>
               <input id="f_image" name="image" class="input" required placeholder="https://example.com/banner-800x200.jpg" dir="ltr" />
             </div>
             <div class="form-row">
               <label for="f_link">لینک مقصد منحصر‌به‌فرد هنگام کلیک (اختیاری)</label>
               <input id="f_link" name="link" class="input" placeholder="https://example.com" dir="ltr" />
             </div>
             <div class="form-row">
               <label for="f_order">ترتیب نمایش (عدد کوچکتر اولویت بالاتر)</label>
               <input id="f_order" name="order" type="number" value="0" class="input" />
             </div>
             <div class="form-row">
               <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                 <input type="checkbox" name="is_active" value="1" checked />
                 <span>فعال و قابل نمایش در اسلایدر صفحه ورود</span>
               </label>
             </div>
             <div style="display:flex;gap:10px;margin-top:16px;">
               <button type="submit" class="btn">ذخیره بنر</button>
               <a href="/Admin/insurance-loginbanner/" class="btn btn-secondary">انصراف</a>
             </div>
           </form>
         </div>
       </div>`,
      access,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Add LoginBanner handler (POST)
  router.post('/Admin/insurance-loginbanner/add/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    if (!canAccessModel(access, 'insurance-loginbanner')) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }

    const title = String(req.body?.title || '').trim();
    const image = String(req.body?.image || '').trim();
    const link = String(req.body?.link || '').trim();
    const orderVal = Number.isFinite(Number(req.body?.order)) ? parseInt(String(req.body.order), 10) : 0;
    const isActive = req.body?.is_active ? 1 : 0;

    if (!title || !isSafeBannerUrl(image)) {
      return res.redirect(
        '/Admin/insurance-loginbanner/add/?err=' +
          encodeURIComponent('عنوان و نشانی معتبر تصویر (شروع‌شده با https:// یا /) الزامی است.')
      );
    }
    if (link && !isSafeBannerUrl(link)) {
      return res.redirect(
        '/Admin/insurance-loginbanner/add/?err=' +
          encodeURIComponent('لینک مقصد باید با https://، http:// یا / شروع شود.')
      );
    }
    if (link) {
      const dup = db
        .prepare('SELECT id FROM Insurance_loginbanner WHERE link = ? LIMIT 1')
        .get(link) as any;
      if (dup) {
        return res.redirect(
          '/Admin/insurance-loginbanner/add/?err=' +
            encodeURIComponent('این لینک قبلاً برای بنر دیگری ثبت شده است. لطفاً لینک منحصر‌به‌فرد وارد کنید.')
        );
      }
    }

    db.prepare(
      `INSERT INTO Insurance_loginbanner (title, image, link, "order", is_active, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`
    ).run(title, image, link, orderVal, isActive);

    return res.redirect(
      '/Admin/insurance-loginbanner/?msg=' + encodeURIComponent('بنر جدید با موفقیت به اسلایدر اضافه شد.')
    );
  });

  // Add LoginAnnouncement form (GET)
  router.get('/Admin/insurance-loginannouncement/add/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');
    if (!canAccessModel(access, 'insurance-loginannouncement')) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }

    const csrf = makeCsrfToken(access.rawToken);
    const err = String(req.query.err || '').trim();

    const html = renderPage(
      'افزودن اطلاعیه جدید صفحه ورود',
      `<div class="breadcrumbs"><a href="/Admin/">خانه</a> / <a href="/Admin/insurance-loginannouncement/">اطلاعیه‌های صفحه ورود</a> / <b>افزودن اطلاعیه جدید</b></div>
       ${err ? `<div class="alert-err">${escapeHtml(err)}</div>` : ''}
       <div class="card">
         <div class="card-header"><span>افزودن اطلاعیه تک‌خطی بالای فرم ورود و ثبت‌نام</span></div>
         <div style="padding:20px;">
           <form method="post" action="/Admin/insurance-loginannouncement/add/">
             <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
             <div class="form-row">
               <label for="f_text">متن اطلاعیه (تک‌خطی — حداکثر ۲۸۰ کاراکتر)</label>
               <input id="f_text" name="text" maxlength="280" class="input" required placeholder="مثلاً: ثبت‌نام بیمه‌نامه جامع مساجد آغاز شد." />
             </div>
             <div class="form-row">
               <label for="f_order">ترتیب نمایش (عدد کوچکتر اولویت بالاتر)</label>
               <input id="f_order" name="order" type="number" value="0" class="input" />
             </div>
             <div class="form-row">
               <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                 <input type="checkbox" name="is_active" value="1" checked />
                 <span>فعال و قابل نمایش در نوار اطلاعیه بالای صفحه ورود</span>
               </label>
             </div>
             <div style="display:flex;gap:10px;margin-top:16px;">
               <button type="submit" class="btn">ذخیره اطلاعیه</button>
               <a href="/Admin/insurance-loginannouncement/" class="btn btn-secondary">انصراف</a>
             </div>
           </form>
         </div>
       </div>`,
      access,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Add LoginAnnouncement handler (POST)
  router.post('/Admin/insurance-loginannouncement/add/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    if (!canAccessModel(access, 'insurance-loginannouncement')) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }

    const text = String(req.body?.text || '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 280);
    const orderVal = Number.isFinite(Number(req.body?.order)) ? parseInt(String(req.body.order), 10) : 0;
    const isActive = req.body?.is_active ? 1 : 0;

    if (!text) {
      return res.redirect(
        '/Admin/insurance-loginannouncement/add/?err=' +
          encodeURIComponent('متن اطلاعیه نمی‌تواند خالی باشد.')
      );
    }

    db.prepare(
      `INSERT INTO Insurance_loginannouncement (text, "order", is_active, created_at)
       VALUES (?, ?, ?, datetime('now'))`
    ).run(text, orderVal, isActive);

    return res.redirect(
      '/Admin/insurance-loginannouncement/?msg=' + encodeURIComponent('اطلاعیه جدید با موفقیت ثبت شد.')
    );
  });

  // Model detail / edit view
  router.get('/Admin/:modelKey/:id/change/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access) return res.redirect('/Admin/login/');

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    const recId = parseInt(String(req.params.id || ''), 10);
    if (!model || !Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('رکورد یافت نشد.');
    }
    if (!canAccessModel(access, model.key)) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }

    const row = db.prepare(`SELECT * FROM "${model.table}" WHERE id = ?`).get(recId) as any;
    if (!row) {
      return res.status(404).send('رکورد مورد نظر در دیتابیس وجود ندارد.');
    }

    const csrf = makeCsrfToken(access.rawToken);
    const cols = getTableColumns(model.table);
    const msg = String(req.query.msg || '').trim();
    const err = String(req.query.err || '').trim();

    // Special Policy Approval & Official File Upload Panel for Insurance_insurance
    let specialTopCard = '';
    if (model.key === 'insurance-insurance') {
      const currentFileUrl = String(row.policy_image || '').trim();
      const currentFileName = String(row.policy_file_name || '').trim();
      const statusMeta = INSURANCE_STATUS_LABELS[String(row.status || '')] || {
        label: String(row.status || 'نامشخص'),
        bg: '#f1f5f9',
        color: '#334155',
      };
      const excelSingleBtn = access.isSuperuser
        ? `<a href="/Admin/export/insurances-excel/?ids=${encodeURIComponent(String(recId))}" class="btn-excel">خروجی اکسل کامل این بیمه‌نامه</a>`
        : '';

      specialTopCard = `
        <div class="card" style="border-color:#0f4c3a;">
          <div class="card-header" style="background:#0f4c3a;">
            <span>تأیید صدور و بارگذاری فایل رسمی بیمه‌نامه (جهت نمایش در پورتال کاربر)</span>
            ${excelSingleBtn}
          </div>
          <div style="padding:20px;">
            <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin-bottom:16px;padding:12px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;">
              <div>کد رهگیری: <b style="font-family:monospace;">${escapeHtml(row.tracking_code || recId)}</b></div>
              <div>وضعیت فعلی: <span style="background:${statusMeta.bg};color:${statusMeta.color};padding:3px 9px;border-radius:6px;font-weight:700;font-size:12px;">${escapeHtml(statusMeta.label)}</span></div>
              <div>فایل فعلی: ${
                currentFileUrl && isSafeBannerUrl(currentFileUrl)
                  ? `<a href="${escapeHtml(currentFileUrl)}" target="_blank" rel="noopener noreferrer" style="font-weight:700;color:#0f766e;">${escapeHtml(currentFileName || 'مشاهده / دانلود فایل فعلی')}</a>`
                  : '<span style="color:#b45309;font-weight:600;">هنوز بارگذاری نشده است</span>'
              }</div>
            </div>
            <form method="post" action="/Admin/insurance-insurance/${encodeURIComponent(String(recId))}/upload-policy/" id="policy-upload-form">
              <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
              <input type="hidden" name="file_name" id="policy-file-name-input" value="" />
              <input type="hidden" name="file_data_url" id="policy-file-data-input" value="" />
              <div class="form-row">
                <label for="policy-file-picker">انتخاب فایل بیمه‌نامه رسمی (PDF، JPG، PNG یا WEBP — حداکثر ۱۰ مگابایت)</label>
                <input id="policy-file-picker" type="file" accept=".pdf,image/png,image/jpeg,image/webp" class="input" />
                <div id="policy-file-status" style="font-size:12px;color:#475569;margin-top:6px;"></div>
              </div>
              <div class="form-row">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                  <input type="checkbox" name="approve_and_issue" value="1" checked />
                  <span><b>تأیید و فعال‌سازی بیمه‌نامه (issued)</b> همزمان با ثبت — بیمه‌نامه فوراً در کارتابل «بیمه‌های من» کاربر فعال و قابل دانلود می‌شود</span>
                </label>
              </div>
              <button type="submit" id="policy-upload-submit" class="btn">تأیید و بارگذاری فایل در پورتال کاربر</button>
            </form>
          </div>
        </div>
        <script>
          (function(){
            var picker = document.getElementById('policy-file-picker');
            var nameIn = document.getElementById('policy-file-name-input');
            var dataIn = document.getElementById('policy-file-data-input');
            var statusEl = document.getElementById('policy-file-status');
            var btn = document.getElementById('policy-upload-submit');
            if(!picker) return;
            picker.addEventListener('change', function(){
              var file = picker.files && picker.files[0];
              if(!file){
                nameIn.value = '';
                dataIn.value = '';
                statusEl.textContent = '';
                return;
              }
              if(file.size > 10 * 1024 * 1024){
                statusEl.textContent = 'حجم فایل نباید بیشتر از ۱۰ مگابایت باشد.';
                statusEl.style.color = '#b91c1c';
                picker.value = '';
                return;
              }
              btn.disabled = true;
              statusEl.textContent = 'در حال آماده‌سازی فایل...';
              statusEl.style.color = '#0f766e';
              var reader = new FileReader();
              reader.onload = function(){
                nameIn.value = file.name;
                dataIn.value = String(reader.result || '');
                statusEl.textContent = 'فایل آماده بارگذاری است: ' + file.name;
                btn.disabled = false;
              };
              reader.onerror = function(){
                statusEl.textContent = 'خطا در خواندن فایل انتخاب‌شده.';
                statusEl.style.color = '#b91c1c';
                btn.disabled = false;
              };
              reader.readAsDataURL(file);
            });
          })();
        </script>`;
    }

    // Special Superuser RBAC Permissions Panel for forms_signup
    if (model.key === 'forms-signup' && access.isSuperuser) {
      const userSections = parseAllowedSections(row.admin_sections);
      const isUserStaff = Number(row.is_staff) === 1;
      const isUserSuper = Number(row.is_superuser) === 1;
      const permItemsHtml = REGISTERED_MODELS.map((m) => {
        const checked = isUserSuper || userSections.has(m.key) ? 'checked' : '';
        return `<label class="perm-item">
          <input type="checkbox" name="admin_sections" value="${escapeHtml(m.key)}" ${checked} />
          <span>${escapeHtml(m.label)}</span>
        </label>`;
      }).join('');

      specialTopCard = `
        <div class="card" style="border-color:#0f4c3a;">
          <div class="card-header" style="background:#0f4c3a;">
            <span>مدیریت سطح دسترسی پنل ادمین و بخش‌های مجاز (ویژه سوپریوزر)</span>
            <a href="/Admin/export/users-excel/?ids=${encodeURIComponent(String(recId))}" class="btn-excel">خروجی اکسل کامل این کاربر</a>
          </div>
          <div style="padding:20px;">
            <form method="post" action="/Admin/forms-signup/${encodeURIComponent(String(recId))}/permissions/">
              <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
              <div class="form-row" style="padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:8px;">
                  <input type="checkbox" name="is_staff" value="1" ${isUserStaff ? 'checked' : ''} />
                  <span><b>دسترسی ورود به پنل ادمین (/Admin/)</b></span>
                </label>
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                  <input type="checkbox" name="is_superuser" value="1" ${isUserSuper ? 'checked' : ''} />
                  <span><b>ادمین کل / سوپریوزر</b> (دسترسی به تمام بخش‌ها، خروجی اکسل و تعیین سطوح دسترسی)</span>
                </label>
              </div>
              <div class="form-row">
                <label>بخش‌های مشخص مجاز برای این کاربر (در صورت کارمند ادمین بودن):</label>
                <div class="perm-grid">${permItemsHtml}</div>
              </div>
              <button type="submit" class="btn">ذخیره سطوح دسترسی</button>
            </form>
          </div>
        </div>`;
    }

    const hiddenPrivilegeCols = new Set(['is_staff', 'is_superuser', 'admin_sections']);
    const fieldsHtml = cols
      .filter((col) => !(model.key === 'forms-signup' && hiddenPrivilegeCols.has(col)))
      .map((col) => {
        const val = row[col] ?? '';
        const isReadonly = col === 'id' || col === 'created_at' || col === 'create_date';
        if (model.key === 'insurance-insurance' && col === 'status') {
          const opts = Object.entries(INSURANCE_STATUS_LABELS)
            .map(
              ([k, meta]) =>
                `<option value="${escapeHtml(k)}" ${String(val) === k ? 'selected' : ''}>${escapeHtml(meta.label)} (${escapeHtml(k)})</option>`
            )
            .join('');
          return `<div class="form-row">
            <label for="f_${escapeHtml(col)}">وضعیت پرونده (status)</label>
            <select id="f_${escapeHtml(col)}" name="${escapeHtml(col)}" class="input">${opts}</select>
          </div>`;
        }
        return `<div class="form-row">
          <label for="f_${escapeHtml(col)}">${escapeHtml(col)}</label>
          <input id="f_${escapeHtml(col)}" name="${escapeHtml(col)}" value="${escapeHtml(val)}" class="input" ${isReadonly ? 'readonly style="background:#f1f5f9;"' : ''} />
        </div>`;
      })
      .join('');

    const html = renderPage(
      `ویرایش ${model.label} #${recId}`,
      `<div class="breadcrumbs"><a href="/Admin/">خانه</a> / <a href="/Admin/${encodeURIComponent(model.key)}/">${escapeHtml(model.label)}</a> / <b>#${escapeHtml(recId)}</b></div>
       ${msg ? `<div class="alert-ok">${escapeHtml(msg)}</div>` : ''}
       ${err ? `<div class="alert-err">${escapeHtml(err)}</div>` : ''}
       ${specialTopCard}
       <div class="card">
         <div class="card-header"><span>ویرایش فیلدهای رکورد #${escapeHtml(recId)} — ${escapeHtml(model.label)}</span></div>
         <div style="padding:20px;">
           <form method="post" action="/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(recId))}/change/">
             <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
             ${fieldsHtml}
             <div style="display:flex;gap:10px;margin-top:16px;">
               <button type="submit" class="btn">ذخیره تغییرات</button>
               <a href="/Admin/${encodeURIComponent(model.key)}/" class="btn btn-secondary">بازگشت به لیست</a>
             </div>
           </form>
           <form method="post" action="/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(recId))}/delete/" style="margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0;">
             <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrf)}" />
             <button type="submit" class="btn btn-danger">حذف این رکورد</button>
           </form>
         </div>
       </div>`,
      access,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Model update handler
  router.post('/Admin/:modelKey/:id/change/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    const recId = parseInt(String(req.params.id || ''), 10);
    if (!model || !Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('رکورد یافت نشد.');
    }
    if (!canAccessModel(access, model.key)) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }
    if (model.table === 'forms_otpcode') {
      return res.status(403).send('رکوردهای کد تأیید فقط خواندنی هستند و قابل ویرایش نیستند.');
    }

    const blockedCols = new Set(['id', 'password', 'created_at', 'create_date']);
    if (model.table === 'forms_signup') {
      // Privileges are strictly managed via the dedicated superuser-only /permissions/ route
      blockedCols.add('is_staff');
      blockedCols.add('is_superuser');
      blockedCols.add('admin_sections');
      if (!access.isSuperuser) {
        blockedCols.add('role');
      }
    }

    const editableCols = getTableColumns(model.table).filter((c) => !blockedCols.has(c));
    const keys = editableCols.filter((c) => Object.prototype.hasOwnProperty.call(req.body || {}, c));
    if (keys.length > 0) {
      if (model.table === 'Insurance_loginbanner') {
        const nextImg = String(req.body.image ?? '').trim();
        const nextLink = String(req.body.link ?? '').trim();
        if (nextImg && !isSafeBannerUrl(nextImg)) {
          return res.status(400).send('نشانی تصویر نامعتبر است.');
        }
        if (nextLink && !isSafeBannerUrl(nextLink)) {
          return res.status(400).send('نشانی لینک نامعتبر است.');
        }
        if (nextLink) {
          const dup = db
            .prepare('SELECT id FROM Insurance_loginbanner WHERE link = ? AND id != ? LIMIT 1')
            .get(nextLink, recId) as any;
          if (dup) {
            return res.status(400).send('این لینک قبلاً برای بنر دیگری ثبت شده است. لطفاً لینک منحصر‌به‌فرد وارد کنید.');
          }
        }
      }

      if (model.table === 'Insurance_loginannouncement') {
        const nextText = String(req.body.text ?? '')
          .replace(/[\r\n]+/g, ' ')
          .trim()
          .slice(0, 280);
        if (!nextText) {
          return res.status(400).send('متن اطلاعیه نمی‌تواند خالی باشد.');
        }
        req.body.text = nextText;
      }

      const setClause = keys.map((k) => `"${k}" = ?`).join(', ');
      const values = keys.map((k) => req.body[k]);
      values.push(recId);
      db.prepare(`UPDATE "${model.table}" SET ${setClause} WHERE id = ?`).run(...values);

      if (model.table === 'Insurance_insurance' && String(req.body.status || '').trim() === 'issued') {
        const updatedRow = db
          .prepare('SELECT issued_at, valid_until FROM Insurance_insurance WHERE id = ?')
          .get(recId) as any;
        if (!updatedRow?.issued_at) {
          db.prepare(
            `UPDATE Insurance_insurance
             SET issued_at = datetime('now'), valid_until = datetime('now', '+365 days')
             WHERE id = ?`
          ).run(recId);
        } else if (!updatedRow?.valid_until) {
          db.prepare(
            `UPDATE Insurance_insurance
             SET valid_until = datetime(issued_at, '+365 days')
             WHERE id = ?`
          ).run(recId);
        }
      }
    }

    return res.redirect(
      `/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(recId))}/change/?msg=` +
        encodeURIComponent('تغییرات با موفقیت در دیتابیس ذخیره شد.')
    );
  });

  // Model delete handler
  router.post('/Admin/:modelKey/:id/delete/', (req, res) => {
    const access = getAdminAccess(req);
    if (!access || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, access.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    const recId = parseInt(String(req.params.id || ''), 10);
    if (!model || !Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('رکورد یافت نشد.');
    }
    if (!canAccessModel(access, model.key)) {
      return res.status(403).send('شما به این بخش دسترسی ندارید.');
    }
    if (model.table === 'forms_signup' && recId === access.uid) {
      return res.redirect(
        `/Admin/forms-signup/${recId}/change/?err=` + encodeURIComponent('نمی‌توانید حساب کاربری فعال خود را حذف کنید.')
      );
    }

    db.prepare(`DELETE FROM "${model.table}" WHERE id = ?`).run(recId);
    return res.redirect(
      `/Admin/${encodeURIComponent(model.key)}/?msg=` + encodeURIComponent('رکورد با موفقیت حذف شد.')
    );
  });

  return router;
}
