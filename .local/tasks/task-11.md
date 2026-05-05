---
title: Profile stats: remove chapters, fix time format
---
# Profile Stats Grid Cleanup

## What & Why
Two small fixes to the Profile page stats display:
1. Remove the "Chapters listened" stat card from the top stats row — the user wants to simplify the display to focus on time, not chapter counts.
2. Make the time formatting consistent with what the Leaderboard page uses. The Leaderboard's `formatTime` shows `Xh Ym` or a minimum of `1m`. Profile's current formula is similar but lacks the minimum-1-minute floor, causing subtle display differences.

## Done looks like
- The Profile stats section no longer shows a "Chapters listened" (periodChapters) card.
- The "Time in the Word" stat displays time using the same format as the Leaderboard (hours + minutes, or minimum 1m), so both pages read consistently.
- The layout adjusts cleanly after removing the chapters card — the remaining "Time in the Word" stat spans the full width or is repositioned sensibly.

## Out of scope
- Removing chapters data from the backend or API — only the display is changed.
- Any other stats cards (active days, streak, bible cycles, etc.).

## Tasks
1. **Remove chapters stat card** — Delete the "Chapters listened" stat card from the primary stats row in the Profile page, and adjust the grid layout so the remaining stats look intentional.
2. **Align time format** — Replace the Profile page's manual `periodTimeDisplay` calculation with the same `formatTime` helper logic used in the Leaderboard (hours + minutes with a minimum of 1 minute when no hours).

## Relevant files
- `client/src/pages/Profile.tsx:100-114,320-357`
- `client/src/pages/Leaderboard.tsx:35-39`