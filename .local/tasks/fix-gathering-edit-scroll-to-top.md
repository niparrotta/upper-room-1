# Fix Gathering Edit Sheet Scroll Position

## What & Why
When a user taps "Edit" on a past gathering's detail sheet, the form renders in edit mode but the sheet's scroll position is not reset — so if the user had scrolled down in the read-only view, the edit form appears to begin partway down or at the bottom, making the top fields (Title, Category, etc.) invisible unless the user manually scrolls up.

## Done looks like
- Tapping "Edit" on a past gathering detail sheet always shows the top of the edit form (Title field visible, at the top)
- Scrolling back to the top happens instantly, with no flash or jump
- Read-only view scroll position is unaffected (this only triggers on the transition into edit mode)

## Out of scope
- Any changes to the edit form fields themselves
- Changes to any other sheet or modal

## Steps
1. Add a `useRef` to the scrollable container div inside `GatheringDetailSheet` and attach it to the outer scrollable div.
2. Add a `useEffect` that watches the `editing` state — when it becomes `true`, call `scrollTo(0, 0)` (or set `scrollTop = 0`) on the ref so the sheet snaps to the top of the form.

## Relevant files
- `client/src/pages/Gatherings.tsx:200-215`
