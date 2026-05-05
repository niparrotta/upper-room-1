# Sunday Room Hold-to-Save Verse

## What & Why
The Sunday Room read-along panel lets users bookmark verses to a session, but it lacks the hold-down gesture that the Audio Bible and Today's Reading use to save verses to the Inner Room. Users expect a consistent experience across all read-along surfaces — holding a verse for 500ms should open the same SaveVerseSheet with notes, categories, and sharing options.

## Done looks like
- Holding down (500ms) on any verse in the Sunday Room read-along panel opens the SaveVerseSheet, matching the behavior in the Audio Bible and Today's Reading overlays
- A floating hint ("Hold to save to your Inner Room") appears at the bottom of the read-along panel to teach new users the gesture, and disappears once they've used it or seen it
- The existing tap-to-bookmark behavior is preserved alongside the new hold gesture
- The SaveVerseSheet receives the correct verse text and Bible reference (book + chapter + verse number)

## Out of scope
- Changes to the Audio Bible or Today's Reading hold-down behavior
- Changes to the bookmark/session save flow
- Any changes to SaveVerseSheet itself

## Steps
1. Add long-press detection to each verse row in `SRReadAlongPanel` — use the same 500ms timer pattern (`onMouseDown`/`onTouchStart` to start, `onMouseUp`/`onTouchEnd`/`onMouseLeave`/`onTouchCancel` to cancel) already used in `FullScreenReadAlongOverlay`.
2. On successful long-press, open the existing `SaveVerseSheet` component, passing the verse text and the current book/chapter/verse reference.
3. Add the floating hint UI ("Hold to save to your Inner Room") at the bottom of the `SRReadAlongPanel`, shown until the user has triggered the long-press once (persisted in localStorage so it doesn't reappear after dismissal).

## Relevant files
- `client/src/pages/SundayRoom.tsx`
- `client/src/components/FullScreenReadAlongOverlay.tsx`
- `client/src/components/SaveVerseSheet.tsx`
