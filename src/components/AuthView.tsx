import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Building2,
  Lock,
  User,
  Mail,
  Phone,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface AuthViewProps {
  initialMode?: 'login' | 'signin';
  onSuccess?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ initialMode = 'login', onSuccess }) => {
  const { setCurrentUser, navigate } = usePortal();

  const [mode, setMode] = useState<'login' | 'signin'>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'signin') {
        const res = await fetch('/account/signin/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim(),
            password: password.trim(),
            email: email.trim(),
            phone: phone.trim(),
            fullName: fullName.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'خطا در ثبت‌نام');
        }

        setSuccessMsg('ثبت‌نام با موفقیت انجام شد! در حال ورود به پرتال...');
        if (data.user) {
          setCurrentUser(data.user);
          localStorage.setItem('mosque_current_user', JSON.stringify(data.user));
        }

        setTimeout(() => {
          navigate('/');
          if (onSuccess) onSuccess();
        }, 1000);
      } else {
        const res = await fetch('/account/login/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim(),
            password: password.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'نام کاربری یا رمز عبور نامعتبر است');
        }

        setSuccessMsg('ورود موفقیت‌آمیز بود! خوش آمدید.');
        if (data.user) {
          setCurrentUser(data.user);
          localStorage.setItem('mosque_current_user', JSON.stringify(data.user));
          if (data.user.role === 'auditor') {
            localStorage.setItem('mosque_admin_auth', 'true');
          }
        }

        setTimeout(() => {
          navigate('/');
          if (onSuccess) onSuccess();
        }, 800);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'خطا در برقراری ارتباط');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (uname: string, pass: string) => {
    setUsername(uname);
    setPassword(pass);
    setMode('login');
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Banner */}
        <div className="bg-gradient-to-l from-emerald-900 to-emerald-800 p-6 text-white text-center relative">
          <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-amber-300 mx-auto mb-3 shadow-inner">
            <Building2 className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">سامانه جامع بیمه مساجد کشور</h1>
          <p className="text-xs text-emerald-100/80 mt-1">
            پرتال صدور، استعلام و پوشش‌های مسئولیت مدنی اماکن متبرکه
          </p>

          <div className="flex bg-emerald-950/40 p-1 rounded-xl mt-5 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setSuccessMsg(null);
                navigate('/account/login/');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                mode === 'login' ? 'bg-white text-emerald-950 shadow-xs' : 'text-emerald-100 hover:text-white'
              }`}
            >
              ورود به سامانه
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
                setSuccessMsg(null);
                navigate('/account/signin/');
              }}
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
            {mode === 'signin' && (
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
                    placeholder="مثال: حاج محمد رضایی (رئیس هیات امنا)"
                    className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>
              </div>
            )}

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
                  placeholder="نام کاربری به انگلیسی (مثال: mosque_admin)"
                  className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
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
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="رمز عبور حساب کاربری"
                  className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              </div>
            </div>

            {mode === 'signin' && (
              <>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    آدرس ایمیل
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    شماره تلفن همراه (جهت پیامک و OTP در آینده) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="۰۹۱۲..."
                      className="w-full pl-3 pr-9 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none font-mono text-left direction-ltr"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>در نسخه‌های آتی ورود و تأیید هویت از طریق کد یکبار مصرف پیامکی (OTP) فعال خواهد شد.</span>
                  </div>
                </div>
              </>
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
              ) : (
                <>
                  <span>ثبت نام و ایجاد کارتابل مستقل</span>
                  <ArrowLeft className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="pt-4 border-t border-slate-100">
            <div className="text-[11px] text-slate-400 font-semibold mb-2">
              ورود سریع کاربران نمونه سامانه:
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin('admin', 'admin1234')}
                className="p-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-right transition"
              >
                <div className="font-bold text-[11px] text-emerald-950 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-800" />
                  <span>ادمین اوقاف</span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono">admin / admin1234</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('ali', 'admin1234')}
                className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-right transition"
              >
                <div className="font-bold text-[11px] text-slate-800 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-slate-600" />
                  <span>کاربر مسجد علی</span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono">ali / admin1234</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
