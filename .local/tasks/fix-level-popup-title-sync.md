# Fix Level Popup: Use Real Title System

## What & Why
The milestone popup ("NEW LEVEL – SHEPHERD") is driven by a separate points-based `journeyScore` system (`levels.ts`) that is completely independent of the title/profile system (`currentTitle` set by `achievements.ts`). This means a user can receive a "Shepherd" level-up popup while their profile still shows "Disciple" — because the two systems have different thresholds and no awareness of each other.

The profile always shows `currentTitle` (set by the server based on chapters read, active days, and Bible completions). The milestone popup must use this same value so both surfaces are consistent.

## Done looks like
- The level-up popup only fires when the user's `currentTitle` (shown on their profile) actually advances to a new title
- The popup shows the correct new title name matching what appears on the profile
- No popup appears for journeyScore crossings that don't reflect a real title change on the profile
- The level number shown in the popup reflects the correct position in the title progression (Seeker=1, Listener=2, Disciple=3, Builder=4, Shepherd=5, Steward=6, Elder=7, Overcomer=8)

## Out of scope
- Changing the journeyScore system or `levels.ts` as used by the Profile page progress bar (that is a separate concern)
- Changing server-side push notifications in `achievements.ts`

## Tasks
1. **Update MilestoneDetector to watch currentTitle** — The `JourneyData` interface already has access to `currentTitle` from `/api/progress/journey`. Replace the `journeyScore`+`getLevel()` logic with a check that compares `currentTitle` against the last seen title stored in localStorage (`milestone_last_level_seen_v1`). When `currentTitle` has advanced to a new (higher) title, call `checkLevelMilestone` with the new title's name, index, and color.

2. **Update MilestoneContext / MilestoneOverlay to use title-based level number** — The overlay currently computes the display number from the `LEVELS` array in `levels.ts`. Change it to compute the display number from the ordered titles array from `achievements.ts` (Seeker, Listener, Disciple, Builder, Shepherd, Steward, Elder, Overcomer). Add color mappings for these titles if not already present.

3. **Update localStorage key** — Change the localStorage key used to track "last seen title" from the old journeyScore-keyed format to one based on the title string, so there is no stale data confusion going forward.

## Relevant files
- `client/src/components/MilestoneDetector.tsx`
- `client/src/contexts/MilestoneContext.tsx`
- `client/src/components/MilestoneOverlay.tsx`
- `client/src/lib/levels.ts`
- `server/achievements.ts:1-50`
