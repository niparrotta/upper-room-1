# Fix Mini Player Auto-Advance on Navigation

## What & Why
When listening to Today's Reading and navigating to another page (e.g. Friends), the mini player continues playing the current chapter — but when that chapter finishes, it does not auto-advance to the next one. The audio just stops silently.

Root cause: `HomeAudioBiblePlayer` pre-registers only the immediately next chapter via `setAutoAdvanceTrack`. Its cleanup function calls `setAutoAdvanceTrack(null)` when the component unmounts (i.e. when the user navigates away). So when the current chapter ends while the user is on a different page, `autoAdvanceTrackRef` is null and the audio engine calls `setHasEnded(true)` instead of advancing.

The `GlobalAudioContext` already has a `setChapterQueue` / `chapterQueueRef` mechanism designed to hold the full sequence of chapters and drive auto-advance independently of which page is mounted — but Today's Reading never populates it.

## Done looks like
- User starts Today's Reading, navigates to any other page (Friends, Library, etc.), and the mini player continues auto-advancing through chapters exactly as it does when listening from the Home page.
- The last chapter in the reading plan still triggers the day-complete flow (no regression).
- The existing behaviour when listening from the Home page is unchanged.

## Out of scope
- Changes to Library.tsx audio-bible auto-advance (it uses `setAutoAdvanceTrack` separately and should remain untouched).
- Any UI changes to the mini player itself.

## Tasks
1. **Populate the chapter queue at session start** — When Today's Reading playback begins (or the Home page mounts with a reading plan), call `setChapterQueue` with the full ordered list of `AudioTrack` objects for all remaining chapters in today's plan. Update the `GlobalAudioContext`'s `handleEnded` logic to consume from `chapterQueueRef` when `autoAdvanceTrackRef` is null and the context is `today_reading`.

2. **Remove the destructive cleanup** — In `HomeAudioBiblePlayer`, the `useEffect` that calls `setAutoAdvanceTrack` has a cleanup that calls `setAutoAdvanceTrack(null)`. Remove (or conditionally skip) that cleanup so navigating away does not wipe the next-chapter registration. Since the queue in GlobalAudioContext is now the source of truth, the single-step pre-registration can be retained for the iOS session-keep-alive benefit, but the cleanup must not nuke the queue.

3. **Verify last-chapter day-complete path** — Ensure the final chapter of the reading plan (which has no next track) still correctly falls through to `setHasEnded(true)` → the day-complete modal. Test that the queue drains correctly and doesn't loop or skip chapters.

## Relevant files
- `client/src/contexts/GlobalAudioContext.tsx`
- `client/src/pages/Home.tsx:440-478`
