import express from 'express';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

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

const ADMIN_COOKIE_NAME = 'django_admin_session';
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const REGISTERED_MODELS: AdminModelDef[] = [
  {
    key: 'forms-signup',
    app: 'forms',
    appLabel: 'کاربران و اطلاعات مساجد',
    table: 'forms_signup',
    label: 'کاربران پرتال (Signup)',
    searchColumns: ['username', 'email'],
    listColumns: ['id', 'username', 'email', 'is_staff', 'role'],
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
    searchColumns: ['tracking_code', 'policy_number', 'status', 'transaction_id'],
    listColumns: ['id', 'signup_id', 'coverage_id', 'tracking_code', 'policy_number', 'status', 'premium_quote', 'created_at'],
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

function escapeHtml(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

export function createDjangoAdminPreviewRouter(deps: AdminPreviewDeps): express.Router {
  const { db, signingKey, hashPassword, verifyPassword } = deps;
  const router = express.Router({ caseSensitive: true, strict: true });

  function signAdminToken(username: string): string {
    const payload = Buffer.from(
      JSON.stringify({ sub: username, role: 'superuser', exp: Date.now() + ADMIN_SESSION_TTL_MS })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', signingKey).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyAdminToken(token: string): { username: string } | null {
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
      if (!parsed || parsed.role !== 'superuser' || typeof parsed.exp !== 'number') return null;
      if (Date.now() > parsed.exp) return null;
      return { username: String(parsed.sub || 'admin') };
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
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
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
      isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
    ];
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function clearAdminCookie(req: express.Request, res: express.Response): void {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const parts = [
      `${ADMIN_COOKIE_NAME}=`,
      'Path=/',
      'HttpOnly',
      'Max-Age=0',
      isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
    ];
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  function getAdminSession(req: express.Request): { username: string; rawToken: string } | null {
    const cookies = parseCookies(req.headers.cookie);
    const raw = cookies[ADMIN_COOKIE_NAME] || '';
    if (!raw) return null;
    const verified = verifyAdminToken(raw);
    if (!verified) return null;
    return { username: verified.username, rawToken: raw };
  }

  function hasEnvSuperuser(): boolean {
    return Boolean(
      (process.env.DJANGO_ADMIN_USERNAME || '').trim() &&
        (process.env.DJANGO_ADMIN_PASSWORD || '').trim()
    );
  }

  function hasDbSuperuser(): boolean {
    const row = db
      .prepare('SELECT id FROM forms_signup WHERE is_staff = 1 LIMIT 1')
      .get() as any;
    return Boolean(row);
  }

  function needsInitialSetup(): boolean {
    return !hasEnvSuperuser() && !hasDbSuperuser();
  }

  function authenticateSuperuser(username: string, password: string): boolean {
    const envUser = (process.env.DJANGO_ADMIN_USERNAME || '').trim();
    const envPass = (process.env.DJANGO_ADMIN_PASSWORD || '').trim();
    if (envUser && envPass) {
      if (timingSafeStringEqual(username, envUser) && timingSafeStringEqual(password, envPass)) {
        return true;
      }
    }

    const row = db
      .prepare('SELECT id, username, password, is_staff FROM forms_signup WHERE username = ? AND is_staff = 1')
      .get(username) as any;
    if (row && verifyPassword(password, String(row.password || ''))) {
      return true;
    }

    return false;
  }

  function getTableColumns(table: string): string[] {
    const rows = db.prepare(`PRAGMA table_info("${table}")`).all() as any[];
    return rows.map((r) => String(r.name)).filter((c) => c !== 'password');
  }

  function renderPage(title: string, bodyHtml: string, adminUser?: string, csrfToken?: string): string {
    const logoutForm = adminUser
      ? `<form method="post" action="/Admin/logout/" style="display:inline;margin:0">
           <input type="hidden" name="csrfmiddlewaretoken" value="${escapeHtml(csrfToken || '')}" />
           <button type="submit" class="btn-link">خروج</button>
         </form>`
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
    .user-tools { display: flex; align-items: center; gap: 12px; font-size: 13px; }
    .btn-link { background: rgba(255,255,255,0.14); color: #fff; border: 1px solid rgba(255,255,255,0.28); padding: 4px 10px; border-radius: 6px; cursor: pointer; font-family: inherit; font-size: 12px; }
    .container { max-width: 1220px; margin: 24px auto; padding: 0 16px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; margin-bottom: 20px; box-shadow: 0 1px 2px rgba(15,23,42,0.04); }
    .card-header { background: #1e604c; color: #fff; padding: 10px 16px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: right; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; font-size: 12px; color: #475569; }
    tr:hover td { background: #f8fafc; }
    a { color: #0f766e; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 12px; font-weight: 600; }
    .btn { display: inline-block; padding: 8px 16px; border-radius: 8px; border: none; background: #0f4c3a; color: #fff; font-family: inherit; font-weight: 600; cursor: pointer; font-size: 13px; }
    .btn-danger { background: #b91c1c; }
    .btn-secondary { background: #e2e8f0; color: #1e293b; }
    .input { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: inherit; font-size: 13px; }
    .alert-err { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
    .alert-ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
    .breadcrumbs { margin-bottom: 16px; font-size: 13px; color: #64748b; }
    .form-row { margin-bottom: 14px; }
    .form-row label { display: block; font-weight: 600; margin-bottom: 4px; font-size: 13px; color: #334155; }
    .scroll-x { overflow-x: auto; }
  </style>
</head>
<body>
  <header>
    <div><a href="/Admin/">پنل مدیریت سامانه بیمه مساجد (Django Admin)</a></div>
    <div class="user-tools">
      <a href="/">مشاهده سایت</a>
      ${adminUser ? `<span>سوپریوزر: <b>${escapeHtml(adminUser)}</b></span>${logoutForm}` : ''}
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
    const existing = getAdminSession(req);
    if (existing) return res.redirect('/Admin/');

    const csrf = makeCsrfToken('login');
    const setupMode = needsInitialSetup();
    const errMsg = req.query.err ? String(req.query.err) : '';
    const infoMsg = req.query.msg ? String(req.query.msg) : '';

    const html = renderPage(
      setupMode ? 'راه‌اندازی حساب سوپریوزر' : 'ورود سوپریوزر',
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
              <label for="username">نام کاربری سوپریوزر</label>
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

  // One-time superuser setup (locks itself as soon as any superuser exists or env secret is set)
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
      if (existing) {
        db.prepare('UPDATE forms_signup SET password = ?, email = ?, is_staff = 1, role = ? WHERE id = ?').run(
          hashed,
          email,
          'auditor',
          existing.id
        );
      } else {
        db.prepare(
          'INSERT INTO forms_signup (username, password, email, is_staff, role) VALUES (?, ?, ?, 1, ?)'
        ).run(username, hashed, email, 'auditor');
      }

      const token = signAdminToken(username);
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

    if (!authenticateSuperuser(username, password)) {
      return res.redirect(
        '/Admin/login/?err=' + encodeURIComponent('نام کاربری یا رمز عبور سوپریوزر نادرست است.')
      );
    }

    const token = signAdminToken(username);
    setAdminCookie(req, res, token);
    return res.redirect('/Admin/');
  });

  // Logout
  router.post('/Admin/logout/', (req, res) => {
    const session = getAdminSession(req);
    if (!verifySameOrigin(req) || !session || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, session.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }
    clearAdminCookie(req, res);
    return res.redirect('/Admin/login/?msg=' + encodeURIComponent('با موفقیت از پنل مدیریت خارج شدید.'));
  });

  // Admin index dashboard
  router.get('/Admin/', (req, res) => {
    const session = getAdminSession(req);
    if (!session) return res.redirect('/Admin/login/');

    const csrf = makeCsrfToken(session.rawToken);
    const grouped = new Map<string, AdminModelDef[]>();
    for (const model of REGISTERED_MODELS) {
      const list = grouped.get(model.appLabel) || [];
      list.push(model);
      grouped.set(model.appLabel, list);
    }

    const sectionsHtml = Array.from(grouped.entries())
      .map(([appLabel, models]) => {
        const rowsHtml = models
          .map((m) => {
            const countRow = db.prepare(`SELECT COUNT(*) as cnt FROM "${m.table}"`).get() as any;
            const count = Number(countRow?.cnt || 0);
            return `<tr>
              <td><a href="/Admin/${encodeURIComponent(m.key)}/"><b>${escapeHtml(m.label)}</b></a></td>
              <td style="width:120px;"><span class="badge">${escapeHtml(count)} رکورد</span></td>
              <td style="width:140px;"><a href="/Admin/${encodeURIComponent(m.key)}/">مشاهده و مدیریت</a></td>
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
      `<h2 style="margin-top:0;">داشبورد مدیریت بیمه‌نامه‌ها، کاربران، مساجد و پرداخت‌ها</h2>${sectionsHtml}`,
      session.username,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Model list view
  router.get('/Admin/:modelKey/', (req, res) => {
    const session = getAdminSession(req);
    if (!session) return res.redirect('/Admin/login/');

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    if (!model) {
      return res.status(404).send('مدل مورد نظر یافت نشد.');
    }

    const csrf = makeCsrfToken(session.rawToken);
    const q = String(req.query.q || '').trim();
    const msg = String(req.query.msg || '').trim();
    const tableCols = getTableColumns(model.table);
    const displayCols = model.listColumns.filter((c) => tableCols.includes(c));
    const safeSearchCols = model.searchColumns.filter((c) => tableCols.includes(c));

    let rows: any[] = [];
    if (q && safeSearchCols.length > 0) {
      const whereClause = safeSearchCols.map((c) => `CAST("${c}" AS TEXT) LIKE ?`).join(' OR ');
      const params = safeSearchCols.map(() => `%${q}%`);
      rows = db
        .prepare(`SELECT * FROM "${model.table}" WHERE ${whereClause} ORDER BY id DESC LIMIT 200`)
        .all(...params) as any[];
    } else {
      rows = db.prepare(`SELECT * FROM "${model.table}" ORDER BY id DESC LIMIT 200`).all() as any[];
    }

    const headerCells = displayCols.map((c) => `<th>${escapeHtml(c)}</th>`).join('') + '<th>عملیات</th>';
    const bodyRows =
      rows.length === 0
        ? `<tr><td colspan="${displayCols.length + 1}" style="text-align:center;color:#64748b;padding:24px;">رکوردی یافت نشد.</td></tr>`
        : rows
            .map((row) => {
              const cells = displayCols
                .map((col, idx) => {
                  const val = escapeHtml(row[col] ?? '—');
                  if (idx === 0) {
                    return `<td><a href="/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(row.id))}/change/"><b>#${val}</b></a></td>`;
                  }
                  return `<td>${val}</td>`;
                })
                .join('');
              return `<tr>${cells}<td><a href="/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(row.id))}/change/">ویرایش / جزئیات</a></td></tr>`;
            })
            .join('');

    const html = renderPage(
      model.label,
      `<div class="breadcrumbs"><a href="/Admin/">خانه</a> / ${escapeHtml(model.appLabel)} / <b>${escapeHtml(model.label)}</b></div>
       ${msg ? `<div class="alert-ok">${escapeHtml(msg)}</div>` : ''}
       <div class="card">
         <div class="card-header">
           <span>${escapeHtml(model.label)} (${escapeHtml(rows.length)} رکورد)</span>
           <form method="get" action="/Admin/${encodeURIComponent(model.key)}/" style="display:flex;gap:8px;margin:0;">
             <input name="q" value="${escapeHtml(q)}" placeholder="جستجو..." class="input" style="width:220px;background:#fff;" />
             <button type="submit" class="btn-link">جستجو</button>
           </form>
         </div>
         <div class="scroll-x">
           <table>
             <thead><tr>${headerCells}</tr></thead>
             <tbody>${bodyRows}</tbody>
           </table>
         </div>
       </div>`,
      session.username,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Model detail / edit view
  router.get('/Admin/:modelKey/:id/change/', (req, res) => {
    const session = getAdminSession(req);
    if (!session) return res.redirect('/Admin/login/');

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    const recId = parseInt(String(req.params.id || ''), 10);
    if (!model || !Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('رکورد یافت نشد.');
    }

    const row = db.prepare(`SELECT * FROM "${model.table}" WHERE id = ?`).get(recId) as any;
    if (!row) {
      return res.status(404).send('رکورد مورد نظر در دیتابیس وجود ندارد.');
    }

    const csrf = makeCsrfToken(session.rawToken);
    const cols = getTableColumns(model.table);
    const msg = String(req.query.msg || '').trim();

    const fieldsHtml = cols
      .map((col) => {
        const val = row[col] ?? '';
        const isReadonly = col === 'id' || col === 'created_at' || col === 'create_date';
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
       <div class="card">
         <div class="card-header"><span>ویرایش رکورد #${escapeHtml(recId)} — ${escapeHtml(model.label)}</span></div>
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
      session.username,
      csrf
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Model update handler
  router.post('/Admin/:modelKey/:id/change/', (req, res) => {
    const session = getAdminSession(req);
    if (!session || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, session.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    const recId = parseInt(String(req.params.id || ''), 10);
    if (!model || !Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('رکورد یافت نشد.');
    }

    const editableCols = getTableColumns(model.table).filter(
      (c) => c !== 'id' && c !== 'password' && c !== 'created_at' && c !== 'create_date'
    );
    const keys = editableCols.filter((c) => Object.prototype.hasOwnProperty.call(req.body || {}, c));
    if (keys.length > 0) {
      const setClause = keys.map((k) => `"${k}" = ?`).join(', ');
      const values = keys.map((k) => req.body[k]);
      values.push(recId);
      db.prepare(`UPDATE "${model.table}" SET ${setClause} WHERE id = ?`).run(...values);
    }

    return res.redirect(
      `/Admin/${encodeURIComponent(model.key)}/${encodeURIComponent(String(recId))}/change/?msg=` +
        encodeURIComponent('تغییرات با موفقیت در دیتابیس ذخیره شد.')
    );
  });

  // Model delete handler
  router.post('/Admin/:modelKey/:id/delete/', (req, res) => {
    const session = getAdminSession(req);
    if (!session || !verifySameOrigin(req) || !verifyCsrfToken(req.body?.csrfmiddlewaretoken, session.rawToken)) {
      return res.status(403).send('درخواست نامعتبر است.');
    }

    const model = MODEL_BY_KEY.get(String(req.params.modelKey || ''));
    const recId = parseInt(String(req.params.id || ''), 10);
    if (!model || !Number.isFinite(recId) || recId <= 0) {
      return res.status(404).send('رکورد یافت نشد.');
    }

    db.prepare(`DELETE FROM "${model.table}" WHERE id = ?`).run(recId);
    return res.redirect(
      `/Admin/${encodeURIComponent(model.key)}/?msg=` + encodeURIComponent('رکورد با موفقیت حذف شد.')
    );
  });

  return router;
}
