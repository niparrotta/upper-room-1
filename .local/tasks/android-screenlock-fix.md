# Fix Android Screen-Lock Chapter Advance

  ## What & Why
  On Android Chrome, locking the phone mid-playback causes Today's Reading to stop advancing chapters. The root cause is different from the iOS bug (which is already fixed): Android does not freeze JavaScript when the screen locks, so the chapter 'ended' event fires correctly in the background. However, Android throttles network requests for backgrounded pages, which means the 'canplay' event for the next chapter doesn't arrive within the existing 8-second timeout. That timeout then fires and incorrectly triggers the day-complete screen on an intermediate chapter.

  ## Done looks like
  - User locks their Android phone while chapter 1 of 5 is playing in Today's Reading
  - Chapter 1 finishes while the screen is locked; chapter 2 begins playing (media controls in the notification shade update)
  - User unlocks the phone: the correct chapter is playing, UI reflects current chapter
  - No day-complete modal appears prematurely on an intermediate chapter
  - iOS behavior is completely unchanged (existing foreground-sync path is untouched)

  ## Out of scope
  - Audio Bible (only Today's Reading is affected)
  - iOS screen-lock behavior (already fixed; do not touch it)
  - Any UI changes

  ## Tasks
  1. **Suppress the canplay timeout when backgrounded** — In GlobalAudioContext, when the 8-second canplay timeout fires and `document.hidden` is true (screen locked / page backgrounded), skip the `setHasEnded(true)` call. Mark a ref (`pendingForegroundPlayRef`) to indicate a retry is needed.

  2. **Retry play on foreground restore** — In the existing `visibilitychange` handler (page-becomes-visible branch), check if a retry is pending (`pendingForegroundPlayRef.current` or equivalently `isAdvancingRef.current && audio.paused && !audio.ended`). If so, call `audio.play()` and restart the canplay-wait sequence with a fresh timeout so the next chapter actually begins.

  ## Relevant files
  - `client/src/contexts/GlobalAudioContext.tsx:80-110,150-410,975-1010`
  