import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { isCapacitorNative } from "@/lib/auth-utils";

const CACHE_BUST_VERSION = 'v38';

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

    // WKWebView + service workers often breaks navigation and asset loading vs Safari; start clean.
    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      } catch {}
    }

    try {
      const { StatusBar, Style } = await import('@capacitor/status-bar');
      await StatusBar.setOverlaysWebView({ overlay: true });
      await StatusBar.setStyle({ style: Style.Light });
    } catch {
      // Must not block splash hide — a failed StatusBar call used to leave a dark screen forever.
    }

    try {
      const { SplashScreen } = await import('@capacitor/splash-screen');
      await SplashScreen.hide({ fadeOutDuration: 300 });
    } catch {
      // Splash may already be hidden by launchAutoHide; ignore.
    }

    try {
      const { App: CapApp } = await import('@capacitor/app');
      const { queryClient } = await import('./lib/queryClient');

      const exchangeCode = async (code: string) => {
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

      // Primary path: code returned via URL query param (WkWebView navigates back
      // to our domain after OAuth; no deep link or appUrlOpen listener needed).
      const urlParams = new URLSearchParams(window.location.search);
      const mobileAuthCode = urlParams.get('mobile_auth_code');
      if (mobileAuthCode) {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
        await exchangeCode(mobileAuthCode);
      }

      const exchangeAuthCode = async (url: string) => {
        if (!url || !url.includes('auth-callback')) return;
        const match = url.match(/[?&]code=([^&]+)/);
        const code = match ? decodeURIComponent(match[1]) : null;
        if (!code) return;
        await exchangeCode(code);
      };

      CapApp.addListener('appUrlOpen', async (event) => {
        if (event.url) await exchangeAuthCode(event.url);
      });

      const launchData = await CapApp.getLaunchUrl();
      if (launchData?.url) {
        await exchangeAuthCode(launchData.url);
      }
    } catch {
      // Deep link / exchange setup is optional for first paint.
    }
  } catch {}
}

initNativePlugins();

const storedVersion = safeLocalStorage('get', 'cache-bust-done');

// Web cache bust + SW unregister reload is for deployed browsers only; it can blank WKWebView in the app.
if (!isCapacitorNative() && storedVersion !== CACHE_BUST_VERSION) {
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
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
