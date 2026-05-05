# Fix Community Profile: Missing timezone Column

## What & Why
Clicking a person's name in the community leaderboard navigates correctly, but the profile page immediately crashes in production with `"column timezone does not exist"`. The `timezone` column was added to `user_settings` in the schema (Task #181) and the dev database auto-migrated, but production was never updated. Every call to `getUserSettings` (which does SELECT * from user_settings) fails in production, breaking the profile page entirely.

## Done looks like
- Clicking a person's name in the community leaderboard opens their profile page correctly in production
- No more 500 errors on `/api/social/user/:userId`
- The streak reminder scheduler also stops logging the same "column timezone does not exist" error

## Out of scope
- Any changes to the profile page UI or the community leaderboard UI

## Steps
1. Add a startup migration (following the existing `ALTER TABLE IF NOT EXISTS` pattern already used in the server) to add `timezone text` to the `user_settings` table in production if it doesn't already exist.

## Relevant files
- `server/index.ts`
- `shared/schema.ts:139-169`
- `server/storage.ts:634-636`
