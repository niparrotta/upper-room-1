# Floating Back Button on Chapter Grid

## What & Why
When a user selects a large book (e.g. Psalms with 150 chapters) in the Gatherings tab verse search, they scroll down through the chapter grid and lose sight of the inline back button at the top. A floating back button that appears after the user pauses scrolling gives them a quick escape without needing to scroll back to the top.

## Done looks like
- When the chapter-grid step is active and the user has scrolled down, a floating back button appears in the bottom-center (or bottom-left) of the search panel after ~600ms of no scrolling
- The button fades in smoothly and fades out immediately when the user starts scrolling again
- Tapping it navigates back to the book selection step, exactly as the existing inline back button does
- The button does not appear if the user is already at the top (no scroll has occurred) or on any step other than chapter-grid

## Out of scope
- Floating back button on the verse-list or book-grid steps
- Any changes to the existing inline back button in the search header

## Steps
1. **Track scroll position in the search container** — Attach an `onScroll` handler to the `div` at line 1733 in `Gatherings.tsx` that records the current `scrollTop` and sets a `isScrolling` flag via a debounce timer (~600ms). Also track whether the user has scrolled at all (scrollTop > 0).

2. **Render the floating back button** — Inside the `searchOpen` container, render an absolutely-positioned button (bottom-center, above any safe-area insets) that is only visible when `step === 'chapter-grid'` AND `scrollTop > 0` AND `!isScrolling`. Apply a fade-in/out CSS transition using Tailwind opacity classes. Wire its `onClick` to `handleSearchBack`.

## Relevant files
- `client/src/pages/Gatherings.tsx:1733-1945`
