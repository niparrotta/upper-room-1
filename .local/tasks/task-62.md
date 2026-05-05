---
title: Site-wide bug cleanup
---
# Site-wide Bug Cleanup

  ## What & Why
  A full audit found several real bugs affecting users plus accumulated TypeScript type errors that indicate structural mismatches. These are unrelated to hidden or disabled features.

  ## Done looks like
  - Users who reload mid-reading (e.g. 3 of 5 chapters done, close app, reopen) and finish their last chapter still see the day-complete screen
  - The Profile/Friend Profile pages render correctly for all users including those with Journey Score data
  - No stale or broken imports in the server
  - Type definitions in storage.ts match actual return values
  - The Set/Map iteration TypeScript errors in server files are resolved

  ## Out of scope
  - Hidden or disabled features (Rooms, Live Sessions, etc.)
  - New feature work
  - i18n.ts library overload error (no runtime impact)

  ## Tasks
  1. **Fix day-complete not triggering after reload** — On startup, seed sessionCompletedChapters with chapters the user already completed today (from the completed-chapters API response), so the completion check passes even if the user reloaded mid-session.

  2. **Fix server type mismatches** — Update IStorage.getUserStats to include currentStage, currentTitle, and totalScriptureTime fields so it matches what DatabaseStorage actually returns. Fix getPublicUserProfile return type to match its implementation. Remove the stale TITLES import from routes.ts (it was never exported from achievements.ts). Fix or remove the CreateMessageRequest import in use-community.ts.

  3. **Fix Set/Map iteration TypeScript errors** — Replace bare for-of on Set and Map iterators in server/storage.ts, server/ws.ts, and server/routes.ts with Array.from() so the TypeScript compiler is satisfied without changing runtime behavior.

  4. **Fix minor frontend type bugs** — Remove the ringColor inline style from Institutions.tsx (not a valid CSS property). Fix the TFunction type wrapping in Friends.tsx.

  ## Relevant files
  - `client/src/hooks/use-chapter-tracking.ts`
  - `client/src/pages/Home.tsx:1469-1510`
  - `client/src/pages/UserProfile.tsx:200-210`
  - `client/src/pages/Friends.tsx:1040-1050,1215-1225`
  - `client/src/pages/Institutions.tsx:165-175`
  - `server/storage.ts:250-260,2050-2145`
  - `server/routes.ts:27`
  - `server/ws.ts:14,96,109,118`
  - `server/achievements.ts`
  - `client/src/hooks/use-community.ts`