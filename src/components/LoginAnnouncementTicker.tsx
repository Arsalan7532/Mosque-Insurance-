import React, { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { apiFetch } from '../utils/api';

export interface LoginAnnouncementItem {
  id: number | string;
  text: string;
}

const FALLBACK_ANNOUNCEMENTS: LoginAnnouncementItem[] = [
  {
    id: 'default-ann-1',
    text: 'ثبت‌نام و صدور آنلاین بیمه‌نامه جامع مساجد و اماکن متبرکه برای سال جاری آغاز شد.',
  },
  {
    id: 'default-ann-2',
    text: 'مساجد دارای بیمه‌نامه فعال می‌توانند درخواست الحاقیه خود را از بخش «بیمه‌های من» ثبت نمایند.',
  },
  {
    id: 'default-ann-3',
    text: 'پشتیبانی و پاسخگویی به نمایندگان محترم مساجد در روزهای کاری از ساعت ۸ تا ۱۶ فعال است.',
  },
];

export const LoginAnnouncementTicker: React.FC = () => {
  const [announcements, setAnnouncements] = useState<LoginAnnouncementItem[]>(FALLBACK_ANNOUNCEMENTS);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch('/api/announcements/');
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (cancelled || !Array.isArray(data.announcements)) return;

        const valid: LoginAnnouncementItem[] = data.announcements
          .map((item: any) => ({
            id: item?.id ?? '',
            text: String(item?.text || '')
              .replace(/[\r\n]+/g, ' ')
              .trim(),
          }))
          .filter((item: LoginAnnouncementItem) => Boolean(item.text));

        setAnnouncements(valid);
      } catch {
        // Keep fallback announcements on network failure
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (announcements.length === 0) {
    return null;
  }

  const totalChars = announcements.reduce((sum, item) => sum + item.text.length, 0);
  const speedClass =
    totalChars < 130
      ? 'announcement-marquee-short'
      : totalChars > 290
        ? 'announcement-marquee-long'
        : 'announcement-marquee-medium';

  const renderGroup = (suffix: string) => (
    <div
      className="flex items-center shrink-0 gap-6 px-4 whitespace-nowrap"
      dir="rtl"
      aria-hidden={suffix === 'copy' ? true : undefined}
    >
      {announcements.map((item) => (
        <span
          key={`${suffix}-${item.id}`}
          className="inline-flex items-center gap-2.5 text-xs font-medium text-emerald-950 whitespace-nowrap"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
          <span>{item.text}</span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      role="region"
      aria-label="اطلاعیه‌های سامانه بیمه مساجد"
      className="w-full max-w-md bg-white/95 border border-emerald-200/90 rounded-2xl shadow-sm overflow-hidden flex items-center h-10"
    >
      <div className="shrink-0 h-full px-3 bg-emerald-900 text-amber-300 flex items-center gap-1.5 text-[11px] font-bold border-l border-emerald-800 z-10">
        <Megaphone className="w-3.5 h-3.5 shrink-0" />
        <span>اطلاعیه</span>
      </div>

      <div
        className="announcement-marquee-wrap relative flex-1 overflow-hidden h-full flex items-center"
        dir="ltr"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-white to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-white to-transparent z-10" />
        <div className={`announcement-marquee-track ${speedClass}`}>
          {renderGroup('primary')}
          {renderGroup('copy')}
        </div>
      </div>
    </div>
  );
};
