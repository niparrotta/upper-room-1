# Floating Back Button in Verse Search

## What & Why
When users scroll through a long verse list (or keyword results) in the Gathering's "Follow Along" search, the inline back arrow next to the search bar scrolls out of view. A floating back button that appears after the user pauses scrolling lets them navigate back without having to scroll at all.

## Done looks like
- While the user is in chapter-grid, verse-list, or keyword-results steps, a floating "Back" pill button appears centred near the bottom of the screen after the user has stopped scrolling for ~600 ms.
- The button fades in smoothly and fades out when the user starts scrolling again, so it never blocks content mid-scroll.
- Tapping the button calls the existing `handleSearchBack` logic (same as the inline back arrow), going back one step in the search flow.
- The button is not visible on the book-grid step (the starting screen), since there is nothing to go back to.
- The floating button does not interfere with the existing sticky "Back to search" bar at the bottom of the verse list.

## Out of scope
- Changing the existing inline back arrow next to the search input.
- Changing the existing sticky "Back to search" button.
- Any other pages or search flows outside GatheringModeSheet.

## Steps
1. **Track scroll idle state** — Attach a scroll event listener to the scrollable body container (`div` with `overflow-y-auto` at line 1670 of Gatherings.tsx). Use a ref + `useEffect` + a debounce timer (~600 ms) to set a boolean state: `isScrollIdle`. Set it `false` on scroll start and `true` after the timer fires. Clear the listener on unmount.

2. **Render the floating button** — Inside `GatheringModeSheet`, just before the closing tag of the outer fixed container, add a floating button that renders when `isInSubStep && isScrollIdle`. Position it fixed, centred horizontally, near the bottom of the viewport (above the safe area). Style it as a pill (rounded-full) consistent with the app's dark glass aesthetic — semi-transparent dark background, white/muted text, `ArrowLeft` icon, and a smooth opacity/transform transition for the fade-in. Wire its `onClick` to `handleSearchBack`. Give it a `data-testid` of `button-floating-back`.

## Relevant files
- `client/src/pages/Gatherings.tsx:1051,1388,1529-1545,1620-1623,1669-1671,1733-1745,2012-2028`
