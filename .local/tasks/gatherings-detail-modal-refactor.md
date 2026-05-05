# Gatherings Detail Modal Layout Refactor

## What & Why
Refactor the read-only view of the `GatheringDetailSheet` modal so it is clear, centered, and fully scrollable on mobile (including iPhone/Safari). No existing functionality, data fields, API calls, edit/delete flows, verse rendering, or filters should be changed.

## Done looks like
- Opening a Gathering entry shows fields in this order: Date → Event Name → Location → Teacher Name (if set) → Notes → Saved Verses
- Empty optional fields (Event Name, Location, Teacher Name) are hidden cleanly — no blank placeholders or orphaned labels
- The modal scrolls fully to the last verse on iPhone/Safari with no content hidden behind the bottom navigation bar
- iOS safe-area inset is respected at the bottom of the scroll area
- The modal is visually centered with balanced left/right padding and no top-heavy offset
- Labels for the location field read "Location" (not "Church / Group") and for the teacher field read "Teacher Name" (not "Speaker"), updated in English, Spanish, and Italian translation keys
- All existing edit mode fields, save/delete/cancel logic, verse rendering, the "Add to Upper Room" button, and category filters remain fully intact

## Out of scope
- No new database fields or schema changes
- No changes to the edit form field names or structure
- No changes to the API, routes, or storage layer
- No redesign of overall visual style or color theme
- No changes to the list view, cards, or filters
- No changes to any other page

## Steps
1. **Reorder the read-only view** — In the read-only section of `GatheringDetailSheet`, restructure the JSX so content appears as: date (already shown), then Event Name (messageTitle), then Location (groupName/churchName), then Teacher Name (pastorName, conditionally), then Notes, then Saved Verses. Remove the grouped "secondary details" card that currently bundles these together; display each as its own simple, clean row instead.

2. **Fix label translation keys** — Update the display labels for the location field from "Church / Group" to "Location" and the teacher/pastor field from "Speaker" to "Teacher Name". Add or update the corresponding translation keys in the i18n files for English, Spanish (Ubicación / Nombre del Maestro), and Italian (Luogo / Nome Insegnante). Do not rename or touch any database fields.

3. **Fix mobile scroll** — In the modal container, ensure the scrollable div accounts for iOS safe area at the bottom by adding `padding-bottom: env(safe-area-inset-bottom, 24px)` (plus extra breathing room) inside the scrollable content area. Confirm `WebkitOverflowScrolling: touch`, `overscrollBehavior: contain`, and `touchAction: pan-y` are all set. Ensure the outer fixed wrapper does not use `overflow: hidden` in a way that clips the inner scroll on Safari.

4. **Fix centering** — Ensure the modal is properly centered vertically and horizontally. The outer wrapper uses `items-center justify-center`; verify the `maxHeight` calculation keeps the modal fully on-screen without pushing it off-center. Ensure equal horizontal padding and a consistent vertical rhythm between all sections.

## Relevant files
- `client/src/pages/Gatherings.tsx:446-943`
