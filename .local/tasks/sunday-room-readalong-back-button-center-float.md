# Fix Sunday Room Read-Along Floating Back Button

## What & Why
The back button inside the Sunday Room read-along is stuck at the top of the screen using `sticky top-0`. The user wants it to float centered on the screen — a proper fixed floating pill that hovers at a natural vertical position (centered or near the bottom-center) so it is always reachable without blocking the scripture text.

## Done looks like
- The back button is no longer pinned to the top edge of the scroll container
- It floats as a centered pill — horizontally centered, positioned at the vertical center of the viewport (or a visually balanced central position) as a `fixed` element
- The translation picker pill stays in a sensible, accessible location (can remain alongside or be repositioned to complement the centered back button)
- Scrolling through the chapter does not cause the back button to disappear or shift
- The button does not block scripture text readability

## Out of scope
- Changing button labels, icons, or colors
- Any other Sunday Room UI changes

## Steps
1. **Reposition back button as a fixed floating element** — Remove `sticky top-0` from the read-along panel bar. Place the back button in a `fixed` container centered horizontally on the screen, at a vertically centered or visually natural position (e.g. `top-1/2 -translate-y-1/2` or near the left-center edge as a floating pill). Ensure `z-index` is high enough to stay above the verse text.
2. **Reposition the translation picker to complement the new layout** — Since the sticky bar is being removed, place the translation picker in a fixed position that doesn't visually clash with the centered back button — e.g., fixed top-right or bottom-right as a small floating pill.
3. **Ensure no blocking of verse text** — Verify that neither fixed element overlays the main scripture reading area in a way that hides text. Add appropriate margins or pointer-events-none containers where needed.

## Relevant files
- `client/src/pages/SundayRoom.tsx:860-920`
