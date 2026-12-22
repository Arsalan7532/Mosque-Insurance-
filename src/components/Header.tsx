import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Bell,
  Building2,
  ShieldCheck,
  RotateCcw,
  Plus,
  Menu,
  ChevronDown,
  User,
  LogOut,
  LogIn,
} from 'lucide-react';
import { toPersianDigits } from '../utils/calculator';
import { DJANGO_PATHS } from '../utils/router';

interface HeaderProps {
  onOpenNotifications: () => void;
  onOpenNewMosque: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenNotifications,
  onOpenNewMosque,
}) => {
  const {
    mosques,
    selectedMosqueId,
    setSelectedMosqueId,
    unreadNotificationCount,
    resetDemoData,
    toggleMenu,
    isMenuOpen,
    currentUser,
    logout,
    navigate,
  } = usePortal();

  const [showMosqueMenu, setShowMosqueMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const selectedMosque = mosques.find((m) => m.id === selectedMosqueId) || mosques[0];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-6">
          {/* Zone 1: Menu Drawer Toggle + Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Slide-out Menu Hamburger Button */}
            <button
              type="button"
              onClick={toggleMenu}
              className={`flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl transition-all border focus:outline-none focus:ring-2 focus:ring-emerald-700 ${
                isMenuOpen
                  ? 'bg-emerald-800 text-white border-emerald-900 shadow-xs'
                  : 'text-slate-700 hover:text-emerald-900 bg-slate-100 hover:bg-slate-200/80 border-slate-200'
              }`}
              title="فهرست و منوی کشویی سمت راست"
              aria-label="باز کردن منوی کشویی"
            >
              <Menu className={`w-5 h-5 ${isMenuOpen ? 'text-amber-300' : 'text-emerald-800'}`} />
              <span className="hidden sm:inline text-xs font-bold">فهرست</span>
            </button>

            {/* Brand Logo & Title */}
            <button
              onClick={() => navigate(DJANGO_PATHS.home)}
              className="flex items-center gap-2.5 text-right group focus:outline-none"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-800 flex items-center justify-center p-1.5 shadow-xs border border-emerald-900 shrink-0">
                <img
                  src="/assets/aistudio/logo_gold.png"
                  alt="لوگوی سامانه بیمه مساجد"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col text-right">
                <span className="font-bold text-sm sm:text-base md:text-lg text-slate-900 tracking-tight whitespace-nowrap">
                  سامانه بیمه مساجد
                </span>
                <span className="hidden md:inline text-[11px] text-slate-500 whitespace-nowrap">
                  پرتال جامع صدور و پوشش‌های مسئولیت مدنی
                </span>
              </div>
            </button>
          </div>

          {/* NOTE: Duplicate navigation links previously in desktop header have been completely removed as requested! */}
          {/* All navigation links are exclusively housed in the right slide-out drawer menu (Sidebar). */}

          {/* Zone 2: Actions & User Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Mosque Switcher */}
            {mosques && mosques.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => setShowMosqueMenu(!showMosqueMenu)}
                  className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors border border-slate-200 max-w-[125px] sm:max-w-[200px]"
                  title="تغییر مسجد انتخابی"
                >
                  <span className="text-emerald-900 font-bold truncate">
                    {selectedMosque?.mosque_name || 'مسجدی ثبت نشده'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {showMosqueMenu && (
                  <div className="absolute left-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                    <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                      مساجد ثبت‌شده در کارتابل شما
                    </div>
                    <div className="max-h-60 overflow-y-auto">
                      {mosques.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => {
                            setSelectedMosqueId(m.id);
                            setShowMosqueMenu(false);
                            navigate(DJANGO_PATHS.mainform, { mosque_id: m.id });
                          }}
                          className={`w-full text-right px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-slate-50 transition ${
                            m.id === selectedMosqueId ? 'bg-emerald-50 text-emerald-900 font-bold' : 'text-slate-700'
                          }`}
                        >
                          <span className="truncate">{m.mosque_name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            کد: {toPersianDigits(m.mosque_id)}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="p-2 border-t border-slate-100 mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowMosqueMenu(false);
                          onOpenNewMosque();
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5 text-amber-300" />
                        <span>ثبت و ایجاد مسجد جدید</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Notifications Bell */}
            <button
              onClick={onOpenNotifications}
              className="relative p-2 text-slate-600 hover:text-emerald-800 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none"
              title="اعلان‌ها و پیامک‌ها"
              aria-label="اعلان‌ها"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                  {toPersianDigits(unreadNotificationCount)}
                </span>
              )}
            </button>

            {/* User Account / Profile Menu */}
            {currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 transition-colors"
                  title="حساب کاربری"
                >
                  <div className="w-5 h-5 rounded-full bg-emerald-800 text-white flex items-center justify-center text-[10px] font-bold">
                    {currentUser.username.slice(0, 1).toUpperCase()}
                  </div>
                  <span className="hidden md:inline font-bold text-slate-700 truncate max-w-[100px]">
                    {currentUser.username}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showUserMenu && (
                  <div className="absolute left-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 text-right">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {currentUser.fullName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">
                        {currentUser.username}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        logout();
                      }}
                      className="w-full text-right px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>خروج از حساب</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => navigate(DJANGO_PATHS.login)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <LogIn className="w-4 h-4 text-amber-300" />
                <span>ورود / ثبت‌نام</span>
              </button>
            )}

            {/* Reset Demo Data */}
            <button
              onClick={resetDemoData}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              title="بازنشانی به داده‌های اولیه دمو"
              aria-label="بازنشانی"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
