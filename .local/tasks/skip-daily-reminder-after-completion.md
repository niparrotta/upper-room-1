# Skip Daily Reminder After Session Complete

## What & Why
The daily scripture reminder is currently sent to all eligible users regardless of whether they have already listened today. Users who complete their session still receive a reminder, which is unnecessary and potentially annoying. The streak-at-risk reminder already skips users who have completed a session today — the daily reminder needs the same guard.

## Done looks like
- Users who have completed at least 60 seconds of listening today (the existing "active day" threshold) do not receive the daily scripture reminder.
- Users who have not yet listened today still receive the reminder at their configured time, as before.
- Users who have only partially listened (below the 60-second threshold) still receive the reminder.
- No change to the streak reminder, playback, chapter tracking, push delivery, or any other feature.

## Out of scope
- Changing the streak-at-risk reminder (already has this guard).
- Changing what counts as "completed" — reuse the existing `lastJourneyDayCompletedAt` field exactly as-is.
- Any UI or settings changes.

## Steps
1. **Add a completion check to `getUsersEligibleForReminder`** — Join `user_journey` into the existing query and add a WHERE condition that excludes users whose `lastJourneyDayCompletedAt` falls on the current calendar day in their local timezone (using the same `tz.name`/UTC fallback pattern already present in the query for the time-of-day comparison). Mirror the exact pattern used in `getUsersEligibleForStreakReminder` for the completion filter, but keep the LEFT JOIN on `pg_timezone_names` (so UTC-fallback users are not excluded) rather than switching to an INNER JOIN.

## Relevant files
- `server/storage.ts:2611-2637`
- `server/storage.ts:2639-2683`
- `server/index.ts:168`
