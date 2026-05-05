# Remove Gatherings Page Entirely

## What & Why
The Gatherings feature (Sunday Room) is being retired. All related page files, navigation entries, routes, API endpoints, storage methods, database tables, and translation strings should be deleted. No trace of the feature should remain in the codebase.

## Done looks like
- The Gatherings tab is gone from both the desktop sidebar and the mobile bottom navigation bar
- Visiting `/gatherings` or `/sunday-room` does not crash or show a broken page (redirect to home or 404 gracefully)
- No Gatherings-related API routes exist on the backend
- The `sunday_sessions`, `sunday_saved_verses`, and `sunday_user_preferences` database tables are dropped via a migration
- No Gatherings translation keys remain in the i18n file
- The `ReadAlongOverlay` component (which used the sunday-room verse lookup API) either has that reference removed or is itself removed if it has no other purpose
- The app builds and runs without errors

## Out of scope
- Migrating or exporting existing user Gatherings data
- Adding any replacement feature

## Steps
1. **Delete the main page files** — Remove `Gatherings.tsx` and `SundayRoom.tsx` entirely.

2. **Remove routes and layout** — In `App.tsx`, delete the `/gatherings` route, the `/sunday-room` redirect, and the `GatheringsLayout` wrapper component.

3. **Remove navigation entries** — In `Navigation.tsx`, delete the Gatherings entry from the desktop `navLinks` array and from the mobile bottom nav tab list.

4. **Remove all backend API routes** — In `server/routes.ts`, delete every `/api/sunday-room/*` route handler (sessions CRUD, verses, lookup, preferences).

5. **Remove storage methods** — In `server/storage.ts`, remove all methods on `IStorage` and `DatabaseStorage` that relate to `sundaySessions`, `sundaySavedVerses`, and `sundayUserPreferences`.

6. **Drop database tables** — Remove `sunday_sessions`, `sunday_saved_verses`, and `sunday_user_preferences` from `shared/schema.ts` and push a migration to drop those tables.

7. **Clean up ReadAlongOverlay** — In `ReadAlongOverlay.tsx`, remove any calls to the `/api/sunday-room/lookup` endpoint. If that component's only remaining purpose was verse lookup for Gatherings, remove it entirely and clean up any imports.

8. **Remove translation strings** — In `client/src/lib/i18n.ts`, delete all Gatherings-related keys (`nav.gatherings`, `nav.gatheringsShort`, session category labels, and any other keys exclusively used by the Gatherings feature) across all languages.

9. **Verify the build** — Run the app and confirm there are no broken imports, missing routes, or TypeScript errors.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `client/src/pages/SundayRoom.tsx`
- `client/src/App.tsx`
- `client/src/components/Navigation.tsx`
- `client/src/components/ReadAlongOverlay.tsx`
- `server/routes.ts`
- `server/storage.ts`
- `shared/schema.ts`
- `client/src/lib/i18n.ts`
