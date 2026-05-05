---
title: Institutional account gating
---
# Institutional Account Gating

## What & Why
Add an `isInstitutional` flag to user accounts so that only designated institutions
can create institution profiles. Currently any authenticated user can create an
institution. Two specific Gmail accounts (theupperroomcontact@gmail.com and
parrottarealtyny@gmail.com) need to be pre-designated as institutional, with
regular personal users blocked from creating or "switching" to an institution.

## Done looks like
- The "Create Institution" button on /institutions is hidden for regular users
- Only users whose email is in the institutional allowlist (or admins) see the button
- The backend POST /api/institutions returns 403 if the calling user is not
  institutional or admin
- theupperroomcontact@gmail.com and parrottarealtyny@gmail.com are automatically
  marked institutional whenever they sign in (same pattern as ADMIN_EMAILS)
- No existing functionality (join, view, member management) is affected

## Out of scope
- Switching between personal and institutional profile views (not a planned concept)
- Modifying who can join or view institutions (open to all members)
- Removing the ability for admins to create institutions

## Tasks

1. **Add isInstitutional column to users schema** — Add `isInstitutional: boolean("is_institutional").default(false)` to the users table in `shared/models/auth.ts`, then run `npm run db:push` to sync.

2. **Auto-flag institutional emails at sign-in** — In `server/replit_integrations/auth/storage.ts`, add an `INSTITUTIONAL_EMAILS` constant containing the two Gmail addresses. In `upsertUser` and `createEmailUser`, auto-set `isInstitutional = true` when the user's email matches, mirroring the existing `ADMIN_EMAILS` / `isAdmin` pattern exactly.

3. **Gate the backend create-institution route** — In `server/routes.ts`, update the `POST /api/institutions` handler to fetch the calling user record and return 403 if `!user.isInstitutional && !user.isAdmin`.

4. **Gate the frontend Create Institution button** — In `client/src/pages/Institutions.tsx`, fetch the current user's `isInstitutional` and `isAdmin` flags from the user object returned by `useCurrentUser` or the `/api/auth/user` endpoint. Show the "Create Institution" button (and the modal) only when the user has one of those flags set.

## Relevant files
- `shared/models/auth.ts`
- `server/replit_integrations/auth/storage.ts`
- `server/routes.ts:2610-2680`
- `client/src/pages/Institutions.tsx`
- `client/src/hooks/use-auth.ts`