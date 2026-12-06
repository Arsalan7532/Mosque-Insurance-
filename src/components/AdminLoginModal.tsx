import React, { useState } from 'react';
import { ShieldCheck, Lock, User, AlertCircle, X, CheckCircle2, KeyRound } from 'lucide-react';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    setTimeout(() => {
      // Validate credentials requested by user: admin / admin1234
      if (username.trim() === 'admin' && password === 'admin1234') {
        localStorage.setItem('mosque_admin_auth', 'true');
        setIsLoading(false);
        onSuccess();
      } else {
        setIsLoading(false);
        setError('نام کاربری یا کلمه عبور وارد شده نادرست است.');
      }
    }, 300);
  };

  const handleFillCredentials = () => {
    setUsername('admin');
    setPassword('admin1234');
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-300 text-right animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-900 text-amber-300 flex items-center justify-center font-bold shadow-xs">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900">
                ورود به پنل کارشناسی و ارزیابی (ادمین)
              </h2>
              <p className="text-[11px] text-slate-500">
                بررسی پرونده‌ها، تایید مدارک و صدور الحاقیه‌های مساجد
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Credentials Notice */}
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-amber-950">
              <KeyRound className="w-3.5 h-3.5 text-amber-700" />
              <span>اطلاعات دسترسی کارشناس:</span>
            </div>
            <div className="text-[11px] font-mono text-slate-700">
              نام کاربری: <b className="text-emerald-900">admin</b> | کلمه عبور: <b className="text-emerald-900">admin1234</b>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFillCredentials}
            className="px-2.5 py-1 bg-amber-200 hover:bg-amber-300 text-amber-900 text-[11px] font-bold rounded-lg transition shrink-0"
          >
            تکمیل خودکار
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              نام کاربری (Username):
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full p-2.5 pl-9 border border-slate-300 rounded-xl font-mono text-left focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              />
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              کلمه عبور (Password):
            </label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-2.5 pl-9 border border-slate-300 rounded-xl font-mono text-left focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs hover:bg-slate-50 transition"
            >
              انصراف
            </button>

            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-50"
            >
              {isLoading ? 'در حال ورود...' : 'ورود به پنل ارزیاب'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
