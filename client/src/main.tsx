import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const CACHE_BUST_VERSION = 'v9';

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

    try {
      document.cookie = 'cap_native=1; path=/; max-age=31536000; SameSite=Lax';
    } catch {}

    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setBackgroundColor({ color: '#0f172a' });

    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide({ fadeOutDuration: 300 });

    const { App: CapApp } = await import('@capacitor/app');
    const { queryClient } = await import('./lib/queryClient');

    const exchangeAuthCode = async (url: string) => {
      if (!url || !url.includes('auth-callback')) return;
      const match = url.match(/[?&]code=([^&]+)/);
      const code = match ? decodeURIComponent(match[1]) : null;
      if (!code) return;
      try {
        const exchangeRes = await fetch(`/api/auth/mobile-exchange?code=${encodeURIComponent(code)}`, {
          credentials: 'include',
        });
        if (exchangeRes.ok) {
          await queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        } else {
          console.error('[auth] exchange failed:', exchangeRes.status);
        }
      } catch (e) {
        console.error('[auth] exchange error:', e);
      }
    };

    CapApp.addListener('appUrlOpen', async (event) => {
      if (event.url) await exchangeAuthCode(event.url);
    });

    const launchData = await CapApp.getLaunchUrl();
    if (launchData?.url) {
      await exchangeAuthCode(launchData.url);
    }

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
