# Fix Inner Room Tab Data Overlap

## What & Why
The Ask tab currently displays all scripture questions regardless of status, which means questions that have been answered and moved to "received" appear in both the Ask tab and the Received tab. The two tabs should show completely separate, non-overlapping data.

## Done looks like
- The Ask tab only shows questions with `status === 'seeking'` (unanswered questions)
- The Received tab only shows questions with `status === 'received'` plus saved verses
- No single question ever appears in both tabs simultaneously
- When a question is marked received, it disappears from Ask and appears in Received

## Out of scope
- Changes to how saved verses are displayed
- Changes to the card components or their visual design
- Any other Inner Room behaviour

## Steps
1. Update the Ask tab filter so it only includes questions where `status === 'seeking'`, removing the currently unfiltered assignment that allows received questions to show up there.

## Relevant files
- `client/src/pages/InnerRoom.tsx`
