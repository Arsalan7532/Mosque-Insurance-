import React from 'react';
import { usePortal } from '../context/PortalContext';
import {
  LayoutDashboard,
  Calculator,
  Clock,
  ShieldCheck,
  Menu,
  Building,
} from 'lucide-react';
import { DJANGO_PATHS } from '../utils/router';

export const MobileBottomNav: React.FC = () => {
  const {
    activeView,
    setActiveView,
    currentPath,
    navigate,
    toggleMenu,
    isMenuOpen,
    setIsMenuOpen,
    unreadNotificationCount,
    requests,
    selectedMosqueId,
  } = usePortal();

  const mosqueRequest = requests.find((r) => r.mosqueId === selectedMosqueId);
  const isApproved = mosqueRequest?.status === 'approved';

  const navItems = [
    {
      id: 'dashboard',
      label: 'داشبورد',
      icon: LayoutDashboard,
      badge: null,
      onClick: () => {
        setIsMenuOpen(false);
        navigate(DJANGO_PATHS.home);
      },
      isActive: (currentPath === DJANGO_PATHS.home || activeView === 'dashboard') && !isMenuOpen,
    },
    {
      id: 'coverage',
      label: 'محاسبه بیمه',
      icon: Calculator,
      badge: null,
      onClick: () => {
        setIsMenuOpen(false);
        navigate(DJANGO_PATHS.insurance, selectedMosqueId ? { mosque_id: selectedMosqueId } : undefined);
      },
      isActive: (currentPath === DJANGO_PATHS.insurance || activeView === 'coverage' || activeView === 'forms') && !isMenuOpen,
    },
    {
      id: 'tracking',
      label: 'پیگیری پرونده',
      icon: Clock,
      badge: isApproved ? '!' : null,
      onClick: () => {
        setIsMenuOpen(false);
        navigate(DJANGO_PATHS.tracking, selectedMosqueId ? { mosque_id: selectedMosqueId } : undefined);
      },
      isActive: (currentPath.startsWith('/insurance/tracking/') || activeView === 'tracking') && !isMenuOpen,
    },
    {
      id: 'policies',
      label: 'بیمه‌نامه‌ها',
      icon: ShieldCheck,
      badge: null,
      onClick: () => {
        setIsMenuOpen(false);
        navigate(DJANGO_PATHS.myinsurance);
      },
      isActive: (currentPath === DJANGO_PATHS.myinsurance || activeView === 'policies') && !isMenuOpen,
    },
    {
      id: 'menu',
      label: 'فهرست کشویی',
      icon: Menu,
      badge: unreadNotificationCount > 0 ? unreadNotificationCount : null,
      onClick: toggleMenu,
      isActive: isMenuOpen,
    },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 shadow-lg flex items-center justify-around safe-bottom"
      aria-label="ناوبری سریع موبایل"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = item.isActive;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all relative min-w-[56px] focus:outline-none ${
              isActive
                ? 'text-emerald-800 font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="relative">
              <div
                className={`p-1.5 rounded-lg transition-colors ${
                  isActive ? 'bg-emerald-100 text-emerald-800' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>

              {item.badge && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                  {item.badge}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] mt-0.5 tracking-tight ${
                isActive ? 'font-bold text-emerald-900' : 'font-normal'
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
