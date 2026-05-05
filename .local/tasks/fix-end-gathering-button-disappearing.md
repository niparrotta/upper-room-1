# Fix End Gathering Button Disappearing

## What & Why
The "End Gathering" button in the live session screen keeps vanishing during normal use. The gathering screen uses `window.visualViewport` to reposition itself when the iOS keyboard opens. However, it also listens to the viewport's `scroll` event. On iOS, rubber-band scrolling and normal page movement briefly shift `visualViewport.offsetTop` to a non-zero value even when no keyboard is open, causing the entire fixed container to shift downward — pushing the top bar (and the End Gathering button inside it) off-screen or out of view.

## Done looks like
- The End Gathering button is always visible in the top bar of the live session screen, regardless of scrolling behavior
- The button still correctly repositions when the iOS keyboard genuinely opens (e.g. when the user taps the scripture search input)
- No layout jumps or disappearing top bar while scrolling the session view

## Out of scope
- Changes to the End Gathering mutation logic or API
- Any other gathering UI changes

## Steps
1. **Remove the viewport scroll listener** — Stop listening to the `scroll` event on `window.visualViewport` inside the live session component (`GatheringSession`). Only the `resize` event is needed to detect when the keyboard opens/closes. The scroll event causes false positives that shift the container.

2. **Guard `onViewportChange` to keyboard-open only** — Inside `onViewportChange`, only apply the `vvOffsetTop`/`vvHeight` update when a text input or textarea is actually focused (i.e. `document.activeElement` is an INPUT or TEXTAREA). This prevents stray resize events from repositioning the container when the keyboard is not open.

## Relevant files
- `client/src/pages/Gatherings.tsx:1752-1787`
