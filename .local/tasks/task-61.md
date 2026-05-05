---
title: Fix screen-lock chapter auto-advance
---
# Fix screen-lock chapter auto-advance

## What & Why

When a user locks their iPhone screen while listening to Today's Reading,
the audio for the current chapter continues playing (iOS background audio),
but the app fails to auto-advance to the next chapter when that chapter ends.

Root cause: Today's Reading advance relies on a multi-step React chain:
  `ended event` -> `setHasEnded(true)` -> React re-render -> `hasEnded` effect
  -> `clearEnded()` + `onEnded()` -> `goToNextChapter()` -> `setCurrentChapterIndex`
  -> HomeAudioBiblePlayer remounts -> play effect -> `globalAudio.play(nextChapter)`
  -> `audio.src = ...` -> `audio.load()` -> `audio.play()`

This chain takes several React render cycles (~100-500ms). During that delay,
iOS considers the audio session "stale" (no audio playing). When `audio.play()`
is finally called in the background, iOS rejects it with `NotAllowedError`
(no user gesture, inactive session) and ch3 never starts.

The Audio Bible (Library) does NOT have this problem because it uses
`setAutoAdvanceTrack` -- the advance happens directly inside the `ended` event
handler, while the audio session is still considered active by iOS.

The fix: for every intermediate Today's Reading chapter (not the last one),
pre-register the next chapter as `autoAdvanceTrack` while the current chapter
is playing. When the current chapter ends, `handleEnded()` immediately loads
and plays the next chapter without any React render cycle delay. The sync
effect in Home.tsx (which watches `globalAudio.currentTrack`) already handles
updating `currentChapterIndex` when the track changes via `autoAdvanceTrack`.

For the LAST chapter only, the existing `hasEnded` -> `goToNextChapter()` React
path is preserved because it handles the completion screen, progress API calls,
and the day-complete modal -- none of which apply to intermediate chapters.

## Done looks like

- User can start Today's Reading (3-chapter or 5-chapter daily plan),
  lock their iPhone screen mid-chapter, and the app automatically advances
  through ALL chapters without requiring the screen to be unlocked between each.
- The completion screen (day complete modal) still appears correctly after the
  final chapter ends.
- Audio Bible (Library) advance behavior is unchanged.
- No chapter oscillation or double-advance regression.

## Out of scope

- Any changes to the Library / Audio Bible advance path.
- Changes to the completion screen logic or journey-day API calls.
- Android screen-lock behavior (separate platform considerations).

## Tasks

1. **Add nextChapterPreloadInfo prop to HomeAudioBiblePlayer** -- Add an
   optional prop that carries the next chapter's bookName, chapter number,
   title, and sourceRoute. When `isThisChapterPlaying` is true and the prop is
   provided, fetch the next chapter's data (staleTime 1h, same query key
   pattern as the current chapter -- it should already be cached by the
   prefetch effect). When the audio URL is available, call
   `globalAudio.setAutoAdvanceTrack(nextTrack)` with the full AudioTrack
   object. The effect cleanup must call `globalAudio.setAutoAdvanceTrack(null)`
   so a stale next-track is never left behind when this player unmounts.

2. **Pass nextChapterPreloadInfo from Home.tsx** -- When rendering
   `HomeAudioBiblePlayer`, compute the next chapter entry from
   `activeAllChapters[currentChapterIndex + 1]` (works for both community and
   personal plan modes). Pass it as the new prop when there IS a next chapter;
   pass `null` (or omit) for the last chapter so the existing `hasEnded` ->
   `goToNextChapter()` completion path fires unchanged.

3. **Clear autoAdvanceTrack on manual play** -- In `GlobalAudioContext.tsx`,
   add `autoAdvanceTrackRef.current = null` at the start of the `play()`
   callback so that manually starting a new chapter (tap, skip, replay) always
   discards a stale next-track reference and cannot accidentally skip ahead.

## Relevant files

- `client/src/pages/Home.tsx:296-420`
- `client/src/pages/Home.tsx:887-940`
- `client/src/pages/Home.tsx:1272-1340`
- `client/src/pages/Home.tsx:2016-2029`
- `client/src/contexts/GlobalAudioContext.tsx:177-211`
- `client/src/contexts/GlobalAudioContext.tsx:388-492`
- `client/src/contexts/GlobalAudioContext.tsx:587-620`