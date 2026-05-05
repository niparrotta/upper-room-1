---
title: Restore lost listening time for all users
---
---
  title: Restore lost listening time for all users
  ---

  ## Background

  The per-minute deduplication logic (now removed) ran on every server restart and
  deleted valid heartbeat rows (duration 61-120s) in minutes with multiple rows.
  This caused significant time loss for all users. We restore it by inserting
  corrective rows into scripture_progress using estimated gaps per user.

  ## Estimation method

  Target: 330 seconds per completed chapter (observed from best-tracked users who
  show 319-386s/chapter). Gap = max(0, chapters_completed * 330 - recorded_seconds).
  Re-query production at runtime to get the freshest numbers before inserting.

  ## Users and amounts to restore (based on March 27 production snapshot)

  | user_id    | gap_seconds | notes                                          |
  |------------|-------------|------------------------------------------------|
  | 54059218   | 42478       | nicola Parrotta                                |
  | 56535309   | 35675       |                                                |
  | 54123005   | 31733       |                                                |
  | 55214180   | 15266       |                                                |
  | 54439552   | 8272        |                                                |
  | 40774829   | 8031+6930   | Kyle: +6930s for today Isaiah/Jeremiah session |
  | 56055388   | 7525        |                                                |
  | 56446595   | 3280        |                                                |
  | 55298376   | 3262        |                                                |
  | 54123261   | 2726        |                                                |
  | 54135813   | 1486        |                                                |
  | 54130413   | 1203        |                                                |

  ## Kyle (40774829) today session

  Isaiah 61-66 + Jeremiah 1-15 = 21 chapters, zero rows in DB.
  - Insert 21 chapter_completions (book_name=Isaiah, chapters 61-66, run_number=1;
    book_name=Jeremiah, chapters 1-15, run_number=1), completed_at = NOW()
  - Add 6930s (21 * 330s) of scripture_progress for this session

  ## Implementation

  Write a one-shot script server/scripts/restore-time.ts that:

  1. Re-queries production at runtime for the CURRENT gap per user
     (chapters_completed * 330 - recorded_seconds) — same formula as above.
  2. For each user with gap > 0, inserts scripture_progress rows:
     - chapter name = "Time Restoration"
     - Each chunk <= 3600 seconds
     - completed_at = (user's most recent progress row) - 1 day (so it doesn't
       affect today's daily stats or streak)
  3. For Kyle (40774829) ADDITIONALLY:
     - Insert 21 chapter_completions (Isaiah 61-66, Jeremiah 1-15, run_number=1)
     - Insert 21 scripture_progress rows of 330s each, chapter="Time Restoration",
       completed_at = NOW()
  4. After all inserts, for every affected user run:
     - backfillChapterCompletionsForUser
     - backfillJourneyForUser
     - backfillJourneyScoreForUser
     - backfillAchievementsForUser
  5. Guard with a one-time DB flag (or just delete the script after running)
     so it never double-executes.

  Invoke the script from server/index.ts startup chain, AFTER the existing
  dedup/backfill steps. Remove the invocation once confirmed.

  ## Files

  - server/scripts/restore-time.ts  (new)
  - server/index.ts (add one-time call in startup chain, then remove)

  ## Acceptance

  - Each affected user's total listening time increases by approximately their gap.
  - Kyle's total goes from 8.8h to approximately 13h (gap + today's session).
  - Journey Score and level badges refresh for all affected users.
  - "Time Restoration" rows are clearly labeled and won't interfere with normal tracking.
  - Script is idempotent or one-time guarded so restarts don't double-insert.