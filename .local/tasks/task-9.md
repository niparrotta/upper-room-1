---
title: Fix audio progress persistence on Home
---
# Fix Audio Progress Persistence

## What & Why
When a user is listening and navigates away or closes the mini player, returning to Home restarts audio from the beginning. The root causes are fully diagnosed:

**Root cause 1 — X button on mini player calls `stop()`**: This zeroes `audio.currentTime`, clears `currentTrack`, and wipes session storage. On return to Home, there is nothing to restore from, so the player resets.

**Root cause 2 — savedPlaybackState is fetched but never applied**: Home.tsx fetches `/api/progress/playback-state` (saved every 5 seconds to the DB) into `savedPlaybackState`, but this data is only used for a loading spinner. The saved position is never used to resume playback.

Note: navigate-away-and-return WITHOUT pressing X already works correctly. The audio element and currentTrack persist in GlobalAudioContext (never unmounts), and the chapter restore effect at line 693 of Home.tsx correctly picks them back up. Only the X-button-stop path is broken.

## Done looks like
- User listens for 1-2 minutes, navigates to Profile or Community, returns to Home — audio is at the exact same position, playing or paused
- User presses X on the mini player, returns to Home — the hero card shows "Continue from 1:25" and tapping it resumes from that position
- X button stops showing as "stop" — it hides/dismisses the player but audio state is preserved
- Closing the mini player on any page and navigating to a different page: mini player reappears normally (suppress resets on navigation)
- All positions are saved to DB every 5 seconds and on page blur/hide (already works via use-chapter-tracking.ts)

## Out of scope
- Offline/PWA audio persistence (no change to service worker)
- Anonymous user persistence (localStorage path already works)
- Ambient sounds or meditation audio (only scripture tracks)

## Tasks

1. **Fix X button: pause-and-suppress instead of stop** — Change the X button in GlobalMiniPlayer to call `pause()` + `setSuppressMiniPlayer(true)` instead of `stop()`. Also add `setSuppressMiniPlayer` to the destructured context imports in that component. Reset `suppressMiniPlayer` to false when the user navigates to a new route (add a location-watching effect in GlobalAudioContext or AppLayout).

2. **Use savedPlaybackState to restore on Home mount** — When Home.tsx renders with no active `currentTrack` but `savedPlaybackState` exists from the DB, match the saved `bookName` + `chapter` to today's chapter list, pre-populate `currentChapterIndex`, and pass `resumeTime={savedPlaybackState.timeSeconds}` to `HomeAudioBiblePlayer`. Update the hero play button text to show "Continue from 1:25" when a saved position exists. Only do this for today's content (if the saved chapter is not in today's list, skip restore).

3. **Add visibilitychange save trigger** — In `use-chapter-tracking.ts`, add a `document.addEventListener('visibilitychange', ...)` listener that saves the playback position when the page is hidden (tab switch, phone lock, app background). This complements the existing `beforeunload` + 5-second interval.

## Relevant files
- `client/src/components/GlobalMiniPlayer.tsx`
- `client/src/contexts/GlobalAudioContext.tsx:327-345,58,655-680`
- `client/src/pages/Home.tsx:79-163,345-348,693-707,786-792,900,1204-1254`
- `client/src/hooks/use-chapter-tracking.ts`