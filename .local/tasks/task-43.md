---
title: Read-Along: auto-center verse + back-to-controls pill
---
# Read-Along: Auto-center Verse + Controls Shortcut

  ## What & Why
  Two UX improvements to the Read Along mode in the Audio Bible:

  1. **Auto-center active verse** - When the read-along panel opens, the screen immediately scrolls so the currently highlighted verse is centered in the viewport. As audio advances through the chapter, each newly highlighted verse is also centered (not just barely scrolled into view as it is now).

  2. **"Back to Controls" pill** - A small sticky shortcut sits at the top of the read-along text area at all times. It shows the book/chapter name and a controls icon. Tapping it smoothly scrolls back up to the player (hero image, seek bar, play button) without leaving or dismissing the read-along mode.

  ## Done looks like
  - Opening read-along scrolls so the active verse is centered on screen immediately
  - As the chapter plays, each new active verse slides to the center of the viewport
  - At the top of the read-along text there is a compact pill/bar (e.g. "Genesis 3 · Controls ↑") that is always visible
  - Tapping that pill scrolls the page back up to the player controls area smoothly
  - Read-along toggle, save/share, and all existing functionality are unchanged

  ## Out of scope
  - Changing the read-along design or font styling
  - Adding any new navigation or modal

  ## Tasks
  1. **Fix scroll centering** — Change the existing verse scroll-into-view call from `block: 'nearest'` to `block: 'center'`. Add a separate effect that fires whenever `readAlongEnabled` transitions from off to on, immediately centering the active verse (or the first verse if nothing is active yet).

  2. **Add "Back to Controls" pill** — Add a ref to the hero image / player controls card at the top of the chapter player. Render a compact sticky pill at the very top of the read-along text section (above the first verse) with the chapter name and an up-arrow or controls icon. On tap, call `scrollIntoView({ behavior: 'smooth', block: 'start' })` on the player controls ref.

  ## Relevant files
  - `client/src/pages/Library.tsx:333-352`
  - `client/src/pages/Library.tsx:1023-1090`
  - `client/src/pages/Library.tsx:621-640`