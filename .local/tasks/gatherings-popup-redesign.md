# Gatherings Popup & Edit UI Redesign

## What & Why
Redesign the Gatherings detail view and edit form to look and behave like a true centered popup dialog window on all screen sizes, and simplify the edit form so it feels lighter and less cluttered. No features or data are removed — only the visual presentation changes.

## Done looks like
- Tapping a gathering card opens a centered popup window (not a bottom sheet) on both mobile and desktop
- The popup has rounded corners, a subtle backdrop, and does not slide up from the bottom on any device
- The edit form shows four primary fields up front: Title, Category, Date, and Notes
- The remaining fields (Pastor / Speaker, Church / Group Name, Key Verse) are collapsed behind an optional "More details" toggle that the user can expand if needed
- The read-only detail view is also visually refreshed to match the cleaner popup style (better spacing, hierarchy, and typography)
- All existing data still saves and loads correctly — no backend changes

## Out of scope
- Any changes to the active Gathering Mode sheet (the full-screen in-progress mode)
- Adding, removing, or renaming form fields
- Any backend or API changes

## Steps
1. **Convert to centered dialog** — Change `GatheringDetailSheet` so it renders as a fixed, centered modal on all screen sizes (remove `items-end` mobile bottom-sheet behavior). Keep the dark backdrop overlay and close-on-backdrop-click behavior.

2. **Redesign the detail read-only view** — Refresh the visual layout of the read-only panel: improve typography hierarchy, spacing between sections, and header area so it feels polished and intentional as a dialog rather than a sheet.

3. **Redesign the edit popup** — Restyle the edit form to feel clean and dialog-like. Show Title, Category, Date, and Notes as the primary visible fields. Group Pastor / Speaker, Church / Group Name, and Key Verse behind a collapsible "More details" row (chevron toggle) so the form opens in a much simpler state. Expand the toggle to reveal those fields if needed.

4. **Polish and consistency pass** — Ensure button styles, border radii, spacing, and colors are consistent across both the view and edit states. Confirm the Save and Cancel actions are clearly visible without scrolling on typical screen sizes.

## Relevant files
- `client/src/pages/Gatherings.tsx:208-643`
