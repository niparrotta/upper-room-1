# Auto-scroll when Activity / Messages open

## What & Why
When a user taps the "Activity" or "Messages" button in the Community tab (My Circle view), the selected section opens below but the page doesn't scroll — users have to manually scroll down to see the content. The page should smoothly scroll the newly opened section into view automatically.

## Done looks like
- Tapping "Activity" opens the notifications section and the page scrolls down so it's visible
- Tapping "Messages" opens the messages section and the page scrolls down so it's visible
- Tapping the same button again (to close it) does not trigger any scroll
- The scroll is smooth, not an instant jump

## Out of scope
- Any other scroll behaviour changes on the Community page

## Steps
1. Add a `ref` to the content area that appears when Activity or Messages is activated. When either button is clicked to *open* (not close) its section, call `.scrollIntoView({ behavior: 'smooth', block: 'start' })` on that ref after the state updates.

## Relevant files
- `client/src/pages/Leaderboard.tsx:1314-1362`
