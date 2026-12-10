import React, { useState, useEffect } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Calculator,
  Shield,
  CheckSquare,
  Square,
  ArrowLeft,
  CreditCard,
  Building,
  Info,
  CheckCircle2,
  FileText,
  Lock,
  FileSignature,
  AlertTriangle,
  Clock,
  ShieldCheck,
  X,
  PlusCircle,
} from 'lucide-react';
import {
  calculateBasePrice,
  calculateCoverages,
  formatToman,
  toPersianDigits,
  COVERAGE_LABELS,
  COVERAGE_RATES,
} from '../utils/calculator';
import { InsuranceCoverage, EndorsementType } from '../types/insurance';
import { DJANGO_PATHS } from '../utils/router';

const DEFAULT_COVERAGE: InsuranceCoverage = {
  vahanele_motori: true,
  hazine_pezezhki: true,
  jange_az_sanavi: false,
  masouliat_ashkhas_sevom: true,
  tedad_diyat: true,
  masouliat_mojri: false,
  tabareh_66: true,
  tabareh_66_person: 500_000_000,
  tabareh_66_total: 2_000_000_000,
  mamooriat_kharej: true,
  mamooriat_kharej_person: 300_000_000,
  mamooriat_kharej_total: 1_200_000_000,
  gharamat_roozane: true,
  gharamat_roozane_person: 1_000_000,
  gharamat_roozane_total: 60_000_000,
  hazine_kargoshay: true,
  hazine_kargoshay_person: 50_000_000,
  hazine_kargoshay_total: 200_000_000,
  die_increase: true,
  die_increase_option: '2',
};

