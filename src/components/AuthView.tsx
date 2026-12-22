import React, { useEffect, useRef, useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Lock,
  User,
  Phone,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  MessageSquareCode,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';

import { apiFetch, setCsrfToken, setAuthToken } from '../utils/api';
import { toPersianDigits } from '../utils/calculator';
import { LoginAnnouncementTicker } from './LoginAnnouncementTicker';
import { LoginBannerSlider } from './LoginBannerSlider';

interface AuthViewProps {
  initialMode?: 'login' | 'signin';
  onSuccess?: () => void;
}

type AuthMode = 'login' | 'signin' | 'otp_login' | 'forgot';

function normalizeDigits(val: string): string {
  return val
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return toPersianDigits(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
}

export const AuthView: React.FC<AuthViewProps> = ({ initialMode = 'login', onSuccess }) => {
  const { setCurrentUser, navigate } = usePortal();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [step, setStep] = useState<'form' | 'otp'>('form');

  // Shared form fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP & password reset fields
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const lastAutoSubmittedRef = useRef<string>('');

  useEffect(() => {
    if (resendSeconds <= 0 && expirySeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds > 0, expirySeconds > 0]);

  const switchMode = (nextMode: AuthMode, syncRoute = true) => {
    setMode(nextMode);
    setStep('form');
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setErrorMsg(null);
    setSuccessMsg(null);
    setResendSeconds(0);
    setExpirySeconds(0);
    lastAutoSubmittedRef.current = '';
    if (syncRoute) {
      if (nextMode === 'signin') navigate('/account/signin/');
      else if (nextMode === 'login') navigate('/account/login/');
    }
  };

  const completeLogin = (data: any, msg: string) => {
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    if (data.token) setAuthToken(data.token);
    setSuccessMsg(msg);
    if (data.user) {
      setCurrentUser(data.user);
      localStorage.setItem('mosque_current_user', JSON.stringify(data.user));
    }
    setTimeout(() => {
      navigate('/');
      if (onSuccess) onSuccess();
    }, 650);
  };

  const requestPasswordLogin = async () => {
    const res = await apiFetch('/account/login/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.trim(),
        password: password.trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || 'نام کاربری یا رمز عبور نامعتبر است');
    }
    completeLogin(data, 'ورود موفقیت‌آمیز بود! خوش آمدید.');
  };

  const requestSignupOtp = async () => {
    const normalizedPhone = normalizeDigits(phone).replace(/\D/g, '');
    if (!fullName.trim()) throw new Error('نام و نام خانوادگی نماینده مسجد الزامی است.');
    if (!username.trim()) throw new Error('نام کاربری الزامی است.');
    if (password.trim().length < 6) throw new Error('رمز عبور باید حداقل ۶ کاراکتر باشد.');
    if (!/^09\d{9}$/.test(normalizedPhone)) {
      throw new Error('شماره تلفن همراه باید ۱۱ رقم و با ۰۹ شروع شود.');
    }

    const res = await apiFetch('/account/signin/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: fullName.trim(),
        username: username.trim(),
        password: password.trim(),
        phone: normalizedPhone,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || 'خطا در ثبت‌نام و ارسال کد تأیید');
    }
    if (data.csrfToken) setCsrfToken(data.csrfToken);

    setPhone(data.phone || normalizedPhone);
    setMaskedPhone(data.maskedPhone || normalizedPhone);
    setOtpCode('');
    setExpirySeconds(Number(data.expiresIn || 120));
    setResendSeconds(Number(data.resendAfter || 60));
    setStep('otp');
    setSuccessMsg(data.message || 'کد تأیید پیامکی به شماره تلفن همراه شما ارسال شد.');
  };

  const verifySignupOtp = async (explicitCode?: string) => {
    const normalizedCode = normalizeDigits(explicitCode ?? otpCode).replace(/\D/g, '');
    if (!normalizedCode) throw new Error('لطفاً کد تأیید پیامک‌شده را وارد کنید.');

    const res = await apiFetch('/account/verify-signup-otp/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: normalizeDigits(phone).replace(/\D/g, ''),
        code: normalizedCode,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || 'کد تأیید وارد شده نامعتبر است.');
    }
    completeLogin(data, data.message || 'ثبت‌نام با موفقیت تکمیل شد! در حال ورود...');
  };

  const requestPurposeOtp = async (purpose: 'login' | 'reset_password') => {
    const normalizedPhone = normalizeDigits(phone).replace(/\D/g, '');
    if (!/^09\d{9}$/.test(normalizedPhone)) {
      throw new Error('شماره تلفن همراه باید ۱۱ رقم و با ۰۹ شروع شود.');
    }

    const res = await apiFetch('/account/otp/send/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: normalizedPhone, purpose }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || 'خطا در ارسال کد تأیید پیامکی');
    }

    setPhone(data.phone || normalizedPhone);
    setMaskedPhone(data.maskedPhone || normalizedPhone);
    setOtpCode('');
    setExpirySeconds(Number(data.expiresIn || 120));
    setResendSeconds(Number(data.resendAfter || 60));
    setStep('otp');
    setSuccessMsg(data.message || 'کد تأیید پیامکی ارسال شد.');
  };

  const verifyOtpLogin = async (explicitCode?: string) => {
    const normalizedCode = normalizeDigits(explicitCode ?? otpCode).replace(/\D/g, '');
    if (!normalizedCode) throw new Error('لطفاً کد تأیید پیامک‌شده را وارد کنید.');

    const res = await apiFetch('/account/otp/login/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: normalizeDigits(phone).replace(/\D/g, ''),
        code: normalizedCode,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || 'کد تأیید وارد شده نامعتبر است.');
    }
    completeLogin(data, data.message || 'ورود با رمز یکبار مصرف با موفقیت انجام شد.');
  };

  const confirmPasswordReset = async (explicitCode?: string) => {
    const normalizedCode = normalizeDigits(explicitCode ?? otpCode).replace(/\D/g, '');
    if (!normalizedCode) throw new Error('لطفاً کد تأیید پیامک‌شده را وارد کنید.');
    if (newPassword.trim().length < 6) {
      throw new Error('رمز عبور جدید باید حداقل ۶ کاراکتر باشد.');
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      throw new Error('رمز عبور جدید و تکرار آن مطابقت ندارند.');
    }

    const res = await apiFetch('/account/password-reset/confirm/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: normalizeDigits(phone).replace(/\D/g, ''),
        code: normalizedCode,
        newPassword: newPassword.trim(),
        confirmPassword: confirmPassword.trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || 'خطا در ثبت رمز عبور جدید.');
    }

    setMode('login');
    setStep('form');
    setPassword('');
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setSuccessMsg(data.message || 'رمز عبور جدید ثبت شد. اکنون می‌توانید با رمز جدید وارد شوید.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        await requestPasswordLogin();
      } else if (mode === 'signin') {
        if (step === 'form') await requestSignupOtp();
        else await verifySignupOtp();
      } else if (mode === 'otp_login') {
        if (step === 'form') await requestPurposeOtp('login');
        else await verifyOtpLogin();
      } else if (mode === 'forgot') {
        if (step === 'form') await requestPurposeOtp('reset_password');
        else await confirmPasswordReset();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'خطا در برقراری ارتباط');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendSeconds > 0 || resending) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    lastAutoSubmittedRef.current = '';
    setResending(true);
    try {
      if (mode === 'signin') await requestSignupOtp();
      else if (mode === 'otp_login') await requestPurposeOtp('login');
      else if (mode === 'forgot') await requestPurposeOtp('reset_password');
    } catch (err: any) {
      setErrorMsg(err.message || 'خطا در ارسال مجدد کد');
    } finally {
      setResending(false);
    }
  };

  // Auto-verify 5-digit OTP immediately once entered
  useEffect(() => {
    if (step !== 'otp' || loading) return;
    const digits = normalizeDigits(otpCode).replace(/\D/g, '');
    if (digits.length !== 5) {
      if (digits.length < 5) {
        lastAutoSubmittedRef.current = '';
      }
      return;
    }

    const attemptKey = `${mode}:${digits}`;
    if (lastAutoSubmittedRef.current === attemptKey) return;

    // On forgot-password, only auto-submit if matching valid passwords were already entered
    if (mode === 'forgot') {
      if (newPassword.trim().length < 6 || newPassword.trim() !== confirmPassword.trim()) {
        return;
      }
    }

    lastAutoSubmittedRef.current = attemptKey;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const run = async () => {
      try {
        if (mode === 'signin') await verifySignupOtp(digits);
        else if (mode === 'otp_login') await verifyOtpLogin(digits);
        else if (mode === 'forgot') await confirmPasswordReset(digits);
      } catch (err: any) {
        setErrorMsg(err.message || 'کد تأیید وارد شده نامعتبر است.');
      } finally {
        setLoading(false);
      }
    };
    void run();
  }, [otpCode, step, mode, loading]);

  const isLoginTabActive = mode === 'login' || mode === 'otp_login' || mode === 'forgot';

  return (
    <div className="w-full flex flex-col items-center justify-start gap-3 sm:gap-4 pt-0 pb-4">
      <LoginAnnouncementTicker />
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Banner with New Golden Mosque Logo (no white background) */}
        <div className="bg-gradient-to-l from-emerald-900 to-emerald-800 p-6 text-white text-center relative">
          <div className="w-20 h-20 flex items-center justify-center mx-auto mb-2">
            <img
              src="/assets/aistudio/logo_gold.png"
              alt="لوگوی سامانه بیمه مساجد"
              className="w-full h-full object-contain drop-shadow-md"
            />
          </div>
          <h1 className="text-xl font-bold tracking-tight">سامانه جامع بیمه مساجد کشور</h1>
          <p className="text-xs text-emerald-100/80 mt-1">
            پرتال صدور، استعلام و پوشش‌های مسئولیت مدنی اماکن متبرکه
          </p>

          <div className="flex bg-emerald-950/40 p-1 rounded-xl mt-5 border border-white/10">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                isLoginTabActive ? 'bg-white text-emerald-950 shadow-xs' : 'text-emerald-100 hover:text-white'
              }`}
            >
              ورود به سامانه
            </button>
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                mode === 'signin' ? 'bg-white text-emerald-950 shadow-xs' : 'text-emerald-100 hover:text-white'
              }`}
            >
              ثبت‌نام نماینده جدید
            </button>
          </div>
        </div>

        {/* Content Form */}
        <div className="p-6 sm:p-8 space-y-5">
          {/* Sub-mode header when in OTP Login or Forgot Password */}
          {(mode === 'otp_login' || mode === 'forgot') && (
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                {mode === 'otp_login' ? (
                  <>
                    <MessageSquareCode className="w-4 h-4 text-emerald-700" />
                    <span>ورود با رمز یکبار مصرف</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4 text-amber-600" />
                    <span>فراموشی و بازیابی رمز عبور</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => switchMode('login', false)}
                className="text-xs text-slate-500 hover:text-emerald-800 flex items-center gap-1 transition"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>بازگشت</span>
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* LOGIN: Username & Password */}
            {mode === 'login' && (
              <>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    نام کاربری <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="نام کاربری خود را وارد کنید"
                      className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                      autoComplete="username"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    رمز عبور <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="رمز عبور حساب کاربری"
                      className="w-full pl-9 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                      autoComplete="current-password"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute left-3 top-3 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* SIGNUP Step 1: All 4 mandatory fields */}
            {mode === 'signin' && step === 'form' && (
              <>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    نام و نام خانوادگی نماینده مسجد <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: حاج محمد رضایی"
                      className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    نام کاربری <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      maxLength={20}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="نام کاربری به انگلیسی (مثال: mosque_admin)"
                      className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                      autoComplete="username"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    رمز عبور <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="حداقل ۶ کاراکتر"
                      className="w-full pl-9 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                      autoComplete="new-password"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute left-3 top-3 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    تلفن همراه <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={11}
                      value={phone}
                      onChange={(e) => setPhone(normalizeDigits(e.target.value).replace(/\D/g, ''))}
                      placeholder="09123456789"
                      className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    پس از تکمیل اطلاعات، کد تأیید پیامکی به این شماره ارسال می‌شود.
                  </p>
                </div>
              </>
            )}

            {/* OTP LOGIN / FORGOT PASSWORD Step 1: Mobile input */}
            {(mode === 'otp_login' || mode === 'forgot') && step === 'form' && (
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  شماره تلفن همراه ثبت‌شده <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={11}
                    value={phone}
                    onChange={(e) => setPhone(normalizeDigits(e.target.value).replace(/\D/g, ''))}
                    placeholder="09123456789"
                    className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  {mode === 'otp_login'
                    ? 'کد یکبار مصرف جهت ورود بدون رمز به شماره همراه شما پیامک می‌شود.'
                    : 'کد تأیید بازیابی رمز عبور به شماره همراه ثبت‌شده در حساب شما ارسال می‌شود.'}
                </p>
              </div>
            )}

            {/* OTP Verification Step (shared across signup, otp_login, forgot) */}
            {step === 'otp' && mode !== 'login' && (
              <div className="space-y-4">
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 flex items-center justify-between gap-2">
                  <span>
                    کد تأیید به شماره <strong className="font-mono direction-ltr inline-block">{maskedPhone || phone}</strong> ارسال شد.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('form');
                      setOtpCode('');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-emerald-800 hover:underline font-bold shrink-0"
                  >
                    ویرایش شماره
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-medium text-slate-700">
                      کد تأیید پیامکی <span className="text-rose-500">*</span>
                    </label>
                    {expirySeconds > 0 && (
                      <span className="text-[11px] text-emerald-700 font-mono font-bold">
                        اعتبار: {formatTimer(expirySeconds)}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(normalizeDigits(e.target.value).replace(/\D/g, ''))}
                      placeholder="•••••"
                      className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-center text-lg tracking-[0.45em] direction-ltr"
                      autoComplete="one-time-code"
                      autoFocus
                    />
                    {loading && (
                      <Loader2 className="w-4 h-4 text-emerald-700 animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 text-center">
                    {mode === 'forgot'
                      ? 'پس از وارد کردن کد ۵ رقمی و رمز جدید، بررسی خودکار انجام می‌شود.'
                      : 'با وارد کردن کد ۵ رقمی، سیستم به‌صورت خودکار آن را بررسی می‌کند.'}
                  </p>
                </div>

                {/* New password fields for Forgot Password */}
                {mode === 'forgot' && (
                  <>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        رمز عبور جدید <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="حداقل ۶ کاراکتر"
                          className="w-full pl-9 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                          autoComplete="new-password"
                        />
                        <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute left-3 top-3 text-slate-400 hover:text-slate-600"
                          aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        تکرار رمز عبور جدید <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="تکرار رمز عبور جدید"
                          className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                          autoComplete="new-password"
                        />
                        <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                      </div>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>کد را دریافت نکردید؟</span>
                  <button
                    type="button"
                    disabled={resendSeconds > 0 || resending}
                    onClick={handleResend}
                    className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-emerald-950 disabled:text-slate-400 disabled:cursor-not-allowed transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    <span>
                      {resendSeconds > 0
                        ? `ارسال مجدد (${formatTimer(resendSeconds)})`
                        : 'ارسال مجدد کد تأیید'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold text-xs transition shadow-md flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
            >
              {loading ? (
                <span>در حال پردازش...</span>
              ) : mode === 'login' ? (
                <>
                  <span>ورود به کارتابل مسجد</span>
                  <ArrowLeft className="w-4 h-4" />
                </>
              ) : mode === 'signin' ? (
                step === 'form' ? (
                  <>
                    <span>ثبت‌نام و ارسال کد تأیید</span>
                    <ArrowLeft className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>تأیید کد و تکمیل ثبت‌نام</span>
                    <CheckCircle2 className="w-4 h-4" />
                  </>
                )
              ) : mode === 'otp_login' ? (
                step === 'form' ? (
                  <>
                    <span>ارسال رمز یکبار مصرف</span>
                    <ArrowLeft className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>تأیید و ورود به سامانه</span>
                    <CheckCircle2 className="w-4 h-4" />
                  </>
                )
              ) : step === 'form' ? (
                <>
                  <span>ارسال کد تأیید بازیابی</span>
                  <ArrowLeft className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>ثبت رمز عبور جدید</span>
                  <CheckCircle2 className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Secondary Login Actions: Forgot Password & OTP Login */}
          {mode === 'login' && (
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => switchMode('otp_login', false)}
                className="flex-1 py-2.5 px-3 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 font-bold flex items-center justify-center gap-1.5 transition"
              >
                <MessageSquareCode className="w-4 h-4 text-emerald-700" />
                <span>ورود با رمز یکبار مصرف</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('forgot', false)}
                className="py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-center gap-1.5 transition"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                <span>فراموشی رمز عبور</span>
              </button>
            </div>
          )}
        </div>
      </div>
      <LoginBannerSlider />
    </div>
  );
};
