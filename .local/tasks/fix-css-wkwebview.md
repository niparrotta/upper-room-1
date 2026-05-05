# Fix Published Site: SW Cache + WKWebView Load

  ## What & Why
  The preview (dev) works fine. The published site at upperroomlearning.com is what the iOS WKWebView loads. The problem is a stale service worker cached in WKWebView from a previous visit. When the SW update cycle fires (new version found → install → controllerchange → window.location.reload()), WKWebView gets stuck because the reload triggers another SW check which can fail — showing a blank or broken screen.

  The root fix: bump service worker version numbers so all existing clients are forced to clear caches and re-register clean. Also keep the CSS fix safe for WKWebView (remove background-attachment:fixed which is unreliable in WKWebView).

  ## Done looks like
  - Published site loads correctly in the iOS app (WKWebView shows the app)
  - Service worker updates cleanly without causing a blank screen on reload
  - Background CSS does not cause WKWebView rendering issues

  ## Out of scope
  - Changing how the service worker caches media
  - Changing any feature beyond the background CSS and SW versioning

  ## Tasks
  1. **Bump service worker and cache bust version** — In sw.js increment CACHE_VERSION from v34 to v35. In use-offline.ts and notifications.ts increment the registration query param from ?v=12 to ?v=13. In main.tsx increment CACHE_BUST_VERSION from v24 to v25. This forces every client (including WKWebView) to clear old caches and re-register fresh.

  2. **Remove background-attachment:fixed from html CSS** — In index.css, remove the background-attachment:fixed property from the html rule and replace with a scroll-safe background approach (cover + no-repeat is fine since the html element background covers the full viewport canvas regardless of scroll when min-height is sufficient). Restore height:100% to html,body,#root to prevent WKWebView layout collapse.

  ## Relevant files
  - `client/public/sw.js:1-5`
  - `client/src/hooks/use-offline.ts:32`
  - `client/src/lib/notifications.ts:26`
  - `client/src/main.tsx:5`
  - `client/src/index.css:215-235`
  