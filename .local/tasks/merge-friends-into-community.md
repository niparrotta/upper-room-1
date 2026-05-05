# Merge Friends into Community Page

## What & Why
Merge the Friends page into the Community (Leaderboard) page to create a single, unified social hub. Right now the experience is split across two separate tabs, which feels disjointed. The merged page should flow emotionally from personal (your circle) → active community → global movement.

## Done looks like
- The Community page (at `/leaderboard`) has a "My Circle" section at the top of the feed (below the segment control) showing friend activity cards using real friends data
- Friend cards display: profile image, name, short bio/status, stage, streak count, and an Encourage button with a chevron to open the profile — using the same refined FriendCard style
- A summary line shows how many friends are active today (e.g. "9 walking with you today")
- If the user has no friends, a warm empty state appears with "Your circle will appear here" copy, an "Invite friends" button, and a "Sync contacts" button
- Invite and Sync contacts actions are accessible from within/below the My Circle section
- The live community stats block ("79 in the Word / 11 walking today / 1 now") sits below My Circle
- The global leaderboard sits below the live stats
- The lower community stats card (total time, countries, etc.) remains below the leaderboard
- The Friends tab is removed from the bottom navigation; remaining tabs are rebalanced so the nav still looks intentional and polished (no dead gap)
- The Sunday tab is untouched
- Encourage button, profile navigation, contact sync, and invite link all continue to work correctly
- The page never feels empty — if no friends exist, the leaderboard and global stats fill the page
- All existing segment-control filters (Today / This Week / This Month / This Year) continue to apply to the leaderboard and stats as before
- Visual style remains the dark, elegant, gold-accented Upper Room aesthetic with consistent card treatment, corner radius, border, and glow behavior

## Out of scope
- Redesigning the notifications or verse-messages inbox (these live in Friends page tabs — they can be left accessible from profile/notification bell or left for a future task)
- Changing any routing for user profile pages (`/user/:userId`)
- Touching the Sunday Room page or any other nav tab

## Steps
1. **Restructure the Community (Leaderboard) page layout** — Add a "My Circle" section directly below the segment control. Fetch friends data from `/api/social/friends` and render refined FriendCard-style entries showing profile image, name, bio/status, stage, streak, Encourage button, and chevron. Show a summary count line ("X walking with you today"). Below My Circle, add visible Invite and Sync contacts actions.

2. **Add a polished empty state for My Circle** — When the user has no friends (or is a guest), render a warm empty state with "Your circle will appear here" copy, an Invite friends CTA, and a Sync contacts CTA. Ensure the rest of the page (live stats, leaderboard, community stats) remains fully visible so the page never feels dead.

3. **Refine the live community stats banner** — Improve hierarchy, spacing, and readability of the existing "X in the Word / Y walking today / Z now" banner. Keep it elegant, dark, and not overly bright. Position it below My Circle.

4. **Refine the leaderboard section** — Move it below the live stats. Improve spacing, alignment, and readability of leaderboard cards (rank, image, name, stage, time, flame). Make top-3 ranks feel special without being visually noisy.

5. **Keep the lower community stats card** — Ensure the existing stats card (total time, listening now, walking today, countries) remains below the leaderboard with improved visual hierarchy.

6. **Remove the Friends tab from bottom navigation** — Remove the `/friends` entry from `MobileBottomNav` (and desktop sidebar if present). Rebalance the remaining tabs so they are evenly spaced and look intentional. Do not leave a gap or broken layout. Keep the Friends page route functional at `/friends` in case of deep links (e.g. notifications that still link there), but remove it from nav.

## Relevant files
- `client/src/pages/Leaderboard.tsx`
- `client/src/pages/Friends.tsx`
- `client/src/components/Navigation.tsx`
- `client/src/hooks/use-live-stats.ts`
