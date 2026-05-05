# Fix End Gathering button hidden by keyboard

## What & Why
When a user types in the notes field or searches for verses during an active Gathering session, the "End Gathering" button (and the entire top bar including the back arrow) disappears. The cause: the active session uses `position: fixed; inset: 0` anchored to the full layout viewport. On iOS, opening the keyboard shifts the visual viewport upward without changing the layout viewport, so the top of the fixed container — including the header — scrolls off the visible screen while the body content stays visible.

## Done looks like
- The "End Gathering" button and back arrow remain visible at the top of the screen while the user types in notes.
- The button and back arrow remain visible while the user types in the verse search input.
- No existing functions, mutations, or interactions are broken.

## Out of scope
- Changing the End Gathering flow, note-saving logic, or verse-search behavior.
- Changes to any other page or component.

## Steps
1. **Track visual viewport geometry** — In the active gathering session component, add state for `vv.offsetTop` and `vv.height` (or derive them from the existing `visualViewport` listener). When the keyboard opens, these values diverge from the layout viewport.
2. **Apply visual viewport position to the outer container** — When `vv.offsetTop > 0` (keyboard is open), override the outer `fixed inset-0` container's `top` with `vv.offsetTop` and `height` with `vv.height` so the container always fills exactly the visible screen, keeping the header in view. When the keyboard is dismissed, revert to `inset: 0` / no override.
3. **Verify no regressions** — Confirm the back button, "End Gathering" button, notes textarea, and verse search all work correctly after the change.

## Relevant files
- `client/src/pages/Gatherings.tsx:460-523,2030-2078`
