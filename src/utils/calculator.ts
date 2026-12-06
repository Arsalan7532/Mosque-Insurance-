import { BuildingInformation, InsuranceCoverage } from '../types/insurance';

/**
 * محاسبه حق بیمه پایه بر اساس زیربنا
 * برگرفته دقیق از BaseCalculator پروژه Django کاربر:
 *  - area <= 500  => 1,000,000 تومان
 *  - area <= 1000 => 1,500,000 تومان
 *  - area <= 2000 => 2,000,000 تومان
 *  - area > 2000  => 2,500,000 تومان
 */
export function calculateBasePrice(building: BuildingInformation): number {
  const area = Number(building.total_bulding_area) || 0;
  if (area <= 0) return 1_000_000;
  if (area <= 500) return 1_000_000;
  if (area <= 1000) return 1_500_000;
  if (area <= 2000) return 2_000_000;
  return 2_500_000;
}

/**
 * برچسب‌های فارسی برای پوشش‌ها
 */
export const COVERAGE_LABELS: Record<string, string> = {
  vahanele_motori: 'مسئولیت ناشی از وسایل نقلیه موتوری در محوطه مسجد',
  hazine_pezezhki: 'جبران هزینه‌های پزشکی ناشی از حوادث نمازگزاران و خادمین',
  jange_az_sanavi: 'خسارت‌های ناشی از جنگ، اعتصاب، آشوب و بلوا',
  masouliat_ashkhas_sevom: 'مسئولیت مدنی کامل در قبال اشخاص ثالث و نمازگزاران',
  tedad_diyat: 'پوشش تعدد دیات و دیات غیرمسری',
  masouliat_mojri: 'مسئولیت مجری ذیصلاح امور ساختمانی، بازسازی و عمرانی',
  tabareh_66: 'پوشش مطالبات موضوع تبصره ۱ ماده ۶۶ قانون تأمین اجتماعی',
  mamooriat_kharej: 'پوشش مأموریت‌های خارج از مسجد (اردوهای زیارتی و برنامه‌های فرهنگی)',
  gharamat_roozane: 'غرامت دستمزد روزانه ایام بستری و ازکارافتادگی خادمین',
  hazine_kargoshay: 'هزینه‌های کارشناسی، دادرسی و وکیل دعاوی',
  die_increase: 'تعهد افزایش ریالی دیه سال‌های آتی (طبق مصوبه قوه قضائیه)',
};

export const COVERAGE_RATES = {
  vahanele_motori: 0.05, // 5%
  hazine_pezezhki: 0.07, // 7%
  jange_az_sanavi: 0.03, // 3%
  masouliat_ashkhas_sevom: 0.06, // 6%
  tedad_diyat: 0.04, // 4%
  masouliat_mojri: 0.02, // 2%
  tabareh_66: 0.001, // 0.1% از سقف تعهد کل
  mamooriat_kharej: 0.0012, // 0.12% از سقف تعهد کل
  gharamat_roozane: 0.002, // 0.2% از سقف تعهد کل
  hazine_kargoshay: 0.0015, // 0.15% از سقف تعهد کل
  die_increase_multipliers: {
    '1': 0.03, // 1 سال (3%)
    '2': 0.05, // 2 سال (5%)
    '3': 0.08, // 3 سال (8%)
  },
};

/**
 * محاسبه تفکیکی پوشش‌ها و جمع کل
 * برگرفته دقیق از CoverageCalculator در پروژه Django
 */
export function calculateCoverages(basePrice: number, coverage: InsuranceCoverage) {
  const details: Record<string, number> = {};
  let coverageTotal = 0;

  // درصدهای ثابت از قیمت پایه
  if (coverage.vahanele_motori) {
    const price = Math.round(basePrice * COVERAGE_RATES.vahanele_motori);
    details['vahanele_motori'] = price;
    coverageTotal += price;
  }

  if (coverage.hazine_pezezhki) {
    const price = Math.round(basePrice * COVERAGE_RATES.hazine_pezezhki);
    details['hazine_pezezhki'] = price;
    coverageTotal += price;
  }

  if (coverage.jange_az_sanavi) {
    const price = Math.round(basePrice * COVERAGE_RATES.jange_az_sanavi);
    details['jange_az_sanavi'] = price;
    coverageTotal += price;
  }

  if (coverage.masouliat_ashkhas_sevom) {
    const price = Math.round(basePrice * COVERAGE_RATES.masouliat_ashkhas_sevom);
    details['masouliat_ashkhas_sevom'] = price;
    coverageTotal += price;
  }

  if (coverage.tedad_diyat) {
    const price = Math.round(basePrice * COVERAGE_RATES.tedad_diyat);
    details['tedad_diyat'] = price;
    coverageTotal += price;
  }

  if (coverage.masouliat_mojri) {
    const price = Math.round(basePrice * COVERAGE_RATES.masouliat_mojri);
    details['masouliat_mojri'] = price;
    coverageTotal += price;
  }

  // پوشش‌های با سقف تعهد (محاسبه از سقف تعهد کل)
  if (coverage.tabareh_66 && coverage.tabareh_66_total > 0) {
    const price = Math.round(coverage.tabareh_66_total * COVERAGE_RATES.tabareh_66);
    details['tabareh_66'] = price;
    coverageTotal += price;
  }

  if (coverage.mamooriat_kharej && coverage.mamooriat_kharej_total > 0) {
    const price = Math.round(coverage.mamooriat_kharej_total * COVERAGE_RATES.mamooriat_kharej);
    details['mamooriat_kharej'] = price;
    coverageTotal += price;
  }

  if (coverage.gharamat_roozane && coverage.gharamat_roozane_total > 0) {
    const price = Math.round(coverage.gharamat_roozane_total * COVERAGE_RATES.gharamat_roozane);
    details['gharamat_roozane'] = price;
    coverageTotal += price;
  }

  if (coverage.hazine_kargoshay && coverage.hazine_kargoshay_total > 0) {
    const price = Math.round(coverage.hazine_kargoshay_total * COVERAGE_RATES.hazine_kargoshay);
    details['hazine_kargoshay'] = price;
    coverageTotal += price;
  }

  // افزایش ریالی دیه
  if (coverage.die_increase && coverage.die_increase_option) {
    const rate = COVERAGE_RATES.die_increase_multipliers[coverage.die_increase_option] || 0.03;
    const price = Math.round(basePrice * rate);
    details['die_increase'] = price;
    coverageTotal += price;
  }

  const finalTotal = basePrice + coverageTotal;

  return {
    details,
    coverageTotal,
    finalTotal,
  };
}

/**
 * قالب‌بندی اعداد به تومان فارسی با جداکننده سه رقم
 */
export function formatToman(value: number): string {
  if (isNaN(value)) return '۰ تومان';
  return new Intl.NumberFormat('fa-IR').format(Math.round(value)) + ' تومان';
}

/**
 * تبدیل ارقام انگلیسی به فارسی
 */
export function toPersianDigits(input: string | number): string {
  if (input === undefined || input === null) return '';
  const str = String(input);
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.replace(/[0-9]/g, (w) => persianDigits[+w]);
}
