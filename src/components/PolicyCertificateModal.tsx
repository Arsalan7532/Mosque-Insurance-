import React, { useRef } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Printer,
  X,
  ShieldCheck,
  Award,
  Download,
} from 'lucide-react';
import { formatToman, toPersianDigits } from '../utils/calculator';

interface PolicyCertificateModalProps {
  requestId: string;
  onClose: () => void;
}

export const PolicyCertificateModal: React.FC<PolicyCertificateModalProps> = ({
  requestId,
  onClose,
}) => {
  const { requests } = usePortal();
  const certRef = useRef<HTMLDivElement>(null);

  const policy =
    requests.find((r) => r.id === requestId) ||
    requests.find((r) => r.status === 'issued') ||
    requests[0];

  const handlePrint = () => {
    window.print();
  };

  if (!policy) return null;

  const isIssued = policy.status === 'issued';
  const startDateDisplay =
    policy.policyStartDate || (isIssued ? policy.policyIssueDate : undefined);
  const expiryDateDisplay = policy.policyExpiryDate;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-6 shadow-2xl border border-slate-300 text-right my-8">
        {/* Modal Controls */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-800" />
            <span className="font-bold text-sm text-slate-900">
              جزئیات بیمه‌نامه مسئولیت مدنی و حوادث مسجد
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {policy.policyFileUrl ? (
              <a
                href={policy.policyFileUrl}
                download={policy.policyFileName || `bimeh-nameh-${policy.trackingCode}.pdf`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <Download className="w-4 h-4 text-amber-300" />
                <span>دانلود فایل بیمه‌نامه رسمی</span>
              </a>
            ) : (
              <span className="text-xs text-amber-900 bg-amber-50 border border-amber-300 px-3 py-1.5 rounded-xl font-semibold">
                دانلود فایل بیمه‌نامه رسمی: منتظر صدور بیمه نامه باشید
              </span>
            )}

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>چاپ / ذخیره PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition"
              aria-label="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Policy Details Layout */}
        <div
          ref={certRef}
          className="border-4 border-double border-emerald-900 p-6 sm:p-8 rounded-xl bg-gradient-to-b from-stone-50 via-white to-stone-50 relative print:border-2 print:p-6"
        >
          {/* Watermark in background */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-4">
            <ShieldCheck className="w-96 h-96 text-emerald-950" />
          </div>

          {/* Header (No QR code, No unique official policy number — only tracking code) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-emerald-900/30 pb-6 mb-6 relative">
            <div className="text-right space-y-1">
              <div className="font-bold text-xs text-emerald-950">جمهوری اسلامی ایران</div>
              <div className="font-bold text-xs text-slate-700">سامانه متمرکز بیمه اماکن متبرکه و مساجد</div>
              <div className="text-[11px] text-slate-500">تحت نظارت ستاد رسیدگی به امور مساجد</div>
            </div>

            {/* Center Title */}
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-full bg-emerald-800 text-amber-300 flex items-center justify-center mx-auto mb-1 border-2 border-amber-300 shadow-sm">
                <Award className="w-6 h-6" />
              </div>
              <h1 className="text-lg sm:text-xl font-black text-emerald-950 tracking-tight">
                بیمه‌نامه جامع مسئولیت مدنی و آتش‌سوزی مسجد
              </h1>
            </div>

            {/* Tracking Code Box */}
            <div className="text-center sm:text-left">
              <div className="inline-block bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
                <div className="text-[11px] text-slate-500 mb-0.5">کد رهگیری</div>
                <div className="font-mono font-black text-base text-emerald-900 tracking-wider">
                  {toPersianDigits(policy.trackingCode)}
                </div>
              </div>
            </div>
          </div>

          {/* Body - Section A: Mosque & Insured Entity */}
          <div className="space-y-4 text-xs relative">
            <div className="bg-emerald-950 text-white font-bold px-3 py-1.5 rounded-md flex items-center justify-between">
              <span>الف) مشخصات بیمه‌گذار و مکان تحت پوشش</span>
              <span className="font-mono text-[11px] text-amber-300">
                کد شناسایی مسجد: {toPersianDigits(policy.mosque.mosque_id)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3.5 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 block text-[11px]">نام مسجد:</span>
                <span className="font-bold text-slate-900">{policy.mosque.mosque_name}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">رئیس هیأت امنا:</span>
                <span className="font-bold text-slate-900">{policy.trustees.boss_fullname || 'ثبت شده'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">شماره تماس نماینده:</span>
                <span className="font-mono font-medium text-slate-900">
                  {toPersianDigits(policy.mosque.created_phone)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">کد پستی مسجد:</span>
                <span className="font-mono font-medium text-slate-900">
                  {toPersianDigits(policy.mosque.mosque_postalcode)}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-slate-500 block text-[11px]">نشانی دقیق محل پوشش:</span>
                <span className="text-slate-800">{policy.mosque.mosque_address}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">ظرفیت و زیربنا:</span>
                <span className="font-bold text-slate-900 font-mono">
                  {toPersianDigits(policy.mosque.mosque_Capacity)} نفر /{' '}
                  {toPersianDigits(policy.building.total_bulding_area)} م۲
                </span>
              </div>
            </div>

            {/* Section B: Period & Dates (Jalali: start = approval + 1 day, expiry = approval + 365 days) */}
            <div className="bg-emerald-950 text-white font-bold px-3 py-1.5 rounded-md flex items-center justify-between">
              <span>ب) مدت اعتبار و مشخصات تعهدات مالی</span>
              <span className="text-amber-300 text-[11px]">قرارداد سالانه ۳۶۵ روز</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3.5 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 block text-[11px]">تاریخ شروع بیمه‌نامه:</span>
                <span className="font-mono font-bold text-emerald-800">
                  {startDateDisplay ? `${startDateDisplay} ساعت ۰۰:۰۱` : 'پس از تأییدیه کارشناس'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">تاریخ انقضای بیمه‌نامه:</span>
                <span className="font-mono font-bold text-rose-800">
                  {expiryDateDisplay ? `${expiryDateDisplay} ساعت ۲۴:۰۰` : '۳۶۵ روز پس از روز تأیید'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">مبلغ حق بیمه پرداختی:</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatToman(policy.finalTotal)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">کد پیگیری تراکنش بانکی:</span>
                <span className="font-mono text-slate-700">
                  {policy.payment?.refId || 'ثبت‌شده در سامانه'}
                </span>
              </div>
            </div>

            {/* Section C: Summary of Coverages */}
            <div className="bg-emerald-950 text-white font-bold px-3 py-1.5 rounded-md flex items-center justify-between">
              <span>ج) جدول پوشش‌ها و سقف تعهدات بیمه‌گر</span>
              <span className="text-[11px] text-emerald-200">کلوزهای تکمیلی مساجد</span>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold">
                  <tr>
                    <th className="p-2.5">ردیف</th>
                    <th className="p-2.5">عنوان تعهد و پوشش بیمه‌ای</th>
                    <th className="p-2.5">وضعیت تعهد</th>
                    <th className="p-2.5">سقف تعهد / سهم حق بیمه</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  <tr>
                    <td className="p-2 font-mono">۱</td>
                    <td className="p-2 font-medium">مسئولیت مدنی کامل در قبال اشخاص ثالث و کلیه نمازگزاران</td>
                    <td className="p-2 text-emerald-800 font-bold">تحت پوشش کامل</td>
                    <td className="p-2 font-mono">دیه قانونی قوه قضائیه</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono">۲</td>
                    <td className="p-2 font-medium">جبران هزینه‌های فوری درمانی و پزشکی حوادث داخل مسجد</td>
                    <td className="p-2 text-emerald-800 font-bold">تحت پوشش</td>
                    <td className="p-2 font-mono">۵۰,۰۰۰,۰۰۰ تومان در هر حادثه</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono">۳</td>
                    <td className="p-2 font-medium">پوشش مطالبات موضوع تبصره ۱ ماده ۶۶ قانون تامین اجتماعی</td>
                    <td className="p-2 text-emerald-800 font-bold">تحت پوشش</td>
                    <td className="p-2 font-mono">تا سقف ۲ میلیارد تومان</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono">۴</td>
                    <td className="p-2 font-medium">پوشش مأموریت‌های خارج از مسجد، اردوهای زیارتی و مراسمات</td>
                    <td className="p-2 text-emerald-800 font-bold">تحت پوشش</td>
                    <td className="p-2 font-mono">تا سقف ۱.۲ میلیارد تومان</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono">۵</td>
                    <td className="p-2 font-medium">پوشش غرامت دستمزد روزانه ایام بیماری خادمین ثابت</td>
                    <td className="p-2 text-emerald-800 font-bold">تحت پوشش</td>
                    <td className="p-2 font-mono">۱,۰۰۰,۰۰۰ تومان روزانه</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Legal Notice directly below the coverages table in RED */}
            <div className="pt-2">
              <p className="text-red-600 font-extrabold text-sm text-center py-3 px-4 bg-red-50/80 border border-red-200 rounded-lg">
                این گواهی دارای ارزش قانونی نیست!
              </p>
            </div>
          </div>
        </div>

        {/* Footer controls */}
        <div className="flex items-center justify-end text-xs text-slate-500 no-print">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition"
          >
            بستن پنجره
          </button>
        </div>
      </div>
    </div>
  );
};
