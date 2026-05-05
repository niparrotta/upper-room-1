# Fix Ask edit button does nothing

## What & Why
When a user taps "Edit question" from the options menu on a Holy Spirit question card, nothing visible happens if the card is currently collapsed. The edit textarea lives inside the expanded section of the card, but clicking "Edit question" only sets the editing state — it doesn't expand the card. The result is that the button appears broken.

## Done looks like
- Tapping "Edit question" from the options dropdown always opens the edit textarea, even if the card was collapsed
- If the card was already expanded, behaviour is unchanged

## Out of scope
- Any other changes to the Ask / Inner Room page

## Steps
1. On `onStartEditQuestion`, also call `setExpandedQuestionId(q.id)` so the card expands automatically when edit mode is triggered.

## Relevant files
- `client/src/pages/InnerRoom.tsx:456`
