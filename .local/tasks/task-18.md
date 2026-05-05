---
title: Fix iOS audio stuck chapter + clean bad data
---
# Fix iOS Audio Stuck Chapter on Screen Lock

## What & Why
When an iPhone screen locks while audio is playing, iOS freezes JavaScript in the WKWebView. If the current chapter finishes during this time, the `ended` event never fires, so the player never advances to the next chapter. Meanwhile, the heartbeat interval resumes when the screen unlocks and keeps sending progress reports for the same chapter indefinitely — as seen with users accumulating hours on a single chapter.

There are also 4 users with existing stuck-chapter data in production that needs to be cleaned up.

## Done looks like
- Locking the iPhone screen mid-chapter and unlocking after the chapter would have finished causes the next chapter to begin automatically
- No more accumulation of hours on a single chapter due to the iOS screen-lock bug
- A server-side guard rejects per-chapter-per-day heartbeats beyond 60 minutes, so even if the client bug recurs the damage is capped
- Existing bad data for kyle (Matthew 2), vdaniela187 (1 Chronicles 16), destination4education (Proverbs 15), and Johanna (2 Chronicles 28 and 30) is deleted from the production database

## Out of scope
- Full background audio (requires native Xcode entitlement changes outside this codebase)
- Fixing any other audio playback bugs unrelated to screen-lock advance

## Tasks
1. **Foreground sync on visibility change** — In GlobalAudioContext, extend the existing `visibilitychange` listener to also handle the foreground case: when the page becomes visible again, check whether the audio element has ended or paused unexpectedly. If `audio.ended` is true, trigger the chapter-advance logic (work through the queue then auto-advance ref). If `audio.paused` but React state shows playing, sync `isPlaying` to false and stop the heartbeat interval.

2. **Defensive heartbeat check** — In the 60-second heartbeat interval, before sending the request, verify `!audioRef.current.ended && !audioRef.current.paused`. If the audio element is already done, clear the interval and trigger the advance instead of sending a stale heartbeat.

3. **Server-side per-chapter per-day cap** — In the `/api/progress` POST handler, before inserting a scripture progress row, check if that user already has more than 3600 seconds (60 min) accumulated for that chapter today. If so, skip the insert and return 200. This caps runaway accumulation server-side regardless of client behavior.

4. **Production data cleanup** — Run a targeted DELETE in production to remove the excessive stuck-chapter rows: all Matthew 2 rows for kyle (user 40774829) on 2026-03-26 and 2026-03-27, all 1 Chronicles 16 rows for vdaniela187 (user 54123261) on 2026-03-09, all Proverbs 15 rows for destination4education (user 56535309) on 2026-03-25, and all 2 Chronicles 28 and 30 rows for Johanna (user 54126773) on 2026-03-04. After deletion, trigger the journey-score backfill for affected users so leaderboard totals update.

## Relevant files
- `client/src/contexts/GlobalAudioContext.tsx:665-692`
- `client/src/contexts/GlobalAudioContext.tsx:538-571`
- `client/src/contexts/GlobalAudioContext.tsx:122-149`
- `server/routes.ts:1178-1227`