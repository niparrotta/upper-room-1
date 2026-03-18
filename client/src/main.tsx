import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Force clear ALL caches and update service worker - one-time nuclear cache bust
const CACHE_BUST_VERSION = 'v6';
const cacheKey = 'cache-bust-done';
const storedVersion = localStorage.getItem(cacheKey);

if (storedVersion !== CACHE_BUST_VERSION) {
  console.log('[CacheBust] Clearing all caches, version:', CACHE_BUST_VERSION);
  
  // Clear all caches
  if ('caches' in window) {
    caches.keys().then(keys => {
      keys.forEach(key => {
        console.log('[CacheBust] Deleting cache:', key);
        caches.delete(key);
      });
    });
  }
  
  // Unregister all service workers and re-register fresh
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(registrations => {
      registrations.forEach(registration => {
        console.log('[CacheBust] Unregistering service worker');
        registration.unregister();
      });
      // Mark as done so we don't do this every time
      localStorage.setItem(cacheKey, CACHE_BUST_VERSION);
      // Reload to get fresh content
      window.location.reload();
    });
  } else {
    localStorage.setItem(cacheKey, CACHE_BUST_VERSION);
  }
} else {
  // Normal service worker update check
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(registrations => {
      registrations.forEach(registration => {
        registration.update();
      });
    });
  }
}

createRoot(document.getElementById("root")!).render(<App />);
