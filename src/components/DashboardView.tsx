import React, { useState, useEffect } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Building,
  ShieldCheck,
  CreditCard,
  Clock,
  ArrowLeft,
  PhoneCall,
  Plus,
  Database,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  FileText,
  Download,
} from 'lucide-react';
import { toPersianDigits, formatToman } from '../utils/calculator';
import { formatToJalali } from '../utils/persianDate';

interface DashboardViewProps {
  onOpenCertificate: (requestId: string) => void;
  onOpenNewMosque?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenCertificate,
  onOpenNewMosque,
}) => {
  const {
    currentMosque,
    selectedMosqueId,
    buildings,
    persons,
    trustees,
    requests,
    hasActivePolicy,
    getActivePolicy,
    setActiveView,
    startNewMosque,
    notifications,
  } = usePortal();

  const isCurrentActive = hasActivePolicy(selectedMosqueId);
  const activePolicy = getActivePolicy(selectedMosqueId);
  const mosqueRequest = requests.find((r) => r.mosqueId === selectedMosqueId);
  const currentBuilding = buildings[selectedMosqueId];
  const currentPersons = persons[selectedMosqueId] || [];
  const currentTrustees = trustees[selectedMosqueId];

  const statusTranslations: Record<string, { label: string; badge: string; desc: string }> = {
    pending_review: {
      label: 'در انتظار بررسی کارشناس',
      badge: 'bg-amber-100 text-amber-900 border-amber-300',
      desc: 'پرونده و مدارک در صف ارزیابی کارشناس اوقاف و بیمه قرار دارد.',
    },
    action_required: {
      label: 'نیاز به اصلاح اطلاعات',
      badge: 'bg-rose-100 text-rose-900 border-rose-300',
      desc: 'لطفاً اطلاعات تکمیلی یا اصلاح‌شده را در بخش اطلاعات مسجد ویرایش فرمایید.',
    },
    approved: {
      label: 'تأیید شده (آماده پرداخت)',
      badge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      desc: 'پرونده مورد تأیید قرار گرفت. با پرداخت حق بیمه، پرونده وارد مراحل صدور می‌شود.',
    },
    paid: {
      label: 'پرداخت شده (پرونده در جریان صدور)',
      badge: 'bg-blue-100 text-blue-900 border-blue-300',
      desc: 'پرداخت با موفقیت انجام شد. پرونده به کارشناس ارجاع شده و در نوبت بارگذاری فایل نهایی بیمه‌نامه است.',
    },
    issuing: {
      label: 'در حال صدور توسط کارشناس',
      badge: 'bg-purple-100 text-purple-900 border-purple-300',
      desc: 'کارشناس در حال ثبت شماره رسمی و بارگذاری فایل بیمه‌نامه است.',
    },
    issued: {
      label: 'بیمه‌نامه رسمی صادر شده',
      badge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      desc: 'مسجد دارای پوشش کامل بیمه‌ای رسمی است و فایل رسمی بیمه‌نامه صادر گردیده است.',
    },
    rejected: {
      label: 'رد شده',
      badge: 'bg-slate-200 text-slate-800 border-slate-300',
      desc: 'درخواست به دلیل عدم احراز شرایط فنی رد شد.',
    },
  };

  const reqStatus = mosqueRequest?.status || 'pending_review';
  const statusMeta = statusTranslations[reqStatus] || statusTranslations['pending_review'];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* 1. Clean Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${statusMeta.badge}`}>
                {statusMeta.label}
              </span>
              <span className="text-xs text-slate-500">
                تاریخ ثبت: {currentMosque?.create_date || 'ثبت نشده'}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {currentMosque?.mosque_name || 'مسجدی ثبت نشده'}
            </h1>
            <p className="text-xs md:text-sm text-slate-600">
              {currentMosque?.mosque_address || 'آدرس ثبت نشده است'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activePolicy?.policyFileUrl && (
              <a
                href={activePolicy.policyFileUrl}
                download={activePolicy.policyFileName || `Bimeh_${activePolicy.trackingCode}.pdf`}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>دانلود فایل رسمی بیمه‌نامه</span>
              </a>
            )}

            {activePolicy?.status === 'issued' ? (
              <button
                onClick={() => onOpenCertificate(activePolicy.id)}
                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                <span>مشاهده جزئیات بیمه نامه</span>
              </button>
            ) : isCurrentActive ||
              mosqueRequest?.status === 'paid' ||
              mosqueRequest?.status === 'issuing' ||
              mosqueRequest?.status === 'payment_completed' ? (
              <button
                onClick={() => setActiveView('policies')}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
              >
                <Clock className="w-4 h-4 text-amber-300" />
                <span>در صف صدور · مدیریت الحاقیه</span>
              </button>
            ) : mosqueRequest?.status === 'approved' ? (
              <button
                onClick={() => setActiveView('payment')}
                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
              >
                <CreditCard className="w-4 h-4" />
                <span>پرداخت و صدور آنی</span>
              </button>
            ) : (
              <button
                onClick={() => setActiveView('tracking')}
                className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
              >
                <Clock className="w-4 h-4" />
                <span>پیگیری وضعیت درخواست</span>
              </button>
            )}

            <button
              onClick={onOpenNewMosque || startNewMosque}
              className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-sm font-medium transition-colors"
            >
              <Plus className="w-4 h-4 text-emerald-800" />
              <span>ثبت مسجد جدید</span>
            </button>
          </div>
        </div>

        {/* Official System Connectivity Banner */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
            <span className="font-medium text-slate-800">وضعیت اتصال:</span>
            <span className="text-emerald-700 font-semibold">
              ارتباط با سامانه مرکزی خدمات بیمه‌ای مساجد برقرار است
            </span>
          </div>

          <div className="flex items-center gap-3">
            {mosqueRequest && (
              <span className="font-mono text-slate-700 font-medium">
                کد رهگیری: {toPersianDigits(mosqueRequest.trackingCode)}
              </span>
            )}
            <button
              onClick={() => setActiveView('tracking')}
              className="text-emerald-800 hover:underline font-semibold flex items-center gap-1"
            >
              <span>مشاهده گردش‌کار</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Simplified Clean Dashboard: 3 Prominent Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Mosque & Building Information */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between hover:border-emerald-700 transition shadow-xs">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
                <Building className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-500">گام ۱</span>
            </div>

            <h2 className="text-lg font-bold text-slate-900 mb-2">
              اطلاعات و پرونده مسجد
            </h2>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              مشخصات کالبدی، متراژ زیربنا، مشخصات خادمین و ترکیب اعضای هیأت امنای مسجد.
            </p>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>متراژ کل زیربنا:</span>
                <strong className="text-slate-900 tabular-nums">
                  {toPersianDigits(currentBuilding?.total_bulding_area || 0)} مترمربع
                </strong>
              </div>
              <div className="flex justify-between">
                <span>ظرفیت نمازگزار:</span>
                <strong className="text-slate-900 tabular-nums">
                  {toPersianDigits(currentMosque?.mosque_Capacity || 0)} نفر
                </strong>
              </div>
              <div className="flex justify-between">
                <span>تعداد خادمین:</span>
                <strong className="text-slate-900 tabular-nums">
                  {toPersianDigits(currentPersons.length)} نفر
                </strong>
              </div>
              <div className="flex justify-between">
                <span>رئیس هیأت امنا:</span>
                <span className="text-slate-800 font-medium">
                  {currentTrustees?.boss_fullname || 'ثبت نشده'}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setActiveView('forms')}
            className="mt-6 w-full py-2.5 px-4 bg-slate-50 hover:bg-emerald-50 text-emerald-900 font-bold text-xs rounded-xl border border-slate-200 hover:border-emerald-300 flex items-center justify-center gap-2 transition"
          >
            <span>ویرایش و تکمیل پرونده مسجد</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Card 2: Coverage & Premium Calculator */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between hover:border-emerald-700 transition shadow-xs">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-500">گام ۲</span>
            </div>

            <h2 className="text-lg font-bold text-slate-900 mb-2">
              محاسبه و تعهدات بیمه
            </h2>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              محاسبه نرخ با فرمول مصوب اوقاف، تعهد فوت و نقص عضو و مسئولیت مدنی.
            </p>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>حق بیمه سالانه:</span>
                <strong className="text-emerald-800 text-sm font-bold tabular-nums">
                  {mosqueRequest ? formatToman(mosqueRequest.finalTotal) : 'محاسبه نشده'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>پوشش حوادث نمازگزاران:</span>
                <span className="text-slate-800 font-medium">حداکثر تعهد قانونی</span>
              </div>
              <div className="flex justify-between">
                <span>تبصره ۶۶ (مسئولیت مدنی):</span>
                <span className="text-emerald-700 font-semibold">شامل قرارداد</span>
              </div>
              <div className="flex justify-between">
                <span>تخفیف ویژه اماکن متبرکه:</span>
                <span className="text-slate-800 font-medium">اعمال شده</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setActiveView('coverage')}
            className="mt-6 w-full py-2.5 px-4 bg-slate-50 hover:bg-emerald-50 text-emerald-900 font-bold text-xs rounded-xl border border-slate-200 hover:border-emerald-300 flex items-center justify-center gap-2 transition"
          >
            <span>محاسبه و انتخاب تعهدات</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Card 3: Policies & Certificates */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between hover:border-emerald-700 transition shadow-xs">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-500">گام ۳</span>
            </div>

            <h2 className="text-lg font-bold text-slate-900 mb-2">
              بیمه‌نامه و جزئیات تعهدات
            </h2>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              مشاهده جزئیات بیمه‌نامه، دریافت فایل رسمی بارگذاری‌شده، تسویه و صدور الحاقیه.
            </p>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>وضعیت پوشش:</span>
                <span className={`font-bold ${isCurrentActive ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {activePolicy?.status === 'issued'
                    ? 'دارای بیمه‌نامه فعال'
                    : isCurrentActive
                    ? 'پرداخت شده · در صف صدور'
                    : 'در جریان پیگیری'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>کد رهگیری پرونده:</span>
                <span className="font-mono text-slate-800">
                  {activePolicy?.trackingCode
                    ? toPersianDigits(activePolicy.trackingCode)
                    : mosqueRequest?.trackingCode
                    ? toPersianDigits(mosqueRequest.trackingCode)
                    : 'هنوز ثبت نشده'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>اعتبار پوشش:</span>
                <span className="text-slate-800 font-mono">
                  {activePolicy?.policyExpiryDate ? `تا ${formatToJalali(activePolicy.policyExpiryDate)}` : 'یک‌ساله شمسی پس از صدور'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>امکان ثبت الحاقیه:</span>
                <span className="text-slate-800 font-medium">
                  {isCurrentActive ? 'فعال پس از پرداخت' : 'فعال پس از پرداخت حق بیمه'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            {activePolicy?.policyFileUrl ? (
              <a
                href={activePolicy.policyFileUrl}
                download={activePolicy.policyFileName || `Bimeh_${activePolicy.trackingCode}.pdf`}
                className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow-xs text-center"
              >
                <Download className="w-3.5 h-3.5" />
                <span>دریافت فایل بارگذاری‌شده بیمه‌نامه</span>
              </a>
            ) : (isCurrentActive && activePolicy?.status !== 'issued') ? (
              <div className="w-full py-2 px-3 bg-amber-50 text-amber-900 border border-amber-300 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 text-center">
                <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>دانلود فایل بیمه‌نامه: منتظر صدور بیمه نامه باشید</span>
              </div>
            ) : null}

            {activePolicy?.status === 'issued' ? (
              <button
                onClick={() => onOpenCertificate(activePolicy.id)}
                className="w-full py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>مشاهده جزئیات بیمه نامه</span>
              </button>
            ) : isCurrentActive ? (
              <button
                onClick={() => setActiveView('policies')}
                className="w-full py-2.5 px-4 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow-xs"
              >
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                <span>در صف صدور · ثبت الحاقیه در بیمه های من</span>
              </button>
            ) : (
              <button
                onClick={() => setActiveView('tracking')}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow-xs"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>مشاهده مراحل و تأیید پرونده</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Bottom Clean Secondary Grid: Notifications & Support */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Notifications (2 cols) */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              <span>آخرین اعلان‌ها و پیامک‌های سامانه</span>
            </div>
            <button
              onClick={() => setActiveView('notifications')}
              className="text-xs text-emerald-800 hover:underline font-semibold"
            >
              مشاهده همه
            </button>
          </div>

          <div className="space-y-2.5">
            {notifications.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="p-3 bg-slate-50/70 hover:bg-slate-50 rounded-xl border border-slate-200 text-right space-y-1 transition"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-emerald-900">{item.title}</span>
                  <span className="font-mono text-[11px]">{item.createdAt}</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {item.message}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Support & Consultation */}
        <div className="bg-emerald-950 text-white rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <PhoneCall className="w-4 h-4" />
              <span>مرکز مشاوره بیمه مساجد</span>
            </div>
            <p className="text-xs text-emerald-100 leading-relaxed">
              جهت استعلام نرخ ویژه اماکن متبرکه، هماهنگی بازدید کارشناسی یا پرسش‌های هیات امنا می‌توانید با شماره پشتیبانی{' '}
              <a href="tel:05137289000" dir="ltr" className="font-mono font-bold text-amber-300 hover:underline inline-block">
                051-37289000
              </a>{' '}
              تماس حاصل فرمایید.
            </p>
          </div>

          <div className="pt-3 border-t border-emerald-800/80 flex items-center justify-between text-xs">
            <span className="text-emerald-300">ساعات پاسخگویی:</span>
            <span className="font-mono text-emerald-100">۸ الی ۱۸</span>
          </div>
        </div>
      </div>
    </div>
  );
};
