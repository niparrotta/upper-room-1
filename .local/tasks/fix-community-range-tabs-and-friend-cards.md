# Fix Community Tab Layout & Friend Card Style

## What & Why
On the Community page (My Circle tab), the Today/This Week/This Month/This Year range-filter tabs are positioned right below the main tab bar, creating a large empty gap between those tabs and the actual friend list. The tabs only affect the Leaderboard section, so they should live just above it. Additionally, the player/friend cards in My Circle should be reverted to their previous, simpler appearance.

## Done looks like
- The Today / This Week / This Month / This Year tabs appear directly above the LEADERBOARD heading — not at the top of the My Circle tab.
- There is no empty vertical gap between the main tab bar and the friend cards in My Circle.
- The friend cards (FriendCard) in My Circle look the same as they did before the most recent styling change (check git history for the prior card appearance).

## Out of scope
- Changes to the Notifications or Verse Messages tabs.
- Changes to the leaderboard rows themselves (LeaderRow component).

## Steps
1. **Move the range tab control** — Remove the range-tab block from its current position (just after the main tab bar, lines ~1042–1068) and re-render it inline, directly above the "Leaderboard" section heading inside the My Circle tab block (around line 1557). Ensure it still only shows when `communityTab === 'circle'`.
2. **Restore FriendCard styling** — Check the git history for the FriendCard component (lines ~381–467 of Leaderboard.tsx) to identify any recent visual changes (avatar style, border, padding, background) and revert the card appearance to the previous design.

## Relevant files
- `client/src/pages/Leaderboard.tsx:1042-1068`
- `client/src/pages/Leaderboard.tsx:1362-1615`
- `client/src/pages/Leaderboard.tsx:381-467`
