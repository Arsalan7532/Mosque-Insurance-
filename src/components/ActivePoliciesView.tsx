import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  ShieldCheck,
  Building,
  Calendar,
  FileText,
  Printer,
  RotateCcw,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  FileSignature,
  Clock,
  Info,
  CreditCard,
  CheckCircle,
  Download,
  ExternalLink,
} from 'lucide-react';
import { formatToman, toPersianDigits } from '../utils/calculator';
import { InsuranceRequest, EndorsementType, EndorsementRecord } from '../types/insurance';

interface ActivePoliciesViewProps {
  onOpenCertificate: (requestId: string) => void;
  onOpenNewMosque?: () => void;
}

export const ActivePoliciesView: React.FC<ActivePoliciesViewProps> = ({
  onOpenCertificate,
  onOpenNewMosque,
}) => {
  const {
    requests,
    selectedMosqueId,
    setSelectedMosqueId,
    setActiveView,
    requestEndorsement,
    payEndorsement,
  } = usePortal();

  const [endorsementModal, setEndorsementModal] = useState<InsuranceRequest | null>(null);
  const [endorsementType, setEndorsementType] = useState<EndorsementType>('area_increase');
  const [endorsementText, setEndorsementText] = useState('');
  const [attachedDocName, setAttachedDocName] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [payingEndorsement, setPayingEndorsement] = useState<{ policyId: string; end: EndorsementRecord } | null>(null);
  const [isProcessingPay, setIsProcessingPay] = useState(false);

  // Relevant policies: policies that are officially issued, or paid and currently in-progress of issuing
  const displayPolicies = requests.filter(
    (r) =>
      r.status === 'issued' ||
      r.status === 'issuing' ||
      r.status === 'paid' ||
      r.status === 'payment_completed' ||
      Boolean(r.payment) ||
      Boolean(r.policyFileUrl)
  );

  const handleSendEndorsement = () => {
    if (endorsementModal && endorsementText.trim()) {
      requestEndorsement(
        endorsementModal.id,
        endorsementType,
        endorsementText.trim(),
        attachedDocName.trim() || undefined
      );
      setSuccessMsg(
        `درخواست الحاقیه برای پرونده با کد رهگیری ${toPersianDigits(endorsementModal.trackingCode)} ثبت گردید و در وضعیت «در انتظار بررسی و تأیید پشتیبانی» قرار گرفت.`
      );
      setEndorsementModal(null);
      setEndorsementText('');
      setAttachedDocName('');
      setTimeout(() => setSuccessMsg(null), 5000);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-800" />
              <span>کارتابل بیمه‌نامه‌های مساجد</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              اسناد رسمی، وضعیت صدور بیمه‌نامه‌ها، جزئیات تعهدات و مدیریت الحاقیه‌ها
            </p>
          </div>

          <button
            onClick={onOpenNewMosque || (() => setActiveView('forms'))}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold transition shadow-xs"
          >
            <PlusCircle className="w-4 h-4 text-amber-300" />
            <span>ثبت و صدور بیمه‌نامه برای مسجد جدید</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Info Callout if any policy is in issuing state */}
      {displayPolicies.some((p) => p.status !== 'issued') && (
        <div className="p-4 bg-blue-50/80 border border-blue-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
              <span className="font-bold text-blue-950 text-sm">پرونده‌های در حال صدور (پرداخت موفق)</span>
            </div>
            <p className="text-blue-800 leading-relaxed">
              حق بیمه پرداخت گردیده و پرونده به وضعیت «در حال صدور» تغییر یافته است. پس از تایید نهایی کارشناس و بارگذاری فایل، وضعیت به «بیمه‌نامه معتبر و فعال» تبدیل خواهد شد.
            </p>
          </div>
          <button
            onClick={() => setActiveView('tracking')}
            className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-bold transition shadow-2xs shrink-0"
          >
            پیگیری گردش‌کار
          </button>
        </div>
      )}

      {displayPolicies.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h3 className="font-bold text-slate-800 text-base">
            هنوز بیمه‌نامه‌ای برای این حساب ثبت نشده است
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            پس از تکمیل مشخصات مسجد و پرداخت حق بیمه در درگاه، وضعیت به «در حال صدور» تغییر یافته و پس از تایید کارشناس، بیمه‌نامه رسمی فعال خواهد شد.
          </p>
          <button
            onClick={onOpenNewMosque || (() => setActiveView('forms'))}
            className="px-6 py-2.5 bg-emerald-800 text-white rounded-xl text-xs font-bold hover:bg-emerald-900 transition"
          >
            شروع ثبت مشخصات مسجد
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {displayPolicies.map((policy) => {
            const isIssued = policy.status === 'issued';
            return (
              <div
                key={policy.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6 hover:border-emerald-800/40 transition"
              >
                {/* Top Row: Mosque & Policy Badges */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {isIssued ? (
                        <span className="text-xs font-bold text-emerald-900 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>بیمه‌نامه معتبر و فعال</span>
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-blue-900 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-300 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                          <span>در حال صدور</span>
                        </span>
                      )}
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500 font-mono">
                        {isIssued
                          ? `تاریخ صدور: ${policy.policyIssueDate || 'تأیید شده'}`
                          : 'وضعیت: در انتظار صدور و بارگذاری فایل توسط کارشناس'}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {policy.mosque.mosque_name}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Official Policy File Download Button or 'منتظر صدور بیمه نامه باشید' */}
                    {policy.policyFileUrl ? (
                      <a
                        href={policy.policyFileUrl}
                        download={policy.policyFileName || `bimeh-nameh-${policy.trackingCode}.pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
                      >
                        <Download className="w-4 h-4 text-amber-300" />
                        <span>دانلود فایل بیمه‌نامه رسمی</span>
                      </a>
                    ) : (
                      <div
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 text-amber-900 border border-amber-300 rounded-xl text-xs font-semibold cursor-default"
                        title="فایل رسمی بیمه‌نامه پس از بارگذاری توسط کارشناس در این بخش قرار می‌گیرد"
                      >
                        <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>دانلود فایل بیمه‌نامه رسمی: منتظر صدور بیمه نامه باشید</span>
                      </div>
                    )}

                    <button
                      onClick={() => onOpenCertificate(policy.id)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
                    >
                      <Printer className="w-4 h-4 text-amber-300" />
                      <span>مشاهده جزئیات بیمه نامه</span>
                    </button>

                    <button
                      onClick={() => setEndorsementModal(policy)}
                      className="flex items-center gap-1.5 px-3 py-2 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 rounded-xl text-xs font-bold transition"
                    >
                      <FileSignature className="w-4 h-4 text-amber-700" />
                      <span>درخواست الحاقیه</span>
                    </button>

                    {!isIssued && (
                      <button
                        onClick={() => setActiveView('tracking')}
                        className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs transition"
                      >
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                        <span>پیگیری گردش‌کار</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Policy File Callout if Uploaded or Pending */}
                {policy.policyFileUrl ? (
                  <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950">
                    <div className="flex items-center gap-3 min-w-0">
                      {(/\.(png|jpe?g|webp)(\?.*)?$/i.test(policy.policyFileUrl) ||
                        policy.policyFileUrl.startsWith('data:image/')) ? (
                        <a
                          href={policy.policyFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 block w-12 h-12 rounded-lg overflow-hidden border border-emerald-300 bg-white"
                          title="مشاهده تصویر کامل بیمه‌نامه رسمی"
                        >
                          <img
                            src={policy.policyFileUrl}
                            alt="تصویر بیمه‌نامه رسمی"
                            className="w-full h-full object-cover"
                          />
                        </a>
                      ) : (
                        <FileText className="w-5 h-5 text-emerald-800 shrink-0" />
                      )}
                      <span className="leading-relaxed">
                        فایل رسمی بیمه‌نامه با نام <b className="font-mono">{policy.policyFileName || 'بیمه‌نامه-رسمی.pdf'}</b> توسط کارشناس بارگذاری و تأیید گردیده است.
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <a
                        href={policy.policyFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-emerald-900 hover:text-emerald-700 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>مشاهده فایل</span>
                      </a>
                      <a
                        href={policy.policyFileUrl}
                        download={policy.policyFileName || `bimeh-nameh-${policy.trackingCode}.pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-white bg-emerald-800 hover:bg-emerald-900 flex items-center gap-1 px-3 py-1.5 rounded-lg"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>دانلود فایل</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        دانلود فایل بیمه‌نامه رسمی: <strong>منتظر صدور بیمه نامه باشید</strong> (حق بیمه پرداخت گردیده و پرونده در نوبت بررسی کارشناس و بارگذاری فایل قرار دارد).
                      </span>
                    </div>
                    <span className="font-bold text-amber-900 bg-amber-100/90 border border-amber-300 px-2.5 py-0.5 rounded text-[11px] shrink-0">
                      در حال صدور
                    </span>
                  </div>
                )}

                {/* Grid of Details */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-slate-50/70 p-4 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-slate-500 block mb-1">کد رهگیری پرونده</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {toPersianDigits(policy.trackingCode)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block mb-1">تاریخ ثبت درخواست</span>
                    <span className="font-mono font-medium text-slate-800">
                      {policy.createdAt}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block mb-1">تاریخ انقضای اعتبار</span>
                    <span className="font-mono font-bold text-emerald-800">
                      {isIssued && policy.policyExpiryDate
                        ? policy.policyExpiryDate
                        : '۳۶۵ روز پس از تأیید کارشناس'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block mb-1">حق بیمه سالانه پرداخت‌شده</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatToman(policy.finalTotal)}
                    </span>
                  </div>
                </div>

              {/* Sub Details: Covered area, Servants, Payment Bank */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span>زیربنای تحت پوشش: <b className="text-slate-900 font-mono">{toPersianDigits(policy.building.total_bulding_area)} مترمربع</b></span>
                  <span>·</span>
                  <span>خادمین تحت پوشش: <b className="text-slate-900 font-mono">{toPersianDigits(policy.persons.length)} نفر</b></span>
                  <span>·</span>
                  <span>رئیس هیأت امنا: <b className="text-slate-900">{policy.trustees.boss_fullname || 'ثبت شده'}</b></span>
                </div>

                {policy.payment && (
                  <div className="text-[11px] font-mono text-slate-500">
                    تراکنش بانکی: {policy.payment.refId} ({policy.payment.bankName})
                  </div>
                )}
              </div>

              {/* Endorsements Section */}
              {policy.endorsements && policy.endorsements.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <FileSignature className="w-4 h-4 text-emerald-800" />
                      <span>الحاقیه‌های رسمی و درخواست‌های تغییرات ({toPersianDigits(policy.endorsements.length)})</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      ثبت‌شده در دبیرخانه صدور بیمه مساجد
                    </span>
                  </div>

                  <div className="space-y-2">
                    {policy.endorsements.map((end) => (
                      <div
                        key={end.id}
                        className={`p-3.5 rounded-xl border text-xs transition space-y-2.5 ${
                          end.status === 'pending'
                            ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                            : end.status === 'approved_waiting_payment'
                            ? 'bg-blue-50/80 border-blue-200 text-blue-950'
                            : end.status === 'payment_completed_pending_registration'
                            ? 'bg-purple-50/80 border-purple-200 text-purple-950'
                            : end.status === 'approved'
                            ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
                            : 'bg-rose-50/70 border-rose-200 text-rose-950'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-black/5 pb-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {end.status === 'pending' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold text-[11px]">
                                <Clock className="w-3.5 h-3.5" />
                                <span>در انتظار بررسی و اعلام هزینه توسط کارشناس</span>
                              </span>
                            )}
                            {end.status === 'approved_waiting_payment' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold text-[11px] animate-pulse">
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>تأیید شد · در انتظار پرداخت حق بیمه</span>
                              </span>
                            )}
                            {end.status === 'payment_completed_pending_registration' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-purple-100 text-purple-900 font-bold text-[11px]">
                                <Clock className="w-3.5 h-3.5" />
                                <span>پرداخت موفق · ارجاع به کارشناس جهت ثبت نهایی</span>
                              </span>
                            )}
                            {end.status === 'approved' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>صادر گردید · {end.endorsementNumber || 'الحاقیه رسمی'}</span>
                              </span>
                            )}
                            {end.status === 'rejected' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-800 font-bold text-[11px]">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>رد درخواست الحاقیه</span>
                              </span>
                            )}

                            <span className="font-bold text-slate-800">
                              {end.requestType === 'area_increase' && 'افزایش/تغییر متراژ زیربنا'}
                              {end.requestType === 'servants_update' && 'تغییر یا افزایش خادمین مسجد'}
                              {end.requestType === 'coverage_increase' && 'افزایش سقف تعهدات و پوشش‌ها'}
                              {end.requestType === 'trustees_change' && 'تغییرات اعضای هیأت امنا'}
                              {end.requestType === 'other' && 'سایر اصلاحات و تغییرات'}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-500 font-mono">
                            تاریخ ثبت: {end.createdAt}
                            {end.reviewedAt && ` · آخرین بررسی: ${end.reviewedAt}`}
                          </div>
                        </div>

                        <div className="text-slate-700 leading-relaxed">
                          <b>شرح درخواست متقاضی:</b> {end.details}
                        </div>

                        {end.attachedDocName && (
                          <div className="text-[11px] text-slate-600 flex items-center gap-1.5 font-mono">
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                            <span>مدرک ضمیمه: {end.attachedDocName}</span>
                          </div>
                        )}

                        {/* Approved Waiting Payment Banner */}
                        {end.status === 'approved_waiting_payment' && (
                          <div className="p-3 bg-white rounded-xl border border-blue-200 text-xs text-blue-950 space-y-2.5 shadow-xs">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-blue-900">
                                  نظر کارشناس صدور: {end.adminNotes || 'الحاقیه تأیید شد. لطفاً مبلغ را پرداخت فرمایید.'}
                                </div>
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                  مبلغ مابه‌التفاوت حق بیمه الحاقیه:{' '}
                                  <strong className="text-blue-900 font-mono text-sm">
                                    {formatToman(end.premiumDifference || 0)}
                                  </strong>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setPayingEndorsement({ policyId: policy.id, end })}
                                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
                              >
                                <CreditCard className="w-4 h-4 text-amber-300" />
                                <span>پرداخت آنلاین الحاقیه</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Payment Completed - Pending Registration Banner */}
                        {end.status === 'payment_completed_pending_registration' && (
                          <div className="p-3 bg-white rounded-xl border border-purple-200 text-xs text-purple-950 space-y-1">
                            <div className="flex items-center gap-2 font-bold text-purple-900">
                              <CheckCircle className="w-4 h-4 text-emerald-600" />
                              <span>حق بیمه مابه‌التفاوت با موفقیت پرداخت شد</span>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed">
                              پرونده در نوبت کارشناس صدور اوقاف قرار دارد تا اطلاعات الحاقیه را ثبت و شماره رسمی الحاقیه را صادر نماید.
                            </p>
                          </div>
                        )}

                        {/* Officially Approved */}
                        {end.status === 'approved' && (
                          <div className="p-2.5 bg-white/80 rounded-lg border border-emerald-200 text-[11px] text-emerald-900 space-y-1">
                            <div className="flex items-center justify-between font-bold">
                              <span>پاسخ کارشناس صدور: {end.adminNotes || 'الحاقیه صادر گردید.'}</span>
                              <span>
                                مابه‌التفاوت حق بیمه:{' '}
                                {end.premiumDifference > 0
                                  ? formatToman(end.premiumDifference)
                                  : 'بدون هزینه اضافی'}
                              </span>
                            </div>
                            {end.endorsementNumber && (
                              <div className="text-[10px] text-emerald-700 font-mono">
                                شماره گواهی رسمی الحاقیه: {end.endorsementNumber}
                              </div>
                            )}
                          </div>
                        )}

                        {end.status === 'rejected' && (
                          <div className="p-2.5 bg-white/80 rounded-lg border border-rose-200 text-[11px] text-rose-900">
                            <b>علت رد توسط پشتیبان:</b> {end.adminNotes || 'عدم تطابق با ضوابط قانونی'}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    )}

      {/* Endorsement Modal */}
      {endorsementModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200 text-right">
            <div className="font-bold text-slate-900 text-base flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileSignature className="w-5 h-5 text-emerald-800" />
              <span>
                ثبت درخواست الحاقیه پرونده با کد رهگیری {toPersianDigits(endorsementModal.trackingCode)}
              </span>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2 leading-relaxed">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <b>روند قانونی الحاقیه:</b> پس از ارسال درخواست، پرونده در وضعیت{' '}
                <span className="font-bold text-amber-950">«در انتظار بررسی و تأیید پشتیبانی»</span> قرار
                می‌گیرد. پشتیبانان درخواست و مدارک را بررسی کرده و پس از احراز شرایط، الحاقیه رسمی صادر
                خواهد شد.
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  موضوع و نوع الحاقیه:
                </label>
                <select
                  value={endorsementType}
                  onChange={(e) => setEndorsementType(e.target.value as EndorsementType)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-medium focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                >
                  <option value="area_increase">افزایش یا تغییر متراژ زیربنا و ساختمان مسجد</option>
                  <option value="servants_update">افزایش، تغییر یا جایگزینی خادمین مسجد</option>
                  <option value="coverage_increase">افزایش سقف تعهدات و پوشش‌های اضافی</option>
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
                  value={endorsementText}
                  onChange={(e) => setEndorsementText(e.target.value)}
                  placeholder="مثال: متراژ حسینیه از ۶۰۰ متر به ۷۵۰ متر افزایش یافته و یک نفر خادم جدید اضافه گردیده است..."
                  className="w-full p-3 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  نام یا عنوان مدرک ضمیمه موید تغییرات (اختیاری):
                </label>
                <input
                  type="text"
                  value={attachedDocName}
                  onChange={(e) => setAttachedDocName(e.target.value)}
                  placeholder="مثال: صورتجلسه هیأت امنا مورخ ۱۴۰۳/۰۸/۰۱ یا کروکی مهندس ناظر"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEndorsementModal(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs hover:bg-slate-50 transition"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={!endorsementText.trim()}
                onClick={handleSendEndorsement}
                className="px-5 py-2.5 bg-emerald-800 text-white rounded-xl text-xs font-bold hover:bg-emerald-900 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
              >
                ارسال به پشتیبانی و قرارگیری در صف بررسی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Endorsement Payment Modal */}
      {payingEndorsement && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl border border-slate-200 text-right">
            <div className="font-bold text-slate-900 text-base flex items-center gap-2 border-b border-slate-100 pb-3">
              <CreditCard className="w-5 h-5 text-emerald-800" />
              <span>پرداخت آنلاین مابه‌التفاوت حق بیمه الحاقیه</span>
            </div>

            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-700">
                <span>موضوع الحاقیه:</span>
                <span className="font-bold text-slate-900">{payingEndorsement.end.requestType}</span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>مبلغ قابل پرداخت شاپرک:</span>
                <span className="font-bold text-emerald-900 font-mono text-sm">
                  {formatToman(payingEndorsement.end.premiumDifference || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>درگاه بانکی متصل:</span>
                <span className="font-semibold text-slate-900">شاپرک / بانک ملی ایران</span>
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
              <b>توجه:</b> پس از تکمیل پرداخت، پرونده بلافاصله در کارتابل ارزیاب اوقاف قرار می‌گیرد تا اطلاعات تکمیلی و مشخصات نهایی الحاقیه ثبت و شماره رسمی صادر گردد.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isProcessingPay}
                onClick={() => setPayingEndorsement(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs hover:bg-slate-50 transition"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={isProcessingPay}
                onClick={async () => {
                  setIsProcessingPay(true);
                  await payEndorsement(payingEndorsement.policyId, payingEndorsement.end.id);
                  setIsProcessingPay(false);
                  setSuccessMsg('پرداخت مابه‌التفاوت الحاقیه با موفقیت انجام شد و جهت ثبت نهایی به کارشناس اوقاف ارجاع گردید.');
                  setPayingEndorsement(null);
                  setTimeout(() => setSuccessMsg(null), 6000);
                }}
                className="px-5 py-2.5 bg-emerald-800 text-white rounded-xl text-xs font-bold hover:bg-emerald-900 transition shadow-xs flex items-center gap-2"
              >
                {isProcessingPay ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>در حال اتصال به شاپرک...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4 text-amber-300" />
                    <span>تأیید و پرداخت {formatToman(payingEndorsement.end.premiumDifference || 0)}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
