# Sticky back button in gathering verse view

## What & Why
When users browse a chapter's verses in the gathering search (read-along mode), the only back button is a floating pill fixed at the bottom of the screen. Users have to hunt for it or scroll to find it. Adding a sticky back button at the top of the verse view means it is always immediately visible the moment a chapter loads, with no scrolling required.

## Done looks like
- A back button is visible at the top of the read-along verse view, staying sticky/fixed so it never scrolls away
- Tapping it returns the user to the chapter grid, exactly as the existing bottom button does
- The top button matches the app's visual style (same pill shape, color, and icon used elsewhere in the gathering search)
- The existing floating bottom button is removed or hidden so there is no duplication

## Out of scope
- Changes to the keyword-results back button (already at the top)
- Changes to any other page or flow

## Steps
1. **Add sticky top back button to SRReadAlong** — Replace the existing `fixed bottom-20` floating back button with a sticky top bar that contains the back arrow and the current book/chapter label. The bar should sit above the chapter title and stay in view as the user scrolls through verses.

## Relevant files
- `client/src/pages/SundayRoom.tsx:1021-1065`
