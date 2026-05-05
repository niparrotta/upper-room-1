---
title: Fix Read Along text fallback (IQ Bible down)
---
# Fix Read Along Text Fallback

## What & Why
The Read Along overlay on Today's Reading and Audio Bible pages fails to open, instead showing the mini player. The root cause: English and Spanish text content comes exclusively from IQ Bible, which is currently down (MySQL crash on their server). When `getChapter()` returns no verses, `textContent` is empty, the overlay condition is never met, and the mini player appears instead.

The bolls.life API (free, no key, already integrated for Italian) supports English (KJV) and Spanish (RVR60). Adding it as a text fallback will restore Read Along for all users while IQ Bible remains down.

## Done looks like
- Tapping the Read Along toggle on Today's Reading opens the full-screen overlay with scripture text, not the mini player
- Tapping Read Along in the Audio Bible page also shows the overlay
- English uses KJV text from bolls.life when IQ Bible text is unavailable
- Spanish uses RVR60 text from bolls.life when IQ Bible text is unavailable
- Italian is unchanged (already uses bolls.life)

## Out of scope
- Fixing IQ Bible itself (external server, not in our control)
- Changing the audio fallback (already working via WordProject CDN)
- Changing the version shown to the user (display label stays the same)

## Steps
1. **Extend bolls-bible-api.ts** — Add exported constants for the English (KJV) and Spanish (RVR60) version codes so callers can reference them cleanly.

2. **Add text fallback in the chapter API route** — In the `/api/bible/chapter/:bookName/:chapter` route, after fetching verses from IQ Bible, if the result is empty or the call fails, fall back to `bollsBible.getChapterText()` with `KJV` for English and `RVR60` for Spanish. Keep the audio URL from the existing WorkdProject/IQ Bible logic unchanged.

3. **Verify overlay renders** — Confirm that with the fallback in place, `textContent` is non-empty, `readAlongParagraphs` populates, and the FullScreenReadAlongOverlay renders on both Today's Reading and Audio Bible pages.

## Relevant files
- `server/bolls-bible-api.ts`
- `server/routes.ts:2086-2170`
- `client/src/pages/Home.tsx:519-526,1519-1529`
- `client/src/pages/Library.tsx:1001-1017`