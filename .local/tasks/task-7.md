---
title: Revert playback and tracking changes to stable state
---
# Revert Playback and Tracking Changes

## What & Why
The recent playback continuity, time tracking, and Home.tsx refactor commits broke
the app. The user wants the site restored to the last working stable state before
those changes, while keeping the essential bug fixes (reading plan day 96 fix, and
the hooks crash fix). Stability first.

Commits to revert (restore files to their state at `9d53ec8`):
- `06b1a45` — "Improve chapter playback continuity and leaderboard display accuracy"
  (changed Home.tsx, GlobalMiniPlayer.tsx, Leaderboard.tsx)
- `1ecd26e` — "Improve playback restoration and time tracking accuracy"
  (changed Home.tsx, Leaderboard.tsx, sw.js, main.tsx)

Commits to KEEP (do not touch these):
- `ed38320` — Reading plan fix in server/routes.ts (already present, not affected)
- `d9d3261` — Hooks crash fix (must reapply after restore)

## Done looks like
- App loads with no React hooks crash or blank error screen
- Home page shows today's reading (Day 96, Psalms 1-5)
- Audio player renders without undefined component errors
- GlobalMiniPlayer navigation is the simple original version
- Site is stable and no runtime errors in the browser console

## Out of scope
- Any new playback, tracking, or navigation improvements
- Any UI changes
- Any analytics or session tracking changes
- Fixing the Leaderboard "1h" label (pre-existing, fix later)

## Tasks

1. **Restore 5 files from the safe base commit** — Use `git checkout 9d53ec8 --`
   to restore `client/src/pages/Home.tsx`, `client/src/components/GlobalMiniPlayer.tsx`,
   `client/src/pages/Leaderboard.tsx`, `client/public/sw.js`, and `client/src/main.tsx`
   to their state before the problematic commits. Do NOT touch `server/routes.ts`
   (it already has the day-96 reading plan fix).

2. **Reapply the hooks crash fix** — In the restored Home.tsx, the `globalStats`
   useQuery (at original line ~873) and `useLiveStats()` call (line ~878) sit between
   two groups of useEffect hooks, which causes React Fast Refresh crash (error #310).
   Move them up to immediately after the `savedPlaybackState` useQuery block (at
   original line ~663), grouping all queries before any effects. This is the same
   targeted fix as commit `d9d3261`.

3. **Restart workflow and verify** — Restart the application, check browser console
   for clean load, confirm today's reading shows and the audio player renders.

## Relevant files
- `client/src/pages/Home.tsx`
- `client/src/components/GlobalMiniPlayer.tsx`
- `client/src/pages/Leaderboard.tsx`
- `client/public/sw.js`
- `client/src/main.tsx`
- `server/routes.ts` (DO NOT MODIFY - reading plan fix must remain)