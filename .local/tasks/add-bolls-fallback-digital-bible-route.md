# Add Text Fallback to Digital Bible Route

## What & Why
The `/api/bible/chapters/:chapterId` route (used for text-only reading, not the audio read-along) has no fallback when IQ Bible is unavailable. It simply returns a 404. The audio read-along route already has a working Bolls.life fallback, but this text-only route was missed. With IQ Bible currently down, this is causing blank text in the app for English and Spanish users using the digital/text reading view.

## Done looks like
- When IQ Bible is down or returns no verses, the digital Bible route falls back to Bolls.life (KJV for English, RV1909 then RV1960 for Spanish) exactly like the audio route already does.
- Text is shown to users even while IQ Bible is offline.
- Italian is unaffected (already always uses Bolls.life).
- The response shape and fields remain the same so the frontend needs no changes.

## Out of scope
- Changing any frontend components.
- Adding a fallback to any other route.
- Permanent replacement of IQ Bible — this is a resilience fix, IQ Bible remains the primary source.

## Steps
1. **Add Bolls.life fallback** — In the `/api/bible/chapters/:chapterId` route, after the IQ Bible `getChapter` call returns empty or throws, add the same Bolls.life fallback logic that already exists in `/api/bible/chapter/:bookName/:chapter`: try RV1909 for Spanish first, then RV1960; use KJV for English. Return the text in the same response shape.

2. **Add a clear log line** — When the fallback fires, log `[DigitalBible] IQ Bible unavailable — serving Bolls.life fallback (version)` so it's visible in production.

## Relevant files
- `server/routes.ts:1990-2074`
- `server/routes.ts:2132-2236`
- `server/bolls-bible-api.ts`
