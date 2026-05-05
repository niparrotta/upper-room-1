# Fix Inner Room Edit / Notes Buttons

## What & Why
In the Inner Room page, the "Edit question" and "Edit note" options inside the three-dot dropdown menus do not respond to taps on iOS. The root cause is a stacking-context conflict: the scroll container uses `-webkit-overflow-scrolling: touch`, which creates an isolated stacking context. The backdrop overlay (z-index 9998) and the dropdown menus (z-index 10000) both live inside this container, but because `position: fixed` elements escape their containing block while keeping their z-index scoped to the parent stacking context, the backdrop effectively sits above the dropdown buttons, intercepting every tap and immediately closing the menu before the "Edit" action fires. This affects both the ASK tab (Edit question) and the RECEIVED tab (Edit note on answered questions and saved verses).

## Done looks like
- Tapping the three-dot (⋮) button on any Ask card opens the options dropdown.
- Tapping "Edit question" inside the dropdown opens the text editor inline — the card expands and the textarea is focused.
- Tapping the three-dot "Options" button on any Received card (answered question or saved verse) opens the dropdown.
- Tapping "Edit note" inside the dropdown opens the note editor inline.
- The backdrop still closes the dropdown when the user taps outside of it.
- Behaviour is correct on both iOS (WebKit) and Android/desktop Chrome.

## Out of scope
- Redesigning the options menu UI.
- Fixing any unrelated bugs in the Inner Room page.

## Steps
1. **Port backdrop and dropdowns out of the scroll container via React portals** — Render the backdrop `div` and all three dropdown menus (QuestionCard, ReceivedQuestionCard, VerseCard) through `createPortal` into `document.body`. This removes them from the `-webkit-overflow-scrolling` stacking context so their z-indexes are compared at the global level, making the dropdowns reliably above the backdrop.
2. **Verify click-outside behaviour still works** — After the portal change, confirm the backdrop still closes all option menus and that the individual dropdowns still stop propagation correctly so tapping inside them does not trigger the backdrop.
3. **Smoke-test edit flows end-to-end** — Confirm: (a) Edit question opens the inline textarea, allows editing, and saves; (b) Edit note on a received question opens the inline note editor and saves; (c) Edit note on a saved verse opens the note editor and saves.

## Relevant files
- `client/src/pages/InnerRoom.tsx`
