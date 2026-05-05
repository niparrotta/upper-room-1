# Remove Personal Path — Community Only

## What & Why
The app currently shows a two-card onboarding screen asking users to choose between "Walk with the community" and "Your own personal path." Personal paths no longer exist. Remove the entire choice screen, all personal plan logic, and every leftover reference to it across the app so only the community reading experience remains.

## Done looks like
- New and existing users are never asked to choose a path — onboarding skips directly to the app after sign-in
- All users (including those previously on "personal") are migrated to `planType: "community"` in the database
- No UI anywhere in the app mentions personal path, personal plan, own path, or choose your path
- Onboarding still marks `onboardingComplete: true` automatically on first sign-in so users aren't redirected to a dead page
- Settings and profile pages have no personal-plan controls or wording
- The app works cleanly for old users who had personal plan data saved

## Out of scope
- Changing the community reading plan content or schedule
- Adding any new onboarding steps
- Modifying the institution onboarding card (already removed separately)

## Tasks
1. **Replace Onboarding with auto-complete** — Remove the path-choice and personal-setup screens from `Onboarding.tsx`. Instead, immediately call the settings API to set `onboardingComplete: true` and `planType: "community"` then redirect to `/`. No user-facing UI needed.

2. **Migrate existing personal-plan users** — In the `/api/user/settings` PATCH handler or a one-time migration route, detect users where `planType` is `"personal"` and update them to `"community"`. Ensure this runs server-side on startup or as part of the settings fetch so no user is left in a broken state.

3. **Remove personal plan schema fields and routes logic** — Delete `planType`, `dailyGoalChapters`, `personalPlanStartBook`, `personalPlanStartChapter`, `personalPlanStartDate`, `personalPlanCurrentBook`, `personalPlanCurrentChapter` from `shared/schema.ts` and drop them from the `updateUserSettings` Zod schema in `routes.ts`. Remove the `syncCycleStartBook` call and any other conditional personal-plan logic from route handlers.

4. **Clean up i18n strings** — Remove the `pathChoice`, `personalLabel`, `personalTagline`, `personalDesc`, and `personalPlan` translation keys from all three languages (English, Spanish, Italian) in `i18n.ts`. Remove the onboarding personal-path translations.

5. **Audit and clean remaining references** — Search all client pages and components for any remaining mentions of personal plan, personal path, own path, choose your path, or `planType`. Remove or rewrite anything outdated so no dead text or broken state remains visible to users.

## Relevant files
- `client/src/pages/Onboarding.tsx`
- `client/src/App.tsx`
- `shared/schema.ts`
- `server/routes.ts`
- `server/storage.ts`
- `client/src/lib/i18n.ts`
