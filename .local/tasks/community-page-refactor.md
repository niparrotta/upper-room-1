# Community Page Layout Refactor

## What & Why
Shorten and tighten the Community (My Circle) tab so users feel connection and activity immediately without excessive scrolling. The current layout buries the leaderboard behind a large stats banner and an "Others" section that adds noise. The new order is: My Circle → compact inline stats → Leaderboard.

## Done looks like
- My Circle cards appear at the top exactly as they do today
- Invite and Sync buttons sit directly beneath the circle list (they already do when the list is non-empty; ensure the empty-state buttons are in the same position and style)
- The "Others" label and its section are gone — all circle friends render in a single flat list (active-today first, then the rest, no divider label)
- The large Community Scale Banner (the amber card with "X in the Word / Y walking today") is replaced by a single compact inline strip: `"15 walking • 3 now"` — minimal text, same amber accent, no card border
- The large Community Stats card (799h, countries, now, today grid) is removed entirely from this page
- The Leaderboard section sits immediately after the compact stats strip, before the "Your Position" block which stays where it is
- The full page fits in roughly 1–1.5 scroll lengths on a typical mobile screen
- Spacing between sections is consistent and breathable (no stacked large cards)

## Out of scope
- Notifications and Verse Messages tabs (unchanged)
- Moving Community Stats to a secondary/detail page (simply remove it)
- Any changes to the Leaderboard row components or range switcher
- Any translation changes

## Steps
1. **Remove "Others" section label** — Delete the `<p>` label showing `friends.restOfCircle` / "Others" above the `notActiveToday` list. Keep rendering the inactive friends without any divider.

2. **Replace the Community Scale Banner with a compact inline strip** — Remove the amber rounded card (lines ~1569–1611). In its place render a single line of small text, e.g. `"15 walking • 3 now"`, using the same amber/muted color tokens. Only show the "• N now" portion when `listeningNow > 0`. Place this strip between the circle actions and the leaderboard section.

3. **Remove the large Community Stats card** — Delete the entire `globalStats` card block (lines ~1692–1733) that shows total hours, countries, listening now, and walking today. Do not replace it with anything.

4. **Reorder sections** — Ensure the final render order within the circle tab is: (1) My Circle list + invite/sync buttons, (2) compact stats strip, (3) Leaderboard heading + entries, (4) Your Position block.

5. **Spacing pass** — Review vertical spacing (`space-y-*`, `mb-*`, `pt-*`) between the four sections so nothing feels cramped or over-padded now that two large blocks are gone.

## Relevant files
- `client/src/pages/Leaderboard.tsx:1461-1826`
