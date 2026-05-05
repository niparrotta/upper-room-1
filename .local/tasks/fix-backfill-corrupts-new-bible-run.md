# Fix startup backfill corrupting new Bible runs

## What & Why
When a user completes the full Bible, their `current_run_number` increments and they should start a fresh second journey. However, a startup backfill routine runs on every server boot and re-inserts all of the user's historical chapter completions from `scripture_progress` into their **current** run number. This means any server restart after a Bible completion silently corrupts run 2+ with thousands of fake completions, making the app think the user is already almost finished with their next journey. The audio player then has no valid chapter to queue and breaks.

Confirmed affected user: @digitalpaulo (user ID 56535309) — completed run 1 ending with Malachi 4 at 18:24 on 2026-04-22, then at 18:45 (after a server restart) 1,188 chapters were bulk-inserted as run 2 completions in batches of 100. Only Proverbs 15 is missing from run 2, so their home screen can't determine a valid next chapter and audio fails.

## Done looks like
- @digitalpaulo's 1,188 incorrect run-2 completions are deleted from production so they start run 2 at 0% with audio working again
- The startup backfill no longer inserts chapters into a run number higher than the run those chapters were originally listened in (i.e., historical data from run 1 must not be inserted as run 2 completions)
- If a user completes the Bible and the server restarts, their new run stays at 0% completed

## Out of scope
- Changes to how Bible completions are detected or scored
- Changing the backfill for first-time users (it should still run for users who have never been backfilled into run 1)

## Steps
1. **Investigate the backfill function** — Read `backfillChapterCompletionsFromProgress` in `server/storage.ts` (around line 1772) and `server/routes.ts` (around line 379) to confirm exactly how the run number is determined when inserting backfill records. Determine whether it uses `currentRunNumber` from `user_journey` or derives it from the source data.

2. **Fix the backfill logic** — Update `backfillChapterCompletionsFromProgress` so that it only ever inserts backfill records with `run_number = 1` (or whatever run number corresponds to the source data in `scripture_progress`), regardless of what `currentRunNumber` is at the time the backfill runs. Alternatively, skip the backfill entirely for any user whose `bible_completions > 0` (they have already completed at least one run, meaning run 1 was already backfilled).

3. **Fix Paul's production data** — Execute a targeted DELETE on production to remove the 1,188 run-2 chapter completion records for user ID `56535309` that were inserted at `2026-04-22 18:45:18` (all with `run_number = 2`). After the delete, verify their run-2 count is 0 and confirm audio works.

## Relevant files
- `server/storage.ts:1772-1838`
- `server/routes.ts:360-404`
- `shared/schema.ts:271`
