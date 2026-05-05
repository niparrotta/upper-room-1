# Community Tab My Circle / Global Split

## What & Why
Reorganize the Community tab into two clear top-level tabs — **My Circle** and **Global** — so users immediately understand who is walking with them vs. what's happening in the wider community. No backend changes, no API changes, no feature changes — only layout and grouping.

## Done looks like
- Two tabs appear at the top of the Community page, styled exactly like the existing ASK / RECEIVED tab switcher: **My Circle** and **Global**
- **My Circle tab:**
  - A line at the top reads "X walking with you today" (count of friends active today)
  - The full friends list renders below exactly as it does today (avatar, name, time/streak, Encourage button) — no layout changes to individual friend cards
  - Below the friends list, Activity, Messages (Verse Messages), and Notifications are grouped as a secondary navigation row — smaller, visually subordinate, with badge counts carried over from the current tabs
- **Global tab:**
  - Global stats strip at the top: X in the Word · X walking today · X now (same data as today, re-skinned as a clean top strip)
  - Time range filter row below (Today / This Week / This Month / This Year) — same as existing
  - Leaderboard list below the filter — same entries, same "Your Position" block, no changes
- Encourage button behavior, leaderboard logic, stats data, messaging threads, notification logic — all unchanged
- Dark theme, gold accents, and existing typography maintained throughout

## Out of scope
- Any backend, API, or data-model changes
- Changes to individual friend card internals
- Changes to leaderboard row components or ranking logic
- Changes to notification or verse-message fetch logic
- Translation strings (new labels can use the existing i18n t() call pattern with English fallbacks; a separate translation task can follow)

## Steps
1. **Rename / collapse the tab type** — Change `CommunityTab` type from `'circle' | 'notifications' | 'messages'` to `'circle' | 'global'`. Remove the three-tab array and replace with a two-entry array matching the ASK/RECEIVED styling pattern.

2. **My Circle tab layout** — Within the `circle` tab panel: add the "X walking with you today" count line at the very top. Render the friends list below it exactly as today. Below the friends list, add a secondary row of smaller buttons/pills for Activity (Notifications), Messages (Verse Messages) — these items each track their own sub-view state internally within the My Circle tab, preserving badge counts.

3. **Global tab layout** — Build the `global` tab panel: render the global stats as a compact top strip (reuse existing stat values, no new API calls), the time-range filter row, and the full leaderboard section in order — all pulled from where they currently live in the page.

4. **Remove old three-tab references** — Clean up any remaining references to the old `notifications` and `messages` tab keys in state initialization, URL params, or deep-link handlers. Ensure deep-link to messages still opens My Circle with the Messages sub-view active.

5. **Spacing and visual pass** — Ensure the secondary navigation row in My Circle feels subordinate (smaller text, muted style). Ensure Global tab sections breathe with consistent spacing. Verify dark theme and gold accent tokens are intact throughout.

## Relevant files
- `client/src/pages/Leaderboard.tsx`
- `client/src/hooks/use-community.ts`
- `client/src/components/EncourageSheet.tsx`
