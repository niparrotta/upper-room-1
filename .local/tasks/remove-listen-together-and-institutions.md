# Remove Listen Together & Institutions

## What & Why
Completely delete the Listen Together and Institutional Accounts features from the codebase — all components, pages, context, schema tables, API routes, storage methods, nav links, translation strings, and any scattered references. This reduces the codebase surface area and eliminates two sources of ongoing fragility.

## Done looks like
- No Listen Together or Institution UI appears anywhere in the app
- No broken imports or TypeScript errors from the removal
- The app runs cleanly: navigation, audio, progress tracking, and all remaining features continue working as before

## Out of scope
- Any changes to existing features unrelated to these two removals
- Database migrations (schema tables can be left in the DB itself; just remove from code)

## Tasks
1. **Delete Listen Together files** — Remove `ListeningSessionContext.tsx`, `ListenTogetherModal.tsx`, `OpenMyRoomModal.tsx`, and `ParticipantRoomPanel.tsx` entirely.
2. **Delete Institution page files** — Remove `Institutions.tsx` and `InstitutionProfile.tsx` entirely.
3. **Clean server schema and storage** — Remove all Listen Together and Institution tables, types, and storage methods from `shared/schema.ts` and `server/storage.ts`.
4. **Clean API routes** — Remove all Listen Together and Institution endpoints from `server/routes.ts`.
5. **Clean frontend wiring** — Remove routes, nav links, and any remaining imports/references from `App.tsx`, `Navigation.tsx`, `RealtimeContext.tsx`, `GlobalMiniPlayer.tsx`, `Home.tsx`, `Library.tsx`, `Profile.tsx`, `Friends.tsx`, `Join.tsx`, and `Onboarding.tsx`.
6. **Clean i18n strings** — Remove Listen Together and Institution translation keys from `i18n.ts`.

## Relevant files
- `client/src/contexts/ListeningSessionContext.tsx`
- `client/src/components/ListenTogetherModal.tsx`
- `client/src/components/OpenMyRoomModal.tsx`
- `client/src/components/ParticipantRoomPanel.tsx`
- `client/src/pages/Institutions.tsx`
- `client/src/pages/InstitutionProfile.tsx`
- `shared/schema.ts`
- `server/storage.ts`
- `server/routes.ts`
- `client/src/App.tsx`
- `client/src/components/Navigation.tsx`
- `client/src/contexts/RealtimeContext.tsx`
- `client/src/components/GlobalMiniPlayer.tsx`
- `client/src/pages/Home.tsx`
- `client/src/pages/Library.tsx`
- `client/src/pages/Profile.tsx`
- `client/src/pages/Friends.tsx`
- `client/src/pages/Join.tsx`
- `client/src/pages/Onboarding.tsx`
- `client/src/lib/i18n.ts`
