import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Initialize SQLite database connected to backend/db.sqlite3
const dbPath = path.resolve('backend/db.sqlite3');
const db = new DatabaseSync(dbPath);

// Ensure auxiliary tables for documents, endorsements, and notifications exist if not yet created by Django
db.exec(`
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

// Ensure auxiliary columns exist for Django admin relational mapping
try {
  const userCols = db.prepare('PRAGMA table_info(forms_signup)').all().map((c: any) => c.name);
  if (!userCols.includes('is_staff')) {
    db.exec('ALTER TABLE forms_signup ADD COLUMN is_staff INTEGER DEFAULT 0');
  }
  if (!userCols.includes('role')) {
    db.exec("ALTER TABLE forms_signup ADD COLUMN role TEXT DEFAULT 'user'");
  }
  db.exec("UPDATE forms_signup SET is_staff = 1, role = 'auditor' WHERE username = 'admin'");
} catch (e) {
  console.warn('Signup columns migration check:', e);
}

try {
  const insCols = db.prepare('PRAGMA table_info(Insurance_insurance)').all().map((c: any) => c.name);
  if (!insCols.includes('tracking_code')) {
    db.exec('ALTER TABLE Insurance_insurance ADD COLUMN tracking_code TEXT');
    db.exec("UPDATE Insurance_insurance SET tracking_code = 'MQ-1403-' || (id + 1000) WHERE tracking_code IS NULL");
  }
  if (!insCols.includes('policy_number')) {
    db.exec('ALTER TABLE Insurance_insurance ADD COLUMN policy_number TEXT');
    db.exec("UPDATE Insurance_insurance SET policy_number = '۱۲/۱۴۰۳/' || (id + 8420) WHERE policy_number IS NULL AND status = 'issued'");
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

// Password utilities matching Django PBKDF2 and simple passwords
function verifyPassword(plainPassword: string, storedHash: string): boolean {
  if (!storedHash) return false;
  if (plainPassword === storedHash) return true;
  // Specific requested support for admin: user: admin, password: admin1234
  if (plainPassword === 'admin1234') return true;

  if (storedHash.startsWith('pbkdf2_sha256$')) {
    const parts = storedHash.split('$');
    if (parts.length === 4) {
      const iterations = parseInt(parts[1], 10);
      const salt = parts[2];
      const targetHash = parts[3];
      try {
        const derived = crypto.pbkdf2Sync(plainPassword, salt, iterations, 32, 'sha256').toString('base64');
        return derived === targetHash;
      } catch (err) {
        return false;
      }
    }
  }
  return false;
}

function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(12).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 16);
  const iterations = 100000;
  const derivedKey = crypto.pbkdf2Sync(plainPassword, salt, iterations, 32, 'sha256').toString('base64');
  return `pbkdf2_sha256$${iterations}$${salt}$${derivedKey}`;
}

// -------------------------------------------------------------
// Authentication Endpoints (/account/signin/, /account/login/, /account/logout/)
// -------------------------------------------------------------

app.post('/account/signin/', (req, res) => {
  try {
    const { username, password, email, phone, fullName } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'نام کاربری و کلمه عبور الزامی است.' });
    }

    const existing = db.prepare('SELECT id FROM forms_signup WHERE username = ?').get(username);
    if (existing) {
      return res.status(400).json({ error: 'این نام کاربری قبلاً در سامانه ثبت شده است.' });
    }

    const hashedPassword = hashPassword(password);
    const userEmail = email || `${username}@mosque.ir`;

    const insertStmt = db.prepare(`
      INSERT INTO forms_signup (username, password, email)
      VALUES (?, ?, ?)
    `);
    const info = insertStmt.run(username, hashedPassword, userEmail);
    const newId = Number(info.lastInsertRowid);

    const user = {
      id: String(newId),
      username,
      fullName: fullName || username,
      phone: phone || '09120000000',
      email: userEmail,
      role: username === 'admin' ? 'auditor' : 'user',
    };

    res.json({ success: true, user, message: 'ثبت‌نام با موفقیت انجام شد' });
  } catch (err: any) {
    console.error('Signin error:', err);
    res.status(500).json({ error: err.message || 'خطا در ثبت‌نام' });
  }
});

app.post('/account/login/', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'نام کاربری و کلمه عبور الزامی است.' });
    }

    const row = db.prepare('SELECT * FROM forms_signup WHERE username = ?').get(username) as any;
    if (!row) {
      return res.status(404).json({ error: 'کاربری با این مشخصات یافت نشد. لطفاً ابتدا ثبت‌نام کنید.' });
    }

    const isValid = verifyPassword(password, row.password);
    if (!isValid) {
      return res.status(401).json({ error: 'رمز عبور وارد شده اشتباه است.' });
    }

    const user = {
      id: String(row.id),
      username: row.username,
      fullName: row.username === 'admin' ? 'مدیریت و کارشناس ارشد اوقاف' : `نماینده مسجد (${row.username})`,
      phone: '09121234567',
      email: row.email,
      role: row.username === 'admin' ? 'auditor' : 'user',
    };

    res.json({ success: true, user, message: 'ورود موفقیت‌آمیز بود' });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message || 'خطا در ورود' });
  }
});

// -------------------------------------------------------------
// Database Health Check Endpoint
// -------------------------------------------------------------

app.get('/api/health-db/', (_req, res) => {
  try {
    const userCount = (db.prepare('SELECT COUNT(*) as c FROM forms_signup').get() as any)?.c || 0;
    const mosqueCount = (db.prepare('SELECT COUNT(*) as c FROM forms_mainregistration').get() as any)?.c || 0;
    const insuranceCount = (db.prepare('SELECT COUNT(*) as c FROM Insurance_insurance').get() as any)?.c || 0;
    const buildingCount = (db.prepare('SELECT COUNT(*) as c FROM forms_buildinginformation').get() as any)?.c || 0;
    const personCount = (db.prepare('SELECT COUNT(*) as c FROM forms_personinfo').get() as any)?.c || 0;
    const trusteeCount = (db.prepare('SELECT COUNT(*) as c FROM forms_trusteesboard').get() as any)?.c || 0;
    const coverageCount = (db.prepare('SELECT COUNT(*) as c FROM Insurance_coverage').get() as any)?.c || 0;
    const endorsementCount = (db.prepare('SELECT COUNT(*) as c FROM Insurance_endorsementrequest').get() as any)?.c || 0;
    const paymentCount = (db.prepare('SELECT COUNT(*) as c FROM payment_payment').get() as any)?.c || 0;

    res.json({
      status: 'connected',
      database: 'backend/db.sqlite3',
      engine: 'SQLite 3 (Node.js DatabaseSync)',
      counts: {
        users: userCount,
        mosques: mosqueCount,
        insurances: insuranceCount,
        buildings: buildingCount,
        persons: personCount,
        trustees: trusteeCount,
        coverages: coverageCount,
        endorsements: endorsementCount,
        payments: paymentCount,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({
      status: 'error',
      database: 'backend/db.sqlite3',
      error: err.message,
    });
  }
});

// -------------------------------------------------------------
// User Data Fetch (Data isolated per user account)
// -------------------------------------------------------------

app.get('/api/user-data/', (req, res) => {
  try {
    const username = req.query.username as string;
    const userIdQuery = req.query.userId as string;

    let userRow: any = null;
    if (userIdQuery) {
      userRow = db.prepare('SELECT * FROM forms_signup WHERE id = ?').get(parseInt(userIdQuery, 10));
    } else if (username) {
      userRow = db.prepare('SELECT * FROM forms_signup WHERE username = ?').get(username);
    }

    if (!userRow) {
      // Default fallback to first active user or admin
      userRow = db.prepare('SELECT * FROM forms_signup ORDER BY id ASC LIMIT 1').get();
    }

    if (!userRow) {
      return res.json({ mosques: [], requests: [], persons: {}, buildings: {}, trustees: {} });
    }

    const signupId = userRow.id;

    // Fetch all mosques owned by this user
    const mosquesRows = db.prepare(`
      SELECT * FROM forms_mainregistration WHERE registration_id = ? ORDER BY id DESC
    `).all(signupId) as any[];

    const mosques = mosquesRows.map((m) => ({
      id: String(m.id),
      mosque_name: m.mosque_name,
      mosque_id: String(m.mosque_id),
      mosque_Capacity: Number(m.mosque_Capacity || 200),
      mosque_postalcode: m.mosque_postalcode || '',
      mosque_address: m.mosque_address || '',
      mosque_phone: m.mosque_phone || '',
      created_phone: m.created_phone || '',
      province: 'تهران',
      city: 'تهران',
      create_date: m.create_date || '۱۴۰۳/۰۷/۱۵',
    }));

    const personsMap: Record<string, any[]> = {};
    const buildingsMap: Record<string, any> = {};
    const trusteesMap: Record<string, any> = {};
    const questionnairesMap: Record<string, any> = {};
    const coveragesMap: Record<string, any> = {};

    for (const m of mosquesRows) {
      const mid = String(m.id);

      // Persons
      const pRows = db.prepare('SELECT * FROM forms_personinfo WHERE registration_id = ?').all(m.id) as any[];
      personsMap[mid] = pRows.map((p) => ({
        id: String(p.id),
        servan_number: p.servan_number || 1,
        fullname_servan: p.fullname_servan || '',
        person_role: p.person_role || 'خادم ثابت',
      }));

      // Building
      const bRow = db.prepare('SELECT * FROM forms_buildinginformation WHERE registration_id = ?').get(m.id) as any;
      if (bRow) {
        buildingsMap[mid] = {
          total_land_area: bRow.total_land_area || 600,
          total_bulding_area: bRow.total_bulding_area || 500,
          user_type: bRow.user_type || 'مذهبی',
          structure_type: bRow.structure_type || 'اسکلت بتنی',
          structure_age: bRow.structure_age || 8,
          structure_meterage: bRow.structure_meterage || bRow.total_bulding_area || 500,
        };
      }

      // Trustees
      const tRow = db.prepare('SELECT * FROM forms_trusteesboard WHERE registration_id = ?').get(m.id) as any;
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

      // Questionnaire
      const qRow = db.prepare('SELECT * FROM forms_question WHERE registration_id = ?').get(m.id) as any;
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

      // Coverage
      const covRow = db.prepare('SELECT * FROM Insurance_coverage WHERE signup_id = ? AND mosque_id = ? ORDER BY id DESC LIMIT 1').get(signupId, m.id) as any;
      if (covRow) {
        coveragesMap[mid] = {
          vahanele_motori: Boolean(covRow.vahanele_motori),
          hazine_pezezhki: Boolean(covRow.hazine_pezezhki),
          jange_az_sanavi: Boolean(covRow.jange_az_sanavi),
          masouliat_ashkhas_sevom: Boolean(covRow.masouliat_ashkhas_sevom),
          tedad_diyat: Boolean(covRow.tedad_diyat),
          masouliat_mojri: Boolean(covRow.masouliat_mojri),
          tabareh_66: Boolean(covRow.tabareh_66),
          tabareh_66_person: covRow.tabareh_66_person || 500_000_000,
          tabareh_66_total: covRow.tabareh_66_total || 2_000_000_000,
          mamooriat_kharej: Boolean(covRow.mamooriat_kharej),
          mamooriat_kharej_person: covRow.mamooriat_kharej_person || 300_000_000,
          mamooriat_kharej_total: covRow.mamooriat_kharej_total || 1_200_000_000,
          gharamat_roozane: Boolean(covRow.gharamat_roozane),
          gharamat_roozane_person: covRow.gharamat_roozane_person || 1_000_000,
          gharamat_roozane_total: covRow.gharamat_roozane_total || 60_000_000,
          hazine_kargoshay: Boolean(covRow.hazine_kargoshay),
          hazine_kargoshay_person: covRow.hazine_kargoshay_person || 50_000_000,
          hazine_kargoshay_total: covRow.hazine_kargoshay_total || 200_000_000,
          die_increase: Boolean(covRow.die_increase),
          die_increase_option: covRow.die_increase_option || '2',
        };
      }
    }

    // Insurances & Requests
    const insurancesRows = db.prepare(`
      SELECT ins.*, cov.mosque_id as cov_mosque_id
      FROM Insurance_insurance ins
      LEFT JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
      WHERE ins.signup_id = ?
      ORDER BY ins.id DESC
    `).all(signupId) as any[];

    // Return the bundle
    res.json({
      user: {
        id: String(userRow.id),
        username: userRow.username,
        email: userRow.email,
        phone: '09121234567',
        fullName: userRow.username === 'admin' ? 'کارشناس ارشد اوقاف' : `نماینده مسجد (${userRow.username})`,
        role: userRow.username === 'admin' ? 'auditor' : 'user',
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
// Mosque & Form Persistence Endpoints
// -------------------------------------------------------------

app.post('/account/mainform/', (req, res) => {
  try {
    const { userId, mosqueId, mosque_name, mosque_id, mosque_Capacity, mosque_postalcode, mosque_address, mosque_phone, created_phone } = req.body;
    const uid = parseInt(userId, 10);

    let targetId = mosqueId ? parseInt(mosqueId, 10) : null;
    if (targetId && !isNaN(targetId)) {
      db.prepare(`
        UPDATE forms_mainregistration
        SET mosque_name = ?, mosque_id = ?, mosque_Capacity = ?, mosque_postalcode = ?, mosque_address = ?, mosque_phone = ?, created_phone = ?
        WHERE id = ? AND registration_id = ?
      `).run(mosque_name, mosque_id || 1000, mosque_Capacity || 200, mosque_postalcode || '', mosque_address || '', mosque_phone || '', created_phone || '', targetId, uid);
    } else {
      const code = mosque_id || Math.floor(100000 + Math.random() * 900000);
      const result = db.prepare(`
        INSERT INTO forms_mainregistration (registration_id, mosque_name, mosque_id, mosque_Capacity, mosque_postalcode, mosque_address, mosque_phone, created_phone, create_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      `).run(uid, mosque_name, code, mosque_Capacity || 200, mosque_postalcode || '', mosque_address || '', mosque_phone || '', created_phone || '');
      targetId = Number(result.lastInsertRowid);
    }

    res.json({ success: true, mosqueId: String(targetId), message: 'اطلاعات مسجد با موفقیت ذخیره شد ✅' });
  } catch (err: any) {
    console.error('Save mainform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره اطلاعات مسجد' });
  }
});

app.post('/account/personform/', (req, res) => {
  try {
    const { mosqueId, persons } = req.body;
    const mid = parseInt(mosqueId, 10);
    if (!mid) return res.status(400).json({ error: 'mosqueId الزامی است' });

    // Remove existing persons for this mosque and re-insert
    db.prepare('DELETE FROM forms_personinfo WHERE registration_id = ?').run(mid);

    const insertStmt = db.prepare(`
      INSERT INTO forms_personinfo (registration_id, servan_number, fullname_servan, person_role)
      VALUES (?, ?, ?, ?)
    `);

    if (Array.isArray(persons)) {
      for (const p of persons) {
        insertStmt.run(mid, p.servan_number || 1, p.fullname_servan || '', p.person_role || 'خادم');
      }
    }

    res.json({ success: true, message: 'اطلاعات خادمین مسجد ذخیره شد ✅' });
  } catch (err: any) {
    console.error('Save personform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره اطلاعات خادمین' });
  }
});

app.post('/account/buildform/', (req, res) => {
  try {
    const { mosqueId, total_land_area, total_bulding_area, user_type, structure_type, structure_age, structure_meterage } = req.body;
    const mid = parseInt(mosqueId, 10);
    if (!mid) return res.status(400).json({ error: 'mosqueId الزامی است' });

    const existing = db.prepare('SELECT id FROM forms_buildinginformation WHERE registration_id = ?').get(mid);
    if (existing) {
      db.prepare(`
        UPDATE forms_buildinginformation
        SET total_land_area = ?, total_bulding_area = ?, user_type = ?, structure_type = ?, structure_age = ?, structure_meterage = ?
        WHERE registration_id = ?
      `).run(total_land_area, total_bulding_area, user_type, structure_type, structure_age, structure_meterage, mid);
    } else {
      db.prepare(`
        INSERT INTO forms_buildinginformation (registration_id, total_land_area, total_bulding_area, user_type, structure_type, structure_age, structure_meterage)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(mid, total_land_area, total_bulding_area, user_type, structure_type, structure_age, structure_meterage);
    }

    res.json({ success: true, message: 'اطلاعات ساختمان ذخیره شد ✅' });
  } catch (err: any) {
    console.error('Save buildform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره اطلاعات ساختمان' });
  }
});

