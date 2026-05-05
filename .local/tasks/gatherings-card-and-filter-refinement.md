# Gatherings Card and Filter Refinement

## What & Why
The previous hierarchy pass improved labeling and spacing, but the card structure and filter area still have three specific problems the user spec calls out. This task closes those remaining gaps without touching any data, filtering logic, or functionality.

## Done looks like
- Every gathering card title line always shows `messageTitle` — if none exists the card shows "Untitled" in muted italic. `churchName` no longer doubles as the title.
- Each card's metadata row (Row 3) shows church or location first, then leader/pastor second, all on **one line** joined by " · " (e.g. "Mount Carmel · Father Mike", "Paul's Group · Paul"). The separate italic `pastorName` line below is removed and folded into that single row.
- When there are saved gatherings, the filter area shows only the **Type** filter row by default. Location and Group/Leader pill rows are hidden under a "More Filters" toggle. Tapping "More Filters" reveals them inline; tapping again collapses them.
- When either the Location or Group filter has a non-"All" value selected, the "More Filters" toggle stays expanded automatically (so active filters are never hidden from the user).
- The sort button and the "More Filters" toggle sit together on one compact row at the bottom of the filter area — sort on the left (or right), toggle on the other side — so the control area feels intentional and unified.
- All existing functionality works identically: filtering, sorting, card tap-to-open, draft resume banner, month grouping, empty states, and the draft card in the banner area gets the same single-line metadata treatment.

## Out of scope
- No database field changes
- No changes to filter values, sort logic, or API calls
- No redesign of the card shell, colors, or overall page structure
- No changes to GatheringDetailSheet, GatheringModeSheet, or any other sheet/modal

## Steps
1. **Fix the card title** — Update `GatheringCard` so the title line always renders `messageTitle` (or "Untitled" in muted italic if absent). Remove the `|| session.churchName` fallback from the title position entirely.

2. **Collapse metadata into one line** — In `GatheringCard`, replace the two-line metadata area (church/location line + separate italic pastorName line) with a single combined line: church name or location first, then pastorName second, joined by " · ". If only one value exists, show just that value. Apply the same change to the draft resume banner card near line 3090–3135 so it matches.

3. **Add collapsible secondary filters** — Introduce a local `showMoreFilters` boolean state (default `false`). Wrap the Location filter section and Group/Leader filter section in a conditional block keyed to that state. Auto-expand if either `activeLocation` or `activeGroupName` is not "All".

4. **Add the More Filters / sort row** — Below the Type filter row, add a single flex row containing: a "More Filters" toggle button on one side (showing a count badge when secondary filters are active) and the existing sort button on the other side. Remove the sort button's current standalone row and integrate it here.

5. **Verify all functionality** — Confirm all three filter types still work, sorting still works, cards tap to open, the draft banner shows, and empty/no-results states still render correctly.

## Relevant files
- `client/src/pages/Gatherings.tsx:974-1076`
- `client/src/pages/Gatherings.tsx:2839-2987`
