# Restore Starry Background App-Wide

## What & Why
The star background is completely missing from the entire app. The background is implemented as a `html::before` pseudo-element (position: fixed, z-index: -1) containing the `bible-stars.jpg` image. However, both the `@layer base` block and the regular CSS block set `body { background: #080c18 }` — a solid opaque color that sits on top of and completely hides the `html::before` layer. The `html` element already has `background: #080c18` as a fallback, so the body's solid background is redundant and is what's breaking the stars.

## Done looks like
- The starry night sky background is visible across all pages of the app again
- The app still has a solid dark fallback before the image loads (via `html { background: #080c18 }`)
- No white flash or visual regression on iOS or Android

## Out of scope
- Any changes to the star image itself or its positioning
- Changes to any page-level components

## Steps
1. In `client/src/index.css`, change `body { background: #080c18 }` to `body { background: transparent }` in both places it appears — the `@layer base` block and the standalone `body` rule below the `html::before` block. The `html { background: #080c18 }` fallback remains intact.

## Relevant files
- `client/src/index.css:98-106,303-306`
