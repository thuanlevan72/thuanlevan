// Lucian UX/UI Prompt #373 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#373
// Lucian UX/UI Prompt #412 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#412
import { Languages, Menu, Moon, RefreshCw, Search, Sun, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PORTFOLIO_PROFILE } from '../data/portfolioData.ts';
import { NAV_LABELS, type SiteLocale } from '../utils/i18nLocale.ts';
import { AppRoute, ThemeMode } from '../utils/portfolioLogic.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface TopBarAndHeaderProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  hasWebUpdate?: boolean;
  onOpenWebUpdate?: () => void;
  locale?: SiteLocale;
  onToggleLocale?: () => void;
  masterMuted?: boolean;
  onToggleMasterAudio?: () => void;
  onOpenSpotlight?: () => void;
}

const NAV_ITEMS: { route: AppRoute; href: string; label: string; shortLabel?: string; sectionId?: string }[] = [
  { route: 'profile', href: '/', label: 'Hồ Sơ', sectionId: 'overview' },
  { route: 'cv', href: '/cv', label: 'CV PDF', shortLabel: 'CV' },
  { route: 'gallery', href: '/trien-lam', label: 'Triển Lãm Ảnh', shortLabel: 'Ảnh' },
  { route: 'studio', href: '/studio', label: 'Sáng Tác' },
  { route: 'chronos', href: '/chronos', label: 'ChronosFlow', shortLabel: 'Chronos' },
  { route: 'finance', href: '/tai-chinh', label: 'Tài Chính', shortLabel: 'Tiền' },
  { route: 'game', href: '/game', label: 'Game' },
];

