# Fix Service Worker Killing Audio Playback

## What & Why
The service worker is force-reloading the page while audio is playing, killing playback for all users (confirmed in browser logs). Four compounding bugs cause this: (1) `self.skipWaiting()` is called in the SW install handler so every update activates instantly, (2) `registration.update()` is triggered on every page load in two separate places, (3) the `__upperRoomIsPlaying` safety guard is a race condition because the flag is set inside a React `useEffect` that hasn't mounted yet when the SW `controllerchange` fires, and (4) the SW version strings are out of sync across three files causing the browser to continuously treat the SW as having a new version.

## Done looks like
- Audio continues uninterrupted when a user opens or returns to the app
- No page reloads occur during audio playback under any conditions
- The browser console no longer shows "[SW] Reloading for new version." during or after audio starts
- The app still updates correctly when a new version is deployed (SW updates silently, no reload required)

## Out of scope
- Rebuilding the audio playback logic (it is architecturally sound)
- Splitting Today's Reading and Audio Bible into separate playback contexts (not needed)
- Any changes to queue, chapter advance, or MediaSession logic

## Tasks

1. **Remove `self.skipWaiting()` from the SW install handler** — the service worker in `client/public/sw.js` calls `self.skipWaiting()` unconditionally on install, causing it to activate and claim all clients immediately on every update. Remove this call from the install handler so that the SW only skips waiting when explicitly told to via the `SKIP_WAITING` message.

2. **Eliminate the auto-reload on `controllerchange`** — in `use-offline.ts`, the `controllerchange` listener calls `window.location.reload()`. This must be removed entirely. Instead, the new service worker should silently take over and the user will get the new version naturally on their next navigation. Do not replace it with any other reload-on-update logic.

3. **Remove the duplicate `registration.update()` in `main.tsx`** — `main.tsx` calls `registration.update()` on all existing registrations on every page load (lines 112-116). This is the second trigger for SW updates. Remove this block. The SW browser spec already checks for updates automatically on navigation; manual `update()` calls on every load are redundant and dangerous.

4. **Sync the SW version strings** — align `CACHE_VERSION` in `sw.js`, the `?v=` query param in `use-offline.ts`, and `CACHE_BUST_VERSION` in `main.tsx` so they all reflect the same version. Increment `CACHE_VERSION` in `sw.js` to force a clean one-time cache clear for all existing users (to flush the broken state), then match the query param and bust version to that same value.

5. **Harden the `__upperRoomIsPlaying` flag** — move the flag out of a React `useEffect` into a synchronous write that happens on every audio element `play` and `pause` event (directly on the HTMLAudioElement event listeners in `GlobalAudioContext`, before React state is involved). This way the flag is always accurate even before React mounts. While we're eliminating the reload entirely (step 2), this hardening ensures the flag is reliable for any future SW messaging use.

## Relevant files
- `client/public/sw.js:1-56`
- `client/src/hooks/use-offline.ts:25-80`
- `client/src/main.tsx:83-117`
- `client/src/contexts/GlobalAudioContext.tsx:97-352,736-738`
