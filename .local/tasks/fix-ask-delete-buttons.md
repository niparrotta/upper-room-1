# Inner Room delete & add button fixes

## What & Why
Several delete actions in the Inner Room don't work and the add button appears incorrectly on the Received tab. Specifically:

- The `+` add button in the top-right header is always visible, but it should only appear when the **Ask** tab is active. On the **Received** tab there is no concept of "adding" something.
- On the **Ask** tab, the three-dots menu currently has one generic "Delete" option. It should have two separate options: **Delete question** (removes the entire record) and **Delete answer** (clears only the answer/revelation fields and resets the question back to "Seeking" status). Neither currently works because of a stacking-context bug that lets the backdrop overlay block taps on the dropdown.
- On the **Received** tab, **ReceivedQuestionCard** options should offer **Delete revelation** (remove the whole record) and **Delete note** (clear only the personal note text, i.e., `answerText`, while keeping the rest intact).
- On the **Received** tab, **VerseCard** options should offer **Delete verse** (remove the whole saved verse) and **Delete note** (clear only the `note` field on the saved verse).

The underlying tap-blocking bug: the `position: absolute` + `overflow-y: auto` scroll container creates its own GPU compositing layer on iOS Safari, giving it an isolated stacking context. The backdrop div (positioned as a sibling outside the scroll container, with `z-index: 9998`) ends up above the dropdown (z-index 10000 inside the scroll container), swallowing all taps on the dropdown and its buttons.

## Done looks like
- The `+` button is hidden while the Received tab is active.
- On the Ask tab, the three-dots menu shows "Delete question" and (when a question already has an answer attached) "Delete answer." Both work.
  - "Delete question" opens the existing confirmation sheet and permanently removes the record.
  - "Delete answer" clears answer fields and reverts the question to Seeking with no confirmation needed (or a lightweight inline confirmation).
- On the Received tab, ReceivedQuestionCard's options menu shows "Delete revelation" and "Delete note." Both work.
  - "Delete revelation" opens the confirmation sheet and permanently removes the record.
  - "Delete note" clears the `answerText` field silently (no confirmation needed).
- On the Received tab, VerseCard's options menu shows "Delete verse" and "Delete note." Both work.
  - "Delete verse" opens the confirmation sheet and permanently removes the verse.
  - "Delete note" clears the `note` field silently (no confirmation needed).
- Tapping outside an open dropdown still closes it.

## Out of scope
- Any other visual redesign of the Inner Room.
- Adding new fields or data models beyond what already exists.

## Steps
1. **Fix backdrop stacking context** — Move the options-close backdrop div to inside the scroll container so it shares the same stacking context as the dropdowns and z-index comparisons work correctly on iOS Safari.
2. **Conditionally hide the `+` header button** — Render the add button only when `activeTab === 'ask'`; replace it with an empty placeholder div of the same size when on the Received tab so the header layout stays balanced.
3. **Split Ask tab options into two delete actions** — Update `QuestionCard`'s options menu to show a "Delete question" item (existing flow) plus a "Delete answer" item visible only when the question has an answer attached. Wire "Delete answer" to a mutation that PATCHes the question clearing `answerVerseText`, `answerVerseReference`, `answerText`, `answeredAt`, `receivedAt`, and setting `status` back to `'seeking'`.
4. **Add granular delete options to ReceivedQuestionCard** — Replace the single "Delete" option with "Delete revelation" (existing delete flow) and "Delete note" (PATCH `answerText` to null via `updateQuestionMutation`).
5. **Add granular delete options to VerseCard** — Replace the single "Delete" option with "Delete verse" (existing delete flow) and "Delete note" (PATCH note to null via `updateNoteMutation`).

## Relevant files
- `client/src/pages/InnerRoom.tsx:181-554`
- `client/src/pages/InnerRoom.tsx:665-970`
- `client/src/pages/InnerRoom.tsx:973-1219`
- `client/src/pages/InnerRoom.tsx:1221-1430`
