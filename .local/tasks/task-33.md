---
title: Fix background: fixed image, full screen
---
# Fix Background: Fixed, Full-Screen Star Image

  ## What & Why
  The star background currently scrolls with the page content and only covers part of the screen height. The user wants the image to stay perfectly still while content scrolls over it, filling the full screen from top to the navigation bar. The standard CSS fix (background-attachment: fixed) is broken on iOS WKWebView, so the correct cross-platform approach is a position-fixed pseudo-element on the html element.

  ## Done looks like
  - The star image covers the full screen (top edge to bottom nav bar) on all screen sizes
  - The image stays completely still while the user scrolls through content
  - No visible tiling or repetition of the image at any scroll depth
  - The bottom navigation bar background color fills all the way to the physical bottom of the iPhone screen
  - All existing visitors see the change immediately (cache is busted)

  ## Out of scope
  - Changing the star image itself
  - Any changes to content layout or nav items

  ## Tasks
  1. **Replace scrolling body background with fixed pseudo-element** — Remove the star background from body. Add an html::before pseudo-element with position: fixed, inset: 0, z-index: -1, and background-size: cover so the image fills the full viewport and stays still while content scrolls over it.

  2. **Bump SW and cache-bust versions** — Increment CACHE_VERSION in sw.js and CACHE_BUST_VERSION in main.tsx so every existing visitor stale service worker cache is cleared on their next page load and they see the updated background immediately.

  ## Relevant files
  - `client/src/index.css:215-250`
  - `client/public/sw.js:1`
  - `client/src/main.tsx:5`