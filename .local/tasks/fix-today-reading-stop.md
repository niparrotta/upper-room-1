# Fix Today's Reading Stop Behavior

  ## What & Why
  Today's Reading should play only the assigned chapters for that day and then stop. Currently, when an anonymous user finishes today's community plan chapters, the player auto-advances into tomorrow's chapters instead of stopping. This is caused by a single condition in the chapter-completion handler that only stops the player for authenticated users, leaving anonymous users on a path that sets an auto-advance flag and switches the day.

  Audio Bible (Library) should continue playing canonically forever — that behavior was already fixed and is working.

  ## Done looks like
  - Anonymous user finishes today's 5 community plan chapters: audio stops, the listening/sign-up prompt appears
  - Authenticated user finishes today's 5 community plan chapters: audio stops, Day Complete modal appears (unchanged)
  - Authenticated user browsing a past day's reading: still auto-advances to the next day (browse behavior unchanged)
  - Personal plan today: stops correctly for both auth and anonymous users (already working, no change)
  - Audio Bible: continues playing forever regardless of auth state (already fixed, no change)

  ## Out of scope
  - Changing browse-mode behavior (authenticated user explicitly navigating through other days)
  - Personal plan continuation logic (already correct)
  - Audio Bible continuation logic (already fixed)

  ## Tasks
  1. **Fix community plan stop condition** — In the community plan last-chapter handler, change the stop-and-show-modal branch to fire whenever the user is viewing today's reading, regardless of auth state. For authenticated users show the Day Complete modal; for anonymous users show the listening/sign-up prompt. The auto-advance-to-next-day branch should only fire when the user is explicitly browsing another day (not today).

  ## Relevant files
  - `client/src/pages/Home.tsx:1173-1231`
  