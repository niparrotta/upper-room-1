# Gatherings: Full Edit & Delete

## What & Why
Users can create gatherings entries but have no way to view details or edit them afterward. This adds a tappable detail view with full edit and delete capabilities, completing the create → view → edit → delete lifecycle.

## Done looks like
- Tapping any gathering card opens a full detail view (slide-up sheet or modal)
- The detail view shows all fields: title, category, date, church/group name, speaker, key verse/theme, and notes
- An Edit button in the top-right of the detail view switches to edit mode
- In edit mode all fields are editable, with Save and Cancel actions
- Saving sends a PATCH request and immediately reflects the updated entry in the list
- A Delete button inside the detail/edit view (with a confirmation step) removes the entry
- The existing inline delete button on the card can remain or be removed — whichever feels cleaner
- The dark elegant visual style matches the existing cards and the NewEntryForm sheet exactly

## Out of scope
- Editing saved verses attached to a session
- AI recap regeneration from the edit view
- Any changes to the backend routes (PATCH and DELETE already exist)

## Steps
1. **Detail sheet component** — Build a `GatheringDetailSheet` component that renders all session fields in read-only view, styled to match the existing bottom-sheet pattern used by `NewEntryForm`. Include an Edit button top-right and a Delete button (with confirm step) at the bottom.

2. **Edit mode inside the sheet** — When Edit is tapped, switch the same sheet into an editable form. Reuse the `inputStyle` and `labelStyle` patterns from `NewEntryForm`. Provide Save and Cancel buttons. On Save, fire a PATCH mutation to `/api/sunday-room/sessions/:id` and invalidate the sessions query cache.

3. **Wire up card tap** — Make `GatheringCard` call an `onOpen` callback when the card body is tapped (not the delete button). In the parent `Gatherings` page, track `selectedSession` state and render `GatheringDetailSheet` when set. Pass through delete and update handlers so the list stays in sync after edits or deletes.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `server/routes.ts:3178-3226`
