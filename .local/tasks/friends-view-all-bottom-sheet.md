# Friends "View All" Bottom Sheet

## What & Why
The "View all" button in My Circle (Community page) currently expands the friend list inline, pushing content far down the page and forcing users to scroll to the bottom to find "Show less". Replacing this with a bottom sheet makes the experience much smoother — the full list slides up in an overlay that's easy to dismiss by tapping outside or swiping down.

## Done looks like
- Tapping "View all [N]" opens a bottom sheet/drawer that slides up over the page containing the full friends list
- The sheet has a visible drag handle and a close button at the top
- Users can dismiss it by tapping the backdrop, tapping the close button, or swiping down
- The main page does not shift or reflow when the sheet opens
- The existing "Show less" inline toggle and its state are removed

## Out of scope
- Changes to the FriendCard component itself
- Any other sections of the Community page

## Steps
1. Add a bottom sheet/drawer component (using shadcn Sheet with `side="bottom"`, or a lightweight custom implementation) for the full friends list overlay.
2. Replace the `showAllFriends` inline toggle with a state variable that controls whether the sheet is open. Wire the "View all" button to open the sheet.
3. Inside the sheet, render the complete friends list (all `allFriends`) using the existing `FriendCard` component, with a header showing the count and a close button.
4. Remove the "Show less" inline button and the `showAllFriends` state now that the sheet handles dismissal.

## Relevant files
- `client/src/pages/Leaderboard.tsx:1447-1468`
