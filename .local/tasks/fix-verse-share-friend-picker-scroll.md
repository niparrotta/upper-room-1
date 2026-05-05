# Fix verse share friend picker frozen

## What & Why
When holding down on a verse and tapping "Share This", the friend-picker (Send view) inside the verse share modal freezes — users cannot click on friend names or scroll the list. This happens because the modal card has no max-height and no internal scroll, while `document.body.style.overflow = 'hidden'` is applied when the sheet opens. On devices with many friends or a long verse, the card overflows the screen and nothing is scrollable or tappable.

## Done looks like
- The verse share modal (Send view) is scrollable when the friends list is long
- Users can tap on friend names to select them regardless of how many friends they have
- The modal does not overflow off-screen on small devices
- Closing the modal (X button or backdrop tap) always restores normal scrolling

## Out of scope
- Redesigning the verse share flow
- Changes to the main view, question view, or insight note view

## Tasks
1. **Cap the modal card height and make it internally scrollable** — Give the modal card a `max-h` (e.g. 85vh) and `overflow-y-auto` so the content scrolls inside the card rather than growing off-screen. Apply `-webkit-overflow-scrolling: touch` so it scrolls smoothly on iOS.
2. **Make the friends list independently scrollable within the Send view** — Give the `SendView` friend list container a `max-h` and `overflow-y-auto` so the list itself can scroll if the combined verse text + actions + friends exceed the available space.
3. **Verify body overflow cleanup** — Confirm the `document.body.style.overflow` effect in `SaveVerseSheet` properly resets in all cases (close via X, close via backdrop, and component unmount from Friends page).

## Relevant files
- `client/src/components/SaveVerseSheet.tsx:41-68,158-278,578-677`
- `client/src/pages/Friends.tsx:1210-1221`
