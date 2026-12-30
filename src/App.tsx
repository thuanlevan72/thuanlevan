/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { startTransition, Suspense, useCallback, useEffect, useState } from 'react';
import { FaqAndCta, GlobalFooter } from './components/FaqAndFooter.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { InteractiveTerminal } from './components/InteractiveTerminal.tsx';
import { LazyLoadErrorBoundary } from './components/LazyLoadErrorBoundary.tsx';
import { LightboxModal } from './components/LightboxModal.tsx';
import { LiquidGlassFilters } from './components/LiquidGlassFilters.tsx';
import { ProjectsSection } from './components/ProjectsSection.tsx';
import { SkillsSection } from './components/SkillsSection.tsx';
import { TopBarAndHeader } from './components/TopBarAndHeader.tsx';
import { OfflineIndicator } from './components/PwaInstallControls.tsx';
import {
  AppUpdateBanner,
  AppUpdateModal,
  AppUpdateSuccessToast,
} from './components/AppUpdateControls.tsx';
import { useAppUpdater } from './hooks/useAppUpdater.ts';
import { lazyWithRetry } from './utils/lazyWithRetry.ts';
import { loadSiteLocale, saveSiteLocale, type SiteLocale } from './utils/i18nLocale.ts';
import { isMasterMuted, toggleMasterMuted } from './utils/masterAudio.ts';
import type { SpotlightItem } from './utils/spotlightSearch.ts';
import { SpotlightCommandPalette } from './components/SpotlightCommandPalette.tsx';
import { LiveSystemTelemetryBar } from './components/LiveSystemTelemetryBar.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';

const GameHubSection = lazyWithRetry(() =>
  import('./components/GameHubSection.tsx').then((m) => ({ default: m.GameHubSection }))
);

const CvPdfSection = lazyWithRetry(() =>
  import('./components/CvPdfSection.tsx').then((m) => ({ default: m.CvPdfSection }))
);
const GallerySection = lazyWithRetry(() =>
  import('./components/GallerySection.tsx').then((m) => ({ default: m.GallerySection }))
);
const LyricGrooveSketchpadSection = lazyWithRetry(() =>
  import('./components/LyricGrooveSketchpadSection.tsx').then((m) => ({
    default: m.LyricGrooveSketchpadSection,
  }))
);
const ChronosAppView = lazyWithRetry(() =>
  import('./components/chronos/ChronosAppView.tsx').then((m) => ({
    default: m.ChronosAppView,
  }))
);
const FinanceAppView = lazyWithRetry(() =>
  import('./components/finance/FinanceAppView.tsx').then((m) => ({
    default: m.FinanceAppView,
  }))
);
const ProfileLofiPlayer = lazyWithRetry(() =>
  import('./components/ProfileLofiPlayer.tsx').then((m) => ({
    default: m.ProfileLofiPlayer,
  }))
);
const CloudValleyGameSection = lazyWithRetry(() =>
  import('./components/cloudValley/CloudValleyGameSection.tsx').then((m) => ({
    default: m.CloudValleyGameSection,
  }))
);
import { GALLERY_ARTWORKS } from './data/portfolioData.ts';
import {
  AppRoute,
  ArtworkItem,
  buildCanonicalUrl,
  buildStructuredDataGraph,
  getNextGalleryIndex,
  getPrevGalleryIndex,
  getRoutePath,
  getRouteSeoMeta,
  parseAppRoute,
  ProfileTemplateId,
  resolveInitialTheme,
  resolveNextTheme,
  resolveTemplateSelection,
  SHOWCASE_TEMPLATE_IDS,
  ThemeMode,
} from './utils/portfolioLogic.ts';

const THEME_STORAGE_KEY = 'thuanle-portfolio-theme';
const PROFILE_TEMPLATE_KEY = 'thuanle-profile-template';

