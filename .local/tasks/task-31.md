---
title: Fix scrolling starfield background
---
# Fix Scrolling Starfield Background

  ## What & Why
  The star background stops covering the screen when users scroll down. This is because:
  1. The html element has `height: 100%` which clamps its height to the viewport, so its background only paints over the viewport area. Scrolled content below that area exposes the plain navy color.
  2. The image uses `no-repeat` and `background-size: cover`, so it does not tile to fill additional scroll height.

  The fix: remove the height constraint on html so it can grow with content, switch the background-size to `100% auto` and add `background-repeat: repeat-y` so the star image tiles vertically to cover the full page at any scroll depth. Also remove the redundant `background-color: #081225` line on html since the image and gradient already handle the color.

  ## Done looks like
  - No navy blue is visible at any scroll position on any page
  - The starfield fills the screen from top to bottom continuously as the user scrolls
  - Overscroll bounce (iOS rubber-band) still shows stars, not navy
  - Status bar area still shows the starfield (html element background covers it)

  ## Out of scope
  - Changing the tint/overlay opacity on the star image
  - Changing card, panel, or nav backgrounds
  - Any layout changes

  ## Tasks
  1. **Remove html height constraint and fix background repeat** — In index.css, remove `height: 100%` from the `html, body, #root` shared rule (leave `min-height`). On the html rule, change the background shorthand to use `100% auto` size with `repeat-y` instead of `cover no-repeat`, and remove the separate `background-color: #081225` declaration.

  ## Relevant files
  - `client/src/index.css:212-247`