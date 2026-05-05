# Fix Verse Messages Broken in Production

## What & Why
The production database is missing the `reaction` column on the `verse_messages` table. Every request to load sent or received verses fails with a 500 error: `column "reaction" does not exist`. This means users cannot see any verses they sent or received — the data is intact (179 messages) but unreachable.

## Done looks like
- `/api/verse-messages/received` and `/api/verse-messages/sent` return 200 with verse data in production
- Users can see all their sent and received verses again in the Friends screen
- No 500 errors in production logs for verse-message endpoints

## Out of scope
- Broader automated schema sync on deploy (that is Task #199)
- Any new verse features

## Steps
1. **Run schema push against production** — Execute `npm run db:push` (or `npm run db:push --force` if needed) to sync the current Drizzle schema to the production database, which will safely add the missing `reaction` column (and any other columns that may be out of sync) without dropping data.
2. **Verify the fix** — After the push, confirm that `/api/verse-messages/received` and `/api/verse-messages/sent` return 200 responses in production and that verse data is visible.

## Relevant files
- `shared/schema.ts`
- `server/storage.ts`
- `server/routes.ts`
