---
title: Restore notifications and verse messages to Community
---
# Restore Notifications and Verse Messages to Community

## What & Why
Task #241 merged the Friends page into Community but only brought over the friends list. It dropped the Notifications tab and Verse Messages tab entirely and removed the Friends nav link — making both features completely unreachable for users. This is a regression that must be fixed.

## Done looks like
- The Community page has three tabs: My Circle, Notifications, Verse Messages
- The Notifications tab shows friend requests, encouragements, and verse reactions with unread badges, exactly as it worked on the Friends page
- The Verse Messages tab shows received/sent verses with thread view and reactions, exactly as it worked on the Friends page
- Unread badge counts for both tabs are visible on the tab labels
- No nav link to /friends is needed — everything is accessible from Community

## Out of scope
- Any redesign of how notifications or verse messages look
- Any new features on these tabs

## Steps
1. **Port NotificationsSection into Leaderboard.tsx** — Copy the full NotificationsSection component and all its supporting types/logic (AppNotification, NotificationItem, grouping, mark-read mutation) from Friends.tsx into Leaderboard.tsx
2. **Port Verse Messages into Leaderboard.tsx** — Copy all verse message state, queries, mutations, and rendering (received list, sent list, thread view, react/delete/mark-read actions) from Friends.tsx into Leaderboard.tsx
3. **Add tab switcher to Community page** — Add a tab bar (My Circle / Notifications / Verse Messages) with unread count badges on the relevant tabs, and wire each tab to show the correct section
4. **Verify nothing is missing** — Confirm friend request accept/decline, encourage flow, verse reactions, thread view, and mark-read all work correctly from the Community page

## Relevant files
- `client/src/pages/Leaderboard.tsx`
- `client/src/pages/Friends.tsx`