# Persist Audio URL Cache to Database

## What & Why
Each time a Bible chapter is requested, the server calls the IQ Bible API to resolve the audio CDN URL. Those resolved URLs are only stored in server memory, so every server restart wipes the cache and forces fresh API calls for every chapter — adding several seconds of delay before audio can start. Storing the cache in the database means the URLs survive restarts and audio loads near-instantly on subsequent plays.

## Done looks like
- After the first successful resolution of a chapter's audio URL, playing that chapter again (even after a server restart) starts loading audio immediately without waiting for the external IQ Bible API call
- Today's reading audio URLs are pre-fetched at server startup so they are ready before anyone presses play
- No visible change to the UI — audio simply starts faster

## Out of scope
- Changing the audio proxy architecture (still needed for iOS CORS)
- Fixing the placeholder URL (covered by task #112)
- CDN domain auto-detection (covered by task #113)

## Steps
1. **Add `audio_url_cache` table** — Add a new table to `shared/schema.ts` with columns for `bookId`, `chapterId`, `versionId` (composite unique key), `audioUrl`, and `cachedAt`. Run the migration.

2. **Add DB cache read/write to storage** — Add two methods to `IStorage` and `DatabaseStorage` in `server/storage.ts`: one to look up a cached URL by the composite key, and one to upsert (insert or update) a resolved URL.

3. **Wire DB cache into `getAudioNarration`** — In `server/iq-bible-api.ts`, after the in-memory cache miss, check the DB cache before calling the IQ Bible API. On a fresh API response, write the URL to both the in-memory cache and the DB cache.

4. **Pre-warm cache at server startup** — After startup tasks in `server/routes.ts`, resolve and cache audio URLs for today's reading chapters in the background so they are ready when users open the app.

## Relevant files
- `shared/schema.ts`
- `server/storage.ts`
- `server/iq-bible-api.ts`
- `server/routes.ts:2040-2076`
