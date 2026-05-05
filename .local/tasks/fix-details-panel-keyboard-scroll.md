# Fix Session Details panel keyboard scroll

## What & Why
When a user taps the "Details" button inside an active gathering (GatheringRoom), the DetailsPanel slides up from the bottom. On iOS, as soon as a text input inside the panel is focused and the software keyboard appears, the panel stays pinned to the real bottom edge of the screen — which is now hidden behind the keyboard. The first input ("Session title") is unreachable and the panel appears frozen at the bottom.

Root cause: `DetailsPanel` uses `fixed inset-0 flex items-end` and `maxHeight: '88vh'`. Both values are relative to the full layout viewport, not the visual viewport. When the iOS keyboard shrinks the visible area, the panel does not move up with it.

## Done looks like
- Tapping "Details" opens the panel scrolled to the top
- Tapping any input field inside the panel causes the panel to shift up so the field stays visible above the keyboard
- Closing the keyboard drops the panel back to its normal bottom position
- Behaviour is correct on both iOS Safari and Android Chrome

## Out of scope
- Redesigning the DetailsPanel layout or fields
- Any other panel or modal not directly related to this component

## Steps
1. **Respond to the visual viewport** — Use the `window.visualViewport` resize/scroll events inside `DetailsPanel` to track keyboard height. When the keyboard is open, translate or reposition the panel upward by the difference between the layout viewport height and the visual viewport height.
2. **Scroll panel to top on open** — When `DetailsPanel` mounts, reset the inner scroll container to `scrollTop = 0` so the title field is at the top.
3. **Scroll focused input into view** — When any input inside the panel receives focus and the keyboard is visible, scroll the panel container so the focused field is comfortably above the keyboard.
4. **Cleanup** — Remove the `visualViewport` event listeners on unmount to avoid memory leaks.

## Relevant files
- `client/src/pages/Gatherings.tsx:960-1160`
