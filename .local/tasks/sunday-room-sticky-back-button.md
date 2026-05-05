# Sticky Back Button in Sunday Room Read-Along

## What & Why
When a user finds a verse in the Sunday Room read-along panel, the view auto-scrolls to center that verse on screen. This pushes the back button (which sits in the panel header) completely out of view. The user has no way to navigate back without scrolling all the way up first.

Adding a small floating/sticky back button that stays visible at the top of the read-along area fixes this — it's always reachable no matter where in the chapter the verse is.

## Done looks like
- After landing on a verse (which scrolls to the center of the chapter), a small "← Back" pill or button remains visible at the top of the screen at all times
- Tapping it navigates back to the chapter grid (or book grid) as the existing back button already does
- The floating button does not obscure the verse text — it sits above the content in a fixed/sticky position
- The existing header back button can be removed or hidden since it's replaced by the sticky one, or both can coexist cleanly

## Out of scope
- Changing the auto-scroll behavior itself
- Any changes to the chapter grid or book grid navigation
- Changes to any other panel (keyword results, chapter grid, book grid)

## Steps
1. **Add a sticky back button to SRReadAlongPanel** — Inside the `SRReadAlongPanel` component, add a sticky-positioned "← Back" element anchored to the top of the scroll container so it stays on screen regardless of scroll position. Style it to match the app's existing muted/translucent aesthetic (similar to the current back button styling).
2. **Reconcile with existing header back button** — Either remove the original header back button to avoid duplication, or hide it once the sticky one is present. Ensure the sticky button calls the same `onBack` prop.

## Relevant files
- `client/src/pages/SundayRoom.tsx:793-870`