export function TopBarAndHeader({
  activeRoute,
  onNavigate,
  theme = 'light',
  onToggleTheme,
  hasWebUpdate = false,
  onOpenWebUpdate,
  locale = 'vi',
  onToggleLocale,
  masterMuted = false,
  onToggleMasterAudio,
  onOpenSpotlight,
}: TopBarAndHeaderProps) {
  const localizedNav = NAV_LABELS[locale];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = progressBarRef.current;
    if (!bar) return;
    let rafId = 0;
    let maxScroll = 0;
    const measure = () => {
      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    };
    const updateProgress = () => {
      rafId = 0;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };
    const onResize = () => {
      measure();
      onScroll();
    };
    measure();
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    const ro =
      typeof ResizeObserver !== 'undefined' && document.body
        ? new ResizeObserver(() => {
            measure();
            onScroll();
          })
        : null;
    if (ro && document.body) ro.observe(document.body);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [activeRoute]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activeRoute]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  const navLinkClass = (isActive: boolean) =>
    `ux-nav-underline relative py-1.5 whitespace-nowrap shrink-0 transition-colors duration-200 ${
      isActive
        ? 'text-[var(--ux-ink)] font-semibold'
        : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] font-medium'
    }`;

  const activeNavItem = NAV_ITEMS.find((item) => item.route === activeRoute);

  return (
    <header
      className={`safe-area-top ${
        activeRoute === 'game' ? 'sticky top-0 mobile-ls:hidden' : 'sticky top-0'
      } z-40 ux-liquid-bar border-b border-[var(--ux-line)] transition-colors duration-200`}
    >
      <div
        className={`max-w-7xl mx-auto px-3 sm:px-6 ${
          activeRoute === 'game' ? 'h-16 mobile-ls:h-11' : 'h-16'
        } flex items-center justify-between gap-2 sm:gap-6`}
      >
        {/* Zone 1: Brand monogram emblem + wordmark */}
        <a
          href="/"
          aria-label={`${PORTFOLIO_PROFILE.fullName} — Trang chủ`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('profile', 'overview');
          }}
          className="inline-flex items-center gap-2 sm:gap-2.5 font-display text-base sm:text-xl font-semibold tracking-[-0.02em] text-[var(--ux-ink)] whitespace-nowrap shrink-0 hover:text-[var(--ux-accent)] transition-colors group"
        >
          <BrandLogo
            size={30}
            className="w-7 h-7 sm:w-[30px] sm:h-[30px] shadow-[0_6px_16px_-6px_var(--ux-shadow-strong)] rounded-lg transition-transform duration-200 group-hover:scale-105"
          />
          <span>{PORTFOLIO_PROFILE.fullName}</span>
          {activeNavItem && (
            <span className="hidden min-[380px]:inline lg:hidden text-xs font-sans font-medium text-[var(--ux-ink-3)]">
              · {localizedNav[activeNavItem.route as keyof typeof localizedNav]?.shortLabel ?? localizedNav[activeNavItem.route as keyof typeof localizedNav]?.label ?? activeNavItem.shortLabel ?? activeNavItem.label}
            </span>
          )}
        </a>

        {/* Zone 2: Desktop navigation with Lucian #373 sliding underline (switches to drawer < 1024px to prevent overlap) */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden lg:flex items-center gap-3 xl:gap-5 text-sm min-w-0"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route;
            const navEntry = localizedNav[item.route as keyof typeof localizedNav];
            const fullLabel = navEntry?.label ?? item.label;
            const shortLabel = navEntry?.shortLabel ?? item.shortLabel ?? fullLabel;
            return (
              <a
                key={item.route}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.route, item.sectionId);
                }}
                className={navLinkClass(isActive)}
              >
                <span className="hidden xl:inline">{fullLabel}</span>
                <span className="xl:hidden">{shortLabel}</span>
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Spotlight + VI/EN + Master Audio + Web Update + Primary CTA + Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onOpenSpotlight && (
            <button
              type="button"
              data-testid="header-spotlight-btn"
              onClick={onOpenSpotlight}
              title="Tìm kiếm nhanh toàn web (Ctrl+K / ⌘K)"
              aria-label="Tìm kiếm nhanh (Ctrl+K)"
              className="ux-btn-tactile ux-liquid-pill inline-flex items-center justify-center gap-1.5 h-10 w-10 md:h-9 md:w-auto md:px-2.5 rounded-xl text-xs font-mono font-semibold text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">⌘K</span>
            </button>
          )}

          {onToggleLocale && (
            <button
              type="button"
              data-testid="header-locale-toggle"
              onClick={onToggleLocale}
              title="Chuyển ngôn ngữ Tiếng Việt / English"
              aria-label="Chuyển ngôn ngữ VI / EN"
              className="ux-btn-tactile ux-liquid-pill hidden lg:inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-xl text-xs font-mono font-bold text-[var(--ux-ink)] cursor-pointer shrink-0"
            >
              <Languages className="w-3.5 h-3.5 text-[var(--ux-accent)] shrink-0" aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>
          )}

          {onToggleTheme && (
            <button
              type="button"
              data-testid="header-theme-toggle"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Chuyển sang Nền Sáng' : 'Chuyển sang Nền Tối'}
              aria-label={theme === 'dark' ? 'Chuyển sang Nền Sáng' : 'Chuyển sang Nền Tối'}
              className="ux-btn-tactile ux-liquid-pill hidden lg:inline-flex items-center justify-center h-9 w-9 rounded-xl text-[var(--ux-accent)] cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {onToggleMasterAudio && (
            <button
              type="button"
              data-testid="header-master-audio-btn"
              onClick={onToggleMasterAudio}
              title={masterMuted ? 'Bật âm thanh tổng' : 'Tắt âm thanh tổng (Master Mute)'}
              aria-label={masterMuted ? 'Bật âm thanh tổng' : 'Tắt âm thanh tổng'}
              className={`ux-btn-tactile ux-liquid-pill inline-flex items-center justify-center h-10 w-10 md:h-9 md:w-9 rounded-xl cursor-pointer shrink-0 ${
                masterMuted ? 'text-rose-500' : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)]'
              }`}
            >
              {masterMuted ? (
                <VolumeX className="w-4 h-4 md:w-3.5 md:h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {onOpenWebUpdate && (
            <button
              type="button"
              data-testid="header-web-update-btn"
              onClick={onOpenWebUpdate}
              title="Kiểm tra và cập nhật phiên bản web mới nhất"
              aria-label={hasWebUpdate ? 'Cập Nhật Web — Đã có bản mới' : 'Cập Nhật Web'}
              className={`ux-btn-tactile relative hidden lg:inline-flex items-center justify-center gap-1.5 h-9 px-2.5 xl:px-3.5 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                hasWebUpdate
                  ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] shadow-[0_0_0_1px_var(--ux-accent)]'
                  : 'ux-liquid-pill text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)]'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">{hasWebUpdate ? 'Bản Mới' : 'Cập Nhật'}</span>
              {hasWebUpdate && (
                <span
                  aria-hidden="true"
                  className="ux-status-pulse absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--ux-accent)] ring-2 ring-[var(--ux-page)]"
                />
              )}
            </button>
          )}

          <a
            href="/#contact"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              onNavigate('profile', 'contact');
            }}
            className="ux-btn-tactile ux-btn-shimmer hidden lg:inline-flex px-3 xl:px-4 h-9 items-center justify-center text-sm font-semibold rounded-xl bg-[var(--ux-ink)] hover:bg-[var(--ux-accent)] text-[var(--ux-surface)] hover:text-[var(--ux-accent-ink)] shadow-sm transition-all duration-200 whitespace-nowrap shrink-0"
          >
            {locale === 'en' ? 'Contact' : 'Kết Nối'}
          </a>

          <button
            type="button"
            data-testid="mobile-menu-toggle"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="ux-btn-tactile ux-liquid-pill relative lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl text-[var(--ux-ink)] cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
            {hasWebUpdate && !mobileMenuOpen && (
              <span
                aria-hidden="true"
                className="ux-status-pulse absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--ux-accent)] ring-2 ring-[var(--ux-page)]"
              />
            )}
          </button>
        </div>
      </div>

      {/* Lucian #412 Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Điều hướng di động"
          className="ux-drawer-down ux-liquid-glass-strong lg:hidden border-t border-[var(--ux-line)] px-4 py-3"
        >
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.route;
              const navText = localizedNav[item.route as keyof typeof localizedNav]?.label ?? item.label;
              return (
                <a
                  key={item.route}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileMenuOpen(false);
                    onNavigate(item.route, item.sectionId);
                  }}
                  className={`flex items-center justify-between px-3.5 min-h-[44px] rounded-xl text-sm transition-all ${
                    isActive
                      ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] font-semibold shadow-[0_0_0_1px_var(--ux-accent)]'
                      : 'bg-[var(--ux-surface-2)] text-[var(--ux-ink)] hover:bg-[var(--ux-surface-3)] font-medium'
                  }`}
                >
                  <span>{navText}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-[var(--ux-accent)]"
                    />
                  )}
                </a>
              );
            })}
          </div>

          {/* Mobile Quick Controls Strip */}
          <div className="pt-2.5 mt-2.5 border-t border-[var(--ux-line)] grid grid-cols-2 sm:grid-cols-4 gap-2">
            {onToggleTheme ? (
              <button
                type="button"
                data-testid="mobile-drawer-theme-toggle"
                onClick={onToggleTheme}
                className="ux-btn-tactile min-h-[44px] rounded-xl bg-[var(--ux-surface-2)] text-[var(--ux-ink)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Moon className="w-3.5 h-3.5 text-[var(--ux-accent)]" aria-hidden="true" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[var(--ux-accent)]" aria-hidden="true" />
                )}
                <span>{theme === 'dark' ? 'Nền Tối' : 'Nền Sáng'}</span>
              </button>
            ) : (
              <span />
            )}

            {onToggleLocale ? (
              <button
                type="button"
                data-testid="mobile-drawer-locale-toggle"
                onClick={() => onToggleLocale()}
                className="ux-btn-tactile min-h-[44px] rounded-xl bg-[var(--ux-surface-2)] text-[var(--ux-ink)] text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5 text-[var(--ux-accent)]" aria-hidden="true" />
                <span>{locale === 'en' ? 'EN · VI' : 'VI · EN'}</span>
              </button>
            ) : (
              <span />
            )}

            {onOpenWebUpdate ? (
              <button
                type="button"
                data-testid="mobile-drawer-update-btn"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenWebUpdate();
                }}
                className={`ux-btn-tactile relative min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  hasWebUpdate
                    ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] shadow-[0_0_0_1px_var(--ux-accent)]'
                    : 'bg-[var(--ux-surface-2)] text-[var(--ux-ink)]'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{hasWebUpdate ? 'Bản Mới' : locale === 'en' ? 'Update' : 'Cập Nhật'}</span>
              </button>
            ) : (
              <span />
            )}

            <a
              href="/#contact"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                onNavigate('profile', 'contact');
              }}
              className="ux-btn-tactile min-h-[44px] rounded-xl bg-[var(--ux-ink)] hover:bg-[var(--ux-accent)] text-[var(--ux-surface)] hover:text-[var(--ux-accent-ink)] text-xs font-semibold inline-flex items-center justify-center"
            >
              {locale === 'en' ? 'Contact' : 'Kết Nối'}
            </a>
          </div>
        </nav>
      )}
      {/* Reading / Scroll Progress Hairline */}
      <div
        ref={progressBarRef}
        aria-hidden="true"
        className="ux-scroll-progress"
      />
    </header>
  );
}
