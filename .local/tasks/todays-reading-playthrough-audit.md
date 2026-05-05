# Today's Reading End-to-End Playthrough Fix

## What & Why
A thorough audit of the Today's Reading page revealed three specific scenarios where playback can stall or stop before completing all chapters. These need to be fixed so any plan — community, personal, any chapter count, any pace — plays all the way through without user intervention.

## Done looks like
- A reading session that includes a chapter with no available audio automatically skips it and plays the next chapter, rather than showing "Audio not available" and freezing
- If a chapter fails to load over the network during the queue-based auto-advance, the player recovers by trying the next queued chapter rather than stopping on an error screen
- If `canplay` never fires after a chapter transition (e.g., the audio file is reachable but the browser hangs loading it), a timeout kicks in after ~8 seconds and either retries or advances past the stuck chapter — the player never hangs indefinitely in a loading spinner

## Out of scope
- Changes to the reading plan data or audio file hosting
- Redesigning the player UI
- Offline/cached audio handling beyond what already exists

## Tasks

1. **Auto-skip chapters with no audio during auto-play** — In `HomeAudioBiblePlayer`, detect when `chapterData` has resolved with no `audioUrl` (and `!chapterData.audioComingSoon`) while `autoPlay` is true, and fire `onEnded` automatically after a short delay so the next chapter starts without user input. Guard against firing `onEnded` multiple times per chapter.

2. **Queue advance error recovery** — In `GlobalAudioContext`, when `onNextError` fires during a queue-based chapter transition (the next chapter's audio fails to load from the network), instead of leaving the player on an error screen, set `hasEnded = true` so the `HomeAudioBiblePlayer` fallback path fires `onEnded` and the component-level auto-play advances past the bad URL. Reset `isTransitioningRef` and `isAdvancingRef` correctly so subsequent chapters can still play.

3. **`canplay` timeout in queue advance** — In `GlobalAudioContext`'s `handleEnded` transition block, add a timeout (around 8 seconds) that fires if `canplay` has not arrived for the next chapter. On timeout, clean up the listeners and fall back the same way as `onNextError` — set `hasEnded = true` so the UI can recover. This prevents a permanent spinner when audio is reachable but the browser stalls buffering.

## Relevant files
- `client/src/contexts/GlobalAudioContext.tsx:214-286`
- `client/src/pages/Home.tsx:296-395`
- `client/src/pages/Home.tsx:903-965`
- `client/src/pages/Home.tsx:1294-1356`
- `client/src/pages/Home.tsx:769-814`
