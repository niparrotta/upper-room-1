# Match Spanish Text to RV1909 Audio

## What & Why
Spanish audio uses Reina-Valera 1909 (RV1909) via WordProject. The Spanish text fallback in the audio Bible route currently uses RV1960 instead of RV1909, so the text and audio don't match. The RV1909 constant already exists in `bolls-bible-api.ts` — the fallback just needs to point at it.

## Done looks like
- Spanish users hear and read Reina-Valera 1909 in both the audio read-along and text reading views.
- No version mismatch between audio and text for Spanish, whether IQ Bible is up or down.

## Out of scope
- Any changes to English or Italian.
- Changing the audio source.

## Steps
1. **Fix the audio Bible route** — In `/api/bible/chapter/:bookName/:chapter`, change the Spanish Bolls.life text fallback from `BOLLS_VERSION_ES` (RV1960) to `BOLLS_VERSION_ES_RV1909` (RV1909).

2. **Fix the digital Bible route** — In `/api/bible/chapters/:chapterId`, apply the same change so the text-only reading view also uses RV1909 for Spanish.

## Relevant files
- `server/routes.ts:2199-2216`
- `server/routes.ts:2046-2069`
- `server/bolls-bible-api.ts:5-8`
