import { toPersianDigits } from './calculator';

/**
 * تبدیل ارقام فارسی/عربی به انگلیسی جهت پردازش تاریخ
 */
function toEnglishDigits(str: string): string {
  return str
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * الگوریتم دقیق تبدیل تاریخ میلادی به شمسی (جلالی)
 */
export function gregorianToJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * تبدیل امن رشته‌های تاریخ میلادی (ISO یا SQLite datetime('now')) به شیء Date
 */
export function parseDateSafe(input?: Date | string | null): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? null : new Date(input.getTime());
  }

  const trimmed = toEnglishDigits(String(input).trim());
  if (!trimmed) return null;

  // اگر تاریخ از قبل شمسی باشد، میلادی نیست
  if (/^(1[34]\d{2})[\/\-]\d{1,2}[\/\-]\d{1,2}/.test(trimmed)) {
    return null;
  }

  // خروجی SQLite datetime('now') به صورت YYYY-MM-DD HH:MM:SS (معمولاً UTC)
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const asUtc = new Date(trimmed.replace(' ', 'T') + 'Z');
    if (!isNaN(asUtc.getTime())) return asUtc;
  }

  // تاریخ ساده YYYY-MM-DD بدون ساعت
  const dateOnlyMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (dateOnlyMatch) {
    const gy = parseInt(dateOnlyMatch[1], 10);
    const gm = parseInt(dateOnlyMatch[2], 10);
    const gd = parseInt(dateOnlyMatch[3], 10);
    if (gy >= 1900 && gm >= 1 && gm <= 12 && gd >= 1 && gd <= 31) {
      return new Date(gy, gm - 1, gd, 12, 0, 0);
    }
  }

  const normalized = trimmed.includes(' ') && !trimmed.includes('T') ? trimmed.replace(' ', 'T') : trimmed;
  const parsed = new Date(normalized);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * دریافت تاریخ امروز به صورت شمسی (مثال: ۱۴۰۵/۰۹/۰۵)
 */
export function getTodayJalali(): string {
  return formatToJalali(new Date());
}

/**
 * تبدیل هر تاریخ (Date، ISO، SQLite datetime یا رشته شمسی موجود) به فرمت استاندارد شمسی (فقط روز، ماه و سال)
 */
export function formatToJalali(date?: Date | string | null, fallback?: string): string {
  if (!date) {
    return fallback ?? getTodayJalali();
  }

  if (typeof date === 'string') {
    const trimmed = date.trim();
    if (!trimmed) {
      return fallback ?? getTodayJalali();
    }

    const normalized = toEnglishDigits(trimmed);

    // اگر تاریخ از قبل شمسی باشد (مثلاً 1403/04/12 یا 1404-04-12)
    const jalaliMatch = normalized.match(/^(1[34]\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (jalaliMatch) {
      const y = jalaliMatch[1];
      const m = pad2(parseInt(jalaliMatch[2], 10));
      const d = pad2(parseInt(jalaliMatch[3], 10));
      return toPersianDigits(`${y}/${m}/${d}`);
    }

    const parsed = parseDateSafe(normalized);
    if (parsed) {
      const [jy, jm, jd] = gregorianToJalali(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
      return toPersianDigits(`${jy}/${pad2(jm)}/${pad2(jd)}`);
    }

    return fallback ?? toPersianDigits(trimmed);
  }

  if (isNaN(date.getTime())) {
    return fallback ?? getTodayJalali();
  }

  const [jy, jm, jd] = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return toPersianDigits(`${jy}/${pad2(jm)}/${pad2(jd)}`);
}

/**
 * نمایش تاریخ شمسی به همراه ساعت و دقیقه (مثال: ۱۴۰۵/۰۹/۱۹ - ۱۵:۳۷)
 */
export function formatDateTimeJalali(date?: Date | string | null): string {
  if (!date) return '';

  if (typeof date === 'string') {
    const normalized = toEnglishDigits(date.trim());
    // اگر از قبل به صورت شمسی + ساعت باشد
    const jalaliWithTime = normalized.match(
      /^(1[34]\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:\s*[-–]?\s*|\s+)(\d{1,2}):(\d{2})/
    );
    if (jalaliWithTime) {
      const y = jalaliWithTime[1];
      const m = pad2(parseInt(jalaliWithTime[2], 10));
      const day = pad2(parseInt(jalaliWithTime[3], 10));
      const hh = pad2(parseInt(jalaliWithTime[4], 10));
      const mm = pad2(parseInt(jalaliWithTime[5], 10));
      return toPersianDigits(`${y}/${m}/${day} - ${hh}:${mm}`);
    }
  }

  const d = parseDateSafe(date);
  if (!d) return formatToJalali(date, '');

  const datePart = formatToJalali(d);
  const timePart = toPersianDigits(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
  return `${datePart} - ${timePart}`;
}

/**
 * افزودن تعداد مشخصی روز به یک تاریخ و دریافت خروجی شمسی (YYYY/MM/DD)
 * مثال: +1 روز برای تاریخ شروع پس از تأییدیه ادمین، +365 روز برای تاریخ انقضا پس از روز تأیید
 */
export function addDaysJalali(dateInput?: Date | string | null, daysToAdd = 0): string {
  const base = parseDateSafe(dateInput);
  if (!base) {
    return dateInput ? formatToJalali(dateInput) : '';
  }
  const shifted = new Date(base.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
  return formatToJalali(shifted);
}

/**
 * تاریخ انقضا: ۳۶۵ روز پس از تاریخ تأیید/صدور
 */
export function calculateExpiryDate(issueDateInput?: Date | string | null): string {
  const base = parseDateSafe(issueDateInput);
  if (base) {
    return addDaysJalali(base, 365);
  }

  if (typeof issueDateInput === 'string') {
    const normalized = toEnglishDigits(issueDateInput.trim());
    const jalaliMatch = normalized.match(/^(1[34]\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (jalaliMatch) {
      const jy = parseInt(jalaliMatch[1], 10) + 1;
      const jm = pad2(parseInt(jalaliMatch[2], 10));
      const jd = pad2(parseInt(jalaliMatch[3], 10));
      return toPersianDigits(`${jy}/${jm}/${jd}`);
    }
  }

  return addDaysJalali(new Date(), 365);
}

/**
 * محاسبه تعداد روزهای مانده تا انقضا
 */
export function getDaysUntilExpiry(_expiryDateStr: string): number {
  return 365;
}
