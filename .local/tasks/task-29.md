---
title: Fix iOS nav scrolling via stacking contexts
---
# Fix iOS Fixed Positioning via Stacking Contexts

## What & Why
The bottom nav scrolls with the page on iOS and a blue stripe appears below it. The root cause is that `#root` and `main` both have `position + z-index` set, which creates GPU compositing layers. On iOS, a `position: fixed` element inside a compositing layer gets locked to that layer rather than the viewport, so it scrolls during momentum. Four surgical changes fix this.

## Done looks like
- Bottom nav stays locked to the bottom of the screen at all times while scrolling
- No blue stripe visible below the nav on any iPhone
- Background image stays fixed behind all content
- Works in both Safari and the Capacitor iOS app

## Out of scope
- Any visual design changes
- Any new features
- Any changes outside the four files listed below

## Tasks
1. **Remove stacking contexts from `#root` and `main`** — In `index.css`, remove `z-index: 0` from `#root` and remove both `position: relative` and `z-index: 1` from `main`. In `index.html`, remove `position: relative` and `z-index: 0` from the `#root` inline style. These are the compositing layers trapping the fixed nav on iOS.

2. **Remove unnecessary `position: relative` from `body`** — In `index.css`, remove `position: relative` from `body`. Nothing is absolutely positioned relative to body; it only adds a stacking layer unnecessarily.

3. **Fix safe-area fallback on nav** — In `Navigation.tsx`, change the `paddingBottom` fallback from `0px` to `34px` so the home indicator zone is always covered even if `env()` briefly returns nothing.

4. **Bump cache versions** — Increment `sw.js` and `main.tsx` cache version constants so iOS clears old cached layouts.

## Relevant files
- `client/src/index.css:212-249`
- `client/index.html:40-51`
- `client/src/components/Navigation.tsx:167-181`
- `client/public/sw.js`
- `client/src/main.tsx`