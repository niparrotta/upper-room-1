---
title: Institution sign-up during onboarding
---
# Institution Sign-Up during Onboarding

## What & Why
When a user signs up (or completes onboarding for the first time), they should be able to identify themselves as an institution (church, school, ministry, etc.) rather than an individual. This replaces the current admin-only institution creation with a self-serve flow built directly into onboarding.

The user wants to delete two existing accounts and re-register them as institutions from scratch using this new flow.

## Done looks like
- The first screen of onboarding has three options: "Community" (join as an individual with others), "Personal" (read at your own pace), and "Institution" (register a church, school, or ministry)
- Selecting "Institution" leads to a short form: institution name, type (Church / School / Ministry / Retreat / Organization), and optional location
- Submitting creates the institution, assigns the user as owner, marks their account as institutional, and redirects them straight to their new institution profile page
- Institutions created this way appear immediately in the Institutions directory
- A user cannot create a second institution through this flow if they already own one

## Out of scope
- Multiple institution owners per account
- Editing institution details during sign-up (that can be done later via the edit button on the profile)
- Admin-created institutions (that flow is unchanged)

## Tasks
1. **New self-serve API endpoint** — Add `POST /api/institutions/self-serve` that any authenticated user can call exactly once. It creates the institution, assigns the user as owner, sets `isInstitutional: true` on their user record, and marks onboarding complete. Returns the new institution slug. Reject if the user already owns an institution.

2. **Onboarding UI update** — Add "Institution" as a third card on the first onboarding step. When selected, pressing Continue reveals a second step with fields for name, type, and location. Submitting calls the self-serve endpoint and then navigates the user to `/institutions/:slug`. The existing Community and Personal paths are unchanged.

## Relevant files
- `client/src/pages/Onboarding.tsx`
- `server/routes.ts:3044-3090`
- `server/storage.ts:299-337`
- `shared/schema.ts`
- `server/replit_integrations/auth/storage.ts`