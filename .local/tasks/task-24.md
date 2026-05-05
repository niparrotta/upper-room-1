---
title: Fix Today's Reading pills and auto-play after skip
---
# Fix Today's Reading Pills and Auto-play

## What & Why
Two related bugs on the Today's Reading page when a user skips chapters by clicking a pill:

1. **Pills show as completed when skipped** — chapters before the active index are styled as "done" regardless of whether they were actually listened to, because completion is determined by position (`i < currentChapterIndex`) rather than real listening.

2. **Auto-play stops after a chapter finishes following a skip** — when a chapter naturally ends, the next chapter loads in the UI but audio does not start automatically. The `goToNextChapter` callback advances `currentChapterIndex` but does not explicitly re-assert `isAutoPlaying = true`, leaving the new ChapterPlayer dependent on stale state.

## Done looks like
- Skipping from chapter 31 to 33 shows only the active chapter highlighted; 31 and 32 stay unlit.
- When chapter 33 finishes playing naturally, chapter 34 loads and begins playing automatically without user input.
- Chapters that were genuinely completed earlier in the same session (or already complete from the API) still show the filled pill style.

## Out of scope
- Persisting session-completed state across page reloads.
- Changing how chapter completions are recorded in the database.

## Tasks
1. **Fix pill completion logic** — Replace `isDone = i < currentChapterIndex` with a `Set` of genuinely completed chapter indices. Populate the set when `goToNextChapter` advances past a chapter (natural playback end) and on page load from the existing `/api/progress/chapters` or `/api/progress/books` data for today's chapters.

2. **Fix auto-play after natural chapter end** — Add `setIsAutoPlaying(true)` inside the `goToNextChapter` callback at the point where `setCurrentChapterIndex(i => i + 1)` is called, so the intent to keep playing is always explicitly re-asserted for the next chapter.

## Relevant files
- `client/src/pages/Home.tsx:868-924,1631-1654`
- `client/src/hooks/use-chapter-tracking.ts`