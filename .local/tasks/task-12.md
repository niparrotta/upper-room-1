---
title: Today Complete: single Replay button
---
# Today Complete — Single Replay Button

## What & Why
Simplify the "Today Complete" modal's lower section to a single focused action. The current bottom area has two text lines, a "Continue Tomorrow" button, and a "Replay Today" text link. Replace all of that with one centered gold "Replay Today's Chapters" button.

## Done looks like
- Bottom section of the modal shows only one button: "Replay Today's Chapters"
- Button uses the same gold primary style as the existing "Continue Tomorrow" button (same width, height, rounding, shadow)
- Button is fully centered horizontally inside the card
- Clicking it restarts today's reading from chapter 1 and closes the modal (calls existing onReplayToday handler)
- No other text, links, or buttons in that lower section
- Top section (icon, "Today Complete" title, subtitle) is untouched
- No logic outside DayCompleteModal.tsx is changed

## Out of scope
- The top image/icon card
- The header or bottom navigation
- Any reading plan logic or audio player logic (onReplayToday already handles this)
- The handleCommunity and handleContinue functions can be removed since they are no longer used

## Tasks
1. **Replace lower modal content** — In DayCompleteModal.tsx, remove the two calm-text paragraphs, the "Continue Tomorrow" button block, and the "Replay Today" / "Go to Community" link row. Insert a single centered Button with text "Replay Today's Chapters", styled identically to the removed primary button, wired to handleReplay (which calls onReplayToday and closes the modal).

## Relevant files
- `client/src/components/DayCompleteModal.tsx`