---
title: Show "Today completed" badge when listening again
---
# Persist "Today Completed" Badge When Listening Again

  ## What & Why
  When a user finishes today's reading and then taps "Listen Again", the app
  erases all evidence that today was completed. The user wants a persistent
  indicator that stays visible even after starting to listen again — so they
  know their progress is saved.

  ## Done looks like
  - After completing today's reading and tapping "Listen Again", a small
    green "Completed" or checkmark pill/badge appears near the player
    (e.g., beside the chapter counter or above it)
  - The badge stays visible for the entire replay session
  - Tapping "Listen Again" from the Day Complete modal behaves the same way
  - The completion is NOT re-erased from localStorage on replay

  ## Out of scope
  - Changing the Day Complete modal itself
  - Changing streak, journey, or progress tracking logic

  ## Tasks
  1. **Stop erasing the day key on replay** — Remove the
     `localStorage.removeItem(dayCompleteKey)` call from both `handleReplayStart`
     and `handleReplayToday`. The key must persist so the badge can read it.

  2. **Track "had completed before replay" in state** — Add a
     `hadCompletedBeforeReplay` boolean state that is set to `true` when the
     user taps either "Listen Again" button (while `todayCompleted` was true).
     Reset it to `false` on day change (dayCompleteKey change).

  3. **Render a small completion badge** — When
     `hadCompletedBeforeReplay && hasStartedPlaying && !todayCompleted`, render
     a small pill with a green checkmark and short label (e.g. "Day complete")
     near the chapter counter row. Style it to be subtle — small text, gold or
     green accent, not blocking the player controls.

  ## Relevant files
  - `client/src/pages/Home.tsx:1131-1153`
  - `client/src/pages/Home.tsx:1803-1820`