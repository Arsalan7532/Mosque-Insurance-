import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  UserCheck,
  Building,
  CreditCard,
  Send,
  X,
  FileText,
  FileSignature,
  Clock,
  Layers,
  Phone,
  MapPin,
  Users,
  LogOut,
} from 'lucide-react';
import { RequestStatus, InsuranceRequest, EndorsementRecord, EndorsementType } from '../types/insurance';
import { formatToman, toPersianDigits } from '../utils/calculator';

interface AdminAuditorModalProps {
  onClose: () => void;
}

export const AdminAuditorModal: React.FC<AdminAuditorModalProps> = ({ onClose }) => {
  const {
    requests,
    updateRequestStatus,
    verifyDocument,
    reviewEndorsement,
  } = usePortal();

  const [activeTab, setActiveTab] = useState<'requests' | 'endorsements'>('requests');

  // Request review state
  const [selectedReqId, setSelectedReqId] = useState<string>(requests[0]?.id || '');
  const [newStatus, setNewStatus] = useState<RequestStatus>('approved');
  const [commentText, setCommentText] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Endorsement review state
  const allEndorsements = requests.flatMap((r) =>
    (r.endorsements || []).map((e) => ({
      ...e,
      parentRequest: r,
    }))
  );

  const [endorsementFilter, setEndorsementFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selectedEndorsementId, setSelectedEndorsementId] = useState<string>(
    allEndorsements[0]?.id || ''
  );
  const [endorsementAdminNotes, setEndorsementAdminNotes] = useState('');
  const [premiumDiffInput, setPremiumDiffInput] = useState<number>(0);

  const filteredEndorsements = allEndorsements.filter((e) => {
    if (endorsementFilter === 'all') return true;
    return e.status === endorsementFilter;
  });

  const activeReq = requests.find((r) => r.id === selectedReqId) || requests[0];
  const activeEndorsement =
    allEndorsements.find((e) => e.id === selectedEndorsementId) ||
    filteredEndorsements[0] ||
    allEndorsements[0];

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReq) return;

    updateRequestStatus(activeReq.id, newStatus, commentText || undefined);
    setSuccessMsg(
      `وضعیت پرونده ${activeReq.trackingCode} با موفقیت به "${newStatus}" تغییر یافت و پیامک به نماینده ارسال شد.`
    );
    setCommentText('');
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleEndorsementDecision = (decision: 'approved' | 'rejected') => {
    if (!activeEndorsement) return;

    reviewEndorsement(
      activeEndorsement.parentRequest.id,
      activeEndorsement.id,
      decision,
      endorsementAdminNotes.trim() ||
        (decision === 'approved'
          ? 'درخواست الحاقیه پس از تطبیق با مدارک و سوابق مسجد تأیید گردید.'
          : 'درخواست الحاقیه به دلیل عدم احراز شرایط قانونی رد شد.'),
      decision === 'approved' ? Number(premiumDiffInput) || 0 : 0
    );

    setSuccessMsg(
      decision === 'approved'
        ? `الحاقیه با موفقیت تایید و صادر شد و پیامک به شماره ${activeEndorsement.parentRequest.mosque.created_phone} ارسال گردید.`
        : `درخواست الحاقیه رد گردید و پیامک به نماینده مسجد ارسال شد.`
    );
    setEndorsementAdminNotes('');
    setPremiumDiffInput(0);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-2xl max-w-5xl w-full p-3 sm:p-6 space-y-3 sm:space-y-5 shadow-2xl border border-slate-300 text-right max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 shrink-0 gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-900 text-amber-300 flex items-center justify-center font-bold shadow-xs shrink-0">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                پنل مدیریت پشتیبانی و ارزیابی بیمه اماکن متبرکه
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                بررسی پرونده‌های بیمه، تایید مدارک و مدیریت جامع درخواست‌های الحاقیه مساجد
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => {
                localStorage.removeItem('mosque_admin_auth');
                onClose();
              }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition"
              title="خروج از حساب ادمین"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">خروج از ادمین</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2 text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl transition ${
              activeTab === 'requests'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>بررسی پرونده‌ها و مدارک ثبت‌شده ({toPersianDigits(requests.length)})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('endorsements')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition relative ${
              activeTab === 'endorsements'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileSignature className="w-4 h-4 text-amber-300" />
            <span>
              بررسی و تأیید الحاقیه‌ها ({toPersianDigits(allEndorsements.length)})
            </span>
            {allEndorsements.some((e) => e.status === 'pending') && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            )}
          </button>
        </div>

        {successMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Tab 1: Requests & Documents Review */}
        {activeTab === 'requests' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto flex-1 pr-1">
            {/* Requests Selector */}
            <div className="space-y-3">
              <span className="font-bold text-xs text-slate-700 block">انتخاب پرونده جهت ارزیابی:</span>
              <div className="space-y-2">
                {requests.map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedReqId(req.id)}
                    className={`w-full text-right p-3 rounded-xl border text-xs transition ${
                      activeReq?.id === req.id
                        ? 'border-emerald-800 bg-emerald-50 text-emerald-950 font-bold shadow-2xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="font-bold truncate">{req.mosque.mosque_name}</div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                      <span className="font-mono">{req.trackingCode}</span>
                      <span className="font-semibold text-emerald-800">{req.status}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Details & Action Panel */}
            {activeReq && (
              <div className="lg:col-span-2 space-y-5">
                {/* Snapshot Info */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between font-bold text-slate-900 border-b border-slate-200 pb-2">
                    <span>{activeReq.mosque.mosque_name}</span>
                    <span className="font-mono text-emerald-800">{activeReq.trackingCode}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-600">
                    <div>
                      متراژ زیربنا:{' '}
                      <b className="text-slate-900 font-mono">
                        {toPersianDigits(activeReq.building.total_bulding_area)} م۲
                      </b>
                    </div>
                    <div>
                      حق بیمه نهایی:{' '}
                      <b className="text-slate-900 font-mono">{formatToman(activeReq.finalTotal)}</b>
                    </div>
                    <div>
                      تلفن نماینده:{' '}
                      <b className="text-slate-900 font-mono">{activeReq.mosque.created_phone}</b>
                    </div>
                    <div>
                      وضعیت فعلی: <b className="text-emerald-800">{activeReq.status}</b>
                    </div>
                  </div>
                </div>

                {/* Documents to verify */}
                <div className="space-y-2 text-xs">
                  <span className="font-bold text-slate-800 block">
                    بررسی و تایید مدارک بارگذاری شده ({toPersianDigits(activeReq.documents.length)} مدرک):
                  </span>

                  <div className="space-y-2">
                    {activeReq.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="truncate">
                          <div className="font-bold text-slate-900 truncate">{doc.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {doc.fileSize} · {doc.uploadedAt}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => verifyDocument(activeReq.id, doc.id, 'verified')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                              doc.status === 'verified'
                                ? 'bg-emerald-800 text-white border-emerald-800'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            تأیید اصالت
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              verifyDocument(activeReq.id, doc.id, 'rejected', 'نقص در مدارک')
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                              doc.status === 'rejected'
                                ? 'bg-rose-700 text-white border-rose-700'
                                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            رد / نقص
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Status Update Form */}
                <form
                  onSubmit={handleUpdate}
                  className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200 space-y-3 text-xs"
                >
                  <div className="font-bold text-emerald-950">
                    تغییر وضعیت گردش کار و صدور دستور پرداخت / تأییدیه
                  </div>

                  <div className="space-y-2">
                    <label className="block font-medium text-slate-700">انتخاب وضعیت جدید:</label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value as RequestStatus)}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white font-medium"
                    >
                      <option value="pending_review">در انتظار بررسی کارشناس</option>
                      <option value="action_required">
                        نیاز به اصلاح مدارک (ارسال اخطار نقص به نماینده)
                      </option>
                      <option value="approved">تأیید شده (صدور پیش‌فاکتور و مجوز پرداخت)</option>
                      <option value="paid">پرداخت شده (ثبت واریز وجه)</option>
                      <option value="issued">بیمه‌نامه فعال (تخصیص کد یکتا و صدور نهایی)</option>
                      <option value="rejected">رد پرونده</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-medium text-slate-700">
                      توضیحات و یادداشت کارشناس (در پیامک و کارتابل ثبت می‌شود):
                    </label>
                    <textarea
                      rows={2}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="مثال: کلیه اسناد ساختمانی و بیمه خادمین تأیید گردید..."
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg transition shadow-xs"
                  >
                    اعمال تغییر وضعیت و ارسال خودکار اعلان پیامکی به مسجد
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Endorsement Requests Review (Django Admin Emulation) */}
        {activeTab === 'endorsements' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto flex-1 pr-1">
            {/* Endorsements List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700">درخواست‌های الحاقیه:</span>
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setEndorsementFilter('all')}
                    className={`px-2 py-0.5 rounded-md ${
                      endorsementFilter === 'all'
                        ? 'bg-emerald-800 text-white'
                        : 'text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    همه
                  </button>
                  <button
                    type="button"
                    onClick={() => setEndorsementFilter('pending')}
                    className={`px-2 py-0.5 rounded-md ${
                      endorsementFilter === 'pending'
                        ? 'bg-amber-500 text-white font-bold'
                        : 'text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    در انتظار
                  </button>
                </div>
              </div>

              {filteredEndorsements.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                  درخواست الحاقیه‌ای در این فیلتر یافت نشد.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredEndorsements.map((end) => (
                    <button
                      key={end.id}
                      type="button"
                      onClick={() => setSelectedEndorsementId(end.id)}
                      className={`w-full text-right p-3 rounded-xl border text-xs transition ${
                        activeEndorsement?.id === end.id
                          ? 'border-emerald-800 bg-emerald-50 text-emerald-950 font-bold shadow-2xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold truncate">
                          {end.parentRequest.mosque.mosque_name}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${
                            end.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : end.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {end.status === 'pending' && 'در انتظار تأیید'}
                          {end.status === 'approved' && 'تأیید شده'}
                          {end.status === 'rejected' && 'رد شده'}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                        {end.requestType === 'area_increase' && 'افزایش/تغییر متراژ زیربنا'}
                        {end.requestType === 'servants_update' && 'تغییر خادمین'}
                        {end.requestType === 'coverage_increase' && 'افزایش پوشش‌ها'}
                        {end.requestType === 'trustees_change' && 'تغییر هیأت امنا'}
                        {end.requestType === 'other' && 'سایر موارد'}
                        {' · '}
                        {end.createdAt}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Endorsement Details & Full Mosque Information */}
            {activeEndorsement ? (
              <div className="lg:col-span-2 space-y-4">
                {/* Full Useful Mosque Information Card (Matches Django Admin mosque_full_info) */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900">
                      <Building className="w-4 h-4 text-emerald-800" />
                      <span>{activeEndorsement.parentRequest.mosque.mosque_name}</span>
                      <span className="text-[11px] font-mono text-slate-500">
                        (کد مسجد: {activeEndorsement.parentRequest.mosque.mosque_id})
                      </span>
                    </div>

                    <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      بیمه‌نامه: {activeEndorsement.parentRequest.policyNumber || activeEndorsement.parentRequest.trackingCode}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-slate-600 text-[11px]">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        نشانی: {activeEndorsement.parentRequest.mosque.city}، {activeEndorsement.parentRequest.mosque.mosque_address}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>تلفن تماس نماینده: <b className="font-mono text-slate-900">{activeEndorsement.parentRequest.mosque.created_phone}</b></span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Building className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        متراژ زیربنای فعلی: <b className="font-mono text-slate-900">{toPersianDigits(activeEndorsement.parentRequest.building.total_bulding_area)} م۲</b>
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        خادمین بیمه‌شده: <b className="font-mono text-slate-900">{toPersianDigits(activeEndorsement.parentRequest.persons.length)} نفر</b>
                      </span>
                    </div>

                    <div className="flex items-center gap-1 col-span-2">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        رئیس هیأت امنا: <b className="text-slate-900">{activeEndorsement.parentRequest.trustees.boss_fullname || 'ثبت شده'}</b>
                        {' '}— دبیر: <b className="text-slate-900">{activeEndorsement.parentRequest.trustees.secretary_fullname || 'ثبت شده'}</b>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Specific Request Details */}
                <div className="p-4 bg-white rounded-xl border border-slate-200 text-xs space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <FileSignature className="w-4 h-4 text-emerald-800" />
                      <span>شرح تغییرات و درخواست الحاقیه متقاضی</span>
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      ثبت: {activeEndorsement.createdAt}
                    </span>
                  </div>

                  <div className="text-slate-700 leading-relaxed bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                    {activeEndorsement.details}
                  </div>

                  {activeEndorsement.attachedDocName && (
                    <div className="text-[11px] text-slate-600 flex items-center gap-1.5 font-mono">
                      <FileText className="w-3.5 h-3.5 text-emerald-800" />
                      <span>مدرک موید پیوست: {activeEndorsement.attachedDocName}</span>
                    </div>
                  )}

                  {activeEndorsement.status === 'approved' && (
                    <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-950 text-xs">
                      <div className="font-bold">الحاقیه رسمی صادر گردیده است:</div>
                      <div>شماره الحاقیه: <b className="font-mono">{activeEndorsement.endorsementNumber}</b></div>
                      <div>مابه‌التفاوت اعمال شده: {formatToman(activeEndorsement.premiumDifference)}</div>
                      <div>توضیحات کارشناس: {activeEndorsement.adminNotes}</div>
                    </div>
                  )}
                </div>

                {/* Supporter / Admin Decision Form */}
                <div className="p-4 bg-amber-50/40 rounded-xl border border-amber-200/80 space-y-3 text-xs">
                  <div className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-700" />
                    <span>بررسی کارشناسی و تصمیم‌گیری پشتیبان:</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        مابه‌التفاوت حق بیمه الحاقیه (تومان):
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="10000"
                        value={premiumDiffInput}
                        onChange={(e) => setPremiumDiffInput(Number(e.target.value))}
                        placeholder="مثال: ۱۵۰۰۰۰ (در صورت عدم افزایش متراژ یا تعهدات، ۰ وارد نمایید)"
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        توضیحات و دستور صدور الحاقیه:
                      </label>
                      <input
                        type="text"
                        value={endorsementAdminNotes}
                        onChange={(e) => setEndorsementAdminNotes(e.target.value)}
                        placeholder="مثال: متراژ و خادم جدید تطبیق داده و الحاقیه صادر شد."
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleEndorsementDecision('approved')}
                      className="flex-1 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl transition shadow-xs flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-amber-300" />
                      <span>تأیید درخواست الحاقیه و صدور رسمی الحاقیه (ارسال پیامک)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEndorsementDecision('rejected')}
                      className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl transition shadow-xs flex items-center justify-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4" />
                      <span>رد درخواست</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="lg:col-span-2 p-12 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                لطفاً یک درخواست الحاقیه را از ستون کناری انتخاب فرمایید.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
