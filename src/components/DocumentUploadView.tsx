import React from 'react';
import { usePortal } from '../context/PortalContext';
import {
  UploadCloud,
  CheckCircle2,
  ShieldCheck,
  ArrowLeft,
  LayoutDashboard,
  Calculator,
} from 'lucide-react';
import { DJANGO_PATHS } from '../utils/router';

export const DocumentUploadView: React.FC = () => {
  const { currentMosque, selectedMosqueId, requests, navigate } = usePortal();
  const mosqueRequest = requests.find((r) => r.mosqueId === selectedMosqueId);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 text-right space-y-2 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-emerald-800" />
              <span>مدارک و اسناد ضمیمه</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {currentMosque?.mosque_name ? `پرونده مسجد «${currentMosque.mosque_name}»` : 'مسجدی ثبت نشده'}
            </p>
          </div>

          {mosqueRequest && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">کد رهگیری:</span>
              <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                {mosqueRequest.trackingCode}
              </span>
            </div>
          )}
        </div>

        {/* Notice of Disabled Status */}
        <div className="mt-4 p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-slate-900">
              نیازی به بارگذاری مدارک ضمیمه نیست
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              با توجه به استعلام سیستمی اطلاعات از سامانه جامع اوقاف و امور خیریه، در این مرحله نیازی به اسکن و ارسال وقف‌نامه یا کارت‌های ملی نمی‌باشد. پرونده شما مستقیماً ارزیابی و محاسبه می‌گردد.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => navigate(DJANGO_PATHS.insurance, selectedMosqueId ? { mosque_id: selectedMosqueId } : undefined)}
              className="w-full sm:w-auto px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs"
            >
              <Calculator className="w-4 h-4" />
              <span>مشاهده و محاسبه حق بیمه</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => navigate(DJANGO_PATHS.home)}
              className="w-full sm:w-auto px-5 py-2.5 border border-slate-300 hover:bg-white text-slate-700 rounded-xl text-xs font-medium transition flex items-center justify-center gap-2"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>بازگشت به داشبورد</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
