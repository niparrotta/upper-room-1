# Fix Replay Button Doing Nothing

## What & Why
When a user presses "Replay Today's Reading" after finishing, nothing happens — the button appears to be a no-op. The root cause is a re-entrancy bug: `handleReplayStart` sets `todayCompleted = false`, which immediately triggers a `useEffect` that calls `triggerTodayComplete`. Since all chapters are still present in the module-level `sessionCompletedChapters` Set and audio is not playing (it was stopped on first completion), `triggerTodayComplete` passes all its guards and immediately flips `todayCompleted` back to `true`, cancelling the replay before playback even starts.

## Done looks like
- Pressing "Replay Today's Reading" starts the audio from chapter 1 and shows the player UI.
- The chapter list resets (checkmarks cleared) so the user can see progress through the replay.
- When the replay finishes all chapters a second time, the "Today Complete" overlay returns normally.

## Out of scope
- Persisting a second completion to the server (replay is local only).
- Any other changes to the replay UI or button placement.

## Tasks
1. **Clear in-session completion state on replay** — In `handleReplayStart`, clear `sessionCompletedChapters` and reset `genuineCompletedIndices` so that `triggerTodayComplete` finds `allDone = false` and does not immediately re-fire.
2. **Guard `triggerTodayComplete` against replay re-entry** — Add a check at the top of `triggerTodayComplete` so it returns early if `hasRequestedReplayRef.current` is true. This is a belt-and-suspenders guard alongside step 1.
3. **Reset replay ref after second completion** — In the `goToNextChapter` / end-of-day path, clear `hasRequestedReplayRef.current` so the completion overlay returns correctly after the replay finishes all chapters.

## Relevant files
- `client/src/pages/Home.tsx:1477-1488,1541-1581`
- `client/src/hooks/use-chapter-tracking.ts:17`
