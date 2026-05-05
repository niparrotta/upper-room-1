# Fix Community Page Blank Space Under Tabs

## What & Why
On mobile, a large empty gap appears between the tab bar ("My Circle", "Notifications", "Verse Messages") and the content below it on the Community page. This happens because a large `paddingBottom` style (`calc(110px + env(safe-area-inset-bottom))`) is applied to the header/tabs wrapper div instead of the overall page container, pushing everything down unnecessarily.

## Done looks like
- No blank gap between the Community tabs and the list of friends below them on mobile
- Page still scrolls correctly and content is not hidden behind the bottom navigation bar

## Out of scope
- Any other layout changes to the Community page

## Steps
1. In `Leaderboard.tsx`, move the `paddingBottom: 'calc(110px + env(safe-area-inset-bottom))'` style off the inner header `div` (line 1006) and apply it to the outermost page container `div` instead (line 1004), or remove it entirely since the global app layout already handles bottom padding clearance.

## Relevant files
- `client/src/pages/Leaderboard.tsx:1003-1041`
