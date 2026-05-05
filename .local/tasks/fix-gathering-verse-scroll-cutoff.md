# Fix Gathering Verse List Scroll Cutoff

## What & Why
When a user adds verses during an active gathering, the saved verses appear in a "Verses from Today" section at the bottom of the screen. A sticky "back" button inside the Follow Along search card is positioned `sticky bottom-0` relative to the outer scroll container, which causes it to float over the verse list area and prevent the user from scrolling all the way to the last verse.

## Done looks like
- After adding one or more verses during a gathering, the user can scroll fully to the bottom and see the last verse without any element clipping or blocking it.
- The sticky back button inside the Follow Along card no longer overlaps the "Verses from Today" section.
- Scrolling feels smooth and uninterrupted throughout the gathering screen.

## Out of scope
- Redesigning the Follow Along card UI or step flow.
- Changes to the "Verses from Today" display or verse row content.

## Steps
1. **Contain the sticky button** — Change the sticky "back" button (shown during verse-list and keyword-results steps inside the Follow Along card) so it is sticky within the Follow Along card's own scroll/overflow context, not the outer page scroll container. This prevents it from floating over content below the card.

2. **Verify bottom padding** — Confirm that the scrollable body's bottom padding (`calc(4rem + env(safe-area-inset-bottom))`) is sufficient to keep the last verse fully visible above the safe area on both iOS and Android. Increase it if needed once the sticky overlap is resolved.

## Relevant files
- `client/src/pages/Gatherings.tsx:2013-2030`
- `client/src/pages/Gatherings.tsx:1669-1671`
- `client/src/pages/Gatherings.tsx:2066-2106`
