# Fix Gathering Detail Background Gap

## What & Why
When a user opens a past gathering entry (the Entry Details sheet), the area behind the iPhone status bar (time, signal, battery) shows a lighter/inconsistent background instead of the solid dark fill that the Inner Room page shows correctly. This is a production-only visual bug on iOS.

**Root cause (confirmed):** The `GatheringDetailSheet` backdrop is `rgba(0,0,0,0.72)` — 72% opacity — which lets the underlying Gatherings page content (navigation bar, ambient gradient) bleed through behind the status bar zone. Additionally, the `IOSStatusBarCover` that paints the status bar zone runs at `zIndex: 9999`, which is above the detail sheet's `zIndex: 80`, so the two colors don't match at the boundary.

The Inner Room works correctly because it uses a fully solid `#060c18` background on a `fixed inset-0` container that takes over the entire screen.

## Done looks like
- Opening any saved gathering entry shows a solid dark background filling the full iPhone screen, including behind the clock and battery icons, identical to how the Inner Room looks.
- No visual gap or lighter/blue tinge at the top of the Entry Details sheet.
- The fix applies on iOS (both native and PWA). Nothing else in the Gatherings tab is affected.

## Out of scope
- Changing the GatheringModeSheet (the live-session recording view)
- Changing any other tabs or pages
- Changing the Inner Room (it already works)

## Steps
1. **Make the GatheringDetailSheet backdrop solid dark** — Change the backdrop overlay in `GatheringDetailSheet` from `rgba(0,0,0,0.72)` to a solid near-opaque dark color that matches the app's base color (`rgba(8,12,24,0.98)`), so the underlying Gatherings page and navigation no longer bleed through at the top. Keep all other styles (card background `#0d1424`, border, shadow) exactly as they are.

2. **Align the status bar cover color** — The `IOSStatusBarCover` in `App.tsx` paints `#0a0f1e` over the status bar zone. Make sure the backdrop color chosen in step 1 is visually indistinguishable from this so there is no seam at the boundary.

3. **Verify on production** — After the fix is deployed, confirm on an iPhone (native Capacitor app) that the Entry Details sheet fills the entire screen including behind the status bar, matching the Inner Room behavior from the screenshot.

## Relevant files
- `client/src/pages/Gatherings.tsx:708-736`
- `client/src/App.tsx:329-344`
