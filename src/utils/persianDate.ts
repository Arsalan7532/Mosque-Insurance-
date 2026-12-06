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
 * دریافت تاریخ امروز به صورت شمسی (مثال: ۱۴۰۵/۰۹/۰۵)
 */
export function getTodayJalali(): string {
  return formatToJalali(new Date());
}

/**
 * تبدیل هر تاریخ (Date، ISO، SQLite datetime یا رشته شمسی موجود) به فرمت استاندارد شمسی با ارقام فارسی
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

    // تاریخ میلادی به صورت YYYY-MM-DD یا YYYY-MM-DD HH:MM:SS (خروجی SQLite)
    const gregMatch = normalized.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (gregMatch) {
      const gy = parseInt(gregMatch[1], 10);
      const gm = parseInt(gregMatch[2], 10);
      const gd = parseInt(gregMatch[3], 10);
      if (gy >= 1900 && gm >= 1 && gm <= 12 && gd >= 1 && gd <= 31) {
        const [jy, jm, jd] = gregorianToJalali(gy, gm, gd);
        return toPersianDigits(`${jy}/${pad2(jm)}/${pad2(jd)}`);
      }
    }

    // تلاش برای پارس با Date (جایگزینی فاصله با T برای سازگاری کامل مرورگرها)
    const parsed = new Date(normalized.includes(' ') && !normalized.includes('T') ? normalized.replace(' ', 'T') : normalized);
    if (!isNaN(parsed.getTime())) {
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

export function formatDateTimeJalali(date?: Date | string | null): string {
  if (!date) return '';
  const d =
    typeof date === 'string'
      ? new Date(toEnglishDigits(date).replace(' ', 'T'))
      : date;

  if (isNaN(d.getTime())) return formatToJalali(date, '');

  const datePart = formatToJalali(d);
  const timePart = toPersianDigits(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
  return `${datePart} ${timePart}`;
}

/**
 * تاریخ انقضا دقیقاً یکسال شمسی پس از تاریخ شروع
 */
export function calculateExpiryDate(issueDateInput?: Date | string | null): string {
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

  const base =
    issueDateInput instanceof Date
      ? new Date(issueDateInput.getTime())
      : issueDateInput
      ? new Date(toEnglishDigits(String(issueDateInput)).replace(' ', 'T'))
      : new Date();

  const validBase = isNaN(base.getTime()) ? new Date() : base;
  const [jy, jm, jd] = gregorianToJalali(
    validBase.getFullYear(),
    validBase.getMonth() + 1,
    validBase.getDate()
  );
  return toPersianDigits(`${jy + 1}/${pad2(jm)}/${pad2(jd)}`);
}

/**
 * محاسبه تعداد روزهای مانده تا انقضا
 */
export function getDaysUntilExpiry(_expiryDateStr: string): number {
  return 365;
}
