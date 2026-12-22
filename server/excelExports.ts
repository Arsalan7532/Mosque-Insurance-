import ExcelJS from 'exceljs';
import type { DatabaseSync } from 'node:sqlite';

const FORBIDDEN_SHEET_CHARS = /[\\/*?:[\]]/g;

const STATUS_LABELS: Record<string, string> = {
  pending_review: 'در انتظار بررسی',
  action_required: 'نیاز به اصلاح مدارک',
  approved: 'تأیید شده (آماده پرداخت)',
  paid: 'پرداخت شده',
  issuing: 'پرداخت شده · در صف صدور',
  payment_completed: 'پرداخت شده · در صف صدور',
  issued: 'بیمه‌نامه فعال و صادرشده',
  rejected: 'رد شده',
  failed: 'ناموفق',
};

const ENDORSEMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'در انتظار بررسی',
  approved_waiting_payment: 'تأیید شده (در انتظار پرداخت)',
  payment_completed_pending_registration: 'پرداخت شده (در انتظار ثبت نهایی)',
  approved: 'تأیید و صادر شده',
  rejected: 'رد شده',
};

export function safeExcelValue(val: unknown): string | number {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'بله' : 'خیر';
  if (typeof val === 'number') return Number.isFinite(val) ? val : '—';
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function yesNo(val: unknown): string {
  return Number(val) ? 'بله' : 'خیر';
}

export function sanitizeSheetName(raw: unknown, used: Set<string>): string {
  const cleaned = String(raw || 'Sheet')
    .replace(FORBIDDEN_SHEET_CHARS, '_')
    .trim();
  const base = (cleaned || 'Sheet').slice(0, 31);
  let candidate = base;
  let counter = 2;
  while (used.has(candidate)) {
    const suffix = `_${counter}`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  used.add(candidate);
  return candidate;
}

function styleHeaderRow(row: ExcelJS.Row, fillHex = '0F4C3A') {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: `FF${fillHex}` },
    };
    cell.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function styleDataRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = { name: 'Tahoma', size: 10, color: { argb: 'FF1E293B' } };
    cell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function autoFitColumns(ws: ExcelJS.Worksheet, minWidth = 14, maxWidth = 48) {
  ws.columns.forEach((column) => {
    let maxLen = minWidth;
    if (column.eachCell) {
      column.eachCell({ includeEmpty: false }, (cell) => {
        const len = String(cell.value ?? '').length + 4;
        if (len > maxLen) maxLen = Math.min(maxWidth, len);
      });
    }
    column.width = maxLen;
  });
}

function addSectionTitle(ws: ExcelJS.Worksheet, title: string, colSpan = 4) {
  const row = ws.addRow([safeExcelValue(title)]);
  const rIdx = row.number;
  ws.mergeCells(rIdx, 1, rIdx, colSpan);
  row.height = 24;
  const cell = ws.getCell(rIdx, 1);
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E604C' },
  };
  cell.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  cell.alignment = { horizontal: 'right', vertical: 'middle' };
}

function addKeyValuePairs(ws: ExcelJS.Worksheet, pairs: Array<[string, unknown]>) {
  for (const [label, value] of pairs) {
    const row = ws.addRow([safeExcelValue(label), safeExcelValue(value)]);
    const c1 = row.getCell(1);
    const c2 = row.getCell(2);
    c1.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' },
    };
    c1.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    c1.alignment = { horizontal: 'right', vertical: 'middle' };
    c2.font = { name: 'Tahoma', size: 10, color: { argb: 'FF1E293B' } };
    c2.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
    for (const c of [c1, c2]) {
      c.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    }
  }
}

function addTable(ws: ExcelJS.Worksheet, headers: string[], rows: Array<Array<unknown>>) {
  const headerRow = ws.addRow(headers.map((h) => safeExcelValue(h)));
  styleHeaderRow(headerRow);
  if (rows.length === 0) {
    const emptyRow = ws.addRow(['موردی ثبت نشده است']);
    ws.mergeCells(emptyRow.number, 1, emptyRow.number, headers.length);
    styleDataRow(emptyRow);
    return;
  }
  for (const r of rows) {
    const dataRow = ws.addRow(r.map((v) => safeExcelValue(v)));
    styleDataRow(dataRow);
  }
}

export async function buildInsuranceWorkbookBuffer(
  db: DatabaseSync,
  options: { ids?: number[]; q?: string; status?: string } = {}
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'سامانه جامع بیمه مساجد';
  wb.created = new Date();

  const whereParts: string[] = [];
  const params: any[] = [];

  if (options.ids && options.ids.length > 0) {
    const placeholders = options.ids.map(() => '?').join(', ');
    whereParts.push(`ins.id IN (${placeholders})`);
    params.push(...options.ids);
  }

  if (options.status && options.status.trim()) {
    whereParts.push('ins.status = ?');
    params.push(options.status.trim());
  }

  if (options.q && options.q.trim()) {
    const like = `%${options.q.trim()}%`;
    whereParts.push(
      `(CAST(ins.tracking_code AS TEXT) LIKE ? OR CAST(ins.status AS TEXT) LIKE ? OR CAST(ins.transaction_id AS TEXT) LIKE ? OR CAST(u.username AS TEXT) LIKE ? OR CAST(m.mosque_name AS TEXT) LIKE ?)`
    );
    params.push(like, like, like, like, like);
  }

  const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';
  const insurances = db
    .prepare(
      `SELECT ins.*, cov.mosque_id AS cov_mosque_id
       FROM Insurance_insurance ins
       LEFT JOIN forms_signup u ON ins.signup_id = u.id
       LEFT JOIN Insurance_coverage cov ON ins.coverage_id = cov.id
       LEFT JOIN forms_mainregistration m ON cov.mosque_id = m.id
       ${whereSql}
       ORDER BY ins.id DESC`
    )
    .all(...params) as any[];

  const usedNames = new Set<string>();

  if (insurances.length === 0) {
    const ws = wb.addWorksheet('بدون_رکورد', { views: [{ rightToLeft: true }] });
    ws.addRow(['هیچ بیمه‌نامه‌ای مطابق فیلتر انتخاب‌شده یافت نشد.']);
    autoFitColumns(ws);
  } else {
    for (const ins of insurances) {
      const trackingLabel = ins.tracking_code ? String(ins.tracking_code) : `Policy_${ins.id}`;
      const sheetName = sanitizeSheetName(trackingLabel, usedNames);
      const ws = wb.addWorksheet(sheetName, { views: [{ rightToLeft: true }] });

      const user = db
        .prepare('SELECT id, username, email, is_staff, is_superuser, role FROM forms_signup WHERE id = ?')
        .get(ins.signup_id) as any;

      const cov = db
        .prepare('SELECT * FROM Insurance_coverage WHERE id = ?')
        .get(ins.coverage_id) as any;

      const mosqueId = cov?.mosque_id || ins.cov_mosque_id || null;
      const mosque = mosqueId
        ? (db.prepare('SELECT * FROM forms_mainregistration WHERE id = ?').get(mosqueId) as any)
        : null;
      const building = mosque
        ? (db
            .prepare('SELECT * FROM forms_buildinginformation WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
            .get(mosque.id) as any)
        : null;
      const trustees = mosque
        ? (db
            .prepare('SELECT * FROM forms_trusteesboard WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
            .get(mosque.id) as any)
        : null;
      const qRow = mosque
        ? (db
            .prepare('SELECT * FROM forms_question WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
            .get(mosque.id) as any)
        : null;
      const persons = mosque
        ? (db
            .prepare('SELECT * FROM forms_personinfo WHERE registration_id = ? ORDER BY id ASC')
            .all(mosque.id) as any[])
        : [];
      const payments = db
        .prepare('SELECT * FROM payment_payment WHERE insurance_data_id = ? ORDER BY id DESC')
        .all(ins.id) as any[];
      const endorsements = db
        .prepare('SELECT * FROM Insurance_endorsementrequest WHERE insurance_id = ? ORDER BY id DESC')
        .all(ins.id) as any[];

      const headerRow = ws.addRow(['عنوان اطلاعات', 'مقدار ثبت‌شده']);
      styleHeaderRow(headerRow);

      addSectionTitle(ws, '۱. اطلاعات بیمه‌نامه و وضعیت پرونده', 2);
      addKeyValuePairs(ws, [
        ['شناسه رکورد بیمه‌نامه', ins.id],
        ['کد رهگیری بیمه‌نامه', ins.tracking_code || '—'],
        ['وضعیت پرونده', STATUS_LABELS[String(ins.status || '')] || ins.status || '—'],
        ['مبلغ حق بیمه (تومان)', Number(ins.premium_quote || 0)],
        ['شناسه تراکنش بانکی', ins.transaction_id || '—'],
        ['تاریخ ثبت پرونده', ins.created_at || '—'],
        ['تاریخ پرداخت', ins.payment_date || '—'],
        ['تاریخ تأیید و صدور', ins.issued_at || '—'],
        ['تاریخ انقضا', ins.valid_until || '—'],
        ['فایل رسمی بیمه‌نامه', ins.policy_file_name || ins.policy_image || 'بارگذاری نشده'],
        ['درخواست الحاقیه دارد؟', yesNo(ins.endorsement_requested)],
        ['شرح الحاقیه', ins.endorsement_notes || '—'],
      ]);
      ws.addRow([]);

      addSectionTitle(ws, '۲. اطلاعات کاربر ثبت‌کننده (User)', 2);
      addKeyValuePairs(ws, [
        ['شناسه کاربر', user?.id ?? '—'],
        ['نام کاربری', user?.username ?? '—'],
        ['ایمیل کاربر', user?.email ?? '—'],
      ]);
      ws.addRow([]);

      addSectionTitle(ws, '۳. مشخصات مسجد', 2);
      addKeyValuePairs(ws, [
        ['نام مسجد', mosque?.mosque_name ?? '—'],
        ['کد شناسایی مسجد', mosque?.mosque_id ?? '—'],
        ['ظرفیت نمازگزار (نفر)', mosque?.mosque_Capacity ?? '—'],
        ['کد پستی مسجد', mosque?.mosque_postalcode ?? '—'],
        ['آدرس کامل مسجد', mosque?.mosque_address ?? '—'],
        ['تلفن ثابت مسجد', mosque?.mosque_phone ?? '—'],
        ['تلفن همراه نماینده', mosque?.created_phone || '—'],
        ['تاریخ ثبت مسجد', mosque?.create_date ?? '—'],
      ]);
      ws.addRow([]);

      addSectionTitle(ws, '۴. اطلاعات ساختمان مسجد', 2);
      addKeyValuePairs(ws, [
        ['مساحت کل زمین (مترمربع)', building?.total_land_area ?? '—'],
        ['مساحت کل زیربنا (مترمربع)', building?.total_bulding_area ?? '—'],
        ['نوع کاربری', building?.user_type ?? '—'],
        ['نوع سازه', building?.structure_type ?? '—'],
        ['عمر / قدمت بنا (سال)', building?.structure_age ?? '—'],
        ['متراژ سازه (مترمربع)', building?.structure_meterage ?? '—'],
      ]);
      ws.addRow([]);

      addSectionTitle(ws, '۵. مشخصات هیأت امنا', 2);
      addKeyValuePairs(ws, [
        ['تعداد اعضای هیأت امنا', trustees?.number_TrusteesBoard ?? '—'],
        ['نام و نام خانوادگی رئیس هیأت امنا', trustees?.boss_fullname ?? '—'],
        ['کد ملی رئیس هیأت امنا', trustees?.boss_nationalcode ?? '—'],
        ['شماره تماس رئیس هیأت امنا', trustees?.boss_phone ?? '—'],
        ['تاریخ تولد رئیس هیأت امنا', trustees?.boss_birthday ?? '—'],
        ['نام و نام خانوادگی دبیر هیأت امنا', trustees?.secretary_fullname ?? '—'],
        ['کد ملی دبیر هیأت امنا', trustees?.secretary_nationalcode ?? '—'],
        ['شماره تماس دبیر هیأت امنا', trustees?.secretary_phone ?? '—'],
        ['تاریخ تولد دبیر هیأت امنا', trustees?.secretary_birthday ?? '—'],
      ]);
      ws.addRow([]);

      addSectionTitle(ws, '۶. پرسشنامه ایمنی و مالکیت', 2);
      addKeyValuePairs(ws, [
        ['بیمه حوادث', qRow ? yesNo(qRow.bimeHavades) : '—'],
        ['رهن ساختمان در داخل', qRow ? yesNo(qRow.dakhelRahn) : '—'],
        ['واگذاری ساختمان در داخل', qRow ? yesNo(qRow.dakhelVagozar) : '—'],
        ['مالک فضای خارج از مسجد', qRow ? yesNo(qRow.kharejMalek) : '—'],
      ]);
      ws.addRow([]);

      addSectionTitle(ws, '۷. پوشش‌های بیمه‌ای انتخاب‌شده (Coverage)', 2);
      if (cov) {
        addKeyValuePairs(ws, [
          ['حوادث ناشی از وسایل نقلیه موتوری', yesNo(cov.vahanele_motori)],
          ['جبران هزینه‌های پزشکی', yesNo(cov.hazine_pezezhki)],
          ['خسارت ناشی از جنگ', yesNo(cov.jange_az_sanavi)],
          ['مسئولیت در قبال اشخاص ثالث', yesNo(cov.masouliat_ashkhas_sevom)],
          ['تعدد دیات و دیات غیرمسری', yesNo(cov.tedad_diyat)],
          ['مسئولیت مجری ذیصلاح ساختمان', yesNo(cov.masouliat_mojri)],
          ['تبصره ۱ ماده ۶۶ تأمین اجتماعی', yesNo(cov.tabareh_66)],
          ['تبصره ۶۶ - سقف هر نفر', Number(cov.tabareh_66_person || 0)],
          ['تبصره ۶۶ - سقف کل سالانه', Number(cov.tabareh_66_total || 0)],
          ['مأموریت خارج از کارگاه', yesNo(cov.mamooriat_kharej)],
          ['مأموریت خارج - سقف هر نفر', Number(cov.mamooriat_kharej_person || 0)],
          ['مأموریت خارج - سقف کل سالانه', Number(cov.mamooriat_kharej_total || 0)],
          ['غرامت دستمزد روزانه', yesNo(cov.gharamat_roozane)],
          ['غرامت روزانه - هر نفر', Number(cov.gharamat_roozane_person || 0)],
          ['غرامت روزانه - سقف کل', Number(cov.gharamat_roozane_total || 0)],
          ['هزینه‌های کارشناسی', yesNo(cov.hazine_kargoshay)],
          ['هزینه کارشناسی - هر نفر', Number(cov.hazine_kargoshay_person || 0)],
          ['هزینه کارشناسی - سقف کل', Number(cov.hazine_kargoshay_total || 0)],
          ['افزایش ریالی دیه', yesNo(cov.die_increase)],
          ['مدت افزایش دیه (سال)', cov.die_increase_option || '—'],
        ]);
      } else {
        addKeyValuePairs(ws, [['وضعیت پوشش', 'ثبت نشده']]);
      }
      ws.addRow([]);

      addSectionTitle(ws, '۸. لیست خادمین مسجد', 2);
      const servantPairs: Array<[string, unknown]> = [['تعداد کل خادمین ثبت‌شده', persons.length]];
      if (persons.length > 0) {
        persons.forEach((p, idx) => {
          servantPairs.push([`خادم ${idx + 1} - نام و نام خانوادگی`, p.fullname_servan]);
          servantPairs.push([`خادم ${idx + 1} - سمت / نقش`, p.person_role]);
          servantPairs.push([`خادم ${idx + 1} - تعداد/شماره خادم`, p.servan_number]);
        });
      } else {
        servantPairs.push(['خادمین', 'موردی ثبت نشده است']);
      }
      addKeyValuePairs(ws, servantPairs);
      ws.addRow([]);

      addSectionTitle(ws, '۹. سوابق پرداخت بانکی', 2);
      const paymentPairs: Array<[string, unknown]> = [];
      if (payments.length > 0) {
        payments.forEach((pay, idx) => {
          paymentPairs.push([`پرداخت ${idx + 1} - شناسه`, pay.id]);
          paymentPairs.push([`پرداخت ${idx + 1} - مبلغ (تومان)`, Number(pay.amount || 0)]);
          paymentPairs.push([`پرداخت ${idx + 1} - وضعیت`, pay.status]);
          paymentPairs.push([`پرداخت ${idx + 1} - کد پیگیری بانکی (RefID)`, pay.ref_id || pay.authority || '—']);
          paymentPairs.push([`پرداخت ${idx + 1} - تاریخ ثبت`, pay.created_at || '—']);
        });
      } else {
        paymentPairs.push(['سوابق پرداخت', 'موردی ثبت نشده است']);
      }
      addKeyValuePairs(ws, paymentPairs);
      ws.addRow([]);

      addSectionTitle(ws, '۱۰. درخواست‌های الحاقیه', 2);
      const endPairs: Array<[string, unknown]> = [];
      if (endorsements.length > 0) {
        endorsements.forEach((e, idx) => {
          endPairs.push([`الحاقیه ${idx + 1} - شماره`, e.endorsement_number || `#${e.id}`]);
          endPairs.push([`الحاقیه ${idx + 1} - نوع تغییر`, e.request_type]);
          endPairs.push([`الحاقیه ${idx + 1} - وضعیت`, ENDORSEMENT_STATUS_LABELS[String(e.status || '')] || e.status]);
          endPairs.push([`الحاقیه ${idx + 1} - مابه‌التفاوت (تومان)`, Number(e.premium_difference || 0)]);
          endPairs.push([`الحاقیه ${idx + 1} - شرح درخواست`, e.details]);
        });
      } else {
        endPairs.push(['درخواست‌های الحاقیه', 'موردی ثبت نشده است']);
      }
      addKeyValuePairs(ws, endPairs);

      ws.getColumn(1).width = 36;
      ws.getColumn(2).width = 52;
    }
  }

  const arrBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrBuf);
}

export async function buildAllUsersWorkbookBuffer(
  db: DatabaseSync,
  options: { userIds?: number[] } = {}
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'سامانه جامع بیمه مساجد';
  wb.created = new Date();

  let users: any[] = [];
  if (options.userIds && options.userIds.length > 0) {
    const placeholders = options.userIds.map(() => '?').join(', ');
    users = db
      .prepare(`SELECT id, username, email, is_staff, is_superuser, role FROM forms_signup WHERE id IN (${placeholders}) ORDER BY id DESC`)
      .all(...options.userIds) as any[];
  } else {
    users = db
      .prepare('SELECT id, username, email, is_staff, is_superuser, role FROM forms_signup ORDER BY id DESC')
      .all() as any[];
  }

  const userById = new Map<number, any>(users.map((u) => [Number(u.id), u]));
  const uids = users.map((u) => Number(u.id));

  let mosques: any[] = [];
  if (uids.length > 0) {
    const ph = uids.map(() => '?').join(', ');
    mosques = db
      .prepare(`SELECT * FROM forms_mainregistration WHERE registration_id IN (${ph}) ORDER BY id DESC`)
      .all(...uids) as any[];
  }

  const mosqueById = new Map<number, any>(mosques.map((m) => [Number(m.id), m]));
  const mids = mosques.map((m) => Number(m.id));

  let buildings: any[] = [];
  let persons: any[] = [];
  let trustees: any[] = [];
  let questions: any[] = [];
  if (mids.length > 0) {
    const mph = mids.map(() => '?').join(', ');
    buildings = db
      .prepare(`SELECT * FROM forms_buildinginformation WHERE registration_id IN (${mph}) ORDER BY id DESC`)
      .all(...mids) as any[];
    persons = db
      .prepare(`SELECT * FROM forms_personinfo WHERE registration_id IN (${mph}) ORDER BY id ASC`)
      .all(...mids) as any[];
    trustees = db
      .prepare(`SELECT * FROM forms_trusteesboard WHERE registration_id IN (${mph}) ORDER BY id DESC`)
      .all(...mids) as any[];
    questions = db
      .prepare(`SELECT * FROM forms_question WHERE registration_id IN (${mph}) ORDER BY id DESC`)
      .all(...mids) as any[];
  }

  const bldgByMosque = new Map<number, any>();
  for (const b of buildings) {
    if (!bldgByMosque.has(Number(b.registration_id))) bldgByMosque.set(Number(b.registration_id), b);
  }
  const trustByMosque = new Map<number, any>();
  for (const t of trustees) {
    if (!trustByMosque.has(Number(t.registration_id))) trustByMosque.set(Number(t.registration_id), t);
  }
  const qByMosque = new Map<number, any>();
  for (const q of questions) {
    if (!qByMosque.has(Number(q.registration_id))) qByMosque.set(Number(q.registration_id), q);
  }
  const personsByMosque = new Map<number, any[]>();
  for (const p of persons) {
    const key = Number(p.registration_id);
    const list = personsByMosque.get(key) || [];
    list.push(p);
    personsByMosque.set(key, list);
  }

  const mosqueCountByUser = new Map<number, number>();
  for (const m of mosques) {
    const uid = Number(m.registration_id);
    mosqueCountByUser.set(uid, (mosqueCountByUser.get(uid) || 0) + 1);
  }
  const insCountRows = db
    .prepare('SELECT signup_id, COUNT(*) AS cnt FROM Insurance_insurance GROUP BY signup_id')
    .all() as any[];
  const insCountByUser = new Map<number, number>(
    insCountRows.map((r) => [Number(r.signup_id), Number(r.cnt || 0)])
  );

  // Sheet 1: Combined summary
  const wsSummary = wb.addWorksheet('خلاصه_یکپارچه', { views: [{ rightToLeft: true }] });
  addTable(
    wsSummary,
    [
      'نام کاربری',
      'ایمیل کاربر',
      'نام مسجد',
      'کد مسجد',
      'ظرفیت',
      'کد پستی',
      'نشانی مسجد',
      'تلفن مسجد',
      'موبایل نماینده',
      'مساحت زمین',
      'زیربنای کل',
      'نوع سازه',
      'عمر بنا',
      'تعداد خادمین',
      'لیست خادمین',
      'رئیس هیأت امنا',
      'موبایل رئیس',
      'دبیر هیأت امنا',
      'موبایل دبیر',
      'بیمه حوادث',
      'داخل رهن',
      'داخل واگذار',
      'خارج مالک',
    ],
    mosques.map((m) => {
      const u = userById.get(Number(m.registration_id));
      const b = bldgByMosque.get(Number(m.id));
      const t = trustByMosque.get(Number(m.id));
      const q = qByMosque.get(Number(m.id));
      const plist = personsByMosque.get(Number(m.id)) || [];
      const servantsStr = plist.map((p) => `${p.fullname_servan} (${p.person_role})`).join('، ') || '—';
      return [
        u?.username ?? '—',
        u?.email ?? '—',
        m.mosque_name,
        m.mosque_id,
        m.mosque_Capacity,
        m.mosque_postalcode,
        m.mosque_address,
        m.mosque_phone,
        m.created_phone,
        b?.total_land_area ?? '—',
        b?.total_bulding_area ?? '—',
        b?.structure_type ?? '—',
        b?.structure_age ?? '—',
        plist.length,
        servantsStr,
        t?.boss_fullname ?? '—',
        t?.boss_phone ?? '—',
        t?.secretary_fullname ?? '—',
        t?.secretary_phone ?? '—',
        q ? yesNo(q.bimeHavades) : '—',
        q ? yesNo(q.dakhelRahn) : '—',
        q ? yesNo(q.dakhelVagozar) : '—',
        q ? yesNo(q.kharejMalek) : '—',
      ];
    })
  );
  autoFitColumns(wsSummary);

  // Sheet 2: Users
  const wsUsers = wb.addWorksheet('کاربران', { views: [{ rightToLeft: true }] });
  addTable(
    wsUsers,
    ['شناسه', 'نام کاربری', 'ایمیل', 'ادمین کل', 'دسترسی پنل ادمین', 'تعداد مساجد', 'تعداد بیمه‌نامه‌ها'],
    users.map((u) => [
      u.id,
      u.username,
      u.email,
      yesNo(u.is_superuser),
      yesNo(u.is_staff),
      mosqueCountByUser.get(Number(u.id)) || 0,
      insCountByUser.get(Number(u.id)) || 0,
    ])
  );
  autoFitColumns(wsUsers);

  // Sheet 3: Mosques
  const wsMosques = wb.addWorksheet('لیست_مساجد', { views: [{ rightToLeft: true }] });
  addTable(
    wsMosques,
    ['شناسه', 'کاربر', 'نام مسجد', 'کد مسجد', 'ظرفیت', 'کد پستی', 'نشانی', 'تلفن مسجد', 'موبایل نماینده', 'تاریخ ثبت'],
    mosques.map((m) => [
      m.id,
      userById.get(Number(m.registration_id))?.username ?? '—',
      m.mosque_name,
      m.mosque_id,
      m.mosque_Capacity,
      m.mosque_postalcode,
      m.mosque_address,
      m.mosque_phone,
      m.created_phone,
      m.create_date,
    ])
  );
  autoFitColumns(wsMosques);

  // Sheet 4: Buildings
  const wsBldg = wb.addWorksheet('اطلاعات_ساختمان', { views: [{ rightToLeft: true }] });
  addTable(
    wsBldg,
    ['شناسه', 'کاربر', 'نام مسجد', 'مساحت زمین', 'زیربنای کل', 'نوع کاربری', 'نوع سازه', 'عمر بنا', 'متراژ سازه'],
    buildings.map((b) => {
      const m = mosqueById.get(Number(b.registration_id));
      const u = m ? userById.get(Number(m.registration_id)) : null;
      return [
        b.id,
        u?.username ?? '—',
        m?.mosque_name ?? '—',
        b.total_land_area,
        b.total_bulding_area,
        b.user_type,
        b.structure_type,
        b.structure_age,
        b.structure_meterage,
      ];
    })
  );
  autoFitColumns(wsBldg);

  // Sheet 5: Servants
  const wsServ = wb.addWorksheet('خادمین', { views: [{ rightToLeft: true }] });
  addTable(
    wsServ,
    ['شناسه', 'کاربر', 'نام مسجد', 'شماره خادم', 'نام و نام خانوادگی', 'سمت'],
    persons.map((p) => {
      const m = mosqueById.get(Number(p.registration_id));
      const u = m ? userById.get(Number(m.registration_id)) : null;
      return [p.id, u?.username ?? '—', m?.mosque_name ?? '—', p.servan_number, p.fullname_servan, p.person_role];
    })
  );
  autoFitColumns(wsServ);

  // Sheet 6: Trustees
  const wsTrust = wb.addWorksheet('هیأت_امنا', { views: [{ rightToLeft: true }] });
  addTable(
    wsTrust,
    [
      'شناسه',
      'کاربر',
      'نام مسجد',
      'تعداد اعضا',
      'نام رئیس',
      'کد ملی رئیس',
      'تلفن رئیس',
      'تولد رئیس',
      'نام دبیر',
      'کد ملی دبیر',
      'تلفن دبیر',
      'تولد دبیر',
    ],
    trustees.map((t) => {
      const m = mosqueById.get(Number(t.registration_id));
      const u = m ? userById.get(Number(m.registration_id)) : null;
      return [
        t.id,
        u?.username ?? '—',
        m?.mosque_name ?? '—',
        t.number_TrusteesBoard,
        t.boss_fullname,
        t.boss_nationalcode,
        t.boss_phone,
        t.boss_birthday,
        t.secretary_fullname,
        t.secretary_nationalcode,
        t.secretary_phone,
        t.secretary_birthday,
      ];
    })
  );
  autoFitColumns(wsTrust);

  // Sheet 7: Questionnaires
  const wsQ = wb.addWorksheet('پرسشنامه_ایمنی', { views: [{ rightToLeft: true }] });
  addTable(
    wsQ,
    ['شناسه', 'کاربر', 'نام مسجد', 'بیمه حوادث', 'داخل رهن', 'داخل واگذار', 'خارج مالک'],
    questions.map((q) => {
      const m = mosqueById.get(Number(q.registration_id));
      const u = m ? userById.get(Number(m.registration_id)) : null;
      return [
        q.id,
        u?.username ?? '—',
        m?.mosque_name ?? '—',
        yesNo(q.bimeHavades),
        yesNo(q.dakhelRahn),
        yesNo(q.dakhelVagozar),
        yesNo(q.kharejMalek),
      ];
    })
  );
  autoFitColumns(wsQ);

  const arrBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrBuf);
}
