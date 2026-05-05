# Remove "More Details" Button from Edit Gathering

## What & Why
The "More Details" toggle button appears on the Edit Entry modal for archived gatherings. The user wants it removed from the UI entirely — no functionality changes, just hiding this element.

## Done looks like
- The Edit Entry modal no longer shows a "More Details" (or "Más detalles" / "Maggiori dettagli") toggle button
- All other fields and the Save Entry button continue to work exactly as before
- No state or logic related to the button is exposed to the user

## Out of scope
- Any backend changes
- Removing the underlying `showMoreDetails` state or any associated logic (unless it's safe dead code cleanup)
- Changes to any other modal or page

## Steps
1. In the Edit Entry modal section of `Gatherings.tsx`, remove the "More details" toggle button element (the `<button>` around lines 770–784) and its conditionally rendered content block beneath it. Leave all surrounding form fields and save logic untouched.

## Relevant files
- `client/src/pages/Gatherings.tsx:560-800`
