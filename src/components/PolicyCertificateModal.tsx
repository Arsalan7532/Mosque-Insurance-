import React, { useRef } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Printer,
  X,
  ShieldCheck,
  Building,
  Award,
  CheckCircle2,
  Calendar,
  Download,
} from 'lucide-react';
import { formatToman, toPersianDigits, COVERAGE_LABELS } from '../utils/calculator';
import { InsuranceRequest } from '../types/insurance';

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

  const policy = requests.find((r) => r.id === requestId) || requests.find((r) => r.status === 'issued') || requests[0];

  const handlePrint = () => {
    window.print();
  };

  if (!policy) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-6 shadow-2xl border border-slate-300 text-right my-8">
        {/* Modal Controls */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-800" />
            <span className="font-bold text-sm text-slate-900">
              گواهی رسمی بیمه‌نامه مسئولیت مدنی و حوادث مسجد
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {policy.policyFileUrl ? (
              <a
                href={policy.policyFileUrl}
                download={policy.policyFileName || `bimeh-nameh-${policy.mosque.mosque_name}.pdf`}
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
              <span>چاپ / ذخیره PDF رسمی</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Official Printable Certificate Layout */}
        <div
          ref={certRef}
          className="border-4 border-double border-emerald-900 p-8 rounded-xl bg-gradient-to-b from-stone-50 via-white to-stone-50 relative print:border-2 print:p-6"
        >
          {/* Watermark in background */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-4">
            <ShieldCheck className="w-96 h-96 text-emerald-950" />
          </div>

          {/* Certificate Header */}
          <div className="flex items-center justify-between border-b-2 border-emerald-900/30 pb-6 mb-6">
            <div className="text-right space-y-1">
              <div className="font-bold text-xs text-emerald-950">جمهوری اسلامی ایران</div>
              <div className="font-bold text-xs text-slate-700">سامانه متمرکز بیمه اماکن متبرکه و مساجد</div>
              <div className="text-[11px] text-slate-500 font-mono">تحت نظارت و تاییدیه بیمه مرکزی</div>
            </div>

            {/* Center Title */}
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-full bg-emerald-800 text-amber-300 flex items-center justify-center mx-auto mb-1 border-2 border-amber-300 shadow-sm">
                <Award className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-black text-emerald-950 tracking-tight">
                بیمه‌نامه جامع مسئولیت مدنی و آتش‌سوزی مسجد
              </h1>
              <div className="text-xs text-emerald-800 font-bold">
                (شماره یکتا رسمی بیمه‌نامه: {policy.policyNumber || '۱۲/۱۴۰۳/۸۵۴۲۱۹'})
              </div>
            </div>

            {/* Left QR & Barcode */}
            <div className="text-left space-y-1">
              <div className="w-20 h-20 p-1.5 bg-white border border-slate-300 rounded-lg shadow-2xs flex flex-col items-center justify-center">
                {/* SVG QR Code Simulation */}
                <svg className="w-full h-full text-slate-800" viewBox="0 0 100 100" fill="currentColor">
                  <path d="M10,10 h30 v30 h-30 z M15,15 v20 h20 v-20 z M20,20 h10 v10 h-10 z" />
                  <path d="M60,10 h30 v30 h-30 z M65,15 v20 h20 v-20 z M70,20 h10 v10 h-10 z" />
                  <path d="M10,60 h30 v30 h-30 z M15,65 v20 h20 v-20 z M20,70 h10 v10 h-10 z" />
                  <rect x="50" y="50" width="10" height="10" />
                  <rect x="70" y="60" width="15" height="10" />
                  <rect x="60" y="80" width="25" height="10" />
                  <rect x="45" y="20" width="8" height="20" />
                  <rect x="45" y="70" width="8" height="20" />
                </svg>
              </div>
              <div className="text-[10px] text-slate-500 font-mono text-center">
                {policy.trackingCode}
              </div>
            </div>
          </div>

          {/* Certificate Body - Table 1: Mosque & Insured Entity */}
          <div className="space-y-4 text-xs">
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
                <span className="font-mono font-medium text-slate-900">{policy.mosque.created_phone}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">کد پستی مسجد:</span>
                <span className="font-mono font-medium text-slate-900">{policy.mosque.mosque_postalcode}</span>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <span className="text-slate-500 block text-[11px]">نشانی دقیق محل پوشش:</span>
                <span className="text-slate-800">{policy.mosque.mosque_address}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">ظرفیت و زیربنا:</span>
                <span className="font-bold text-slate-900 font-mono">
                  {toPersianDigits(policy.mosque.mosque_Capacity)} نفر / {toPersianDigits(policy.building.total_bulding_area)} م۲
                </span>
              </div>
            </div>

            {/* Table 2: Period & Dates */}
            <div className="bg-emerald-950 text-white font-bold px-3 py-1.5 rounded-md flex items-center justify-between">
              <span>ب) مدت اعتبار و مشخصات تعهدات مالی</span>
              <span className="text-amber-300 text-[11px]">قرارداد سالانه ۳۶۵ روز</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3.5 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500 block text-[11px]">تاریخ شروع بیمه‌نامه:</span>
                <span className="font-mono font-bold text-emerald-800">
                  {policy.policyIssueDate || '۱۴۰۳/۰۴/۱۲'} ساعت ۰۰:۰۱
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">تاریخ انقضای بیمه‌نامه:</span>
                <span className="font-mono font-bold text-rose-800">
                  {policy.policyExpiryDate || '۱۴۰۴/۰۴/۱۲'} ساعت ۲۴:۰۰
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
                  {policy.payment?.refId || 'SHAP-7842193'}
                </span>
              </div>
            </div>

            {/* Table 3: Summary of Coverages */}
            <div className="bg-emerald-950 text-white font-bold px-3 py-1.5 rounded-md flex items-center justify-between">
              <span>ج) جدول پوشش‌ها و سقف تعهدات رسمی بیمه‌گر</span>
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

            {/* Official Stamp & Signatures */}
            <div className="pt-6 border-t border-slate-200 grid grid-cols-3 gap-6 text-center text-xs">
              <div className="space-y-3">
                <span className="font-bold text-slate-700 block">بیمه‌گذار (نماینده هیأت امنا)</span>
                <div className="font-medium text-slate-500 pt-8">امضا و اثر انگشت</div>
              </div>

              <div className="space-y-3">
                <span className="font-bold text-slate-700 block">مهر و امضای اداره اوقاف</span>
                <div className="w-24 h-24 border-2 border-dashed border-emerald-900/40 rounded-full mx-auto flex items-center justify-center text-[10px] text-emerald-900 font-bold rotate-12">
                  مهر رسمی امور مساجد
                </div>
              </div>

              <div className="space-y-3">
                <span className="font-bold text-slate-700 block">واحد صدور مرکزی بیمه</span>
                <div className="w-24 h-24 border-2 border-emerald-800 rounded-full mx-auto flex flex-col items-center justify-center text-[10px] text-emerald-950 font-bold -rotate-6 bg-emerald-50/50">
                  <span>بیمه مرکزی</span>
                  <span className="text-[8px] font-mono">تأییدیه الکترونیک</span>
                  <span className="text-[8px] text-emerald-700">کد: ۸۵۴۲۱۹</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer print note */}
        <div className="flex items-center justify-between text-xs text-slate-500 no-print">
          <span>این گواهی دارای ارزش قانونی برابر با اصل سند بیمه‌نامه کاغذی است.</span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold"
          >
            بستن پنجره
          </button>
        </div>
      </div>
    </div>
  );
};
