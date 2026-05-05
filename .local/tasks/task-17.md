---
title: Fix Italian daily reading language
---
# Fix Italian Bible Text Routing

  ## What & Why
  Italian users see English scripture text instead of Italian on the Home page (daily reading / Read Along) and in the Library pages. Root cause: `i18n.language` returns the browser's full locale tag (`it-IT`) when the browser language detector runs before the user's saved settings load. Five client-side API calls send this un-normalized value to the server. The server checks `language === 'it'` with exact equality, which fails for `it-IT`, so the request falls through to the English/Spanish Bible API instead of the Italian Bolls Bible API.

  ## Done looks like
  - Italian users see Italian scripture text in daily reading and Library pages, both on first load and after settings load
  - Spanish users with region-qualified locale (e.g. `es-MX`) are also unaffected (server uses `startsWith`)
  - English users are unaffected

  ## Out of scope
  - Audio playback language (IQ Bible audio only covers English/Spanish; Italian audio is not available)
  - UI string translations (separate i18n system, already working correctly)

  ## Tasks
  1. **Normalize language on the client** — In Home.tsx, Library.tsx, and ReadingLibrary.tsx, change every raw `i18n.language` used to build a Bible API URL to use `i18n.language?.split('-')[0]` so region suffixes are stripped before the request is sent. There are 5 occurrences across those three files.

  2. **Harden the server language check** — In server/routes.ts, change both occurrences of `language === 'it'` to `language?.startsWith('it')` so the Italian Bolls Bible route matches any valid Italian locale code.

  ## Relevant files
  - `client/src/pages/Home.tsx:102,585`
  - `client/src/pages/Library.tsx:67`
  - `client/src/pages/ReadingLibrary.tsx:123,322`
  - `server/routes.ts:1862,1974`