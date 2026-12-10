import React, { useEffect, useState } from 'react';
import { apiFetch } from '../utils/api';
import fallbackBannerOne from '../assets/images/mosque_slider_architecture_1796904550222.jpg';
import fallbackBannerTwo from '../assets/images/mosque_slider_dome_1796904553310.jpg';

export interface LoginBannerItem {
  id: number | string;
  title: string;
  image_url: string;
  link?: string;
}

const FALLBACK_BANNERS: LoginBannerItem[] = [
  {
    id: 'default-1',
    title: 'پوشش جامع بیمه مسئولیت و حوادث مساجد کشور',
    image_url: fallbackBannerOne,
  },
  {
    id: 'default-2',
    title: 'صدور الکترونیکی، استعلام آنلاین و پشتیبانی تخصصی اماکن متبرکه',
    image_url: fallbackBannerTwo,
  },
];

function isSafeHref(url?: string): boolean {
  if (!url) return false;
  return /^(\/|https?:\/\/)/i.test(url.trim());
}

export const LoginBannerSlider: React.FC = () => {
  const [banners, setBanners] = useState<LoginBannerItem[]>(FALLBACK_BANNERS);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch('/api/banners/');
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (cancelled || !Array.isArray(data.banners) || data.banners.length === 0) return;

        const valid: LoginBannerItem[] = data.banners
          .filter((b: any) => b && typeof b.image_url === 'string' && isSafeHref(b.image_url))
          .map((b: any) => ({
            id: b.id,
            title: String(b.title || ''),
            image_url: String(b.image_url).trim(),
            link: typeof b.link === 'string' && isSafeHref(b.link) ? b.link.trim() : undefined,
          }));

        if (valid.length > 0) {
          setBanners(valid);
          setActiveIndex(0);
        }
      } catch {
        // Fallback banners remain active if network fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const total = banners.length;

  useEffect(() => {
    if (total <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 3000);

    return () => window.clearInterval(timer);
  }, [total]);

  const current = banners[activeIndex] || FALLBACK_BANNERS[0];
  const imgSrc = failedImages[String(current.id)] ? fallbackBannerOne : current.image_url;

  const slideContent = (
    <div className="relative w-full aspect-[4/1] overflow-hidden bg-emerald-950">
      <img
        src={imgSrc}
        alt={current.title || 'بنر سامانه بیمه مساجد'}
        referrerPolicy="no-referrer"
        onError={() => setFailedImages((prev) => ({ ...prev, [String(current.id)]: true }))}
        className="w-full h-full object-cover object-center transition-opacity duration-500"
      />
      {current.title && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent px-3 py-2 sm:px-5 sm:py-3">
          <p className="text-white text-[11px] sm:text-sm font-bold leading-snug line-clamp-1 drop-shadow-xs">
            {current.title}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <section
      aria-label="اسلایدر اطلاع‌رسانی سامانه بیمه مساجد"
      className="w-full max-w-[800px] mx-auto"
    >
      <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200/90 shadow-md bg-slate-900">
        {current.link ? (
          <a
            href={current.link}
            target={current.link.startsWith('http') ? '_blank' : undefined}
            rel={current.link.startsWith('http') ? 'noopener noreferrer' : undefined}
            className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {slideContent}
          </a>
        ) : (
          slideContent
        )}

        {total > 1 && (
          <div className="absolute bottom-2 left-3 sm:bottom-3 sm:left-4 flex items-center gap-1.5 z-10">
            {banners.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`بنر شماره ${idx + 1}`}
                aria-current={idx === activeIndex ? 'true' : undefined}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeIndex
                    ? 'w-5 bg-amber-300'
                    : 'w-1.5 bg-white/55 hover:bg-white/85'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
