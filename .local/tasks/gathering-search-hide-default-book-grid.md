# Hide default book grid, show on type

## What & Why
Currently the Gathering scripture search shows the full book grid (Genesis, Exodus, etc.) as soon as the picker opens. The user wants an empty, clean state by default — books only appear as typed predictions once the user starts typing.

## Done looks like
- Opening the Gathering verse search shows an empty state (no book blocks pre-loaded)
- The OT/NT testament toggle is also hidden until the user types something
- As soon as the user types even one character, matching book predictions populate below the input
- Recent chapters still appear when nothing has been typed (they are useful quick-access items)
- All other behavior (jump-to-reference pill, keyword fallback, chapter/verse steps) is unchanged

## Out of scope
- Changes to Sunday Room or any other search picker
- Changes to how predictions are ranked or filtered

## Steps
1. **Conditionally render the book grid** — Wrap the book grid so it only renders when the search input has at least one character. Currently it shows whenever `!parsedJump`; change it to also require `filter.trim()` to be non-empty.
2. **Hide the OT/NT toggle when the input is empty** — The testament toggle is already guarded by `!filter.trim()`, meaning it shows when there is no input. Invert this so the toggle is visible only when the user is actively filtering (i.e., `filter.trim()` is non-empty and there's no `parsedJump`).
3. **Add an empty-state prompt** — When nothing has been typed, show a short, subtle hint (e.g. "Type a book, reference, or topic…") so the search area doesn't look broken or blank.

## Relevant files
- `client/src/pages/Gatherings.tsx:1560-1670`
