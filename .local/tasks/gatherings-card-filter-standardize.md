# Standardize Gatherings Card Layout and Filters

## What & Why
The Gatherings list has inconsistent card layouts (location and leader on separate lines, type badge and date not properly pinned left/right, theme showing as a separate row) and a broken filter that labels itself "Group or Leader" but pulls values from `messageTitle/groupName/churchName` instead of `pastorName`. This refactor normalizes every card to a strict 4-row layout and fixes the filter structure — no database fields are renamed or removed.

## Done looks like
- Every gathering card follows exactly this row order:
  - **Row 1**: Type badge pinned left, Date pinned right (flex with space-between)
  - **Row 2**: Title (`messageTitle` → `churchName` → "Untitled" fallback) as the largest text
  - **Row 3**: `Location • Leader` combined on one line (only shown if at least one is present; neither swapped nor duplicated)
  - **Row 4**: Notes preview (2-line clamp, only shown if present)
- The `theme` row is removed from cards (it was a separate row with no clear label)
- The in-progress draft resume banner (the "IN PROGRESS" card at the top of the list) follows the same 4-row layout
- The filter section shows **Type** as the only always-visible filter row
- Location and Leader filters are hidden behind a collapsible "More Filters" toggle; when either has an active selection the toggle shows a dot/badge indicator
- The "Leader" filter is driven by `pastorName` values (not `messageTitle`/`groupName`/`churchName`)
- Selecting a leader or location filter still narrows the list correctly
- Verse saving, editing, sorting, and all other functionality is unchanged
- No database columns are renamed, removed, or altered

## Out of scope
- Changing the detail sheet (GatheringDetailSheet) layout — only list cards and filters
- Any changes to the live session screen (GatheringModeSheet)
- Translations for new filter labels (separate task exists for that)
- Removing any database fields or migrating data

## Steps
1. **Fix GatheringCard row structure** — Rewrite the card's inner JSX to implement the strict 4-row layout: type badge left + date right on one flex row; title on its own row; combined `location • pastorName` row (skipped entirely if both are absent); notes 2-line clamp. Remove the standalone `theme` row and the standalone `pastorName` row. Keep the draft badge next to the date on row 1.

2. **Standardize the in-progress draft banner card** — Apply the same 4-row layout to the draft resume banner card that appears at the top of the list (currently shows church/location differently from GatheringCard).

3. **Fix the Leader filter data source** — Change `distinctGroupNames` to pull from `session.pastorName` instead of `messageTitle || groupName || churchName`. Update the `filteredSessions` logic so the active leader filter compares against `pastorName`. Rename the filter label from "Group or Leader" to "Leader" in the UI.

4. **Collapse secondary filters** — Wrap the Location and Leader filter rows in a collapsible "More Filters" section (using the existing Radix `@radix-ui/react-collapsible` already installed). When either filter is active, show a small indicator on the toggle button so users know a filter is applied. The Type filter and Sort toggle remain always visible.

## Relevant files
- `client/src/pages/Gatherings.tsx:974-1076`
- `client/src/pages/Gatherings.tsx:2781-2987`
- `client/src/pages/Gatherings.tsx:2995-3010`
