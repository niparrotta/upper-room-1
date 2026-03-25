import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const CACHE_BUST_VERSION = 'v7';

function safeLocalStorage(action: 'get' | 'set', key: string, value?: string): string | null {
  try {
    if (action === 'get') return localStorage.getItem(key);
    if (action === 'set' && value !== undefined) localStorage.setItem(key, value);
  } catch {}
  return null;
}

async function initNativePlugins() {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return;

    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setBackgroundColor({ color: '#0f172a' });

    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide({ fadeOutDuration: 300 });

    const { App: CapApp } = await import('@capacitor/app');
    const { Browser } = await import('@capacitor/browser');
    const { queryClient } = await import('./lib/queryClient');

    CapApp.addListener('appUrlOpen', async (event) => {
      if (event.url && event.url.includes('auth-callback')) {
        try { await Browser.close(); } catch {}
        await queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      }
    });

    document.addEventListener('click', async (e) => {
      const link = (e.target as Element).closest('a');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (!href.includes('/api/login')) return;
      e.preventDefault();
      const origin = 'https://upperroomlearning.com';
      const fullUrl = href.startsWith('http') ? href : `${origin}${href}`;
      const mobileUrl = fullUrl.includes('mobile=') ? fullUrl : `${fullUrl}&mobile=1`;
      try {
        await Browser.open({ url: mobileUrl, presentationStyle: 'popover' });
      } catch {}
    }, true);

  } catch {}
}

initNativePlugins();

const storedVersion = safeLocalStorage('get', 'cache-bust-done');

if (storedVersion !== CACHE_BUST_VERSION) {
  if ('caches' in window) {
    try {
      caches.keys().then(keys => {
        keys.forEach(key => caches.delete(key));
      }).catch(() => {});
    } catch {}
  }

  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.getRegistrations().then(registrations => {
        registrations.forEach(registration => registration.unregister());
        safeLocalStorage('set', 'cache-bust-done', CACHE_BUST_VERSION);
        window.location.reload();
      }).catch(() => {
        safeLocalStorage('set', 'cache-bust-done', CACHE_BUST_VERSION);
      });
    } catch {
      safeLocalStorage('set', 'cache-bust-done', CACHE_BUST_VERSION);
    }
  } else {
    safeLocalStorage('set', 'cache-bust-done', CACHE_BUST_VERSION);
  }
} else {
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.getRegistrations().then(registrations => {
        registrations.forEach(registration => registration.update());
      }).catch(() => {});
    } catch {}
  }
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
