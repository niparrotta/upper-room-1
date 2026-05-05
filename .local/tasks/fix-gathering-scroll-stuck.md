# Fix Gathering Area Scroll Sticking

## What & Why
Scrolling inside the Gathering area (both the session list and the live Follow Along / GatheringModeSheet) gets stuck or feels unresponsive. Several interacting issues cause this: the keyboard-offset `translateY` animation can fall out of sync with native touch scroll, nested `overflow-y-auto` containers sometimes capture gestures at the wrong layer, and the `scrollFocusedIntoView` helper can fight against an in-progress scroll gesture.

## Done looks like
- Scrolling through saved verses, notes, and the session list feels smooth and never gets stuck
- Opening / closing the keyboard in the Follow Along sheet does not freeze the scroll position
- Swiping up and down inside any Gathering sheet works naturally on both iOS and Android
- No features are removed or changed — only scroll behaviour is fixed

## Out of scope
- Any changes to Gathering features, UI layout, or non-scroll interactions
- Changes to other pages

## Steps
1. **Audit scroll containers** — Review `GatheringModeSheet` and related panels in `Gatherings.tsx` to identify every `overflow-y-auto` layer and confirm only one scrollable ancestor is active at a time; remove redundant nested scroll containers or convert them to `overflow-visible`.
2. **Fix keyboard-offset desync** — Guard the `visualViewport` `translateY` logic so it only applies when a text input is actually focused and resets immediately on blur, preventing the container from staying shifted and blocking scroll.
3. **Debounce / gate `scrollFocusedIntoView`** — Ensure the programmatic scroll-to-focused helper does not fire while the user is actively touch-scrolling (e.g. guard with a short scroll-idle timeout or a `pointerdown` flag).
4. **Verify touch-event propagation** — Confirm that long-press `onPointerDown` handlers in verse rows cancel correctly so they do not swallow scroll gestures, and that `overscroll-behavior: contain` is only applied to the single authoritative scroll container.
5. **Smoke-test on mobile viewport** — Manually verify (or via automated test) that scrolling is smooth in the session list, inside an open gathering, and while the keyboard is visible.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `client/src/pages/SundayRoom.tsx`
