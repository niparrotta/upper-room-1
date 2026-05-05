# Gatherings List Page Clarity

## What & Why
Improve the visual hierarchy and information architecture of the Gatherings list page so it is instantly understandable to a first-time user. The page already has the right data and structure — this task is purely about making the layout, labeling, and card content clearer. No data model, filtering logic, sorting logic, or existing functionality changes.

## Done looks like
- The three filter sections (Type, Church or Location, Group or Leader) are visually distinct — each has a clear block-level label above it and enough spacing between sections so they don't read as one large wall of pills
- The sort button clearly reads as a sort control (e.g. "Sort: Newest" / "Sort: Oldest") rather than a floating, unlabeled pill
- Each gathering card communicates its key context at a glance: title first and strongest, then church/location on a secondary line, then pastor/leader below that, then the note preview — with clear visual weight differences between these layers
- The top area (header → filters → sort → first card) feels calm and breathable on mobile, with consistent vertical rhythm
- All existing features work identically: filtering, sorting, editing, card tap-to-open, draft resume banner, month grouping, empty states

## Out of scope
- No database field changes
- No changes to filter logic, sort logic, or API calls
- No redesign of the card layout from scratch — only visual hierarchy improvements
- No changes to GatheringDetailSheet, GatheringModeSheet, or any other sheet/modal

## Steps
1. **Restructure filter section headers** — Replace the current inline "Location" and "Group" labels (which sit side-by-side with pills in the same flex row) with block-level section labels that sit above each pill row. Add an equivalent "Type" label above the category filter row. Increase the vertical spacing between the three filter sections so they read as clearly separate groups, not one merged block.

2. **Clarify the sort control** — Update the sort toggle button label to include an explicit "Sort:" prefix (e.g. "Sort: Newest ↓" and "Sort: Oldest ↑") so it reads as an intentional sort control rather than just another pill. Align it visually to the right or keep it at the start of its own dedicated row below the filters — either way make it clearly separated from the filter pills above.

3. **Improve GatheringCard information hierarchy** — Tighten the visual weight distinction between layers inside each card:
   - Title (`messageTitle`) should be the strongest element (already reasonably styled, keep it)
   - Below the title, show a secondary context line combining church name and/or location in muted text — if both exist, show them joined (e.g. "Grace Church · Main Street Campus")
   - Below that, show the pastor/leader line in a slightly dimmer italic style (already exists, refine the contrast)
   - Show the note preview last, separated by a small top margin, with a slightly increased contrast so it reads more as "takeaway" than metadata
   - Keep the category badge and date in the header row as they are, but add a touch more margin below that row before the title

4. **Improve top spacing and mobile rhythm** — Add a small amount of breathing room between the page header block and the filter section, and between the sort row and the first card. Ensure the overall page doesn't feel cramped on iPhone-sized viewports. Do not add so much space that it feels sparse.

5. **Verify and preserve all functionality** — Confirm all three filter types still work, sorting still works, card tapping still opens the detail sheet, the draft resume banner still shows, and the empty-state and no-results-state still render correctly.

## Relevant files
- `client/src/pages/Gatherings.tsx:974-1076`
- `client/src/pages/Gatherings.tsx:2839-2977`
- `client/src/lib/i18n.ts`
