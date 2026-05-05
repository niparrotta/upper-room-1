# Fix Gathering Detail Sheet Scroll on iOS

## What & Why
When a user opens a past gathering's detail view on iPhone, the content is cut off and can't be scrolled to reveal the rest (e.g. all the saved verses). On iOS Safari, touch scroll gestures inside a `position: fixed` overlay are intercepted by the page body instead of the modal container, so the inner scroll never fires.

## Done looks like
- Opening a past gathering and swiping up scrolls through all the content inside the sheet (notes, metadata, verses, etc.)
- The page body does not scroll or bounce behind the open sheet
- The fix applies to both the archived detail sheet (`GatheringDetailSheet`) and the active session sheet (`GatheringModeSheet`) which share the same pattern

## Out of scope
- Redesigning the sheet layout or its visual appearance
- The separate body bounce fix (Task #390) — that can be merged independently

## Steps
1. **Lock body scroll when a sheet opens.** When `GatheringDetailSheet` mounts, set `document.body.style.overflow = 'hidden'` and restore it on unmount. Apply the same lock to `GatheringModeSheet`.
2. **Mark the scroll container as touch-scrollable.** Add `touch-action: pan-y` (inline or via CSS) to the `ref={scrollRef}` div in both sheets so iOS honours the scroll gesture on that element.
3. **Verify the backdrop doesn't eat scroll touches.** Ensure the `absolute inset-0` backdrop div has `pointer-events` that allow the inner modal to receive scroll gestures (it should only intercept taps for close, not scrolls).

## Relevant files
- `client/src/pages/Gatherings.tsx:233-410`
- `client/src/pages/Gatherings.tsx:1210-1230`
