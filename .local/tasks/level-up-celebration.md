# Level-Up Celebration Screen

## What & Why
When a user crosses a level threshold (e.g., Listener → Disciple), nothing currently happens to acknowledge it. This task adds a congratulations screen using the existing milestone overlay system so users clearly know they've reached a new level.

## Done looks like
- When a user's journey score causes their level to increase, a full-screen celebration overlay appears showing the new level name (e.g., "You are now a Disciple")
- The screen matches the style of existing milestone celebrations (same overlay, animated badge, tap-to-continue)
- The celebration only fires once per level-up — it won't repeat if the user reloads the app
- Works for all levels: Seeker → Listener → Rooted → Disciple → Steward → Servant → Builder → Shepherd → Watchman → Ambassador → Faithful Servant

## Out of scope
- Downgrading / showing a message if a score somehow decreases
- Any backend changes — detection happens purely client-side
- Push notifications for level-up

## Tasks
1. **Add `level_up` milestone kind** — Extend the milestone context and overlay to support a new `level_up` kind that carries the new level name and color as payload.

2. **Detect level changes in MilestoneDetector** — Compare the user's previously seen level (stored in localStorage) to their current computed level on each progress update. When a higher level is detected, enqueue a `level_up` milestone and persist the new level to localStorage so it only fires once.

3. **Design the level-up overlay screen** — Update `MilestoneOverlay` to render a special congratulations layout for `level_up` events: display the new level name prominently, use the level's accent color, and include a fitting subtitle (e.g., "You've reached a new level on your journey").

## Relevant files
- `client/src/contexts/MilestoneContext.tsx`
- `client/src/components/MilestoneDetector.tsx`
- `client/src/components/MilestoneOverlay.tsx`
- `client/src/lib/levels.ts`
- `client/src/hooks/use-progress.ts`
