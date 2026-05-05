---
title: Enforce activity log vs cursor separation
---
# Enforce Activity Log vs Cursor Separation

## What & Why

Two distinct concepts exist in the app that must never be confused:

- **Activity logging** - recording time, chapters heard, streaks. Should fire for all listening regardless of plan mode.
- **Private-plan cursor** - `personalPlanCurrentBook` / `personalPlanCurrentChapter`. Must only advance when a user is in personal plan mode.

The current code separates these correctly at runtime, but the intent is not explicitly enforced in code. As a result, a future change to either path could accidentally cause community listening to advance the private cursor. This task adds explicit guards so the separation is enforced and self-documenting.

## Done looks like

- A defensive guard is added at the top of the cursor-write block inside `goToNextPersonalChapter` so it cannot execute unless `effectiveViewMode === 'personal'`
- The `logProgress.mutate()` call has a clear comment stating it is activity-only and does not touch the cursor
- `goToNextChapter` (community) has a comment stating it deliberately writes no server state
- Validation: listening in community mode logs time and progress but the personal cursor value in the DB remains unchanged. Listening in personal mode logs time, progress, and the cursor advances.

## Out of scope

- No changes to GlobalAudioContext
- No changes to playback behavior or UI
- No changes to streak, journey score, or chapter-completion logic
- No database schema changes

## Tasks

1. **Add effectiveViewMode guard to cursor write** - Inside `goToNextPersonalChapter`, wrap the `PATCH /api/settings` cursor write with an explicit `if (effectiveViewMode !== 'personal') return` guard before the API call. This makes it impossible for the cursor to advance in community mode even if the call routing changes.

2. **Annotate logProgress and goToNextChapter** - Add inline comments to `logProgress.mutate()` (activity-only, no cursor) and to `goToNextChapter` (community-only, deliberately no server writes). No logic changes.

## Relevant files

- `client/src/pages/Home.tsx:500-530`
- `client/src/pages/Home.tsx:741-755`
- `client/src/pages/Home.tsx:757-785`
- `client/src/pages/Home.tsx:897`