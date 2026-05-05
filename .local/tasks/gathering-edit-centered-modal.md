# Gathering Edit Info — Centered Modal

## What & Why
The "Edit Information" panel in a Gathering currently slides up as a partial bottom sheet and gets cut off by the bottom of the screen, making it hard to use. The user wants it replaced with a centered popup modal showing exactly 3 clearly labeled optional fields with helpful example placeholder text.

## Done looks like
- Tapping the Details (pencil) button opens a centered, floating dialog in the middle of the screen instead of a bottom sheet
- The modal has exactly 3 fields, all clearly labeled and optional:
  1. **Group Name** — placeholder: `e.g. Church, Bible Study, Men's Group, Women's Group`
  2. **Location** — placeholder: `e.g. Church name or school`
  3. **Instructor Name** — placeholder: `e.g. John Smith`
- The modal has a visible close button (X) and a dark overlay behind it
- Changes still save automatically when a user leaves each field (on blur)
- The modal looks polished and matches the app's dark theme

## Out of scope
- Adding new database fields (existing fields `messageTitle`, `location`, `pastorName` are reused)
- Translating the new labels/placeholders into Spanish or Italian (separate task)
- Any changes to how the Gathering data is displayed elsewhere

## Steps
1. **Restyle the DetailsPanel container** — Change from a bottom-anchored sheet (`items-end`, `rounded-t-3xl`) to a vertically and horizontally centered dialog (`items-center justify-center`, `rounded-3xl`) with a fixed max-width/max-height suitable for 3 fields. Remove the keyboard-offset translateY logic since a centered modal handles keyboard differently.
2. **Update field labels and placeholders** — Rename "Title" → "Group Name" with placeholder `e.g. Church, Bible Study, Men's Group, Women's Group`; keep "Location" but update placeholder to `e.g. Church name or school`; rename "Instructor" → "Instructor Name" with placeholder `e.g. John Smith`. Keep the same `saveField` calls mapped to the same API fields (`messageTitle`, `location`, `pastorName`).
3. **Remove extra fields from the panel** — The centered modal should show only these 3 fields. Any hidden or extra fields (theme, tags, category, notes, churchName) should remain in the data model but not rendered in this panel, keeping the UI clean and focused.

## Relevant files
- `client/src/pages/Gatherings.tsx:1093-1340`
