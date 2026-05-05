# Fix iOS status-bar background globally

## What & Why
The `html` and `body` elements have no background color. On iOS with the Capacitor overlay-webview mode active, the safe-area at the top of the screen (behind the clock and battery icons) shows through to whatever native color is behind the webview — creating a visible seam that doesn't match the app's dark background. The `IOSStatusBarCover` div that was recently added helps, but it only renders after React hydrates and only on pages that explicitly include it. The real fix is to set the correct dark background at the document level so it's always correct — before React loads, on every page, with no flicker.

## Done looks like
- On the Gatherings page (and all pages), the area behind the iPhone status-bar icons is the same dark color as the rest of the page — no seam or lighter band visible
- No flicker of a wrong background color on load
- The fix covers every page in the app, not just Gatherings

## Out of scope
- Changing the color scheme or theming of any page
- Adding per-page status bar covers beyond what already exists

## Steps
1. **Set background on `html` and `body` at the document level** — In `client/index.html`, add `background-color: #080c18` to the existing inline style on `<body>` and add the same to the `<html>` element. Also update the `theme-color` meta tag from `#0c1528` to `#080c18` so it matches the actual page background exactly.
2. **Ensure `index.css` reinforces the background** — Add `background: #080c18` to the `html` and `body` selectors in `index.css` so it also applies when Tailwind base styles run.
3. **Verify the `IOSStatusBarCover` color matches** — Confirm that the `background` value in `IOSStatusBarCover` in `App.tsx` is exactly `#080c18` (it should already be; just verify no drift).

## Relevant files
- `client/index.html`
- `client/src/index.css`
- `client/src/App.tsx:312-327`
