import { useEffect, useState } from 'react';
import {
  CalendarClock,
  FileText,
  Gamepad2,
  Images,
  Menu,
  Moon,
  Music2,
  Sun,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type { SiteLocale } from '../utils/i18nLocale.ts';
import type { AppRoute, ThemeMode } from '../utils/portfolioLogic.ts';

interface MobileBottomNavProps {
  activeRoute: AppRoute;
  locale: SiteLocale;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

const PRIMARY_ITEMS: Array<{
  route: AppRoute;
  vi: string;
  en: string;
  sectionId?: string;
  Icon: typeof User;
}> = [
  { route: 'profile', vi: 'Hồ Sơ', en: 'Home', sectionId: 'overview', Icon: User },
  { route: 'cv', vi: 'CV', en: 'CV', Icon: FileText },
  { route: 'chronos', vi: 'Lịch', en: 'Plan', Icon: CalendarClock },
  { route: 'game', vi: 'Game', en: 'Games', Icon: Gamepad2 },
];

const MORE_ITEMS: Array<{
  route: AppRoute;
  vi: string;
  en: string;
  Icon: typeof Images;
}> = [
  { route: 'gallery', vi: 'Triển Lãm Ảnh', en: 'Gallery', Icon: Images },
  { route: 'studio', vi: 'Sáng Tác Nhạc', en: 'Music Studio', Icon: Music2 },
  { route: 'finance', vi: 'Tài Chính Cá Nhân', en: 'Finance OS', Icon: Wallet },
];

export function MobileBottomNav({
  activeRoute,
  locale,
  theme = 'light',
  onToggleTheme,
  onNavigate,
}: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [activeRoute]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  const isMoreRouteActive = MORE_ITEMS.some((i) => i.route === activeRoute);

  return (
    <nav
      data-testid="mobile-bottom-nav"
      aria-label="Điều hướng nhanh di động"
      className="md:hidden mobile-ls:hidden no-print fixed inset-x-0 bottom-0 z-40 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] pt-1 pointer-events-none"
    >
      {moreOpen && (
        <div
          role="dialog"
          aria-label="Các mục điều hướng khác"
          className="ux-sheet-up pointer-events-auto mx-auto max-w-md mb-2 ux-liquid-glass-strong rounded-2xl border border-[var(--ux-line)] shadow-[0_16px_38px_-10px_var(--lg-shadow)] p-2 space-y-1.5"
        >
          <div className="grid grid-cols-1 gap-1">
            {MORE_ITEMS.map(({ route, vi, en, Icon }) => {
              const isActive = activeRoute === route;
              return (
                <button
                  key={route}
                  type="button"
                  data-testid={`mobile-nav-${route}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    setMoreOpen(false);
                    onNavigate(route);
                  }}
                  className={`flex items-center gap-3 w-full min-h-[44px] px-3.5 rounded-xl text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] font-semibold'
                      : 'text-[var(--ux-ink)] hover:bg-[var(--ux-surface-2)] font-medium'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>{locale === 'en' ? en : vi}</span>
                </button>
              );
            })}
          </div>
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex items-center gap-3 w-full min-h-[44px] px-3.5 rounded-xl border-t border-[var(--ux-line)] text-sm font-medium text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Moon className="w-[18px] h-[18px] text-[var(--ux-accent)] shrink-0" aria-hidden="true" />
              ) : (
                <Sun className="w-[18px] h-[18px] text-[var(--ux-accent)] shrink-0" aria-hidden="true" />
              )}
              <span>
                {theme === 'dark'
                  ? locale === 'en'
                    ? 'Switch to Light Mode'
                    : 'Chuyển sang Nền Sáng'
                  : locale === 'en'
                  ? 'Switch to Dark Mode'
                  : 'Chuyển sang Nền Tối'}
              </span>
            </button>
          )}
        </div>
      )}

      <div className="pointer-events-auto mx-auto max-w-md ux-liquid-glass-strong rounded-2xl border border-[var(--ux-line)] shadow-[0_12px_32px_-8px_var(--lg-shadow)] grid grid-cols-5 gap-1 p-1.5">
        {PRIMARY_ITEMS.map(({ route, vi, en, sectionId, Icon }) => {
          const isActive = activeRoute === route;
          return (
            <button
              key={route}
              type="button"
              data-testid={`mobile-nav-${route}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setMoreOpen(false);
                onNavigate(route, sectionId);
              }}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[52px] rounded-xl px-1 text-[11px] leading-tight transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] font-bold'
                  : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] font-medium'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 w-4 h-0.5 rounded-full bg-[var(--ux-accent)]"
                />
              )}
              <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{locale === 'en' ? en : vi}</span>
            </button>
          );
        })}

        <button
          type="button"
          data-testid="mobile-nav-more"
          aria-expanded={moreOpen}
          aria-label={moreOpen ? 'Đóng menu thêm' : 'Mở menu thêm'}
          onClick={() => setMoreOpen((v) => !v)}
          className={`relative flex flex-col items-center justify-center gap-1 min-h-[52px] rounded-xl px-1 text-[11px] leading-tight transition-all active:scale-95 cursor-pointer ${
            moreOpen || isMoreRouteActive
              ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] font-bold'
              : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] font-medium'
          }`}
        >
          {moreOpen ? (
            <X className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          ) : (
            <Menu className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          )}
          <span className="truncate max-w-full">{locale === 'en' ? 'More' : 'Thêm'}</span>
        </button>
      </div>
    </nav>
  );
}
