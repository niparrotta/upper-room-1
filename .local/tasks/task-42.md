---
title: Fix Today's Reading stop behavior
---
# Fix Today's Reading Stop Behavior

  ## What & Why
  Two permanent, non-negotiable playback rules:

  **Rule A — Audio Bible:** Plays canonically forever (Genesis 1 through Revelation 22, then wraps back) until the user manually stops or closes the app. Already implemented.

  **Rule B — Today's Reading:** Plays ONLY the chapters assigned to the current calendar day, then STOPS — for every user, present and future, authenticated or anonymous, on any reading plan type (community or personal), with any daily chapter count (1, 5, 15, or any number). It must NEVER advance into any future day's chapters automatically.

  **The bug:** The community plan's last-chapter handler checks `isAuthenticated && isViewingToday` to decide whether to stop. This means anonymous users (and any future auth state that does not satisfy both conditions) fall through to an auto-advance path that sets a flag, advances to tomorrow, and auto-starts playback. The fix replaces the auth check with an `isViewingToday` check so the STOP behavior is tied to the viewing context, not the auth state. Auth state only determines WHICH modal to show after stopping.

  ## Done looks like
  - Any user (authenticated, anonymous, any future auth state) finishes today's community plan chapters: audio stops immediately, appropriate completion prompt appears
  - Any user finishes today's personal plan chapters: audio stops immediately (already working — verify no regression)
  - Authenticated user browsing a past or future day explicitly: still auto-advances to the next browsed day (intentional browse behavior, unchanged)
  - Audio Bible: continues playing forever (unchanged)
  - No user on any plan type can ever hear tomorrow's chapters auto-start from Today's Reading

  ## Out of scope
  - Browse mode for explicitly navigating through other days (unchanged)
  - Personal plan continuation logic (already correct for today's reading)
  - Audio Bible continuation logic (already fixed)

  ## Tasks
  1. **Fix community plan stop condition** — In the community plan last-chapter handler (`goToNextChapter`), change the stop-and-show-modal branch from `isAuthenticated && isViewingToday` to `isViewingToday`. Inside that branch, keep the Day Complete modal for authenticated users and show the listening/sign-up prompt for anonymous users. The auto-advance branch must only fire when the user is explicitly browsing another day (`!isViewingToday`), never when they are on today's reading.

  2. **Verify personal plan** — Confirm the personal plan's last-chapter handler (`goToNextPersonalChapter`) correctly stops for all users on today's reading (no auth-gated stop condition) and add the same `isViewingToday`-style guard if any gap is found.

  ## Relevant files
  - `client/src/pages/Home.tsx:1173-1231`
  - `client/src/pages/Home.tsx:681-726`
  - `client/src/pages/Home.tsx:1049-1066`