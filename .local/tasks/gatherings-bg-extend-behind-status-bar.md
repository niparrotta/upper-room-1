# Fix Gatherings background behind status bar

## What & Why
The Gatherings page applies its own dark gradient on an outer `div`, but that `div` only starts at the safe-area boundary — not at the physical top of the iPhone screen. The global starfield background (`html::before` in `index.css`) already correctly extends behind the status bar using a negative top value, but the Gatherings page's own gradient covers it from the safe-area down only, leaving the status bar strip looking different (just raw starfield, no dark overlay).

The fix is to remove the solid gradient `background` style from the outer Gatherings wrapper div — the same way Home and Profile pages work — so the global background fills the entire screen edge-to-edge including behind the status bar.

## Done looks like
- On iOS, the Gatherings tab shows a uniform dark starfield all the way to the top physical edge of the screen, including behind the clock and battery icons
- No visible stripe or color difference in the status bar area
- The main page content appearance is unchanged

## Out of scope
- Changes to any other page or background layer
- Safe area padding / content positioning changes

## Steps
1. Remove the `background` style from both outer wrapper divs in `Gatherings()` (the logged-out state wrapper and the logged-in state wrapper), allowing the global `html::before` starfield to show through uniformly from physical top to bottom.

## Relevant files
- `client/src/pages/Gatherings.tsx:2258-2280`
- `client/src/index.css:288-300`
