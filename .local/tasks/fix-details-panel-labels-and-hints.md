# Fix Edit Information Panel Labels and Hints

## What & Why
The "Edit Information" panel (DetailsPanel) on the Gatherings page shows two fields both labeled "LOCATION" — because the `fieldGroupName` i18n key is incorrectly mapped to "Location" in English, colliding with the real `fieldLocation` key. Additionally, placeholder hints disappear once a field has a value, leaving filled-in fields with no visible guidance. Both issues are strictly visual.

## Done looks like
- The first field in the panel shows a distinct, correct label (e.g. "Group Name") — not "Location" — so the two fields are clearly differentiated
- Each field displays a small, permanently visible hint line below it (e.g. "e.g. Church, Bible Study, Men's Group" for Group Name; "e.g. Church name or school" for Location; "e.g. John Smith" for Instructor Name) — always visible whether the field is empty or filled
- No behavior, data, or save logic is changed

## Out of scope
- Changing any save logic, API calls, or data model
- Adding or removing any fields from the panel
- Translations into Spanish or Italian (English only for this fix; i18n keys remain unchanged except the `fieldGroupName` English default string)

## Steps
1. **Fix the duplicate label** — Change the English default string for `gatherings.fieldGroupName` in `i18n.ts` from `"Location"` to `"Group Name"` (or an equivalent clear label) so it no longer collides with `fieldLocation`.
2. **Add persistent hint text** — Below each `FieldSuggestionInput` inside `DetailsPanel`, render a small styled hint line using the existing placeholder translation string (e.g. `gatherings.fieldGroupNamePlaceholder`). This line should always be visible, styled in a muted italic font to match the existing "Changes save automatically" note style.

## Relevant files
- `client/src/lib/i18n.ts:1263`
- `client/src/pages/Gatherings.tsx:1571-1614`
