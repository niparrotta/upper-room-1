# Remove Milestones System Entirely

## What & Why
Remove the entire Milestones feature from the app — the UI sections, all underlying logic, and all milestone-completion popups. The "Your Journey" (level/title system) and "My Walk" sections must remain completely untouched. Task #16 (milestone popup freeze fix) is superseded by this removal and should be treated as cancelled.

## Done looks like
- The Milestones section no longer appears on the user's own Profile page
- The Milestones section no longer appears on a friend's profile (UserProfile page)
- No milestone completion popup/overlay ever appears anywhere in the app
- "Your Journey" (seeker/listener levels) and "My Walk" sections are fully intact and unchanged
- No runtime errors from removed milestone imports or references

## Out of scope
- Any changes to "Your Journey" level logic or level-up popups
- Any changes to "My Walk" tracking or display
- Database migrations (milestone columns can remain in DB schema but new logic must not write or rely on them)

## Tasks
1. **Remove milestone UI from Profile page** — Delete the Milestones card/section from the own-profile view in `Profile.tsx`, including the `@keyframes milestoneGlowPulse` animation and any milestone-specific query calls.

2. **Remove milestone UI from UserProfile (friend's profile)** — Delete Section 3 (Best Milestones) from `UserProfile.tsx` including all milestone category labels and earned-count displays.

3. **Remove milestone context, overlay, and detector** — Delete `MilestoneContext.tsx`, `MilestoneOverlay.tsx`, and `MilestoneDetector.tsx` files entirely, then remove their imports and usage from `App.tsx` and `use-chapter-tracking.ts`.

4. **Remove milestone settings toggle** — Remove the milestone notifications toggle from `Settings.tsx` and clean up related i18n keys in `i18n.ts`.

5. **Remove server-side milestone logic** — Remove `server/achievements.ts` (or gut it if partially used elsewhere) and strip milestone-related calls from `server/storage.ts` and `server/pushNotifications.ts`. Do not drop any DB columns — just stop computing or acting on milestone data.

## Relevant files
- `client/src/pages/Profile.tsx`
- `client/src/pages/UserProfile.tsx`
- `client/src/App.tsx`
- `client/src/contexts/MilestoneContext.tsx`
- `client/src/components/MilestoneOverlay.tsx`
- `client/src/components/MilestoneDetector.tsx`
- `client/src/hooks/use-chapter-tracking.ts`
- `client/src/pages/Settings.tsx`
- `client/src/lib/i18n.ts`
- `server/achievements.ts`
- `server/storage.ts`
- `server/pushNotifications.ts`
- `shared/schema.ts`
