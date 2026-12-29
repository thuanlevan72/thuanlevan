import {
  CalendarClock,
  FileText,
  Gamepad2,
  Images,
  Music2,
  User,
  Wallet,
} from 'lucide-react';
import type { SiteLocale } from '../utils/i18nLocale.ts';
import type { AppRoute } from '../utils/portfolioLogic.ts';

interface MobileBottomNavProps {
  activeRoute: AppRoute;
  locale: SiteLocale;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

const ITEMS: Array<{
  route: AppRoute;
  vi: string;
  en: string;
  sectionId?: string;
  Icon: typeof User;
}> = [
  { route: 'profile', vi: 'Hồ Sơ', en: 'Home', sectionId: 'overview', Icon: User },
  { route: 'cv', vi: 'CV', en: 'CV', Icon: FileText },
  { route: 'gallery', vi: 'Ảnh', en: 'Art', Icon: Images },
  { route: 'studio', vi: 'Studio', en: 'Studio', Icon: Music2 },
  { route: 'chronos', vi: 'Lịch', en: 'Plan', Icon: CalendarClock },
  { route: 'finance', vi: 'Tiền', en: 'Money', Icon: Wallet },
  { route: 'game', vi: 'Game', en: 'Games', Icon: Gamepad2 },
];

export function MobileBottomNav({ activeRoute, locale, onNavigate }: MobileBottomNavProps) {
  return (
    <nav
      data-testid="mobile-bottom-nav"
      aria-label="Điều hướng nhanh di động"
      className="md:hidden mobile-ls:hidden no-print fixed inset-x-0 bottom-0 z-40 px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] pt-1 pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto max-w-md ux-liquid-glass-strong rounded-2xl border border-[var(--ux-line)] shadow-[0_12px_32px_-8px_var(--lg-shadow)] grid grid-cols-7 gap-0.5 p-1">
        {ITEMS.map(({ route, vi, en, sectionId, Icon }) => {
          const isActive = activeRoute === route;
          return (
            <button
              key={route}
              type="button"
              data-testid={`mobile-nav-${route}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate(route, sectionId)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[50px] rounded-xl px-0.5 text-[10px] leading-tight transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] font-bold'
                  : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] font-medium'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 w-3.5 h-0.5 rounded-full bg-[var(--ux-accent)]"
                />
              )}
              <Icon className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{locale === 'en' ? en : vi}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
