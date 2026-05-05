---
title: Personal plan wraps at Revelation to Genesis
---
# Personal Plan Wrap-Around at Revelation

## What & Why

When a user picks a personal reading plan starting at a non-Genesis book (e.g. Matthew) and reads through to Revelation 22, the plan currently shows a dead-end "You Finished the Word" screen and requires a manual restart. The correct behavior is for the plan to continue automatically from Genesis 1 the next day, reading through the Old Testament until it reaches the chapter just before where the user originally started — completing one full Bible cycle.

This is a frontend-only change. No schema changes, no data loss, no effect on any existing user's stored position, start book, or Bible cycle count.

## Done looks like

- A user on any non-Genesis personal plan (e.g. Matthew, 1-chapter, 25-chapter, or any pace) who reaches Revelation 22 sees Genesis 1 (or whatever pace-appropriate chapters follow) on their next calendar day automatically, with no manual restart required.
- When the plan fully wraps back to the original starting point (completing the full Bible), the existing "You Finished the Word" screen appears, the Bible cycle count increments, and the plan restarts seamlessly from the same starting book.
- Genesis-start users are completely unaffected — their behavior is identical to today.
- All existing users retain their current position, start book, start date, and pace. Nothing is reset for anyone.

## Out of scope

- Changing how Genesis-start plans work (they stay exactly as today).
- Any backend or database schema changes.
- Changing the Journey Score, chapter completion tracking, or achievement logic (those already fire correctly based on Audio Bible chapter completions, which are unrelated to this plan-navigation fix).

## Tasks

1. **Add cycle-aware plan helpers** — In `bibleOrder.ts`, add two new exported functions: one that returns the total days for a full Bible cycle starting at a given book/chapter/pace (phase 1 = start to Revelation + phase 2 = Genesis to just before start), and one that returns the correct chapters for any given day number within that full cycle, routing to phase 1 or phase 2 appropriately.

2. **Wire the wrap into Home.tsx** — Replace the calendar-based `personalPlanExhausted` and `personalPlanTotalDays` computations with the new cycle-aware total. Update `personalChapters` to use the cycle-aware chapter lookup so days after Revelation automatically show Genesis chapters. When the elapsed day count crosses a full-cycle boundary (i.e. the user has just completed the Bible), auto-fire the existing `/api/progress/new-cycle` endpoint exactly once (tracked in a ref so it only fires once per crossing), then show the celebration card momentarily before the plan continues.

## Important constraints

- The `personalPlanStartBook`, `personalPlanStartDate`, and pace stored in `userSettings` must not be modified as part of the wrap. These remain the user's authoritative plan anchor.
- Day numbering within the Home UI (e.g. "Day 12 of 233") should reflect the full cycle length, not just the first phase, so users see their real progress across the whole Bible.
- The existing browse-mode navigation (previous/next day arrows) should also respect the wrap — days before day 1 wrap to the end of the previous cycle and days after the last cycle day wrap to day 1.

## Relevant files

- `client/src/lib/bibleOrder.ts:338-425`
- `client/src/pages/Home.tsx:386-446`
- `client/src/pages/Home.tsx:1114-1133`
- `client/src/pages/Home.tsx:1233-1310`