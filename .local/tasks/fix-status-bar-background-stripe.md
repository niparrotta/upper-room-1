# Fix Status Bar Background Color Mismatch

## What & Why
On iOS, the area directly behind the status bar (time, signal, WiFi, battery indicators) shows a slightly different background color than the rest of the screen. When the user begins scrolling, this mismatched stripe slides up and disappears. The app should have one single, continuous background from the physical top of the screen all the way down.

The root cause is a mismatch between three separate color definitions:
- The native iOS `backgroundColor` in `capacitor.config.ts` (`#0c1528`)
- The CSS `html` fallback background (`#0c1528`)
- The visual result of the `html::before` pseudo-element, which composites the stars background image with a semi-transparent overlay (`rgba(8,18,37,0.82)`), producing a slightly different perceived color

The `html::before` was already given a `top: calc(-1 * env(safe-area-inset-top, 0px))` to push it into the status bar zone, but the resulting blended color does not exactly match the flat `#0c1528` fallback, so a stripe is still visible.

## Done looks like
- Opening any page in the app shows one seamless, uniform background from the very top of the screen (behind the clock/battery) all the way to the bottom — no stripe, no mismatch
- Scrolling does not reveal any differently-colored band at the top
- The fix works on all pages, not just Gatherings

## Out of scope
- Changing the visual design (colors, stars background, dark theme) in any intentional way
- Android-specific status bar handling

## Steps
1. **Compute exact target color** — Determine the final composited hex color produced by the stars gradient overlay (`rgba(8,18,37,0.82)` over a neutral dark base) and verify it against `#0c1528`. The html background fallback and the iOS native `backgroundColor` in `capacitor.config.ts` must both be updated to exactly match the dominant composited result so the fallback is invisible.

2. **Add a safe-area cover element** — In `App.tsx`, render a small `position: fixed; top: 0; left: 0; right: 0; height: env(safe-area-inset-top, 0px)` element with the same background treatment as the page (matching the stars gradient). This acts as an explicit cover for the physical status bar zone and works regardless of pseudo-element behavior on WKWebView. Only render it on native iOS (use Capacitor's platform detection).

3. **Verify and reconcile the three color values** — Make the CSS `html` background, the `html::before` composited result, and the `capacitor.config.ts` iOS `backgroundColor` all produce the same perceived color so there is no visible difference in any paint order or loading scenario.

4. **Test across pages** — Confirm the status bar zone looks identical to the content background on Gatherings, Today's Reading, Community, and Profile pages. Confirm scrolling on all pages no longer causes a stripe to appear or disappear.

## Relevant files
- `client/src/index.css:255-305`
- `client/src/App.tsx`
- `capacitor.config.ts`
