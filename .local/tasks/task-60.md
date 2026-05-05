---
title: Restore Today's Reading state on nav tap
---
# Restore Today's Reading state on nav tap

## What & Why

When a user starts Today's Reading, navigates to another page, then taps
"Today's Reading" in the nav bar, they see the "tap to start" hero screen
instead of the in-progress player showing the chapter they were listening to.

Root cause: Home.tsx mounts fresh on every navigation. On mount, React runs
all effects in declaration order. The `displayDay` effect (declared later than
the recovery effect) calls `setHasStartedPlaying(false)`, which runs AFTER the
recovery effect that sets it to `true` — so the reset wins and the in-progress
player never shows.

The fix is a one-line guard in the `displayDay` effect: skip the
`setHasStartedPlaying(false)` call when `globalAudio.currentTrack.sourceRoute`
is `'/'` (meaning audio is actively coming from Today's Reading). Use a ref
to avoid stale closures. The existing sync and recovery effects can then
restore `currentChapterIndex` and `hasStartedPlaying` without being overridden.

Note: the mini player and the nav button both call `navigate('/')` identically,
so this fix covers both return paths with one change.

## Done looks like

- User starts Today's Reading on chapter 3, navigates to Profile, taps
  "Today's Reading" in the nav — immediately sees chapter 3 in the player,
  audio still playing, no flash of the start screen.
- Works whether listening to chapter 1 (index 0) or any later chapter.
- Navigating back after Today's Reading is fully complete still shows the
  "Today Complete" screen (that check is rendered before `hasStartedPlaying`
  so it is unaffected).
- Audio Bible mini player navigation is unchanged (`sourceRoute` is not `/`).

## Out of scope

- Persisting playback position across full app restarts.
- Any changes to GlobalAudioContext, the mini player, or the nav component.

## Tasks

1. **Guard the displayDay reset** — In the `displayDay` effect in Home.tsx,
   wrap the `setHasStartedPlaying(false)` call so it only fires when no
   Today's Reading track is active. Read the track value through a stable ref
   (e.g. store `globalAudio.currentTrack` in a `useRef` that is kept current
   each render) so the effect does not need `currentTrack` in its dep array.

2. **Verify sync and recovery effects are sufficient** — Confirm the existing
   sync effect (restores `currentChapterIndex` and `hasStartedPlaying` for
   chapters after index 0) and the recovery effect (restores `hasStartedPlaying`
   for the chapter-0 case) are working correctly once the displayDay guard is
   in place. Remove any redundant state-setting that is no longer needed.

## Relevant files

- `client/src/pages/Home.tsx:916-960,1094-1145`
- `client/src/contexts/GlobalAudioContext.tsx`