# Fix Gatherings Full-Screen Coverage on iPhone

## What & Why
The Gatherings page shows a visible gap at the top of the screen under the iPhone status bar on production. The background does not extend into the safe area, making the page feel broken and non-immersive compared to the rest of the app.

## Done looks like
- Background gradient/color extends edge-to-edge, reaching all the way behind the status bar — no visible gap at the top
- No white or dark block appears between the status bar and the page content
- Page scrolls smoothly from top to bottom without clipping at the bottom
- Content sits naturally beneath the safe area without being pushed down unnecessarily
- Behavior is consistent with the look and feel of other tabs in the app

## Out of scope
- Changes to any data, logic, filters, sorting, or database fields
- Redesigning the Gatherings layout or visual style
- Fixing safe-area issues on any other pages

## Steps
1. **Audit the IOSStatusBarCover background** — Check that the `IOSStatusBarCover` component in `App.tsx` has the correct background color/gradient to match the Gatherings page dark background (`#080c18` or equivalent), so the cover blends seamlessly instead of showing a contrasting gap.

2. **Fix GatheringsLayout root container** — Ensure the outermost `app-shell` div in `GatheringsLayout` has `min-height: 100dvh`, `width: 100%`, and applies the dark background so there is no transparent or mismatched layer above the content.

3. **Remove conflicting inner container backgrounds** — In `Gatherings.tsx`, check that no nested `div` applies a background color that conflicts with or overrides the root background, particularly any `background: '#080c18'` applied on an inner container that would create a visible seam.

4. **Validate safe-area padding** — Confirm that `pt-env-safe` in `GatheringsLayout` is correctly resolving to `padding-top: env(safe-area-inset-top)` so content sits below the status bar without adding extra gap. Check `index.css` for the class definition.

5. **Fix bottom scroll clipping** — Ensure the scrollable content container accounts for the bottom navigation bar plus safe area inset (`padding-bottom: calc(nav-height + env(safe-area-inset-bottom))`), so content does not get cut off at the bottom.

## Relevant files
- `client/src/App.tsx:170-185,312-325`
- `client/src/pages/Gatherings.tsx`
- `client/src/index.css`
- `client/index.html`
