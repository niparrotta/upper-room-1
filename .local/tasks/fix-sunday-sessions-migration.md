# Run Sunday Room DB migration

## What & Why
The `sunday_sessions` and `sunday_saved_verses` tables are defined in the Drizzle schema but have never been migrated to the database. When a user taps "Start Service" the API returns a 500 error: `relation "sunday_sessions" does not exist`. The fix is to generate and push the missing migration.

## Done looks like
- Tapping "Start Service" in Sunday Room no longer shows a 500 error
- A new sermon session is created and the user enters the active service view

## Out of scope
- Changes to the Sunday Room feature itself
- Any schema changes beyond what already exists

## Steps
1. **Generate the migration** — Run `npx drizzle-kit generate` to produce a new SQL migration file covering the `sunday_sessions` and `sunday_saved_verses` tables that are in the schema but missing from the database.
2. **Push the migration** — Run `npx drizzle-kit migrate` (or `push`) to apply the new migration to the database so both tables exist.
3. **Verify** — Confirm the tables exist and the `/api/sunday-room/sessions` POST endpoint responds successfully.

## Relevant files
- `shared/schema.ts`
- `migrations/0000_recovery_tokens.sql`
- `migrations/meta/_journal.json`
- `server/storage.ts`
- `server/routes.ts`
