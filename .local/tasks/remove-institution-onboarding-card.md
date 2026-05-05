# Remove Institution Card from Onboarding

## What & Why
The onboarding path-selection screen currently shows three options: Community, Personal, and "Register your church or school" (Institution). The institution option should be removed so users only see the Community and Personal paths.

## Done looks like
- The onboarding path-selection screen shows only two cards: Community and Personal
- No institution/church/school option is visible during onboarding
- Selecting a path and continuing still works correctly for both remaining options
- If any logic defaults to or checks for `planType === "institution"`, it falls back gracefully (e.g., defaults to "community")

## Out of scope
- Removing institution-related backend routes or database schema
- Removing the existing Institutions or InstitutionProfile pages
- Any changes to already-registered institution accounts

## Tasks
1. **Remove the institution card from the onboarding UI** — Delete the institution button/card element from the path-selection step in Onboarding.tsx. Ensure the default `planType` state is not "institution" and that any `handlePathContinue` logic that branches on "institution" is updated to avoid broken flows.

## Relevant files
- `client/src/pages/Onboarding.tsx:440-521`
