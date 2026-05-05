---
title: Fix published site: SW cache + WKWebView CSS
---
# Fix Published Site: SW Cache + WKWebView Load

  ## What & Why
  The preview (dev) works fine. The published site at upperroomlearning.com is what the iOS WKWebView loads. The problem is a stale service worker cached in WKWebView from a previous visit. When the SW update cycle fires (new version found → install → controllerchange → window.location.reload()), WKWebView gets stuck — showing a blank or broken screen.

  Root fix: bump service worker version numbers so all existing clients clear caches and re-register clean. Also remove background-attachment:fixed which is unreliable in WKWebView, and restore height:100% on html/body/root to prevent WKWebView layout collapse.

  ## Done looks like
  - Published site loads correctly in the iOS app (no blank screen)
  - Service worker updates cleanly without causing a reload loop
  - Background CSS does not cause WKWebView rendering issues

  ## Out of scope
  - Changing how the service worker caches media
  - Changing any feature beyond SW versioning and background CSS

  ## Tasks
  1. Bump service worker and cache bust versions — In sw.js increment CACHE_VERSION from v34 to v35. In use-offline.ts and notifications.ts increment the registration query param from ?v=12 to ?v=13. In main.tsx increment CACHE_BUST_VERSION from v24 to v25.

  2. Fix html background CSS for WKWebView — Remove background-attachment:fixed from the html rule (unreliable in WKWebView). Restore height:100% to html,body,#root. Keep the star image on the html element with cover and no-repeat; the html element background covers the full viewport canvas regardless of scroll.

  ## Relevant files
  - client/public/sw.js:1-5
  - client/src/hooks/use-offline.ts:32
  - client/src/lib/notifications.ts:26
  - client/src/main.tsx:5
  - client/src/index.css:215-235