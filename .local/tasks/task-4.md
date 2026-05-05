---
title: Audio player sync and navigation fix
---
# Audio Player Sync and Navigation Fix

## What & Why
The global audio player has several UX problems that break the sense of continuous playback. When a user starts listening on the Home page and navigates to another page and back, Home remounts and loses its playing state, showing a "Play" button even though audio is still running. The mini player also disappears entirely on the Library page, and clicking the mini player title opens a popup with speed/sleep timer/share controls that the user wants removed. Tapping the mini player should navigate back to the originating page instead of opening any overlay.

## Done looks like
- Navigating away from Home and back while audio plays shows the inline player in its correct playing state, not a fresh "click to start" screen
- The mini player bar is visible on the Library book-list page (it currently vanishes entirely)
- Tapping the track title or mini player area navigates to the source page: Home (`/`) if started from Home, or the relevant Library page if started from Library
- The expanded full-screen popup (speed, sleep timer, share) is removed entirely; the chevron-up / expand button is also removed from the mini bar
- All other mini bar controls (play/pause, rewind 15s, forward 15s, stop) remain and work correctly

## Out of scope
- Redesigning the mini player layout beyond the changes above
- Moving speed or sleep timer controls elsewhere in the UI
- Changes to the Library inline chapter player

## Tasks
1. **Remove the expanded player popup** — Delete the full-screen expanded view from GlobalMiniPlayer. Remove the ChevronUp expand button from the mini bar. Clean up all related state and imports (speed, sleep timer, share, expanded state).

2. **Add tap-to-navigate on the mini player** — Replace the expand-on-click behavior on the mini player title area with navigation. Use `sourceRoute` stored on the current track to navigate: if it is `/` go to Home, if it starts with `/library` navigate to that Library URL. Use the wouter `useLocation` navigate function.

3. **Fix Library mini player visibility** — Update the hide condition so the mini player does NOT disappear on the Library book-list page. Only hide it when the currently playing track originated from the exact Library page the user is now on (i.e., `sourceRoute === location` and `location.startsWith('/library')`).

4. **Fix Home page playing-state sync on remount** — When Home mounts, check if `globalAudio.currentTrack` has `sourceRoute === '/'` and audio is still playing or has a current time greater than zero. If so, restore `hasStartedPlaying = true` and sync `currentChapterIndex` to the matching chapter in the day's chapter list. Use a ref guard so this only fires once per mount.

## Relevant files
- `client/src/components/GlobalMiniPlayer.tsx`
- `client/src/pages/Home.tsx:113-252`
- `client/src/pages/Home.tsx:600-700`
- `client/src/contexts/GlobalAudioContext.tsx:1-50`