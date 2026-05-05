# Fix Gatherings Shell Navy Background

## What & Why
The `GatheringsLayout` wrapper in `App.tsx` (line 191) has `background: '#0a0f1e'` hardcoded as an inline style on the outermost div. This solid navy covers the entire screen and buries any starry background underneath it. Every previous fix has been applied to inner content layers — this outer shell is the actual culprit.

## Done looks like
- The Gatherings tab shows the starry background, not a solid navy/dark blue fill
- All other pages are unaffected

## Out of scope
- Changes to any other page layout
- Changes to inner content inside `Gatherings.tsx`

## Steps
1. Remove (or replace with `transparent`) the `background: '#0a0f1e'` inline style from the `GatheringsLayout` wrapper div in `App.tsx`, so the starry background behind it is visible. Ensure the shell still works correctly on iOS and desktop.

## Relevant files
- `client/src/App.tsx:187-201`
