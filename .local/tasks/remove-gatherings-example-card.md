# Remove Gatherings Example Card

## What & Why
The Gatherings entry page shows an example card ("Sunday Service / James 2 / Family Church") in the empty state to illustrate how a gathering looks. It adds clutter without aiding comprehension and should be removed so the page is simpler and more focused.

## Done looks like
- The "EXAMPLE" label, the example gathering card, and any associated helper text are gone
- The empty state flows cleanly: icon → "Start a Gathering" headline → subtitle → "Start Gathering" button → "How it works"
- Spacing between the subtitle and the CTA button looks balanced — no large gap where the card was
- The "Start Gathering" button still works exactly as before
- No layout or spacing issues on mobile
- No console errors
- No other screens are affected

## Out of scope
- Navigation, header, or any other page changes
- Backend logic
- Wording changes to any remaining elements
- Any screen other than the Gatherings empty-state entry view

## Steps
1. **Remove the example card block** — Delete the `{/* Example card */}` comment and its entire wrapping `<div>` (the label "Example" + the card itself) from the empty-state branch of the Gatherings page.
2. **Fix spacing** — Reduce the bottom margin on the subtitle paragraph (`mb-7`) to something tighter (e.g. `mb-5`) so there is no awkward gap between the subtitle and the CTA button after the card is gone.

## Relevant files
- `client/src/pages/Gatherings.tsx:2940-3018`
