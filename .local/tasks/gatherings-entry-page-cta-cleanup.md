# Gatherings Entry Page CTA Cleanup

## What & Why
The Gatherings entry page currently shows a "Start Gathering" button (icon + text) inside the sort/filter control row whenever the user has existing gatherings. This creates a competing CTA alongside the list content. The goal is to eliminate duplicated or competing calls-to-action so the page is always focused on one clear action at a time.

## Done looks like
- **Empty state:** Only one button is visible — the centered "Start Gathering" CTA in the body of the page. No button appears in the top-right header area.
- **Has gatherings:** The centered "Start Gathering" button is gone. A small "+" icon-only button appears in the top-right of the header (aligned with the page title). The sort toggle and category filters remain unchanged below it.
- Tapping "+" triggers the same `startGatheringMutation` as before — no functional change.
- No duplicate or competing CTAs appear at any time.
- Layout is clean on mobile, no overlapping elements.
- All translations, routing, backend logic, sorting, filtering, and navigation remain untouched.

## Out of scope
- Navigation changes
- Backend or mutation logic
- Sorting and filtering behavior
- Any screen other than the Gatherings entry/index page
- Translation strings (existing keys are reused as-is)

## Steps
1. **Add conditional "+" button to the page header** — When `sessions.length > 0`, render a small icon-only "+" button in the top-right of the header row (the `div` containing the Church icon and the "Gatherings" title). Wire it to `startGatheringMutation` with the same `disabled` and loading behaviour as the existing button.

2. **Remove the text "Start Gathering" button from the sort row** — In the "Sort + Start Gathering" row inside the control block (shown only when `sessions.length > 0`), remove the `<button>` that currently renders the Plus icon + "Start Gathering" text. The sort toggle and category filters stay exactly as they are.

3. **Verify empty state is unaffected** — Confirm that the centered "Start Gathering" CTA inside the empty-state block remains and the header area shows no button when `sessions.length === 0`.

## Relevant files
- `client/src/pages/Gatherings.tsx:2301-2480`
