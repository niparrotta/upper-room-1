# Show Streak on Global Leaderboard

## What & Why
Display each user's current streak (flame icon + day count) on every row of the global leaderboard, so users can see not just who listened the most but who has maintained the most consistent daily habit.

## Done looks like
- Every leaderboard row (top-3 and ranks 4+) shows a streak flame badge next to the listening time when the user has a streak > 0
- Rows with no active streak show nothing extra (same as the friends list behavior)
- The flame badge matches the orange styling already used on the friends tab
- The streak is visible in both the main top-10 list and the "Your Position" section

## Out of scope
- Sorting or ranking by streak (ranking remains by listening time)
- Showing streak in leaderboard settings or privacy controls
- Any backend changes (streak data is already included in every leaderboard API response)

## Steps
1. **Top-3 rows** — Add a streak flame badge in the name/stats area of the top-3 styled rows inside `LeaderRow`. Only render when `entry.currentStreak > 0`.
2. **Regular rows (rank 4+)** — Remove the `(false)` guard on the existing streak badge code and apply consistent orange flame styling matching the friends list. Only render when `entry.currentStreak > 0`.
3. **"Your Position" section** — Confirm the same `LeaderRow` component is used for the myRank entries; if a separate render path exists, apply the same badge there too.

## Relevant files
- `client/src/pages/Leaderboard.tsx:470-598`
- `shared/schema.ts:392-403`
