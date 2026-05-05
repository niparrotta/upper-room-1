# Fix Gatherings Tab Top Background Clipping

## What & Why
On iPhone, the Gatherings tab shows a visible color mismatch or different layer at the top of the screen (behind the status bar / notch). The `IOSStatusBarCover` overlay in `GatheringsLayout` uses `#080c18` (the gradient's bottom color), while the page gradient starts at `#0a0f1e` at the very top — making the safe area band look like a different layer. The outermost `GatheringsLayout` wrapper is also transparent, so the body background can show through before the Gatherings fixed background renders.

## Done looks like
- The Gatherings tab shows a continuous, seamless dark background from the very top of the screen (including behind the status bar / notch) with no visible color strip, cutoff, or mismatched layer
- No other tabs, data, filters, cards, or functionality are changed
- The Gatherings header still aligns properly after the fix

## Out of scope
- Changes to any other tab or page layout
- Any Gatherings data, card, filter, sort, or edit behavior
- Applying the fix to other pages (that is Task #468)

## Steps
1. **Match the IOSStatusBarCover color to the gradient top** — In `App.tsx`, change the `IOSStatusBarCover` background from `#080c18` to `#0a0f1e` (the top color of the Gatherings gradient) so the fixed safe-area overlay blends seamlessly with the page gradient.
2. **Apply the Gatherings background to the GatheringsLayout shell** — Add `background: '#0a0f1e'` (or the same gradient) directly to the outermost `GatheringsLayout` div so no transparent gap or body background shows through at the top before the Gatherings fixed gradient takes over. Ensure the wrapper has `min-height: 100dvh`.
3. **Verify no other tabs are affected** — The `AppLayout` uses a separate code path and should be unaffected; confirm `IOSStatusBarCover` is only rendered inside `GatheringsLayout`, so any color change stays scoped to Gatherings only.

## Relevant files
- `client/src/App.tsx:170-185`
- `client/src/App.tsx:312-327`
- `client/src/pages/Gatherings.tsx:2826-2831`
- `client/src/index.css:319-341`
