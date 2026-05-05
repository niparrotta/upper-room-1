# Fix Recent Searches Cut Off in Book Grid

## What & Why
The "Follow Along" card inside the Gatherings/Church live session has a nested scroll container capped at `max-h-[60vh]`. On mobile, this is not tall enough to show the full book list AND the "RECENT" section below it — the RECENT section ends up hidden behind the bottom nav bar with no way to scroll to it. This has been reported multiple times.

## Done looks like
- User can scroll all the way down in the book grid and see the full RECENT searches section
- RECENT section is fully tappable and not obscured by the bottom nav bar
- No double-scroll jank (page shouldn't have two competing scroll areas in the same view)

## Out of scope
- Changing the book grid layout or visual design
- Any other Gatherings features

## Steps
1. **Remove the nested scroll cap** — Remove `overflow-y-auto` and `max-h-[60vh]` from the inner card content div (line 1483 in Gatherings.tsx) so the outer page scroll (`flex-1 overflow-y-auto`) handles all vertical scrolling instead of creating a nested scroll trap.
2. **Ensure bottom clearance** — Confirm the outer scrollable body already has enough bottom padding (e.g. `pb-16` or more) so that the RECENT section is never hidden under the bottom nav bar when scrolled to the bottom.

## Relevant files
- `client/src/pages/Gatherings.tsx:1435,1483,1611-1640`
