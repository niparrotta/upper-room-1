---
title: Fix listening time tracking bugs
---
# Fix Listening Time Tracking Bugs

## What & Why

Two production bugs are causing incorrect listening time calculations for all users:

**Bug 1 — Type coercion in per-chapter daily cap (affects everyone):**
The per-chapter daily cap check in `logScriptureProgress` reads the accumulated total from PostgreSQL as a string (PostgreSQL returns BIGINT sums as strings). JavaScript then does string concatenation instead of addition: `"60" + 61 = "6061"`, which evaluates as greater than the 3600-second cap and blocks all heartbeats after the first for that chapter. This means every user can only record a single heartbeat (~60s) per chapter per day, making all recent listening time extremely low.

**Bug 2 — Kyle's restoration rows are dated today:**
The v1 restoration script ran `restoreKyleSession()` using `completedAt: now` at the time of deployment (March 27). This put 21 rows x 330s = 6930s of "Time Restoration" data on today's date, inflating Kyle's today count significantly and also making the type-coercion bug immediately fire on his first heartbeat of the day (since "6930" + 61 evaluates as > 3600).

The v3 restore script (which uses 60s chunks and spaced timestamps) will re-run on the next production deploy because production only has the v1 sentinel. This will correctly refill the gaps after dedup caps the existing 3600s-chunk rows to 120s each. No changes needed for this part.

## Done looks like

- Kyle and all other users accumulate listening time correctly throughout the day — heartbeats are no longer rejected after the first one per chapter per day
- Kyle's "today" stats show only his real listening for March 27, not the 6930s of restoration time that was incorrectly dated today
- The per-chapter daily cap still correctly blocks accumulation past 60 minutes/chapter/day for genuine stuck-chapter cases
- The Matthew 2 "daily cap reached" rejection stops occurring
- Other users' totalScriptureTime reflects their actual listening (the v3 restore script fills remaining gaps on next deploy)

## Out of scope

- Changing the 3600s/chapter/day cap threshold
- Re-running the full restoration manually — the v3 script handles this automatically on next deploy
- Fixing historical under-recorded time from before the restoration (already addressed by the restoration script)

## Tasks

1. **Fix type coercion bug** — In `logScriptureProgress`, cast the PostgreSQL result to a number before the comparison: `Number(chapterTodayTotal?.total ?? 0) + durationSeconds > 3600`. Apply the same fix to any other places in storage.ts that use `.total` from a SUM query in an arithmetic comparison.

2. **Backdate Kyle's today restoration rows** — Add a one-time correction step that runs before the main restore loop (but after the sentinel check does not early-exit) that UPDATEs any "Time Restoration" rows in scripture_progress where `DATE(completed_at) = CURRENT_DATE` to shift their completed_at back by one day. This step must run before the gap calculation so that Kyle's gap is computed correctly. Make it idempotent (no-op when no rows match).

## Relevant files

- `server/storage.ts:306-331`
- `server/scripts/restore-time.ts`
- `server/routes.ts:285-300`