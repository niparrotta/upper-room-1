# Fix Audio Bible Chapter Selection Freeze

## What & Why
When a user opens a chapter in the Audio Bible, the player gets stuck — either frozen on a loading spinner or unresponsive to the play button. This is a critical regression caused by multiple compounding bugs in the audio playback engine and chapter selection flow.

## Done looks like
- Tapping any chapter in the Audio Bible opens the player and it works immediately
- The play button responds correctly — audio starts playing without freezing
- Switching between chapters within a book works without the player getting stuck
- No silent playback (audio always audible when the play button is pressed)

## Out of scope
- Redesigning the chapter selection UI
- Changes to read-along functionality

## Tasks

1. **Fix `isTransitioningRef` never cleared on play failure** — In `GlobalAudioContext.play()`, `isTransitioningRef.current` is set to `true` before loading audio. It's only cleared when the `play` or `playing` DOM event fires. If `audio.play()` throws `NotAllowedError`, `NotSupportedError`, or any non-AbortError, the ref stays `true` forever, silently dropping all `timeupdate` events. Add `isTransitioningRef.current = false` to every error catch path in `play()`.

2. **Fix silent playback from volume staying at 0** — `play()` sets `audio.volume = 0` before calling `audio.play()`, then fades in via `startFade()`. If `play()` fails or AbortError retry path fails, `startFade()` is never called and volume stays at 0. Ensure `audio.volume` is restored to 1 in all error paths, and add a safety timeout to force `audio.volume = 1` if the fade hasn't started within 3 seconds of a play attempt.

3. **Fix `BookView` chapter selection bypassing `manualSelectRef`** — In `BookView`, clicking a chapter calls `onSelectChapter(chapter)` directly (line 1361 of Library.tsx), which does NOT set `manualSelectRef.current = true`. This means `SingleChapterPlayer` may incorrectly apply a stale saved playback position from `savedPlaybackState` when the user intended to start a new chapter from the beginning. The `onSelectChapter` prop passed to `BookView` from Library should wrap the setter to also call `selectChapterManually`, or `BookView`'s `onSelectChapter` should be renamed and handled consistently.

4. **Add safety timeout to clear transition state** — After setting `isTransitioningRef.current = true`, add a 5-second safety timeout that forces `isTransitioningRef.current = false` if no `play` or `playing` event fires. This prevents permanent stuck states from edge-case failures.

5. **Audit recent GlobalAudioContext changes** — The HMR logs show GlobalAudioContext.tsx was modified at 2:07 PM and 2:32 PM (April 2). Review any logic changes around `isLoading` state management and the `canplay`/`play`/`playing` event chain to confirm no regression was introduced.

## Relevant files
- `client/src/contexts/GlobalAudioContext.tsx:432-539`
- `client/src/pages/Library.tsx:260-297,500-562,648-677,1354-1378,1511-1543`
