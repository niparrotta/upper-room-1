# Fix Gathering Edit Sheet Scrolling on Mobile

## What & Why
When a user taps Edit on a gathering entry, the bottom sheet doesn't scroll properly on mobile — the sheet's height is capped at 90vh without accounting for the bottom navigation bar or iOS safe-area insets. As a result, the lower form fields and the Delete button are visually present but unreachable by scrolling.

## Done looks like
- Tapping Edit on any gathering entry opens the sheet and all form fields are reachable by scrolling
- The Delete button is accessible without having to fight the scroll
- The sheet respects the bottom navigation bar height and iOS safe-area so content isn't hidden behind them
- Scroll works smoothly on iOS (touch momentum scrolling)

## Out of scope
- Redesigning the sheet UI
- Any changes to the read-only (non-edit) view

## Steps
1. **Fix sheet height and scroll** — On the `GatheringDetailSheet` container, reduce `maxHeight` to account for the bottom nav bar (roughly 64px) and iOS safe-area insets. Add `-webkit-overflow-scrolling: touch` and `overscroll-behavior: contain` so iOS touch-scroll works correctly and the sheet doesn't scroll the background page. Also add enough bottom padding inside the sheet so the last item (delete button) clears the rounded corners and is easy to tap.

2. **Verify delete button in both modes** — The delete button appears both in read-only mode and edit mode. Make sure both are reachable after the scroll fix is applied.

## Relevant files
- `client/src/pages/Gatherings.tsx:200-544`