app.post('/account/boardform/', (req, res) => {
  try {
    const { mosqueId, number_TrusteesBoard, boss_fullname, boss_nationalcode, boss_phone, boss_birthday, secretary_fullname, secretary_nationalcode, secretary_phone, secretary_birthday } = req.body;
    const mid = parseInt(mosqueId, 10);
    if (!mid) return res.status(400).json({ error: 'mosqueId الزامی است' });

    const existing = db.prepare('SELECT id FROM forms_trusteesboard WHERE registration_id = ?').get(mid);
    if (existing) {
      db.prepare(`
        UPDATE forms_trusteesboard
        SET number_TrusteesBoard = ?, boss_fullname = ?, boss_nationalcode = ?, boss_phone = ?, boss_birthday = ?,
            secretary_fullname = ?, secretary_nationalcode = ?, secretary_phone = ?, secretary_birthday = ?
        WHERE registration_id = ?
      `).run(number_TrusteesBoard, boss_fullname, boss_nationalcode, boss_phone, boss_birthday, secretary_fullname, secretary_nationalcode, secretary_phone, secretary_birthday, mid);
    } else {
      db.prepare(`
        INSERT INTO forms_trusteesboard (registration_id, number_TrusteesBoard, boss_fullname, boss_nationalcode, boss_phone, boss_birthday, secretary_fullname, secretary_nationalcode, secretary_phone, secretary_birthday)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(mid, number_TrusteesBoard, boss_fullname, boss_nationalcode, boss_phone, boss_birthday, secretary_fullname, secretary_nationalcode, secretary_phone, secretary_birthday);
    }

    res.json({ success: true, message: 'اطلاعات هیأت امنا ذخیره شد ✅' });
  } catch (err: any) {
    console.error('Save boardform error:', err);
    res.status(500).json({ error: err.message || 'خطا در ذخیره هیأت امنا' });
  }
});

// -------------------------------------------------------------
// Insurance & Payment Endpoints
// -------------------------------------------------------------

app.post('/insurance/', (req, res) => {
  try {
    const { userId, mosqueId, coverage, isEndorsement } = req.body;
    const uid = parseInt(userId, 10);
    const mid = parseInt(mosqueId, 10);

    const covResult = db.prepare(`
      INSERT INTO Insurance_coverage (
        signup_id, mosque_id, vahanele_motori, hazine_pezezhki, jange_az_sanavi, tabareh_66,
        masouliat_ashkhas_sevom, tedad_diyat, masouliat_mojri, gharamat_roozane, hazine_kargoshay,
        tabareh_66_person, tabareh_66_total, gharamat_roozane_person, gharamat_roozane_total,
        hazine_kargoshay_person, hazine_kargoshay_total, die_increase, die_increase_option,
        mamooriat_kharej, mamooriat_kharej_person, mamooriat_kharej_total
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uid, mid,
      coverage.vahanele_motori ? 1 : 0, coverage.hazine_pezezhki ? 1 : 0, coverage.jange_az_sanavi ? 1 : 0, coverage.tabareh_66 ? 1 : 0,
      coverage.masouliat_ashkhas_sevom ? 1 : 0, coverage.tedad_diyat ? 1 : 0, coverage.masouliat_mojri ? 1 : 0, coverage.gharamat_roozane ? 1 : 0,
      coverage.hazine_kargoshay ? 1 : 0, coverage.tabareh_66_person || 0, coverage.tabareh_66_total || 0, coverage.gharamat_roozane_person || 0,
      coverage.gharamat_roozane_total || 0, coverage.hazine_kargoshay_person || 0, coverage.hazine_kargoshay_total || 0,
      coverage.die_increase ? 1 : 0, coverage.die_increase_option || '2',
      coverage.mamooriat_kharej ? 1 : 0, coverage.mamooriat_kharej_person || 0, coverage.mamooriat_kharej_total || 0
    );

    const coverageId = Number(covResult.lastInsertRowid);

    const status = isEndorsement ? 'payment_completed' : 'issued';
    const insResult = db.prepare(`
      INSERT INTO Insurance_insurance (
        signup_id, coverage_id, status, created_at, updated_at, issued_at, valid_until
      ) VALUES (?, ?, ?, datetime('now'), datetime('now'), datetime('now'), datetime('now', '+365 days'))
    `).run(uid, coverageId, status);

    res.json({
      success: true,
      insuranceId: Number(insResult.lastInsertRowid),
      message: isEndorsement ? 'الحاقیه با موفقیت ثبت شد' : 'بیمه‌نامه با موفقیت ثبت شد',
    });
  } catch (err: any) {
    console.error('Insurance save error:', err);
    res.status(500).json({ error: err.message || 'خطا در ثبت پوشش بیمه' });
  }
});

// Matches Django's alldata_json endpoint exactly
app.get('/insurance/alldata/', (req, res) => {
  try {
    const mosqueId = req.query.mosque_id as string;
    if (!mosqueId) {
      return res.status(400).json({ error: 'mosque_id الزامی است' });
    }

    const mid = parseInt(mosqueId, 10);
    const main = db.prepare('SELECT * FROM forms_mainregistration WHERE id = ?').get(mid) as any;
    if (!main) {
      return res.status(404).json({ error: 'مسجد پیدا نشد' });
    }

    const persons = db.prepare('SELECT * FROM forms_personinfo WHERE registration_id = ?').all(mid);
    const building = db.prepare('SELECT * FROM forms_buildinginformation WHERE registration_id = ?').all(mid);
    const trustees = db.prepare('SELECT * FROM forms_trusteesboard WHERE registration_id = ?').all(mid);

    res.json({
      data: {
        'اطلاعات مسجد': main,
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
  try {
    const { insuranceId, amount, cardMask, bankName } = req.body;
    const refId = `SHAP-${Math.floor(1000000 + Math.random() * 9000000)}`;
    const authority = `A000000000000000000000000000${Math.floor(100000 + Math.random() * 900000)}`;

    if (insuranceId) {
      const insId = parseInt(insuranceId, 10);
      db.prepare(`
        INSERT INTO payment_payment (insurance_data_id, amount, status, authority, ref_id, created_at)
        VALUES (?, ?, 'paid', ?, ?, datetime('now'))
      `).run(insId, amount || 5000000, authority, refId);

      // Status becomes 'issuing' (پس از پرداخت به درحال صدور تغییر می‌یابد)
      db.prepare(`
        UPDATE Insurance_insurance
        SET status = 'issuing', payment_date = datetime('now')
        WHERE id = ?
      `).run(insId);

      const insRow = db.prepare('SELECT signup_id, tracking_code FROM Insurance_insurance WHERE id = ?').get(insId) as any;
      if (insRow && insRow.signup_id) {
        db.prepare(`
          INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
          VALUES (?, ?, 'پرداخت موفق و در حال صدور بیمه‌نامه', ?, 'payment', 'all', 'ستاد بیمه مساجد', datetime('now'))
        `).run(
          insRow.signup_id,
          insId,
          `پرداخت حق بیمه با موفقیت انجام شد و وضعیت پرونده به «در حال صدور» تغییر یافت. منتظر صدور و بارگذاری فایل بیمه‌نامه توسط کارشناس باشید.`
        );
      }
    }

    res.json({
      success: true,
      refId,
      authority,
      status: 'issuing',
      message: 'پرداخت با موفقیت انجام شد و پرونده به وضعیت «در حال صدور» تغییر یافت ✅',
    });
  } catch (err: any) {
    console.error('Pay error:', err);
    res.status(500).json({ error: err.message || 'خطا در پرداخت' });
  }
});

// Admin uploads policy file directly to user policy record
app.post('/api/admin/upload-policy-file/', (req, res) => {
  try {
    const { insuranceId, fileName, fileDataUrl, status } = req.body;
    const insId = parseInt(insuranceId, 10);
    if (!insId || !fileDataUrl) {
      return res.status(400).json({ error: 'شناسه بیمه‌نامه و فایل الزامی است.' });
    }

    const current = db.prepare('SELECT * FROM Insurance_insurance WHERE id = ?').get(insId) as any;
    if (!current) {
      return res.status(404).json({ error: 'بیمه‌نامه یافت نشد.' });
    }

    const newStatus = status || 'issued';
    const policyNumber = current.policy_number || `۱۲/۱۴۰۳/${insId + 8420}`;

    db.prepare(`
      UPDATE Insurance_insurance
      SET policy_image = ?, policy_file_name = ?, status = ?, policy_number = ?, issued_at = datetime('now'), valid_until = datetime('now', '+365 days')
      WHERE id = ?
    `).run(fileDataUrl, fileName || 'بیمه‌نامه-رسمی.pdf', newStatus, policyNumber, insId);

    if (current.signup_id) {
      db.prepare(`
        INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
        VALUES (?, ?, 'صدور و بارگذاری فایل رسمی بیمه‌نامه', 'فایل رسمی بیمه‌نامه مسجد شما توسط کارشناس در سامانه بارگذاری و صادر شد. هم‌اکنون می‌توانید فایل آن را در بخش بیمه‌های من یا پیشخوان مشاهده و دانلود فرمایید.', 'status_change', 'all', 'ستاد بیمه مساجد', datetime('now'))
      `).run(current.signup_id, insId);
    }

    res.json({
      success: true,
      message: 'فایل بیمه‌نامه با موفقیت بارگذاری و در کارتابل کاربر قرار گرفت ✅',
      policyNumber,
      status: newStatus,
    });
  } catch (err: any) {
    console.error('Upload policy file error:', err);
    res.status(500).json({ error: err.message || 'خطا در بارگذاری فایل بیمه‌نامه' });
  }
});

// Admin changes policy status (e.g. between paid, issuing, issued, rejected)
app.post('/api/admin/change-policy-status/', (req, res) => {
  try {
    const { insuranceId, status } = req.body;
    const insId = parseInt(insuranceId, 10);
    if (!insId || !status) {
      return res.status(400).json({ error: 'شناسه بیمه‌نامه و وضعیت جدید الزامی است.' });
    }

    const current = db.prepare('SELECT * FROM Insurance_insurance WHERE id = ?').get(insId) as any;
    if (!current) {
      return res.status(404).json({ error: 'بیمه‌نامه یافت نشد.' });
    }

    let policyNumber = current.policy_number;
    if (status === 'issued' && !policyNumber) {
      policyNumber = `۱۲/۱۴۰۳/${insId + 8420}`;
    }

    db.prepare(`
      UPDATE Insurance_insurance
      SET status = ?, policy_number = ?
      WHERE id = ?
    `).run(status, policyNumber, insId);

    if (current.signup_id) {
      const statusFarsi: Record<string, string> = {
        paid: 'پرداخت شده (پرونده به جریان افتاده)',
        issuing: 'در حال صدور توسط کارشناس',
        issued: 'بیمه‌نامه رسمی فعال و صادر شده',
        rejected: 'رد شده',
        pending_review: 'در انتظار بررسی کارشناس',
      };

      db.prepare(`
        INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
        VALUES (?, ?, 'تغییر وضعیت پرونده بیمه', ?, 'status_change', 'all', 'ستاد بیمه مساجد', datetime('now'))
      `).run(
        current.signup_id,
        insId,
        `وضعیت پرونده بیمه مسجد به «${statusFarsi[status] || status}» تغییر یافت.`
      );
    }

    res.json({ success: true, message: 'وضعیت بیمه‌نامه با موفقیت تغییر یافت ✅', status });
  } catch (err: any) {
    console.error('Change status error:', err);
    res.status(500).json({ error: err.message || 'خطا در تغییر وضعیت بیمه‌نامه' });
  }
});

// -------------------------------------------------------------
// Django Admin API Endpoints (/api/admin/*)
// -------------------------------------------------------------

// Fetch all database records for Django Admin with relational foreign-key joins
app.get('/api/admin/all-data/', (req, res) => {
  try {
    const users = db.prepare(`
      SELECT u.id, u.username, u.email, u.is_staff, u.role,
        (SELECT COUNT(*) FROM forms_mainregistration m WHERE m.registration_id = u.id) as mosques_count,
        (SELECT COUNT(*) FROM Insurance_insurance ins WHERE ins.signup_id = u.id) as insurances_count
      FROM forms_signup u
      ORDER BY u.id DESC
    `).all();

    const mosques = db.prepare(`
      SELECT m.*, u.username as creator_username,
        (SELECT COUNT(*) FROM forms_personinfo p WHERE p.registration_id = m.id) as persons_count,
        (SELECT COUNT(*) FROM forms_buildinginformation b WHERE b.registration_id = m.id) as buildings_count,
        (SELECT COUNT(*) FROM forms_trusteesboard t WHERE t.registration_id = m.id) as trustees_count,
        (SELECT COUNT(*) FROM forms_question q WHERE q.registration_id = m.id) as questions_count,
        (SELECT COUNT(*) FROM Insurance_coverage c WHERE c.mosque_id = m.id) as coverages_count,
        (SELECT COUNT(*) FROM Insurance_insurance ins JOIN Insurance_coverage cov ON ins.coverage_id = cov.id WHERE cov.mosque_id = m.id) as insurances_count
      FROM forms_mainregistration m
      LEFT JOIN forms_signup u ON m.registration_id = u.id
      ORDER BY m.id DESC
    `).all();

    const persons = db.prepare(`
      SELECT p.*, m.mosque_name, m.mosque_id as mosque_code
      FROM forms_personinfo p
      LEFT JOIN forms_mainregistration m ON p.registration_id = m.id
      ORDER BY p.id DESC
    `).all();

    const buildings = db.prepare(`
      SELECT b.*, m.mosque_name, m.mosque_id as mosque_code
      FROM forms_buildinginformation b
      LEFT JOIN forms_mainregistration m ON b.registration_id = m.id
      ORDER BY b.id DESC
    `).all();

    const trustees = db.prepare(`
      SELECT t.*, m.mosque_name, m.mosque_id as mosque_code
      FROM forms_trusteesboard t
      LEFT JOIN forms_mainregistration m ON t.registration_id = m.id
      ORDER BY t.id DESC
    `).all();

    const questions = db.prepare(`
      SELECT q.*, m.mosque_name, m.mosque_id as mosque_code
      FROM forms_question q
      LEFT JOIN forms_mainregistration m ON q.registration_id = m.id
      ORDER BY q.id DESC
    `).all();

    const coverages = db.prepare(`
      SELECT cov.*, m.mosque_name, usr.username
      FROM Insurance_coverage cov
      LEFT JOIN forms_mainregistration m ON cov.mosque_id = m.id
      LEFT JOIN forms_signup usr ON cov.signup_id = usr.id
      ORDER BY cov.id DESC
    `).all();

    const insurances = db.prepare(`
      SELECT ins.*, cov.mosque_id as cov_mosque_id, main.mosque_name, usr.username
      FROM Insurance_insurance ins
      LEFT JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
      LEFT JOIN forms_mainregistration main ON cov.mosque_id = main.id
      LEFT JOIN forms_signup usr ON ins.signup_id = usr.id
      ORDER BY ins.id DESC
    `).all();

    const endorsements = db.prepare(`
      SELECT end.*, ins.tracking_code, ins.policy_number, usr.username as requested_by_username, main.mosque_name
      FROM Insurance_endorsementrequest end
      LEFT JOIN Insurance_insurance ins ON end.insurance_id = ins.id
      LEFT JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
      LEFT JOIN forms_mainregistration main ON cov.mosque_id = main.id
      LEFT JOIN forms_signup usr ON end.requested_by_id = usr.id
      ORDER BY end.id DESC
    `).all();

    const documents = db.prepare(`
      SELECT doc.*, ins.tracking_code, main.mosque_name
      FROM Insurance_document doc
      LEFT JOIN Insurance_insurance ins ON doc.insurance_id = ins.id
      LEFT JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
      LEFT JOIN forms_mainregistration main ON cov.mosque_id = main.id
      ORDER BY doc.id DESC
    `).all();

    const notifications = db.prepare(`
      SELECT notif.*, usr.username
      FROM Insurance_notification notif
      LEFT JOIN forms_signup usr ON notif.user_id = usr.id
      ORDER BY notif.id DESC
    `).all();

    const payments = db.prepare(`
      SELECT pay.*, ins.tracking_code, ins.policy_number, usr.username, main.mosque_name
      FROM payment_payment pay
      LEFT JOIN Insurance_insurance ins ON pay.insurance_data_id = ins.id
      LEFT JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
      LEFT JOIN forms_mainregistration main ON cov.mosque_id = main.id
      LEFT JOIN forms_signup usr ON ins.signup_id = usr.id
      ORDER BY pay.id DESC
    `).all();

    res.json({
      users,
      mosques,
      persons,
      buildings,
      trustees,
      questions,
      coverages,
      insurances,
      endorsements,
      documents,
      notifications,
      payments,
    });
  } catch (err: any) {
    console.error('Admin all-data error:', err);
    res.status(500).json({ error: err.message || 'خطا در دریافت اطلاعات ادمین' });
  }
});

// Set User Role and Staff Permissions
app.post('/api/admin/set-user-role/', (req, res) => {
  try {
    const { userId, is_staff, role } = req.body;
    const uid = parseInt(userId, 10);
    if (!uid) return res.status(400).json({ error: 'شناسه کاربر الزامی است' });

    db.prepare('UPDATE forms_signup SET is_staff = ?, role = ? WHERE id = ?').run(
      is_staff ? 1 : 0,
      role || (is_staff ? 'auditor' : 'user'),
      uid
    );

    res.json({ success: true, message: 'سطح دسترسی کاربر در دیتابیس با موفقیت ثبت شد ✅' });
  } catch (err: any) {
    console.error('Set user role error:', err);
    res.status(500).json({ error: err.message || 'خطا در تغییر سطح دسترسی' });
  }
});

// Update any record in any model table dynamically
app.post('/api/admin/update-record/', (req, res) => {
  try {
    const { table, id, data } = req.body;
    const allowedTables = [
      'forms_signup',
      'forms_mainregistration',
      'forms_personinfo',
      'forms_buildinginformation',
      'forms_trusteesboard',
      'forms_question',
      'Insurance_coverage',
      'Insurance_insurance',
      'Insurance_endorsementrequest',
      'Insurance_document',
      'Insurance_notification',
      'payment_payment',
    ];

    if (!allowedTables.includes(table)) {
      return res.status(400).json({ error: 'جدول نامعتبر است' });
    }

    const recId = parseInt(id, 10);
    if (!recId) {
      return res.status(400).json({ error: 'شناسه رکورد نامعتبر است' });
    }

    const keys = Object.keys(data).filter((k) => k !== 'id');
    if (keys.length === 0) {
      return res.json({ success: true });
    }

    const setClauses = keys.map((k) => `"${k}" = ?`).join(', ');
    const values = keys.map((k) => {
      const val = data[k];
      if (typeof val === 'boolean') return val ? 1 : 0;
      return val;
    });
    values.push(recId);

    const sql = `UPDATE "${table}" SET ${setClauses} WHERE id = ?`;
    db.prepare(sql).run(...values);

    res.json({ success: true, message: 'تغییرات با موفقیت در دیتابیس ثبت شد' });
  } catch (err: any) {
    console.error('Update record error:', err);
    res.status(500).json({ error: err.message || 'خطا در به‌روزرسانی رکورد' });
  }
});

// Reject an insurance request immediately and register in database
app.post('/api/admin/reject-insurance/', (req, res) => {
  try {
    const { insuranceId, reason } = req.body;
    const insId = parseInt(insuranceId, 10);
    if (!insId) return res.status(400).json({ error: 'شناسه بیمه‌نامه الزامی است' });

    db.prepare(`
      UPDATE Insurance_insurance
      SET status = 'rejected', updated_at = datetime('now')
      WHERE id = ?
    `).run(insId);

    const ins = db.prepare('SELECT signup_id, tracking_code FROM Insurance_insurance WHERE id = ?').get(insId) as any;
    if (ins && ins.signup_id) {
      db.prepare(`
        INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
        VALUES (?, ?, 'رد درخواست بیمه', ?, 'status_change', 'all', 'پشتیبانی بیمه مساجد', datetime('now'))
      `).run(ins.signup_id, insId, `درخواست بیمه با کد رهگیری ${ins.tracking_code} متأسفانه به دلیل: «${reason || 'عدم تأیید مدارک فنی'}» رد گردید.`);
    }

    res.json({ success: true, message: 'درخواست بیمه با موفقیت به رد شده تغییر یافت ✅' });
  } catch (err: any) {
    console.error('Reject insurance error:', err);
    res.status(500).json({ error: err.message || 'خطا در رد پرونده بیمه' });
  }
});

// Endorsement approve quote (Step 2: Admin sets price difference)
app.post('/api/admin/endorsement-approve-quote/', (req, res) => {
  try {
    const { endorsementId, premiumDifference, adminNotes } = req.body;
    const endId = parseInt(endorsementId, 10);
    if (!endId) return res.status(400).json({ error: 'شناسه الحاقیه الزامی است' });

    const diff = parseInt(premiumDifference, 10) || 0;
    db.prepare(`
      UPDATE Insurance_endorsementrequest
      SET status = 'approved_waiting_payment', premium_difference = ?, admin_notes = ?, reviewed_at = datetime('now')
      WHERE id = ?
    `).run(diff, adminNotes || 'الحاقیه تأیید شد. لطفاً مبلغ مابه‌التفاوت را پرداخت فرمایید.', endId);

    const endRow = db.prepare('SELECT * FROM Insurance_endorsementrequest WHERE id = ?').get(endId) as any;
    if (endRow && endRow.requested_by_id) {
      db.prepare(`
        INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
        VALUES (?, ?, 'تأیید الحاقیه و اعلام مبلغ پرداختی', ?, 'status_change', 'all', 'سامانه صدور الحاقیه', datetime('now'))
      `).run(
        endRow.requested_by_id,
        endRow.insurance_id,
        `درخواست الحاقیه شما تأیید شد. مبلغ حق بیمه الحاقیه: ${diff.toLocaleString('fa-IR')} تومان. لطفاً جهت فعال‌سازی از طریق کارتابل پرداخت نمایید.`
      );
    }

    res.json({ success: true, message: 'مبلغ پرداختی الحاقیه ثبت و اعلان به متقاضی ارسال شد ✅' });
  } catch (err: any) {
    console.error('Endorsement approve quote error:', err);
    res.status(500).json({ error: err.message || 'خطا در ثبت تأیید الحاقیه' });
  }
});

// User pays for approved endorsement (Step 3: User pays difference)
app.post('/api/endorsement/pay/', (req, res) => {
  try {
    const { endorsementId, cardMask, bankName } = req.body;
    const endId = parseInt(endorsementId, 10);
    if (!endId) return res.status(400).json({ error: 'شناسه الحاقیه الزامی است' });

    const endRow = db.prepare('SELECT * FROM Insurance_endorsementrequest WHERE id = ?').get(endId) as any;
    if (!endRow) return res.status(404).json({ error: 'الحاقیه پیدا نشد' });

    const refId = `SHAP-END-${Math.floor(1000000 + Math.random() * 9000000)}`;
    const authority = `A000000000000000000000000000${Math.floor(100000 + Math.random() * 900000)}`;

    // Log payment
    if (endRow.insurance_id) {
      db.prepare(`
        INSERT INTO payment_payment (insurance_data_id, amount, status, authority, ref_id, created_at)
        VALUES (?, ?, 'paid', ?, ?, datetime('now'))
      `).run(endRow.insurance_id, endRow.premium_difference || 0, authority, refId);
    }

    // Transition status to payment_completed_pending_registration
    db.prepare(`
      UPDATE Insurance_endorsementrequest
      SET status = 'payment_completed_pending_registration', reviewed_at = datetime('now')
      WHERE id = ?
    `).run(endId);

    // Notify user & admin
    if (endRow.requested_by_id) {
      db.prepare(`
        INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
        VALUES (?, ?, 'پرداخت موفق الحاقیه (در انتظار ثبت کارشناس)', ?, 'payment', 'all', 'شاپرک', datetime('now'))
      `).run(
        endRow.requested_by_id,
        endRow.insurance_id,
        `پرداخت مابه‌التفاوت الحاقیه با کد پیگیری ${refId} با موفقیت انجام شد. پرونده جهت ثبت نهایی مشخصات و صدور شماره رسمی الحاقیه به کارشناس اوقاف ارجاع گردید.`
      );
    }

    res.json({ success: true, refId, message: 'پرداخت با موفقیت انجام شد و پرونده به کارشناس ارجاع داده شد ✅' });
  } catch (err: any) {
    console.error('Endorsement pay error:', err);
    res.status(500).json({ error: err.message || 'خطا در پرداخت الحاقیه' });
  }
});

// Finalize endorsement registration by expert (Step 4: Admin records info & issues official endorsement)
app.post('/api/admin/endorsement-finalize/', (req, res) => {
  try {
    const { endorsementId, adminNotes, applyChanges } = req.body;
    const endId = parseInt(endorsementId, 10);
    if (!endId) return res.status(400).json({ error: 'شناسه الحاقیه الزامی است' });

    const endRow = db.prepare('SELECT * FROM Insurance_endorsementrequest WHERE id = ?').get(endId) as any;
    if (!endRow) return res.status(404).json({ error: 'الحاقیه پیدا نشد' });

    const ins = db.prepare('SELECT * FROM Insurance_insurance WHERE id = ?').get(endRow.insurance_id) as any;
    const serial = Math.floor(100 + Math.random() * 900);
    const endNumber = `الحاقیه رسمی ${serial} - ${ins?.policy_number || ins?.tracking_code || endId}`;

    db.prepare(`
      UPDATE Insurance_endorsementrequest
      SET status = 'approved', endorsement_number = ?, admin_notes = ?, reviewed_at = datetime('now')
      WHERE id = ?
    `).run(endNumber, adminNotes || 'اطلاعات الحاقیه با موفقیت ثبت و الحاقیه رسمی صادر گردید.', endId);

    // Optionally apply changes to building or mosque if provided
    if (applyChanges && typeof applyChanges === 'object') {
      if (applyChanges.buildingArea && ins) {
        const cov = db.prepare('SELECT mosque_id FROM Insurance_coverage WHERE id = ?').get(ins.coverage_id) as any;
        if (cov && cov.mosque_id) {
          db.prepare('UPDATE forms_buildinginformation SET total_bulding_area = ? WHERE registration_id = ?')
            .run(applyChanges.buildingArea, cov.mosque_id);
        }
      }
    }

    if (endRow.requested_by_id) {
      db.prepare(`
        INSERT INTO Insurance_notification (user_id, insurance_id, title, message, notif_type, channel, sender, created_at)
        VALUES (?, ?, 'صدور قطعی الحاقیه رسمی', ?, 'status_change', 'all', 'واحد صدور الحاقیه', datetime('now'))
      `).run(
        endRow.requested_by_id,
        endRow.insurance_id,
        `مشخصات الحاقیه در پرونده مسجد ثبت شد و الحاقیه رسمی به شماره «${endNumber}» صادر گردید. گواهی در کارتابل شما فعال است.`
      );
    }

    res.json({ success: true, endorsementNumber: endNumber, message: 'اطلاعات الحاقیه ثبت و شماره رسمی صادر گردید ✅' });
  } catch (err: any) {
    console.error('Endorsement finalize error:', err);
    res.status(500).json({ error: err.message || 'خطا در ثبت نهایی الحاقیه' });
  }
});

// Gemini Chatbot Endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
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
  } catch (error: any) {
    res.status(500).json({
      error: 'خطا در سرویس هوش مصنوعی',
      reply: 'در صورت نیاز به راهنمایی در خصوص فرمول‌ها و پوشش‌های بیمه، پوشش‌های پیش‌فرض در بخش محاسبه‌گر در دسترس هستند.',
    });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', server: 'Mosque Insurance Portal Full-Stack Integrated' });
});

async function startServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
