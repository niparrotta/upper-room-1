---
title: Add 5-chapter option to personal plan
---
# Add 5-chapter option to personal plan

## What & Why
Re-add the 5-chapter-per-day option to the personal plan size selector in Settings.
A user may want to read 5 chapters a day on their own personal timeline starting from
any book, which is different from following the community plan (which is at a fixed
shared position in the Bible regardless of where the user wants to begin).

## Done looks like
- The personal plan Daily chapters selector shows: 1, 3, 5, 10, 15, 20, 25
- Selecting 5 and saving a personal plan starts the user at Chapter 1 of their
  chosen book with 5 chapters per day, independent of the community reading
- The community plan is unchanged

## Out of scope
- Any changes to the community 5-chapter plan logic
- Any changes to bibleOrder.ts or the adaptive day-building algorithm

## Tasks
1. **Add 5 back to personal plan sizes** — In the Personal Plan Setup card in Settings.tsx, add 5 to the chapter count button list so it reads [1, 3, 5, 10, 15, 20, 25].

## Relevant files
- `client/src/pages/Settings.tsx`