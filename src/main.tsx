import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {
  notifySwNeedRefresh,
  registerSwUpdateHandler,
  stripCacheBustParamFromWindow,
} from './utils/appUpdater.ts';
import {canAttemptChunkReload} from './utils/lazyWithRetry.ts';

if (typeof window !== 'undefined') {
  stripCacheBustParamFromWindow();

  // Pause CSS infinite animations whenever the tab is hidden to stop background GPU drain
  const syncTabHidden = () => {
    document.documentElement.dataset.tabHidden = document.hidden ? 'true' : 'false';
  };
  syncTabHidden();
  document.addEventListener('visibilitychange', syncTabHidden);

  if (import.meta.env.DEV && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          void reg.unregister();
        }
      })
      .catch(() => {});
    if ('caches' in window) {
      void window.caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
        .catch(() => {});
    }
  } else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        notifySwNeedRefresh();
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        window.setInterval(() => {
          if (typeof navigator !== 'undefined' && navigator.onLine && !document.hidden) {
            void registration.update().catch(() => {});
          }
        }, 3 * 60 * 1000);
      },
    });
    registerSwUpdateHandler(updateSW);
  }

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    if (canAttemptChunkReload(window.sessionStorage)) {
      window.location.reload();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
