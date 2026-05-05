# Remove Gatherings Feature Completely

## What & Why
The user wants the Gatherings feature (also known as "Sunday Room") fully removed from the app — including the page, all related components, the navigation entry, all backend API routes, all storage logic, and all database schema tables.

## Done looks like
- The Gatherings tab/link is gone from both the desktop sidebar and the mobile bottom navigation bar.
- Navigating to `/gatherings` or `/sunday-room` no longer loads anything (route removed or redirects to home).
- No Gatherings-related UI, modals, overlays, or components remain in the codebase.
- All backend `/api/sunday-room/*` endpoints are removed from the server routes.
- All storage interface methods for `sunday_sessions`, `sunday_saved_verses`, and `sunday_user_preferences` are removed.
- The `sunday_sessions`, `sunday_saved_verses`, and `sunday_user_preferences` tables are removed from the shared schema.
- No dead imports, dead references, or TypeScript errors remain related to the removed feature.
- The app still loads and runs without errors.

## Out of scope
- Database migration to actually drop the tables from the production database (schema removal in code only; a separate migration step can handle the DB if needed).
- Cancelling the many existing Gatherings-related proposed tasks (the user or planner can archive those separately).

## Steps
1. **Remove the page files** — Delete `client/src/pages/Gatherings.tsx` and `client/src/pages/SundayRoom.tsx`. Also remove `client/src/components/ReadAlongOverlay.tsx` if it is exclusively used by the Gatherings feature.
2. **Remove routes and navigation** — In `client/src/App.tsx`, delete the `/gatherings` and `/sunday-room` routes. In `client/src/components/Navigation.tsx`, remove the Gatherings tab/link from both the desktop sidebar and the mobile bottom nav.
3. **Remove backend API routes** — In `server/routes.ts`, remove all routes under the `/api/sunday-room` prefix (session CRUD, verse lookup, recap generation, preferences).
4. **Remove storage methods** — In `server/storage.ts`, remove all methods related to `sunday_sessions`, `sunday_saved_verses`, and `sunday_user_preferences`, and remove them from the `IStorage` interface.
5. **Remove schema tables** — In `shared/schema.ts`, remove the `sunday_sessions`, `sunday_saved_verses`, and `sunday_user_preferences` table definitions, their Zod schemas, and their exported types.
6. **Clean up dead imports and references** — Audit all remaining files for any lingering imports, references, or i18n strings that point to the removed Gatherings feature and delete them. Ensure the app compiles and runs cleanly.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `client/src/pages/SundayRoom.tsx`
- `client/src/components/ReadAlongOverlay.tsx`
- `client/src/components/Navigation.tsx`
- `client/src/App.tsx`
- `server/routes.ts`
- `server/storage.ts`
- `shared/schema.ts`
