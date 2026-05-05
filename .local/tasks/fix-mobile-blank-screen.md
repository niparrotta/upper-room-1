# Fix Mobile Loading Ring / Startup Hang

## What & Why
Users on mobile (and sometimes web) see a loading ring that spins indefinitely — often for over a minute — when the app first opens. Recent changes made this worse. Multiple compounding issues were identified:

1. **No auth loading screen in AppLayout** — when `authLoading` is true, `AppLayout` renders nothing visible while waiting. On slow mobile connections this shows as a blank screen or stalled ring.
2. **Cache-bust reload race condition** — in `main.tsx`, `window.location.reload()` is called inside an async Promise callback AFTER `createRoot` has already mounted the app. On mobile browsers with service workers, this can cause a reload loop.
3. **Top-level static Capacitor imports in App.tsx** — `Capacitor`, `StatusBar`, and `Style` are statically imported at the top of `App.tsx`. If any of these imports stall or throw on a mobile WebView cold start, the entire module fails to load and React never mounts — causing a permanent loading ring.
4. **Lazy-loaded page chunks with no timeout or retry** — all pages use React `lazy()`. If the network stalls while downloading a JS chunk on mobile, the `<Suspense>` loading ring spins forever with no error recovery or retry.
5. **WebSocket token fetch with no timeout** — `RealtimeContext` fires `fetch("/api/ws/token")` on every auth state change with no `AbortSignal.timeout`. On a slow mobile connection this can hang silently for a long time.
6. **`recheckPushRegistration` fires on every auth change** — added in the recent push notification work, this fires a server fetch on every app open, adding unnecessary network pressure at startup.
7. **`MilestoneDetector` localStorage access without try-catch** — direct `localStorage.getItem` can throw in Safari with strict privacy settings, crashing the component.

## Done looks like
- The app shows a visible loading screen (dark background with spinner) immediately on open — no blank screen or eternal ring on any device
- The app loads reliably on mobile and web regardless of privacy settings, service worker state, or connection speed
- If a JS chunk fails to load, a retry or "Refresh" prompt appears instead of an endless spinner
- If a JS crash occurs, the error boundary shows "Something went wrong" with a refresh button
- Startup feels snappy with no unnecessary network calls blocking the first paint

## Out of scope
- Changing any visual design or layout
- Fixing token refresh failures for logged-out users (separate auth issue)

## Steps
1. **Add a visible loading state to AppLayout** — when `authLoading` is true, show a full-screen dark background with a centered spinner instead of rendering nothing.
2. **Fix the cache-bust reload race in main.tsx** — move `createRoot` / `render` into the `else` branch so the app only mounts AFTER the reload decision is made and only if no reload is triggered.
3. **Convert Capacitor imports in App.tsx to dynamic** — replace the static `import { Capacitor } from "@capacitor/core"` and `import { StatusBar, Style } from "@capacitor/status-bar"` with dynamic imports inside the `useEffect` that already checks `isNativeIOS`. This prevents any import-time crash from hanging the app on non-native platforms.
4. **Add timeout and retry to lazy chunk loading** — wrap each `lazy()` import with a helper that aborts after a timeout and retries up to 2 times, then falls back to an error boundary with a "Refresh" button if all retries fail.
5. **Add AbortSignal.timeout to the WebSocket token fetch** — in `RealtimeContext`, add a 5-second abort timeout to the `/api/ws/token` fetch so a slow server response doesn't hang the connection attempt indefinitely.
6. **Throttle recheckPushRegistration** — in `App.tsx`, add a guard so `recheckPushRegistration` runs at most once per session (e.g., using a module-level flag), not on every `isAuthenticated` change.
7. **Wrap MilestoneDetector localStorage in try-catch** — guard the `localStorage.getItem` call in `MilestoneDetector.tsx` to prevent crashing on Safari with strict privacy settings.

## Relevant files
- `client/src/main.tsx`
- `client/src/App.tsx`
- `client/src/contexts/RealtimeContext.tsx`
- `client/src/components/MilestoneDetector.tsx`
- `client/src/lib/pushNotifications.ts`
