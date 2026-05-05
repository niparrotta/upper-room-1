# Fix Audio Not Loading (API + UI)

## What & Why
Audio is failing to load and play app-wide — the player spins forever with no feedback. Investigation points to three root causes: (1) the `RAPIDAPI_KEY` environment variable may be missing or the IQ Bible API plan may be exhausted/expired, (2) the audio proxy's domain allowlist may be blocking the actual CDN URLs returned by the IQ Bible API, and (3) there is no visible error state shown to users when audio fails.

## Done looks like
- Audio plays successfully when the API key and domain are correctly configured
- If the API key is missing or the API returns an error, the player shows a clear "Audio unavailable" message instead of spinning indefinitely
- Server logs clearly record when and why audio requests fail (API key missing, API error status, blocked domain, etc.)
- The audio proxy allowlist correctly includes all domains that IQ Bible audio files are served from

## Out of scope
- Switching to a different audio Bible provider
- Fixing the placeholder soundhelix.com URL in the today's reading data (separate issue)

## Steps
1. **Diagnose the RAPIDAPI_KEY** — Check whether `RAPIDAPI_KEY` is set as an environment variable on the server. If it is missing, add it. If it is present, make a direct test call to the IQ Bible audio endpoint and log the raw API response status and body to confirm whether the key is valid and the plan has quota remaining.

2. **Fix the audio proxy domain allowlist** — Inspect a real audio URL returned by the IQ Bible API (`data.fileName`) and confirm what CDN domain it uses. Update the allowlist in the `/api/audio-proxy` route to include the correct domain(s). Make the check more robust so a domain change doesn't silently break things again.

3. **Add server-side error logging** — Ensure every failure path in the audio chain (key missing, API non-200, blocked domain, proxy fetch failure) logs a clear, consistent message with enough detail to diagnose remotely without touching the app.

4. **Add a UI error state** — In `GlobalAudioContext.tsx` and the player UI, detect when an audio URL fetch returns an error (404, 503, etc.) or when the audio element fails to load after a reasonable timeout, and surface a visible "Audio unavailable — please try again" message instead of the infinite loading spinner.

## Relevant files
- `server/iq-bible-api.ts`
- `server/routes.ts:2050-2075,2080-2160,2822-2875`
- `client/src/contexts/GlobalAudioContext.tsx`
- `client/src/components/GlobalMiniPlayer.tsx`
