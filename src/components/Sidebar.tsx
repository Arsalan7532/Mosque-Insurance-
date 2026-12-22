import React, { useState, useEffect } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  LayoutDashboard,
  Building,
  Users,
  Home,
  UserCheck,
  Calculator,
  Clock,
  ShieldCheck,
  CheckCircle2,
  X,
  Plus,
  Phone,
  Building2,
  ChevronLeft,
  ChevronDown,
  FileQuestion,
} from 'lucide-react';
import { toPersianDigits } from '../utils/calculator';
import { DJANGO_PATHS } from '../utils/router';

interface SidebarProps {
  onOpenNewMosque?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenNewMosque }) => {
  const {
    currentPath,
    selectedMosqueId,
    currentMosque,
    hasActivePolicy,
    getActivePolicy,
    requests,
    isMenuOpen,
    setIsMenuOpen,
    navigate,
    setActiveFormStep,
    activeFormStep,
  } = usePortal();

  // Mosque sub-menu accordion state: closed by default per user request
  const [isMosqueMenuOpen, setIsMosqueMenuOpen] = useState<boolean>(false);

  const isCurrentMosqueActive = hasActivePolicy(selectedMosqueId);
  const activePolicy = getActivePolicy(selectedMosqueId);
  const mosqueRequest = requests.find((r) => r.mosqueId === selectedMosqueId);

  // Check if current route is one of the mosque form steps
  const isMosqueFormActive =
    currentPath === DJANGO_PATHS.mainform ||
    currentPath === DJANGO_PATHS.personform ||
    currentPath === DJANGO_PATHS.buildform ||
    currentPath === DJANGO_PATHS.boardform ||
    currentPath === DJANGO_PATHS.questionform;

  // Close drawer on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMenuOpen) {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen, setIsMenuOpen]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMenuOpen]);

  const mosqueSubItems = [
    {
      id: 'mainform',
      label: 'مشخصات عمومی مسجد',
      desc: 'نام، ظرفیت و آدرس ثبتی',
      path: DJANGO_PATHS.mainform,
      step: 1,
      icon: Building,
    },
    {
      id: 'personform',
      label: 'خادمین و خدمتگزاران',
      desc: 'اسامی، کد ملی و احکام خادمین',
      path: DJANGO_PATHS.personform,
      step: 2,
      icon: Users,
    },
    {
      id: 'buildform',
      label: 'اطلاعات ساختمان و سازه',
      desc: 'متراژ عرصه و اعیان، نوع سازه و قدمت',
      path: DJANGO_PATHS.buildform,
      step: 3,
      icon: Home,
    },
    {
      id: 'boardform',
      label: 'اعضای هیأت امنا',
      desc: 'مشخصات رئیس و دبیر هیأت امنا',
      path: DJANGO_PATHS.boardform,
      step: 4,
      icon: UserCheck,
    },
    {
      id: 'questions',
      label: 'پرسشنامه ایمنی و کاربری',
      desc: 'وضعیت تجهیزات ایمنی و سیستم گرمایش',
      path: DJANGO_PATHS.questionform,
      step: 5,
      icon: FileQuestion,
    },
  ];

  const handleNavigate = (path: string, step?: number) => {
    if (step) {
      setActiveFormStep(step);
    }
    navigate(path, selectedMosqueId ? { mosque_id: selectedMosqueId } : undefined);
    setIsMenuOpen(false);
  };

  return (
    <>
      {/* 1. Backdrop Overlay */}
      <div
        className={`fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[998] transition-opacity duration-300 ease-in-out ${
          isMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsMenuOpen(false)}
        aria-hidden={!isMenuOpen}
      />

      {/* 2. Slide-out Drawer Panel (Right Side) */}
      <aside
        id="slideout-navigation-drawer"
        className={`fixed top-0 right-0 h-full h-[100dvh] z-[999] w-[85vw] max-w-sm sm:w-80 bg-white text-slate-800 shadow-2xl flex flex-col justify-between transform transition-transform duration-300 ease-in-out border-l border-slate-200 overscroll-contain ${
          isMenuOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
        role="dialog"
        aria-label="منوی کشویی خدمات بیمه مساجد"
        aria-modal="true"
      >
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-gradient-to-l from-emerald-900 to-emerald-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/logo_gold.png"
                alt="لوگوی سامانه بیمه مساجد"
                className="w-full h-full object-contain drop-shadow-sm"
              />
            </div>
            <div>
              <div className="font-bold text-base leading-tight text-white flex items-center gap-1.5">
                <span>فهرست و منوی سامانه</span>
              </div>
              <div className="text-xs text-emerald-100/80">پرتال جامع خدمات بیمه‌ای مساجد</div>
            </div>
          </div>

          {/* Close Button */}
          <button
            type="button"
            onClick={() => setIsMenuOpen(false)}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-amber-300"
            title="بستن منو (Esc)"
            aria-label="بستن منو"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 sm:px-4 py-3 sm:py-4 space-y-3 sm:space-y-4 touch-pan-y">
          {/* Active Mosque Status Card */}
          {currentMosque ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>مسجد فعال:</span>
                <span className="font-mono text-emerald-900 font-bold bg-emerald-100/70 px-2 py-0.5 rounded text-[11px]">
                  کد: {toPersianDigits(currentMosque.mosque_id || '')}
                </span>
              </div>
              <div className="font-bold text-slate-900 text-sm truncate">
                {currentMosque.mosque_name}
              </div>

              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-slate-500 shrink-0">وضعیت پوشش:</span>
                {activePolicy?.status === 'issued' ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 text-left">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      از {activePolicy.policyStartDate || activePolicy.policyIssueDate || '—'} تا{' '}
                      {activePolicy.policyExpiryDate || '—'}
                    </span>
                  </span>
                ) : isCurrentMosqueActive ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700">
                    <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>پرداخت شده · در صف صدور</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-700 font-medium">در جریان بررسی / فاقد بیمه</span>
                )}
              </div>

              {onOpenNewMosque && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenNewMosque();
                  }}
                  className="w-full mt-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs font-bold transition shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-700" />
                  <span>ثبت و اضافه کردن مسجد جدید</span>
                </button>
              )}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="font-bold text-slate-700 text-sm">مسجدی ثبت نشده</div>
              <p className="text-[11px] text-slate-500">
                برای محاسبه حق بیمه و ثبت پرونده، ابتدا مشخصات مسجد را وارد نمایید.
              </p>
              {onOpenNewMosque && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenNewMosque();
                  }}
                  className="w-full mt-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-300" />
                  <span>ثبت مسجد جدید</span>
                </button>
              )}
            </div>
          )}

          {/* Navigation Links */}
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-400 px-2 mb-1">
              بخش‌های اصلی پرتال
            </div>

            <nav className="space-y-1.5">
              {/* 1. Dashboard */}
              <button
                type="button"
                onClick={() => handleNavigate(DJANGO_PATHS.home)}
                className={`w-full text-right flex items-center justify-between p-3 rounded-xl text-sm font-medium transition-all group ${
                  currentPath === DJANGO_PATHS.home
                    ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/10'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      currentPath === DJANGO_PATHS.home
                        ? 'bg-white/15 text-amber-300'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-emerald-800'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="font-bold text-sm leading-tight truncate">داشبورد کاربری</div>
                    <div
                      className={`text-[11px] truncate mt-0.5 ${
                        currentPath === DJANGO_PATHS.home ? 'text-emerald-100/80' : 'text-slate-400'
                      }`}
                    >
                      صفحه اصلی و خلاصه وضعیت
                    </div>
                  </div>
                </div>
                <ChevronLeft
                  className={`w-4 h-4 transition-transform group-hover:-translate-x-0.5 ${
                    currentPath === DJANGO_PATHS.home ? 'text-amber-300' : 'text-slate-300'
                  }`}
                />
              </button>

              {/* 2. Mosque Information Accordion (Collapsible, closed by default) */}
              <div className="rounded-xl border border-slate-200/80 overflow-hidden bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => setIsMosqueMenuOpen((prev) => !prev)}
                  className={`w-full text-right flex items-center justify-between p-3 text-sm font-medium transition-colors ${
                    isMosqueFormActive ? 'bg-emerald-50/70 text-emerald-950 font-bold' : 'text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isMosqueFormActive ? 'bg-emerald-800 text-amber-300' : 'bg-slate-100 text-emerald-800'
                      }`}
                    >
                      <Building className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="font-bold text-sm leading-tight truncate">اطلاعات مسجد</div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        مشخصات عمومی، خادمین، ساختمان، هیأت امنا
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 mr-1 text-slate-400">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-600">
                      ۵ بخش
                    </span>
                    {isMosqueMenuOpen ? (
                      <ChevronDown className="w-4 h-4 text-emerald-800 transition-transform" />
                    ) : (
                      <ChevronLeft className="w-4 h-4 text-slate-400 transition-transform" />
                    )}
                  </div>
                </button>

                {/* Collapsible Submenu: Closed by default */}
                {isMosqueMenuOpen && (
                  <div className="p-2 space-y-1 bg-white border-t border-slate-200/70">
                    {mosqueSubItems.map((sub) => {
                      const SubIcon = sub.icon;
                      const isSubActive = currentPath === sub.path || (isMosqueFormActive && activeFormStep === sub.step);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleNavigate(sub.path, sub.step)}
                          className={`w-full text-right flex items-center justify-between py-2 px-2.5 rounded-lg text-xs transition ${
                            isSubActive
                              ? 'bg-emerald-800 text-white font-bold'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isSubActive ? 'text-amber-300' : 'text-slate-500'}`} />
                            <div className="truncate">
                              <span className="truncate">{sub.label}</span>
                            </div>
                          </div>
                          <ChevronLeft className={`w-3.5 h-3.5 shrink-0 ${isSubActive ? 'text-amber-300' : 'text-slate-300'}`} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Insurance Coverage & Calculation */}
              <button
                type="button"
                onClick={() => handleNavigate(DJANGO_PATHS.insurance)}
                className={`w-full text-right flex items-center justify-between p-3 rounded-xl text-sm font-medium transition-all group ${
                  currentPath === DJANGO_PATHS.insurance
                    ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/10'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      currentPath === DJANGO_PATHS.insurance
                        ? 'bg-white/15 text-amber-300'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-emerald-800'
                    }`}
                  >
                    <Calculator className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="font-bold text-sm leading-tight truncate">صدور بیمه نامه</div>
                    <div
                      className={`text-[11px] truncate mt-0.5 ${
                        currentPath === DJANGO_PATHS.insurance ? 'text-emerald-100/80' : 'text-slate-400'
                      }`}
                    >
                      پوشش‌های مسئولیت مدنی و حوادث
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 mr-1">
                  {isCurrentMosqueActive && (
                    <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-medium border border-amber-200">
                      قفل فعال
                    </span>
                  )}
                  <ChevronLeft
                    className={`w-4 h-4 transition-transform group-hover:-translate-x-0.5 ${
                      currentPath === DJANGO_PATHS.insurance ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  />
                </div>
              </button>

              {/* 4. Active Policies & Certificates */}
              <button
                type="button"
                onClick={() => handleNavigate(DJANGO_PATHS.myinsurance)}
                className={`w-full text-right flex items-center justify-between p-3 rounded-xl text-sm font-medium transition-all group ${
                  currentPath === DJANGO_PATHS.myinsurance
                    ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/10'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      currentPath === DJANGO_PATHS.myinsurance
                        ? 'bg-white/15 text-amber-300'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-emerald-800'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="font-bold text-sm leading-tight truncate">بیمه های من</div>
                    <div
                      className={`text-[11px] truncate mt-0.5 ${
                        currentPath === DJANGO_PATHS.myinsurance ? 'text-emerald-100/80' : 'text-slate-400'
                      }`}
                    >
                      کارتابل بیمه‌های فعال و گواهی رسمی
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 mr-1">
                  {isCurrentMosqueActive && (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      معتبر
                    </span>
                  )}
                  <ChevronLeft
                    className={`w-4 h-4 transition-transform group-hover:-translate-x-0.5 ${
                      currentPath === DJANGO_PATHS.myinsurance ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  />
                </div>
              </button>

              {/* 5. Tracking Status */}
              <button
                type="button"
                onClick={() => handleNavigate(DJANGO_PATHS.tracking)}
                className={`w-full text-right flex items-center justify-between p-3 rounded-xl text-sm font-medium transition-all group ${
                  currentPath.startsWith('/insurance/tracking/')
                    ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/10'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      currentPath.startsWith('/insurance/tracking/')
                        ? 'bg-white/15 text-amber-300'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-emerald-800'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="font-bold text-sm leading-tight truncate">پیگیری وضعیت پرونده</div>
                    <div
                      className={`text-[11px] truncate mt-0.5 ${
                        currentPath.startsWith('/insurance/tracking/') ? 'text-emerald-100/80' : 'text-slate-400'
                      }`}
                    >
                      رهگیری گردش کار و استعلام آنلاین
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 mr-1">
                  {mosqueRequest?.status === 'approved' && (
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold border border-emerald-200">
                      آماده پرداخت
                    </span>
                  )}
                  <ChevronLeft
                    className={`w-4 h-4 transition-transform group-hover:-translate-x-0.5 ${
                      currentPath.startsWith('/insurance/tracking/') ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  />
                </div>
              </button>
            </nav>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="p-3.5 sm:p-4 border-t border-slate-200 bg-slate-50 space-y-2.5 sm:space-y-3 pb-8 sm:pb-4 shrink-0">
          <div className="flex items-center justify-between text-xs text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-700" />
              <span className="font-medium">پشتیبانی:</span>
            </div>
            <a
              href="tel:05137289000"
              dir="ltr"
              className="font-mono font-bold text-emerald-800 hover:underline"
            >
              051-37289000
            </a>
          </div>

          <div className="text-center">
            <div className="text-[11px] font-bold text-slate-700">سامانه جامع بیمه مساجد و اماکن متبرکه</div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              تحت نظارت ستاد رسیدگی به امور مساجد و بیمه مرکزی
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
