# Fix Bible Audio & Text Language Routing

## What & Why
There are two confirmed bugs causing the wrong audio or text to be served for non-English languages:

1. **Audio-only route ignores language** — `/api/bible/audio/:bookName/:chapter` never reads the `language` query parameter. It always calls IQ Bible and returns English KJV audio, even for Italian and Spanish users. Any code path that hits this endpoint instead of the combined `/api/bible/chapter/` route will play English audio regardless of the user's language.

2. **Spanish version mismatch on text fallback** — The primary Spanish text path uses Reina-Valera 1909 (IQ Bible). If IQ Bible text is unavailable and the Bolls.life fallback is used, it silently switches to Reina-Valera 1960. A user could end up hearing RV1909 audio while reading RV1960 text.

## Done looks like
- Italian users always receive Italian audio (WordProject NR06) and Italian text (Bolls.life NR06) from every Bible endpoint, with no English bleeding through.
- Spanish users always receive Spanish audio (IQ Bible RV1909) and Spanish text. If the primary IQ Bible text call fails, the Bolls.life fallback also uses RV1909 (or, if RV1909 is unavailable on Bolls.life, falls back to RV1960 with a clear log warning rather than silently).
- English users are unaffected.
- No route returns content from a different language than was requested.

## Out of scope
- Adding new Bible translations or languages.
- Changing the UI for translation selection (covered in other tasks).
- Fixing audio availability for books where WordProject doesn't have Italian audio.

## Steps
1. **Audit all frontend callers** — Check all components and contexts (`GlobalAudioContext.tsx`, `Home.tsx`, `Library.tsx`, `ReadingLibrary.tsx`, etc.) to determine which ones call `/api/bible/audio/` vs `/api/bible/chapter/`. Document findings.

2. **Fix the audio-only route** — Add a `language` query parameter to `/api/bible/audio/:bookName/:chapter`. For Italian, return a proxied WordProject audio URL (same logic as the combined route). For Spanish, ensure IQ Bible is called with `rv1909`. For English, keep current behaviour. If the route is unused by the frontend, add a deprecation warning log and note it for removal.

3. **Fix the Spanish fallback version** — When the Bolls.life text fallback fires for Spanish, attempt to use RV1909 if Bolls.life supports it. If Bolls.life only has RV1960, keep the RV1960 fallback but add a clear console warning noting the version mismatch, so it is visible in production logs.

4. **Verify with a server-side smoke test** — Add brief integration-style log statements (or a manual curl test plan in a comment) for each language path in both the audio-only and combined routes to confirm the correct version ID is being used before and after the fix.

## Relevant files
- `server/routes.ts:2093-2128`
- `server/routes.ts:2132-2236`
- `server/routes.ts:1990-2074`
- `server/iq-bible-api.ts:290-303`
- `server/bolls-bible-api.ts`
- `client/src/contexts/GlobalAudioContext.tsx`
- `client/src/pages/Home.tsx`
- `client/src/pages/Library.tsx`
- `client/src/pages/ReadingLibrary.tsx`