export const CoverageCalculatorView: React.FC = () => {
  const {
    mosques,
    currentMosque,
    selectedMosqueId,
    setSelectedMosqueId,
    startNewMosque,
    buildings,
    coverages,
    saveCoverage,
    submitInsuranceRequest,
    setActiveView,
    navigate,
    hasActivePolicy,
    getActivePolicy,
    requestEndorsement,
  } = usePortal();

  const isLocked = hasActivePolicy(selectedMosqueId);
  const activePolicy = getActivePolicy(selectedMosqueId);

  const currentBuilding = buildings[selectedMosqueId] || {
    total_land_area: 800,
    total_bulding_area: 600,
    user_type: 'مذهبی',
    structure_type: 'بتنی',
    structure_age: 8,
    structure_meterage: 600,
  };

  const [cov, setCov] = useState<InsuranceCoverage>(coverages[selectedMosqueId] || DEFAULT_COVERAGE);
  const [submittedMessage, setSubmittedMessage] = useState(false);

  // Endorsement modal state
  const [showEndorsementModal, setShowEndorsementModal] = useState(false);
  const [endorsementType, setEndorsementType] = useState<EndorsementType>('coverage_increase');
  const [endorsementText, setEndorsementText] = useState('');
  const [endorsementDocName, setEndorsementDocName] = useState('');
  const [endorsementSuccessMsg, setEndorsementSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setCov(coverages[selectedMosqueId] || DEFAULT_COVERAGE);
  }, [selectedMosqueId, coverages]);

  useEffect(() => {
    if (typeof window !== 'undefined' && isLocked) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('endorsement') === 'true') {
        setShowEndorsementModal(true);
      }
    }
  }, [isLocked]);

  if (!mosques || mosques.length === 0 || !currentMosque) {
    return (
      <div className="max-w-xl mx-auto my-10">
        <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">
              ابتدا اطلاعات مسجد را وارد نمایید
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              برای محاسبه حق بیمه و انتخاب پوشش‌های مسئولیت مدنی، ابتدا باید مشخصات مسجد خود را در سامانه ثبت کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={startNewMosque}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
          >
            <Building className="w-4 h-4 text-amber-300" />
            <span>رفتن به ثبت اطلاعات مسجد</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Live calculation
  const isIssuedPolicy = activePolicy?.status === 'issued';
  const basePrice = calculateBasePrice(currentBuilding);
  const { details, coverageTotal, finalTotal } = calculateCoverages(basePrice, cov);

  const originalPolicyTotal = activePolicy?.finalTotal || finalTotal;

  const handleToggle = (key: keyof InsuranceCoverage) => {
    // Once paid / in issuance queue / issued, user cannot add or change coverages — only endorsement is allowed
    if (isLocked) {
      setShowEndorsementModal(true);
      return;
    }
    const updated = { ...cov, [key]: !cov[key] };
    setCov(updated);
    saveCoverage(selectedMosqueId, updated, false);
  };

  const handleOptionChange = (field: keyof InsuranceCoverage, val: any) => {
    if (isLocked) {
      setShowEndorsementModal(true);
      return;
    }
    const updated = { ...cov, [field]: val };
    setCov(updated);
    saveCoverage(selectedMosqueId, updated, false);
  };

  const handleProceedToPayment = async () => {
    if (isLocked) {
      setShowEndorsementModal(true);
      return;
    }
    const reqId = await submitInsuranceRequest(selectedMosqueId, cov);
    if (reqId) {
      setSubmittedMessage(true);
      navigate(DJANGO_PATHS.pay, { mosque_id: selectedMosqueId });
    }
  };

  const handleSubmitEndorsement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePolicy || !endorsementText.trim()) return;

    requestEndorsement(
      activePolicy.id,
      endorsementType,
      endorsementText.trim(),
      endorsementDocName.trim() || undefined
    );

    setEndorsementSuccessMsg(
      `درخواست الحاقیه با موفقیت ثبت شد و در کارتابل در وضعیت «در انتظار بررسی و تأیید پشتیبانی» قرار گرفت.`
    );
    setShowEndorsementModal(false);
    setEndorsementText('');
    setEndorsementDocName('');
    setTimeout(() => setEndorsementSuccessMsg(null), 5000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* LOCKED POLICY BANNER - Active immediately after payment */}
      {isLocked && activePolicy && (
        <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-900 text-white rounded-2xl p-6 shadow-lg border border-emerald-700/50 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-md">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs bg-amber-400/20 text-amber-300 font-bold px-2.5 py-0.5 rounded-full border border-amber-300/30">
                    {isIssuedPolicy ? 'پوشش‌ها قفل می‌باشد' : 'پرداخت انجام شده · در صف صدور'}
                  </span>
                  <span className="text-xs text-emerald-200">
                    کد رهگیری پرونده: <b className="font-mono text-white">{toPersianDigits(activePolicy.trackingCode)}</b>
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white mt-1">
                  {isIssuedPolicy
                    ? 'بیمه‌نامه این مسجد صادر و فعال است — افزودن یا تغییر پوشش صرفاً از طریق الحاقیه'
                    : 'حق بیمه پرداخت شده و پرونده در صف صدور است — امکان افزودن پوشش یا پرداخت مجدد وجود ندارد و الحاقیه فعال است'}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowEndorsementModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-bold transition shadow-md"
              >
                <FileSignature className="w-4 h-4" />
                <span>ثبت درخواست الحاقیه</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveView('policies')}
                className="flex items-center gap-2 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-medium transition border border-white/10"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>مشاهده بیمه‌نامه در کارتابل</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-black/20 p-3.5 rounded-xl border border-white/5">
            <div>
              <span className="text-slate-400 block mb-0.5">حق بیمه سالانه پرداخت‌شده:</span>
              <span className="font-mono font-bold text-amber-300 text-sm">
                {formatToman(activePolicy.finalTotal)}
              </span>
            </div>

            <div>
              <span className="text-slate-400 block mb-0.5">وضعیت و مدت اعتبار:</span>
              <span className="font-mono text-slate-200">
                {isIssuedPolicy
                  ? `از ${activePolicy.policyStartDate || activePolicy.policyIssueDate || '—'} تا ${activePolicy.policyExpiryDate || '—'}`
                  : 'در صف صدور توسط کارشناس'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 block mb-0.5">درخواست تغییرات:</span>
              <span className="text-emerald-300 font-semibold text-[11px]">
                امکان ثبت الحاقیه برای این پرونده فعال است
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Success alert */}
      {endorsementSuccessMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-fade-in shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <span>{endorsementSuccessMsg}</span>
        </div>
      )}

      {/* Top Title Bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-emerald-800" />
              <span>محاسبه حق بیمه و جدول تعهدات</span>
              {isLocked && (
                <span className="text-xs bg-amber-50 text-amber-800 px-2 py-0.5 rounded-md border border-amber-200 font-semibold flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>نرخ‌ها قفل شده</span>
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-500">
              فرمول محاسبه داخلی بیمه مرکزی بر مبنای زیربنای ساختمان و تعهدات تکمیلی مسئولیت مدنی
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">زیربنای محاسبه شده:</span>
            <span className="text-xs font-mono font-bold text-slate-900 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
              {toPersianDigits(currentBuilding.total_bulding_area)} مترمربع
            </span>
          </div>
        </div>
      </div>

      {/* Mosque Selector Container */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building className="w-4 h-4 text-emerald-800 shrink-0" />
            <h2 className="font-bold text-sm text-slate-900">
              برای کدام مسجد بیمه‌نامه می‌خواهید؟
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">
            مسجد مورد نظر را انتخاب کنید یا مسجد جدیدی ثبت نمایید
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {/* First option: Add new mosque */}
          <button
            type="button"
            onClick={startNewMosque}
            className="flex items-center gap-3 p-3.5 rounded-xl border-2 border-dashed border-emerald-700/50 bg-emerald-50/40 hover:bg-emerald-50 hover:border-emerald-700 text-emerald-900 transition text-right"
          >
            <div className="w-9 h-9 rounded-lg bg-emerald-800 text-amber-300 flex items-center justify-center shrink-0">
              <PlusCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-xs">افزودن مسجد جدید</div>
              <div className="text-[11px] text-emerald-700/80 truncate">
                ثبت مشخصات مسجد جدید در سامانه
              </div>
            </div>
          </button>

          {/* Remaining options: Registered mosques */}
          {mosques.map((m) => {
            const isSelected = m.id === selectedMosqueId;
            const mosqueActive = hasActivePolicy(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMosqueId(m.id);
                  navigate(DJANGO_PATHS.insurance, { mosque_id: m.id }, true);
                }}
                className={`flex items-center justify-between gap-2 p-3.5 rounded-xl border text-right transition ${
                  isSelected
                    ? 'border-emerald-800 bg-emerald-50/70 ring-1 ring-emerald-800/30 shadow-2xs'
                    : 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-emerald-800 text-amber-300' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Building className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-slate-900 truncate">{m.mosque_name}</div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">
                      کد: {toPersianDigits(m.mosque_id || '—')}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1">
                  {isSelected && (
                    <span className="text-[10px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                      انتخاب‌شده
                    </span>
                  )}
                  {mosqueActive && (
                    <span className="text-[10px] font-medium text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      بیمه فعال
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {submittedMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-700" />
          <span>پوشش‌ها با موفقیت ذخیره و پرونده به سامانه پیگیری ارسال شد. در حال انتقال...</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Coverages Selector */}
        <div className={`lg:col-span-2 space-y-6 ${isLocked ? 'select-none' : ''}`}>
          {/* Base Price Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold text-xs border border-emerald-200">
                  <Building className="w-4 h-4 text-emerald-800" />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span>حق بیمه پایه ساختمان مسجد</span>
                    {isLocked && <Lock className="w-3.5 h-3.5 text-amber-600" />}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    محاسبه شده طبق زیربنا ({toPersianDigits(currentBuilding.total_bulding_area)} متر)
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-base font-bold text-slate-900 font-mono tabular-nums">
                  {formatToman(basePrice)}
                </div>
                <div className="text-[10px] text-emerald-700 font-medium">
                  پوشش آتش‌سوزی، صاعقه و انفجار
                </div>
              </div>
            </div>
          </div>

          {/* Section 1: Percentage Coverages */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-sm text-slate-900">
                  ۱. پوشش‌های مسئولیت مدنی عمومی و حوادث
                </h2>
                <p className="text-[11px] text-slate-500">
                  محاسبه به صورت درصدی از نرخ پایه بیمه‌نامه
                </p>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">نرخ مصوب</span>
            </div>

            <div className="space-y-3 text-xs">
              {/* Coverage: Masouliat Ashkhas Sevom */}
              <div
                onClick={() => handleToggle('masouliat_ashkhas_sevom')}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition ${
                  isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                } ${
                  cov.masouliat_ashkhas_sevom
                    ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    readOnly
                    disabled={isLocked}
                    checked={cov.masouliat_ashkhas_sevom}
                    className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-700"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {COVERAGE_LABELS.masouliat_ashkhas_sevom}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      پوشش فوت و نقص عضو نمازگزاران داخل و پیرامون مسجد (۶٪ حق بیمه پایه)
                    </div>
                  </div>
                </div>
                <span className="font-bold font-mono text-emerald-800 tabular-nums">
                  {formatToman(details['masouliat_ashkhas_sevom'] || Math.round(basePrice * 0.06))}
                </span>
              </div>

              {/* Coverage: Vahanele Motori */}
              <div
                onClick={() => handleToggle('vahanele_motori')}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition ${
                  isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                } ${
                  cov.vahanele_motori
                    ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    readOnly
                    disabled={isLocked}
                    checked={cov.vahanele_motori}
                    className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-700"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {COVERAGE_LABELS.vahanele_motori}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      مسئولیت ناشی از تصادفات وسایل نقلیه موتوری در محوطه مسجد (۵٪ حق بیمه پایه)
                    </div>
                  </div>
                </div>
                <span className="font-bold font-mono text-emerald-800 tabular-nums">
                  {formatToman(details['vahanele_motori'] || Math.round(basePrice * 0.05))}
                </span>
              </div>

              {/* Coverage: Hazine Pezezhki */}
              <div
                onClick={() => handleToggle('hazine_pezezhki')}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition ${
                  isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                } ${
                  cov.hazine_pezezhki
                    ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    readOnly
                    disabled={isLocked}
                    checked={cov.hazine_pezezhki}
                    className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-700"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {COVERAGE_LABELS.hazine_pezezhki}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      جبران هزینه‌های درمانی و بیمارستانی نمازگزاران مصدوم (۷٪ حق بیمه پایه)
                    </div>
                  </div>
                </div>
                <span className="font-bold font-mono text-emerald-800 tabular-nums">
                  {formatToman(details['hazine_pezezhki'] || Math.round(basePrice * 0.07))}
                </span>
              </div>

              {/* Coverage: Tedad Diyat */}
              <div
                onClick={() => handleToggle('tedad_diyat')}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition ${
                  isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                } ${
                  cov.tedad_diyat
                    ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    readOnly
                    disabled={isLocked}
                    checked={cov.tedad_diyat}
                    className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-700"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {COVERAGE_LABELS.tedad_diyat}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      پوشش حوادث جمعی با تعدد دیات در تجمعات و مراسمات مذهبی (۴٪ حق بیمه پایه)
                    </div>
                  </div>
                </div>
                <span className="font-bold font-mono text-emerald-800 tabular-nums">
                  {formatToman(details['tedad_diyat'] || Math.round(basePrice * 0.04))}
                </span>
              </div>

              {/* Coverage: Masouliat Mojri */}
              <div
                onClick={() => handleToggle('masouliat_mojri')}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition ${
                  isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                } ${
                  cov.masouliat_mojri
                    ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    readOnly
                    disabled={isLocked}
                    checked={cov.masouliat_mojri}
                    className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-700"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {COVERAGE_LABELS.masouliat_mojri}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      مسئولیت پیمانکاران، تعمیرکاران و عوامل اجرایی تأسیسات مسجد (۲٪ حق بیمه پایه)
                    </div>
                  </div>
                </div>
                <span className="font-bold font-mono text-emerald-800 tabular-nums">
                  {formatToman(details['masouliat_mojri'] || Math.round(basePrice * 0.02))}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Rate-based Optional Coverages */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-sm text-slate-900">
                  ۲. تعهدات و پوشش‌های تکمیلی مبتنی بر سقف ریالی
                </h2>
                <p className="text-[11px] text-slate-500">
                  محاسبه دقیق بر اساس نرخ ضریب قانونی ضربدر سقف تعهد مالی یا جانی انتخابی
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              {/* Tabareh 66 */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className={`flex items-center gap-2 font-semibold text-slate-900 ${isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={cov.tabareh_66}
                      onChange={() => handleToggle('tabareh_66')}
                      className="w-4 h-4 text-emerald-800 rounded"
                    />
                    <span>{COVERAGE_LABELS.tabareh_66}</span>
                  </label>
                  <span className="font-bold font-mono text-emerald-800 tabular-nums">
                    {cov.tabareh_66 ? formatToman(details['tabareh_66'] || 0) : '۰ تومان'}
                  </span>
                </div>
                {cov.tabareh_66 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">تعهد در هر حادثه:</span>
                      <select
                        value={cov.tabareh_66_person}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleOptionChange('tabareh_66_person', Number(e.target.value))
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value={300_000_000}>۳۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={500_000_000}>۵۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={1_000_000_000}>۱,۰۰۰,۰۰۰,۰۰۰ تومان</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">حداکثر تعهد سالانه:</span>
                      <select
                        value={cov.tabareh_66_total}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleOptionChange('tabareh_66_total', Number(e.target.value))
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value={1_200_000_000}>۱,۲۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={2_000_000_000}>۲,۰۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={4_000_000_000}>۴,۰۰۰,۰۰۰,۰۰۰ تومان</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Mamooriat Kharej */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className={`flex items-center gap-2 font-semibold text-slate-900 ${isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={cov.mamooriat_kharej}
                      onChange={() => handleToggle('mamooriat_kharej')}
                      className="w-4 h-4 text-emerald-800 rounded"
                    />
                    <span>{COVERAGE_LABELS.mamooriat_kharej}</span>
                  </label>
                  <span className="font-bold font-mono text-emerald-800 tabular-nums">
                    {cov.mamooriat_kharej
                      ? formatToman(details['mamooriat_kharej'] || 0)
                      : '۰ تومان'}
                  </span>
                </div>
                {cov.mamooriat_kharej && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">
                        تعهد هر نفر در مأموریت:
                      </span>
                      <select
                        value={cov.mamooriat_kharej_person}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleOptionChange('mamooriat_kharej_person', Number(e.target.value))
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value={200_000_000}>۲۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={300_000_000}>۳۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={600_000_000}>۶۰۰,۰۰۰,۰۰۰ تومان</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">سقف تعهد سالانه:</span>
                      <select
                        value={cov.mamooriat_kharej_total}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleOptionChange('mamooriat_kharej_total', Number(e.target.value))
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value={800_000_000}>۸۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={1_200_000_000}>۱,۲۰۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={2_400_000_000}>۲,۴۰۰,۰۰۰,۰۰۰ تومان</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Gharamat Roozane */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className={`flex items-center gap-2 font-semibold text-slate-900 ${isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={cov.gharamat_roozane}
                      onChange={() => handleToggle('gharamat_roozane')}
                      className="w-4 h-4 text-emerald-800 rounded"
                    />
                    <span>{COVERAGE_LABELS.gharamat_roozane}</span>
                  </label>
                  <span className="font-bold font-mono text-emerald-800 tabular-nums">
                    {cov.gharamat_roozane ? formatToman(details['gharamat_roozane'] || 0) : '۰ تومان'}
                  </span>
                </div>
                {cov.gharamat_roozane && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">غرامت روزانه هر خادم:</span>
                      <select
                        value={cov.gharamat_roozane_person}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleOptionChange('gharamat_roozane_person', Number(e.target.value))
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value={500_000}>۵۰۰,۰۰۰ تومان در روز</option>
                        <option value={1_000_000}>۱,۰۰۰,۰۰۰ تومان در روز</option>
                        <option value={1_500_000}>۱,۵۰۰,۰۰۰ تومان در روز</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-1">حداکثر سقف تعهد کل:</span>
                      <select
                        value={cov.gharamat_roozane_total}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleOptionChange('gharamat_roozane_total', Number(e.target.value))
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value={30_000_000}>۳۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={60_000_000}>۶۰,۰۰۰,۰۰۰ تومان</option>
                        <option value={120_000_000}>۱۲۰,۰۰۰,۰۰۰ تومان</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Die Increase */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className={`flex items-center gap-2 font-semibold text-slate-900 ${isLocked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={cov.die_increase}
                      onChange={() => handleToggle('die_increase')}
                      className="w-4 h-4 text-emerald-800 rounded"
                    />
                    <span>{COVERAGE_LABELS.die_increase}</span>
                  </label>
                  <span className="font-bold font-mono text-emerald-800 tabular-nums">
                    {cov.die_increase ? formatToman(details['die_increase'] || 0) : '۰ تومان'}
                  </span>
                </div>
                {cov.die_increase && (
                  <div className="pt-2">
                    <span className="block text-[11px] text-slate-500 mb-1.5">
                      مدت پوشش افزایش قانونی نرخ دیه:
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleOptionChange('die_increase_option', '1')}
                        className={`p-2 rounded-lg border text-center transition disabled:opacity-60 disabled:cursor-not-allowed ${
                          cov.die_increase_option === '1'
                            ? 'border-emerald-800 bg-white font-bold text-emerald-900 shadow-2xs'
                            : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}
                      >
                        یک سال (۳٪)
                      </button>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleOptionChange('die_increase_option', '2')}
                        className={`p-2 rounded-lg border text-center transition disabled:opacity-60 disabled:cursor-not-allowed ${
                          cov.die_increase_option === '2'
                            ? 'border-emerald-800 bg-white font-bold text-emerald-900 shadow-2xs'
                            : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}
                      >
                        دو سال (۵٪)
                      </button>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleOptionChange('die_increase_option', '3')}
                        className={`p-2 rounded-lg border text-center transition disabled:opacity-60 disabled:cursor-not-allowed ${
                          cov.die_increase_option === '3'
                            ? 'border-emerald-800 bg-white font-bold text-emerald-900 shadow-2xs'
                            : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}
                      >
                        سه سال (۸٪)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Price Summary Sticky Box */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs sticky top-24 space-y-6">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-900">
                  {isLocked
                    ? isIssuedPolicy
                      ? 'صورت‌حساب بیمه‌نامه فعال'
                      : 'صورت‌حساب پرداخت‌شده (در صف صدور)'
                    : 'پیش‌نمایش نهایی حق بیمه'}
                </h3>
                {isLocked && (
                  <span className="text-[10px] font-bold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    {isIssuedPolicy ? 'بیمه‌نامه صادر شده' : 'پرداخت شده'}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 mt-2">
                مسجد: <span className="font-semibold text-slate-800">{currentMosque?.mosque_name}</span>
              </div>
            </div>

            {/* Price breakdown */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>حق بیمه پایه ساختمان</span>
                <span className="font-mono font-medium">{formatToman(basePrice)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>مجموع پوشش‌های مسئولیت و حوادث</span>
                <span className="font-mono font-medium">{formatToman(coverageTotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>مالیات بر ارزش افزوده و عوارض</span>
                <span className="text-emerald-700 font-semibold">معاف قانونی (اماکن مذهبی)</span>
              </div>
            </div>

            {/* Total Highlight */}
            <div className="p-4 bg-emerald-900 text-white rounded-xl space-y-1">
              <div className="text-xs text-emerald-200">
                {isLocked ? 'حق بیمه پرداخت‌شده سالانه:' : 'مبلغ نهایی قابل پرداخت سالانه:'}
              </div>
              <div className="text-2xl font-black font-mono tracking-tight tabular-nums text-amber-300">
                {formatToman(isLocked ? originalPolicyTotal : finalTotal)}
              </div>
              <div className="text-[10px] text-emerald-300 pt-1 border-t border-emerald-800">
                {isLocked && activePolicy ? (
                  <span>کد رهگیری پرونده: {toPersianDigits(activePolicy.trackingCode)}</span>
                ) : (
                  <span>مدت اعتبار قرارداد: ۳۶۵ روز شمسی کامل</span>
                )}
              </div>
            </div>

            {/* Next buttons */}
            <div className="space-y-2">
              {isLocked ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowEndorsementModal(true)}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold transition shadow-xs"
                  >
                    <FileSignature className="w-4 h-4 text-slate-950" />
                    <span>ثبت درخواست الحاقیه رسمی</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView('policies')}
                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-medium transition"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-800" />
                    <span>مشاهده بیمه‌نامه در کارتابل مساجد</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleProceedToPayment}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
                  >
                    <CreditCard className="w-4 h-4 text-amber-300" />
                    <span>تأیید پوشش‌ها و انتقال به درگاه پرداخت</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Endorsement Modal Connected Directly to this view */}
      {showEndorsementModal && activePolicy && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200 text-right animate-scale-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="font-bold text-slate-900 text-base flex items-center gap-2">
                <FileSignature className="w-5 h-5 text-emerald-800" />
                <span>
                  ثبت درخواست الحاقیه برای پرونده با کد رهگیری {toPersianDigits(activePolicy.trackingCode)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowEndorsementModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2 leading-relaxed">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <b>روند قانونی الحاقیه:</b> پس از ارسال درخواست، پرونده در وضعیت{' '}
                <span className="font-bold text-amber-950">«در انتظار بررسی و تأیید پشتیبانی»</span> قرار
                می‌گیرد و پشتیبانان در پنل ادمین تغییرات را بررسی و مابه‌التفاوت را ثبت می‌نمایند.
              </div>
            </div>

            <form onSubmit={handleSubmitEndorsement} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نوع و موضوع الحاقیه:</label>
                <select
                  value={endorsementType}
                  onChange={(e) => setEndorsementType(e.target.value as EndorsementType)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-medium focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                >
                  <option value="coverage_increase">افزایش سقف تعهدات و پوشش‌های اضافی</option>
                  <option value="area_increase">افزایش یا تغییر متراژ زیربنا و ساختمان مسجد</option>
                  <option value="servants_update">افزایش، تغییر یا جایگزینی خادمین مسجد</option>
                  <option value="trustees_change">تغییر در اعضای هیأت امنا (رئیس یا دبیر)</option>
                  <option value="other">سایر اصلاحات و تغییرات فنی یا حقوقی</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  شرح کامل تغییرات درخواستی:
                </label>
                <textarea
                  rows={4}
                  required
                  value={endorsementText}
                  onChange={(e) => setEndorsementText(e.target.value)}
                  placeholder="شرح تغییرات مورد نیاز را بنویسید (مثال: افزودن پوشش غرامت روزانه خادمین و افزایش متراژ تحت پوشش)..."
                  className="w-full p-3 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  عنوان مدرک پیوست یا صورتجلسه تغییرات (اختیاری):
                </label>
                <input
                  type="text"
                  value={endorsementDocName}
                  onChange={(e) => setEndorsementDocName(e.target.value)}
                  placeholder="مثال: صورتجلسه هیأت امنا یا کروکی مهندس ناظر"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEndorsementModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs hover:bg-slate-50 transition"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={!endorsementText.trim()}
                  className="px-5 py-2.5 bg-emerald-800 text-white rounded-xl text-xs font-bold hover:bg-emerald-900 transition shadow-xs disabled:opacity-50"
                >
                  ارسال به پشتیبانی و قرارگیری در صف بررسی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