export default function App() {
  const updater = useAppUpdater();
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [locale, setLocale] = useState<SiteLocale>(() => loadSiteLocale());
  const [masterMuted, setMasterMuted] = useState<boolean>(() => isMasterMuted());
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return resolveInitialTheme(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'light';
    }
  });

  const [activeRoute, setActiveRoute] = useState<AppRoute>(() =>
    parseAppRoute(window.location.pathname, window.location.hash)
  );
  const [profileTemplate, setProfileTemplate] = useState<ProfileTemplateId>(() => {
    try {
      return resolveTemplateSelection(
        localStorage.getItem(PROFILE_TEMPLATE_KEY),
        SHOWCASE_TEMPLATE_IDS,
        'modern'
      );
    } catch {
      return 'modern';
    }
  });
  const [activeArtworkId, setActiveArtworkId] = useState<string | null>(null);
  const [lightboxScope, setLightboxScope] = useState<ArtworkItem[]>(GALLERY_ARTWORKS);

  const handleChangeProfileTemplate = useCallback((nextTemplate: ProfileTemplateId) => {
    setProfileTemplate(nextTemplate);
    try {
      localStorage.setItem(PROFILE_TEMPLATE_KEY, nextTemplate);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setActiveRoute(parseAppRoute(window.location.pathname, window.location.hash));
      setActiveArtworkId(null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.remove('light');
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [theme]);

  useEffect(() => {
    const seoMeta = getRouteSeoMeta(activeRoute);
    document.title = seoMeta.title;

    const canonicalUrl = buildCanonicalUrl(window.location.origin, seoMeta.path);
    const ogCoverUrl = buildCanonicalUrl(window.location.origin, '/og-cover.jpg?v=2');

    const canonicalLink = document.getElementById('canonical-link');
    if (canonicalLink instanceof HTMLLinkElement) {
      canonicalLink.href = canonicalUrl;
    }

    const setMeta = (id: string, value: string) => {
      const el = document.getElementById(id);
      if (el instanceof HTMLMetaElement) {
        el.content = value;
      }
    };

    setMeta('meta-description', seoMeta.description);
    setMeta('meta-keywords', seoMeta.keywords);
    setMeta('meta-robots', activeRoute === 'not_found' ? 'noindex, nofollow' : 'index, follow');
    setMeta('og-type', seoMeta.ogType);
    setMeta('og-title', seoMeta.title);
    setMeta('og-description', seoMeta.description);
    setMeta('og-url', canonicalUrl);
    setMeta('og-image', ogCoverUrl);
    setMeta('og-image-alt', seoMeta.ogImageAlt);
    setMeta('twitter-title', seoMeta.title);
    setMeta('twitter-description', seoMeta.description);
    setMeta('twitter-image', ogCoverUrl);
    setMeta('twitter-image-alt', seoMeta.ogImageAlt);

    const ldJsonEl = document.getElementById('structured-data-jsonld');
    if (ldJsonEl) {
      ldJsonEl.textContent = JSON.stringify(
        buildStructuredDataGraph(window.location.origin, activeRoute)
      );
    }
  }, [activeRoute]);

  // Sync html lang attribute with selected locale
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Global Ctrl+K / Cmd+K Spotlight shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleToggleLocale = useCallback(() => {
    setLocale((prev) => {
      const next: SiteLocale = prev === 'vi' ? 'en' : 'vi';
      saveSiteLocale(next);
      return next;
    });
  }, []);

  const handleToggleMasterAudio = useCallback(() => {
    setMasterMuted(toggleMasterMuted());
  }, []);

  const handleNavigate = useCallback(
    (nextRoute: AppRoute, sectionId?: string) => {
      const targetPath = getRoutePath(nextRoute);
      const nextUrl = sectionId ? `${targetPath}#${sectionId}` : targetPath;
      if (window.location.pathname + window.location.hash !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
      startTransition(() => {
        setActiveRoute(nextRoute);
        setActiveArtworkId(null);
      });

      if (sectionId) {
        requestAnimationFrame(() => {
          setTimeout(() => {
            const target = document.getElementById(sectionId);
            if (target) {
              target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }
          }, 40);
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    },
    []
  );

  const handleToggleTheme = () => {
    setTheme((prev) => resolveNextTheme(prev));
  };

  const handleSelectSpotlightItem = useCallback(
    (item: SpotlightItem) => {
      if (item.kind === 'route' && item.route) {
        handleNavigate(item.route, item.sectionId);
        return;
      }
      if (item.kind === 'game' && item.gameKey) {
        const nextUrl = item.playSlug ? `/game?play=${item.playSlug}` : '/game';
        if (window.location.pathname + window.location.search !== nextUrl) {
          window.history.pushState({}, '', nextUrl);
        }
        setActiveRoute('game');
        setActiveArtworkId(null);
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('thuan:select-game', { detail: { gameKey: item.gameKey } })
          );
        }, 60);
        return;
      }
      if (item.actionId === 'toggle_theme') {
        setTheme((prev) => resolveNextTheme(prev));
      } else if (item.actionId === 'toggle_locale') {
        handleToggleLocale();
      } else if (item.actionId === 'toggle_audio') {
        handleToggleMasterAudio();
      } else if (item.actionId === 'check_update') {
        setIsUpdateModalOpen(true);
        void updater.checkForUpdates(true);
      } else if (item.actionId === 'open_contact') {
        handleNavigate('profile', 'contact');
      }
    },
    [handleNavigate, handleToggleLocale, handleToggleMasterAudio, updater]
  );

  const activeList = lightboxScope.length > 0 ? lightboxScope : GALLERY_ARTWORKS;
  const activeIndex = activeArtworkId
    ? activeList.findIndex((item) => item.id === activeArtworkId)
    : -1;
  const activeArtwork = activeIndex >= 0 ? activeList[activeIndex] : null;

  const handleOpenArtwork = useCallback((artwork: ArtworkItem, scopeList?: ArtworkItem[]) => {
    if (scopeList && scopeList.length > 0) {
      setLightboxScope(scopeList);
    } else {
      setLightboxScope(GALLERY_ARTWORKS);
    }
    setActiveArtworkId(artwork.id);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setActiveArtworkId(null);
  }, []);

  const handlePrevArtwork = useCallback(() => {
    if (activeIndex < 0) return;
    const prevIdx = getPrevGalleryIndex(activeIndex, activeList.length);
    if (prevIdx >= 0) {
      setActiveArtworkId(activeList[prevIdx].id);
    }
  }, [activeIndex, activeList]);

  const handleNextArtwork = useCallback(() => {
    if (activeIndex < 0) return;
    const nextIdx = getNextGalleryIndex(activeIndex, activeList.length);
    if (nextIdx >= 0) {
      setActiveArtworkId(activeList[nextIdx].id);
    }
  }, [activeIndex, activeList]);

  const handleSelectLightboxIndex = useCallback(
    (index: number) => {
      const target = activeList[index];
      if (target) {
        setActiveArtworkId(target.id);
      }
    },
    [activeList]
  );

  if (activeRoute === 'cloud_valley') {
    return (
      <>
        <LazyLoadErrorBoundary resetKey={activeRoute} label="Thung Lũng Mây">
          <Suspense
            fallback={
              <div className="w-full h-[100dvh] flex items-center justify-center bg-[#FBF4E6] text-sm font-semibold text-[#5C3A21]">
                Đang mở Thung Lũng Mây...
              </div>
            }
          >
            <CloudValleyGameSection fullViewport />
          </Suspense>
        </LazyLoadErrorBoundary>
        <AppUpdateBanner
          visible={updater.updateAvailable && !updater.isBannerDismissed && !isUpdateModalOpen}
          isUpdating={updater.status === 'updating'}
          remoteBuild={updater.remoteBuild}
          onApplyUpdate={() => void updater.applyWebUpdate()}
          onDismiss={updater.dismissBanner}
        />
        <AppUpdateSuccessToast
          visible={updater.justUpdated}
          buildId={updater.currentBuild.buildId}
          onDismiss={updater.dismissJustUpdated}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen editorial-grid-bg flex flex-col">
      <LiquidGlassFilters />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[var(--ux-ink)] focus:text-[var(--ux-surface)] focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Chuyển đến nội dung chính
      </a>
      <TopBarAndHeader
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        hasWebUpdate={updater.updateAvailable}
        onOpenWebUpdate={() => {
          setIsUpdateModalOpen(true);
          void updater.checkForUpdates(true);
        }}
        locale={locale}
        onToggleLocale={handleToggleLocale}
        masterMuted={masterMuted}
        onToggleMasterAudio={handleToggleMasterAudio}
        onOpenSpotlight={() => setSpotlightOpen(true)}
      />

      <main
        id="main-content"
        key={activeRoute}
        className={`ux-page-enter flex-1 mx-auto w-full ${
          activeRoute === 'chronos' || activeRoute === 'finance'
            ? 'max-w-[1440px] px-3 sm:px-6 pb-6 pt-3'
            : activeRoute === 'game'
            ? 'max-w-7xl px-3 sm:px-6 mobile-ls:px-1.5 mobile-ls:pb-1 space-y-6 mobile-ls:space-y-0 pb-6 safe-area-x'
            : 'max-w-7xl px-4 sm:px-6 space-y-16 sm:space-y-20 pb-8'
        }`}
      >
        {activeRoute === 'gallery' ? (
          <LazyLoadErrorBoundary resetKey={activeRoute} label="Thư viện ảnh">
            <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Đang mở thư viện ảnh...</div>}>
              <GallerySection
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onSelectArtwork={handleOpenArtwork}
                onBackToProfile={() => handleNavigate('profile', 'overview')}
              />
            </Suspense>
          </LazyLoadErrorBoundary>
        ) : activeRoute === 'cv' ? (
          <LazyLoadErrorBoundary resetKey={activeRoute} label="Hồ sơ CV">
            <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Đang tải hồ sơ CV...</div>}>
              <CvPdfSection
                theme={theme}
                locale={locale}
                onToggleTheme={handleToggleTheme}
                onNavigate={handleNavigate}
              />
            </Suspense>
          </LazyLoadErrorBoundary>
        ) : activeRoute === 'game' ? (
          <LazyLoadErrorBoundary resetKey={activeRoute} label="Cổng Game">
            <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Đang mở cổng Web Game...</div>}>
              <GameHubSection
                theme={theme}
                onToggleTheme={handleToggleTheme}
              />
            </Suspense>
          </LazyLoadErrorBoundary>
        ) : activeRoute === 'studio' ? (
          <LazyLoadErrorBoundary resetKey={activeRoute} label="Phòng sáng tác nhạc">
            <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Đang mở Lyric &amp; Groove Sketchpad...</div>}>
              <LyricGrooveSketchpadSection
                theme={theme}
                onToggleTheme={handleToggleTheme}
              />
            </Suspense>
          </LazyLoadErrorBoundary>
        ) : activeRoute === 'chronos' ? (
          <LazyLoadErrorBoundary resetKey={activeRoute} label="ChronosFlow OS">
            <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Đang khởi động ChronosFlow OS...</div>}>
              <ChronosAppView
                theme={theme}
                onToggleTheme={handleToggleTheme}
              />
            </Suspense>
          </LazyLoadErrorBoundary>
        ) : activeRoute === 'finance' ? (
          <LazyLoadErrorBoundary resetKey={activeRoute} label="Quản Lý Tài Chính">
            <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Đang mở Quản Lý Tài Chính...</div>}>
              <FinanceAppView
                theme={theme}
                onToggleTheme={handleToggleTheme}
              />
            </Suspense>
          </LazyLoadErrorBoundary>
        ) : activeRoute === 'not_found' ? (
          <section className="py-16 sm:py-24 flex flex-col items-center justify-center text-center space-y-6">
            <div className="ux-liquid-glass rounded-3xl px-8 py-12 max-w-lg w-full space-y-5">
              <p className="font-mono text-5xl sm:text-6xl font-bold text-[var(--ux-accent)] tracking-tight">
                404
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ux-ink)]">
                Không tìm thấy trang này
              </h1>
              <p className="text-sm text-[var(--ux-ink-2)] leading-relaxed">
                Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển. Hãy chọn một điểm đến bên dưới.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleNavigate('profile', 'overview')}
                  className="min-h-[42px] px-5 rounded-xl bg-[var(--ux-ink)] hover:bg-[var(--ux-accent)] text-[var(--ux-surface)] hover:text-[var(--ux-accent-ink)] text-sm font-semibold transition-colors cursor-pointer"
                >
                  Về Trang Chủ
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('cv')}
                  className="ux-liquid-pill min-h-[42px] px-4 rounded-xl text-sm font-medium text-[var(--ux-ink)] cursor-pointer"
                >
                  Xem CV PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('game')}
                  className="ux-liquid-pill min-h-[42px] px-4 rounded-xl text-sm font-medium text-[var(--ux-ink)] cursor-pointer"
                >
                  Khu Trò Chơi
                </button>
              </div>
            </div>
          </section>
        ) : (
          <>
            <HeroSection
              theme={theme}
              locale={locale}
              template={profileTemplate}
              onChangeTemplate={handleChangeProfileTemplate}
              onToggleTheme={handleToggleTheme}
              onOpenGalleryScreen={() => handleNavigate('gallery')}
            />
            <LiveSystemTelemetryBar locale={locale} />
            <ProjectsSection template={profileTemplate} />
            <SkillsSection template={profileTemplate} />
            <InteractiveTerminal />
            <FaqAndCta />
          </>
        )}
      </main>

      {activeRoute === 'profile' && (
        <Suspense fallback={null}>
          <ProfileLofiPlayer
            theme={theme}
            onOpenStudio={() => handleNavigate('studio')}
          />
        </Suspense>
      )}

      <GlobalFooter
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigate}
        hasWebUpdate={updater.updateAvailable}
        onOpenWebUpdate={() => {
          setIsUpdateModalOpen(true);
          void updater.checkForUpdates(true);
        }}
      />

      <MobileBottomNav
        activeRoute={activeRoute}
        locale={locale}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigate}
      />

      <LightboxModal
        artwork={activeArtwork}
        artworks={activeList}
        currentIndex={activeIndex}
        totalCount={activeList.length}
        onClose={handleCloseLightbox}
        onPrev={handlePrevArtwork}
        onNext={handleNextArtwork}
        onSelectIndex={handleSelectLightboxIndex}
      />
      <AppUpdateBanner
        visible={updater.updateAvailable && !updater.isBannerDismissed && !isUpdateModalOpen}
        isUpdating={updater.status === 'updating'}
        remoteBuild={updater.remoteBuild}
        onApplyUpdate={() => void updater.applyWebUpdate()}
        onDismiss={updater.dismissBanner}
      />
      <AppUpdateModal
        open={isUpdateModalOpen}
        currentBuild={updater.currentBuild}
        remoteBuild={updater.remoteBuild}
        updateAvailable={updater.updateAvailable}
        swPending={updater.swPending}
        status={updater.status}
        lastCheckedAt={updater.lastCheckedAt}
        errorMessage={updater.errorMessage}
        onClose={() => setIsUpdateModalOpen(false)}
        onCheckUpdates={() => void updater.checkForUpdates(true)}
        onApplyUpdate={() => void updater.applyWebUpdate()}
      />
      <AppUpdateSuccessToast
        visible={updater.justUpdated}
        buildId={updater.currentBuild.buildId}
        onDismiss={updater.dismissJustUpdated}
      />
      <OfflineIndicator />
      <SpotlightCommandPalette
        open={spotlightOpen}
        locale={locale}
        onClose={() => setSpotlightOpen(false)}
        onSelect={handleSelectSpotlightItem}
      />
    </div>
  );
}
