# Remove utcHHMM parameter from reminder query

## What & Why
`getUsersEligibleForReminder` currently accepts a `utcHHMM: string` parameter that the caller computes and passes in. The newer `getUsersEligibleForStreakReminder` (added in Task #181) instead computes the current time directly inside the SQL — making the two functions inconsistent. This inconsistency triggers a recurring code-review loop (~33 minutes) after every task merge. The fix is to align both functions: move the time computation inside the SQL and remove the parameter from the interface entirely.

## Done looks like
- `IStorage.getUsersEligibleForReminder` has no parameters
- The implementation computes the current UTC HH:MM inside the SQL query (consistent with `getUsersEligibleForStreakReminder`)
- The call site in the scheduler no longer passes `currentTime` to this function
- The app starts and the daily reminder scheduler logs normally

## Out of scope
- Changing reminder logic or notification content
- Any other storage methods

## Steps
1. **Update the storage interface** — Remove `utcHHMM: string` from the `getUsersEligibleForReminder` signature in `IStorage`.
2. **Update the implementation** — Remove the parameter from `DatabaseStorage.getUsersEligibleForReminder` and replace the `eq(userSettings.scriptureReminderTime, utcHHMM)` clause with an equivalent SQL expression that computes the current UTC HH:MM inline (e.g. using `sql\`to_char(now() AT TIME ZONE 'UTC', 'HH24:MI')\``).
3. **Update the call site** — Remove the `currentTime` argument from the `storage.getUsersEligibleForReminder(currentTime)` call in the scheduler. The `getCurrentUTCHHMM()` call can also be removed from `fireReminders` if it is no longer needed elsewhere in that function.

## Relevant files
- `server/storage.ts:292`
- `server/storage.ts:2529-2544`
- `server/index.ts:125-144`
