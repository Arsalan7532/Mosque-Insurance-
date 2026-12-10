import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Search,
  CreditCard,
  ShieldCheck,
  Building,
  Calendar,
  User,
  ArrowLeft,
  ChevronLeft,
  Download,
} from 'lucide-react';
import { RequestStatus, InsuranceRequest } from '../types/insurance';
import { formatToman, toPersianDigits } from '../utils/calculator';

interface TrackingStatusViewProps {
  onOpenCertificate: (requestId: string) => void;
}

export const TrackingStatusView: React.FC<TrackingStatusViewProps> = ({ onOpenCertificate }) => {
  const {
    requests,
    selectedMosqueId,
    setActiveView,
    updateRequestStatus,
  } = usePortal();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReqId, setSelectedReqId] = useState<string>(() => {
    const defaultForMosque = requests.find((r) => r.mosqueId === selectedMosqueId);
    return defaultForMosque ? defaultForMosque.id : requests[0]?.id || '';
  });

  const filteredRequests = requests.filter((r) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.trim().toLowerCase();
    return (
      r.trackingCode.toLowerCase().includes(query) ||
      toPersianDigits(r.trackingCode).includes(query) ||
      r.mosque.mosque_name.toLowerCase().includes(query)
    );
  });

  const activeRequest = requests.find((r) => r.id === selectedReqId) || requests[0];

  // Pipeline Steps Definition
  const pipelineSteps: {
    status: RequestStatus;
    label: string;
    description: string;
  }[] = [
    {
      status: 'pending_review',
      label: 'تکمیل و محاسبه',
      description: 'اطلاعات مسجد ثبت و پوشش‌های بیمه انتخاب گردیده است.',
    },
    {
      status: 'paid',
      label: 'پرداخت حق بیمه',
      description: 'پرداخت با موفقیت انجام شده و پرونده در جریان صدور قرار دارد.',
    },
    {
      status: 'issuing',
      label: 'در حال صدور',
      description: 'کارشناس در حال ثبت شماره سریال و الصاق فایل رسمی بیمه‌نامه است.',
    },
    {
      status: 'issued',
      label: 'صدور بیمه‌نامه',
      description: 'فایل رسمی بیمه‌نامه بارگذاری شده و آماده دریافت و چاپ است.',
    },
  ];

  const getStepState = (stepStatus: RequestStatus, currentStatus: RequestStatus) => {
    const order: RequestStatus[] = ['pending_review', 'paid', 'issuing', 'issued'];
    const normalizedCurrent: RequestStatus =
      currentStatus === 'approved'
        ? 'pending_review'
        : currentStatus === 'payment_completed'
        ? 'issuing'
        : currentStatus;
    const currentIndex = order.indexOf(normalizedCurrent);
    const stepIndex = order.indexOf(stepStatus);

    if (currentStatus === 'action_required' && stepStatus === 'pending_review') {
      return 'action_required';
    }
    if (currentStatus === 'rejected') {
      return 'rejected';
    }

    if (currentIndex > stepIndex) return 'completed';
    if (currentIndex === stepIndex) return 'current';
    return 'upcoming';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Search and Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-800" />
              <span>سامانه پیگیری وضعیت درخواست‌های بیمه</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              مشاهده برخط جریان گردش پرونده، نظرات کارشناسی و مراحل صدور بیمه‌نامه
            </p>
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با کد رهگیری یا نام مسجد..."
              className="w-full pl-3 pr-9 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Requests List */}
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-bold text-sm text-slate-900">
                درخواست‌های ثبت‌شده ({toPersianDigits(filteredRequests.length)})
              </span>
              <span className="text-[11px] text-slate-500">انتخاب جهت مشاهده</span>
            </div>

            <div className="space-y-2">
              {filteredRequests.map((req) => {
                const isSelected = activeRequest?.id === req.id;
                return (
                  <button
                    key={req.id}
                    onClick={() => setSelectedReqId(req.id)}
                    className={`w-full text-right p-3.5 rounded-xl border text-xs transition-all ${
                      isSelected
                        ? 'border-emerald-800 bg-emerald-50/70 font-semibold text-emerald-950 shadow-2xs'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-bold text-slate-900 truncate">
                        {req.mosque.mosque_name}
                      </span>
                      <span className="font-mono text-[11px] text-emerald-800 font-bold bg-white px-2 py-0.5 rounded border border-emerald-200">
                        {toPersianDigits(req.trackingCode)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-mono">تاریخ ثبت: {req.createdAt}</span>
                      <span className="font-semibold text-slate-800">
                        {req.status === 'issued'
                          ? 'بیمه‌نامه فعال'
                          : req.status === 'paid' || req.status === 'issuing' || req.status === 'payment_completed'
                          ? 'پرداخت شده · در صف صدور'
                          : req.status === 'approved'
                          ? 'تأیید شده'
                          : req.status === 'action_required'
                          ? 'اصلاح مدارک'
                          : 'در انتظار بررسی'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 2 Columns: Detailed Stepper & Timeline */}
        {activeRequest ? (
          <div className="lg:col-span-2 space-y-6">
            {/* Top Snapshot Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500">کد رهگیری پرونده:</span>
                    <span className="font-mono font-bold text-emerald-900 text-sm bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                      {toPersianDigits(activeRequest.trackingCode)}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      · تاریخ ثبت: {activeRequest.createdAt}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-1">
                    {activeRequest.mosque.mosque_name}
                  </h2>
                </div>

                {/* Primary Action Button based on status */}
                <div className="flex flex-wrap items-center gap-2">
                  {activeRequest.policyFileUrl && (
                    <a
                      href={activeRequest.policyFileUrl}
                      download={activeRequest.policyFileName || `Bimeh_${activeRequest.trackingCode}.pdf`}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
                    >
                      <Download className="w-4 h-4" />
                      <span>دانلود فایل رسمی بیمه‌نامه</span>
                    </a>
                  )}

                  {activeRequest.status === 'issued' ? (
                    <button
                      onClick={() => onOpenCertificate(activeRequest.id)}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-300" />
                      <span>مشاهده جزئیات بیمه نامه</span>
                    </button>
                  ) : activeRequest.status === 'paid' ||
                    activeRequest.status === 'issuing' ||
                    activeRequest.status === 'payment_completed' ||
                    Boolean(activeRequest.payment) ? (
                    <span className="flex items-center gap-2 px-3.5 py-2 bg-blue-100 text-blue-900 rounded-xl text-xs font-bold border border-blue-300">
                      <Clock className="w-4 h-4 text-blue-700 animate-spin" />
                      <span>پرونده پرداخت شده و در صف صدور کارشناس است</span>
                    </span>
                  ) : activeRequest.status === 'approved' ? (
                    <button
                      onClick={() => setActiveView('payment')}
                      className="flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>پرداخت حق بیمه ({formatToman(activeRequest.finalTotal)})</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setActiveView('coverage')}
                      className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-medium transition"
                    >
                      <span>مشاهده و تکمیل پوشش‌ها</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 4 Pipeline Status Stepper (Requested by user) */}
              <div className="pt-2">
                <div className="text-xs font-bold text-slate-800 mb-4">
                  گردش کار و مراحل پیشرفت درخواست:
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {pipelineSteps.map((step, idx) => {
                    const state = getStepState(step.status, activeRequest.status);
                    return (
                      <div
                        key={step.status}
                        className={`p-3 rounded-xl border text-right transition-all ${
                          state === 'completed'
                            ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950'
                            : state === 'current'
                            ? 'border-emerald-800 bg-emerald-800 text-white shadow-xs'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs">{step.label}</span>
                          {state === 'completed' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          ) : state === 'current' ? (
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                          ) : (
                            <span className="text-[10px] font-mono opacity-60">
                              {toPersianDigits(idx + 1)}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[10px] leading-relaxed line-clamp-2 ${
                            state === 'current' ? 'text-emerald-100' : 'text-slate-500'
                          }`}
                        >
                          {step.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Timeline History */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-bold text-sm text-slate-900">
                  گردش‌کار و رویدادهای پرونده
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  تمام تغییرات وضعیت، تأییدیه‌ها و یادداشت‌های کارشناسی به همراه زمان دقیق
                </p>
              </div>

              <div className="relative pr-4 border-r-2 border-emerald-800/30 space-y-6 mr-2">
                {activeRequest.statusHistory.map((step, index) => (
                  <div key={index} className="relative group text-xs space-y-1">
                    {/* Dot on line */}
                    <div className="absolute -right-[23px] top-1 w-3.5 h-3.5 rounded-full bg-emerald-800 border-2 border-white shadow-xs" />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="font-bold text-slate-900 text-sm">
                        {step.title}
                      </span>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{step.timestamp}</span>
                      </div>
                    </div>

                    <div className="text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200 mt-1">
                      {step.comment}
                    </div>

                    <div className="text-[10px] text-slate-500 pt-0.5 flex items-center gap-1">
                      <User className="w-3 h-3 text-slate-400" />
                      <span>ثبت توسط: {step.author}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Official Policy File & Documents */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-800" />
                  <span>اسناد و فایل رسمی بیمه‌نامه</span>
                </span>
                {activeRequest.policyFileUrl && (
                  <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                    تأیید و بارگذاری شده
                  </span>
                )}
              </div>

              {activeRequest.policyFileUrl ? (
                <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {activeRequest.policyFileName || 'فایل رسمی بیمه‌نامه مسجد.pdf'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        بارگذاری شده توسط کارشناس ارزیاب اوقاف و بیمه • کد رهگیری:{' '}
                        {toPersianDigits(activeRequest.trackingCode)}
                      </div>
                    </div>
                  </div>

                  <a
                    href={activeRequest.policyFileUrl}
                    download={activeRequest.policyFileName || `Bimeh_${activeRequest.trackingCode}.pdf`}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold transition shadow-xs shrink-0"
                  >
                    <Download className="w-4 h-4 text-amber-300" />
                    <span>دریافت و ذخیره فایل</span>
                  </a>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center gap-3">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <span className="font-bold text-slate-800">
                      فایل رسمی بیمه‌نامه هنوز بارگذاری نشده است.
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      پس از ثبت پرداخت، کارشناس پرونده را بررسی نموده و فایل نهایی بیمه‌نامه را جهت مشاهده و دانلود شما در این بخش قرار خواهد داد.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
