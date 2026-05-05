# Scripture-Only Ask, Answer & Save Gates

## What & Why
Lock down how users interact with the Ask section, the "What He Showed Me" (Revelations) section, and the Sunday Room so that all content is rooted in scripture rather than free-text entry. This keeps the app spiritually grounded — every saved insight, every answer, and every question must be anchored to an actual verse.

## Done looks like
- **Ask tab**: The Revelation Modal (manual verse-reference + verse-text + note entry) is no longer available as a way to answer a question. Users cannot type their own answer to a question directly inside the Inner Room. The only way to answer a question is by holding down a verse during Daily Reading, Audio Bible, or Sunday session and tapping "This is the Answer."
- **What He Showed Me (Revelations)**: The manual "+" button that lets users add a revelation from within the Inner Room is removed. The only way to save a verse insight is by holding down a verse in Daily Reading, Audio Bible, or the Sunday session.
- **Sunday Room**: Long-pressing a verse opens the full `SaveVerseSheet` (same as Daily Reading and Audio Bible) with all four options — save insight ("He Showed Me Something"), ask a question ("I Don't Understand This"), mark as answer ("This is the Answer"), and share to a friend.
- **Daily Reading and Audio Bible**: No changes — these already have all four hold-down options.
- Existing saved revelations and received answers are still displayed correctly; only the creation paths change.

## Out of scope
- Changing how questions are added (users can still add questions via the "+" in the Ask tab or via hold-down)
- Editing or deleting existing saved entries
- Any changes to the Daily Reading or Audio Bible hold-down flow (already complete)
- Changes to the Audio Bible or Daily Reading UI outside of the hold-down sheet

## Steps
1. **Remove free-text answer entry from Ask tab** — In `InnerRoom.tsx`, remove or disable the Revelation Modal when it is used specifically to answer an existing question. Keep the display of existing answers intact. Users should see no "Add answer" / "What HE showed me" button or modal on a seeking question card.
2. **Remove manual "+" add for Revelations** — In `InnerRoom.tsx`, remove the "+" button / inline panel that allows manually adding a new revelation/insight entry from the Received tab or the Words He Gave Me section. The call-to-action hint should instead direct users to hold down a verse during reading.
3. **Upgrade Sunday Room hold-down to SaveVerseSheet** — In `SundayRoom.tsx`, replace the `NoteModal` long-press trigger with the same `SaveVerseSheet` used in `FullScreenReadAlongOverlay.tsx`. Pass the selected verse reference and text into the sheet so users get all four options (save, ask, answer, share).
4. **Add empty-state guidance** — Where the "+" button was removed and on the Revelations/Received tab when empty, show a short message guiding users to hold a verse during reading to save something here.

## Relevant files
- `client/src/pages/InnerRoom.tsx`
- `client/src/pages/SundayRoom.tsx`
- `client/src/components/SaveVerseSheet.tsx`
- `client/src/components/FullScreenReadAlongOverlay.tsx`
