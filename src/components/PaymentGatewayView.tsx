import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  CreditCard,
  ShieldCheck,
  Building,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { formatToman, toPersianDigits } from '../utils/calculator';

interface PaymentGatewayViewProps {
  onPaymentSuccess: (requestId: string) => void;
}

export const PaymentGatewayView: React.FC<PaymentGatewayViewProps> = ({ onPaymentSuccess }) => {
  const {
    mosques,
    currentMosque,
    selectedMosqueId,
    buildings,
    coverages,
    requests,
    processPayment,
    hasActivePolicy,
    getActivePolicy,
    navigate,
  } = usePortal();

  // Django payment prerequisites check:
  // 1. Check if mosque exists
  if (!mosques || mosques.length === 0) {
    return (
      <div className="max-w-xl mx-auto p-6 bg-white rounded-2xl border border-slate-200 text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-800">ابتدا اطلاعات مسجد را وارد نمایید</h2>
        <button
          onClick={() => navigate('/account/mainform/')}
          className="px-4 py-2 bg-emerald-800 text-white rounded-xl text-xs font-bold"
        >
          رفتن به ثبت اطلاعات مسجد
        </button>
      </div>
    );
  }

  // 2. Check building info
  const building = buildings[selectedMosqueId];
  if (!building || !building.total_bulding_area) {
    return (
      <div className="max-w-xl mx-auto p-6 bg-white rounded-2xl border border-slate-200 text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-800">اطلاعات ساختمان (زیربنا) تکمیل نشده و امکان محاسبه وجود ندارد</h2>
        <button
          onClick={() => navigate('/account/buildform/', { mosque_id: selectedMosqueId })}
          className="px-4 py-2 bg-emerald-800 text-white rounded-xl text-xs font-bold"
        >
          تکمیل مشخصات زیربنا و ساختمان
        </button>
      </div>
    );
  }

  // 3. Check coverage info
  const coverage = coverages[selectedMosqueId];
  if (!coverage) {
    return (
      <div className="max-w-xl mx-auto p-6 bg-white rounded-2xl border border-slate-200 text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-800">ابتدا پوشش های خود را برای این مسجد انتخاب کنید</h2>
        <button
          onClick={() => navigate('/insurance/', { mosque_id: selectedMosqueId })}
          className="px-4 py-2 bg-emerald-800 text-white rounded-xl text-xs font-bold"
        >
          انتخاب پوشش‌های بیمه
        </button>
      </div>
    );
  }

  const mosqueRequest = requests.find((r) => r.mosqueId === selectedMosqueId) || requests[0];
  const paidOrIssuedPolicy = getActivePolicy(selectedMosqueId);
  const isAlreadyPaid =
    hasActivePolicy(selectedMosqueId) ||
    Boolean(
      mosqueRequest &&
        (mosqueRequest.status === 'paid' ||
          mosqueRequest.status === 'issuing' ||
          mosqueRequest.status === 'payment_completed' ||
          mosqueRequest.status === 'issued' ||
          Boolean(mosqueRequest.payment))
    );

  const [cardNumber, setCardNumber] = useState('6037-9918-4521-8934');
  const [cvv2, setCvv2] = useState('482');
  const [expMonth, setExpMonth] = useState('08');
  const [expYear, setExpYear] = useState('06');
  const [pin2, setPin2] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(120);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentDone, setPaymentDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (isAlreadyPaid && !paymentDone) {
    const targetPolicy = paidOrIssuedPolicy || mosqueRequest;
    const isIssued = targetPolicy?.status === 'issued';
    return (
      <div className="max-w-2xl mx-auto p-6 sm:p-8 bg-white rounded-2xl border border-emerald-200 text-center space-y-5 shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isIssued
              ? 'بیمه‌نامه این مسجد صادر و فعال است'
              : 'حق بیمه این مسجد پرداخت شده و پرونده در صف صدور است'}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed max-w-lg mx-auto">
            امکان پرداخت مجدد یا افزودن پوشش جدید برای این بیمه‌نامه وجود ندارد. در صورت نیاز به هرگونه تغییر، می‌توانید از بخش الحاقیه اقدام فرمایید.
          </p>
          {targetPolicy?.trackingCode && (
            <div className="inline-block text-xs font-mono font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
              کد رهگیری پرونده: {toPersianDigits(targetPolicy.trackingCode)}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate('/insurance/myinsurance/')}
            className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition"
          >
            رفتن به بیمه های من و درخواست الحاقیه
          </button>
          <button
            type="button"
            onClick={() => navigate('/insurance/tracking/', { mosque_id: selectedMosqueId })}
            className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition"
          >
            پیگیری وضعیت پرونده
          </button>
        </div>
      </div>
    );
  }

  const finalAmount = mosqueRequest?.finalTotal || 5795000;

  const handleSendOtp = () => {
    setOtpSent(true);
    setOtpTimer(120);
    // Auto-fill dummy dynamic password for ease of test
    setTimeout(() => {
      setPin2('849201');
    }, 1000);
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mosqueRequest) {
      setErrorMsg('پرونده‌ای جهت پرداخت یافت نشد.');
      return;
    }

    if (!pin2.trim()) {
      setErrorMsg('لطفاً رمز پویا (رمز دوم) را وارد فرمایید.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    setTimeout(async () => {
      setIsProcessing(false);
      const ok = await processPayment(mosqueRequest.id, {
        cardMask: cardNumber.slice(0, 4) + '-****-****-' + cardNumber.slice(-4),
        bankName: 'بانک ملی ایران (شاپرک)',
      });

      if (ok) {
        setPaymentDone(true);
        setTimeout(() => {
          onPaymentSuccess(mosqueRequest.id);
        }, 1500);
      }
    }, 1500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-800" />
              <span>درگاه یکپارچه پرداخت الکترونیک شاپرک</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              اتصال امن بانکی جهت تسویه حق بیمه و صدور آنی بیمه‌نامه رسمی
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-700" />
            <span className="text-xs font-semibold text-emerald-800">
              ارتباط رمزنگاری‌شده بانکی SSL
            </span>
          </div>
        </div>
      </div>

      {paymentDone ? (
        <div className="bg-white p-8 rounded-2xl border border-emerald-300 text-center space-y-4 shadow-sm animate-fade-in">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            تراکنش با موفقیت انجام شد
          </h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            مبلغ حق بیمه واریز گردید و شماره سریال بیمه‌نامه رسمی به پرونده شما اختصاص یافت. در حال انتقال به کارتابل بیمه‌نامه‌های فعال...
          </p>
          <div className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-200 inline-block">
            کد رهگیری بانکی: SHAP-{toPersianDigits(Date.now().toString().slice(-7))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Bank Form */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="font-bold text-sm text-slate-900">
                مشخصات کارت بانکی عضو شتاب
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                پذیرنده: مرکز صدور بیمه اماکن متبرکه
              </span>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handlePay} className="space-y-4 text-xs">
              {/* Card Number */}
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  شماره کارت ۱۶ رقمی
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    maxLength={19}
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full pl-3 pr-10 py-2.5 border border-slate-300 rounded-xl font-mono text-sm tracking-wider text-left focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                    placeholder="xxxx-xxxx-xxxx-xxxx"
                  />
                  <CreditCard className="w-5 h-5 text-slate-400 absolute right-3 top-2.5" />
                </div>
              </div>

              {/* CVV2 and Expiration */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    کد CVV2 (۳ یا ۴ رقم)
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={4}
                    value={cvv2}
                    onChange={(e) => setCvv2(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-left focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                    placeholder="***"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    تاریخ انقضای کارت (ماه / سال)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={2}
                      value={expMonth}
                      onChange={(e) => setExpMonth(e.target.value)}
                      placeholder="ماه"
                      className="w-1/2 px-2 py-2 border border-slate-300 rounded-xl font-mono text-center"
                    />
                    <span className="text-slate-400">/</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={expYear}
                      onChange={(e) => setExpYear(e.target.value)}
                      placeholder="سال"
                      className="w-1/2 px-2 py-2 border border-slate-300 rounded-xl font-mono text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Password (رمز دوم پویا) */}
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  رمز پویا (رمز دوم یکبار مصرف)
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    required
                    value={pin2}
                    onChange={(e) => setPin2(e.target.value)}
                    placeholder="کد پیامک شده به گوشی"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-xl font-mono text-left focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-medium text-xs whitespace-nowrap transition border border-slate-300"
                  >
                    {otpSent ? 'ارسال مجدد پیامک رمز' : 'دریافت رمز پویا'}
                  </button>
                </div>
                {otpSent && (
                  <div className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>رمز پیامک شد (کد تستی 849201 درج گردید)</span>
                  </div>
                )}
              </div>

              {/* Security Banner */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-800 shrink-0" />
                <span>
                  این تراکنش تحت شبکه الکترونیکی پرداخت کارت (شاپرک) بیمه مرکزی انجام می‌گیرد.
                </span>
              </div>

              {/* Pay Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-bold transition shadow-xs disabled:opacity-50"
                >
                  {isProcessing ? (
                    <span>در حال اتصال به بانک و ثبت...</span>
                  ) : (
                    <span>
                      پرداخت و صدور قطعی بیمه‌نامه ({formatToman(finalAmount)})
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Invoice Details */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
              خلاصه صورتحساب بیمه‌نامه
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>نام مسجد:</span>
                <span className="font-semibold text-slate-900 truncate">
                  {mosqueRequest?.mosque?.mosque_name || currentMosque?.mosque_name}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-600">
                <span>کد رهگیری پرونده:</span>
                <span className="font-mono font-medium text-slate-900">
                  {mosqueRequest?.trackingCode}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-600">
                <span>حق بیمه پایه ساختمان:</span>
                <span className="font-mono">{formatToman(mosqueRequest?.basePrice || 1500000)}</span>
              </div>

              <div className="flex items-center justify-between text-slate-600">
                <span>مجموع پوشش‌های مسئولیت:</span>
                <span className="font-mono">{formatToman(mosqueRequest?.coverageTotal || 4295000)}</span>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-emerald-900">
                <span>مبلغ کل پرداخت:</span>
                <span className="font-mono text-base">{formatToman(finalAmount)}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate('/insurance/tracking/', { mosque_id: selectedMosqueId })}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
              >
                ← بازگشت به پیگیری درخواست
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
