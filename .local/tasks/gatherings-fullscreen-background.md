# Fix Gatherings Tab Full-Screen Background

## What & Why
The Gatherings page uses a `min-h-screen` gradient background nested inside a layout wrapper that adds top and bottom padding. On mobile this causes the gradient to stop short of the screen edges, leaving the global star background (or bare dark areas) visible behind the top safe area and bottom navigation bar. The background should bleed edge-to-edge across the full phone screen.

## Done looks like
- The dark navy gradient (`#0a0f1e` → `#080c18`) covers the entire phone screen on the Gatherings tab, including behind the status bar at the top and the home indicator / nav bar at the bottom — no gaps or bleed-through from the star background.
- The content inside the page still scrolls normally with correct safe-area padding.
- Both the authenticated and unauthenticated states of the Gatherings page are fixed.
- The GatheringModeSheet (live gathering overlay) is unaffected since it already uses `fixed inset-0`.

## Out of scope
- Changes to any other tab's background.
- Redesigning the Gatherings page layout or visual style.

## Steps
1. **Fix the background layer** — Replace the `min-h-screen` background `div` in the Gatherings page with a `fixed inset-0` background element (similar to the global `html::before` star layer) so the gradient covers the full viewport including safe areas. Keep it behind all content (`z-0` or negative z-index).
2. **Restore scroll and layout** — Ensure the content container above the fixed background still scrolls correctly and respects safe-area insets at the top and bottom (i.e., the content wrapper should not be `fixed`).
3. **Apply to both states** — Apply the same fix to the unauthenticated fallback `div` in `Gatherings.tsx`.

## Relevant files
- `client/src/pages/Gatherings.tsx:2257-2283`
- `client/src/App.tsx:170-183`
- `client/src/index.css`
