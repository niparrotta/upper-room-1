# Inner Room Full Redesign

## What & Why
Redesign the Inner Room feature from top to bottom so its spiritual purpose is immediately clear: a private place to bring questions before God and keep a record of what HE has shown you over time. The current implementation suffers from weak hierarchy, confusing status labels ("waiting"/"answered"), an ambiguous plus button, and cards that don't clearly separate the "asking" from the "receiving" experience. This redesign restructures the UI, copy, data model, and interaction flow around the spiritual framework: Ask → Seek → Receive → Remember.

## Done looks like
- Tapping the plus button opens an elegant two-option action sheet: "Ask a question" and "Save what HE showed me", each with a short description — the user always knows what belongs here
- The ASK tab subtitle reads "What I'm bringing before God" and each card leads with the question text as the dominant visual element
- Status pills read SEEKING (open questions) and RECEIVED (answered) instead of "Waiting" / "Answered"
- A short elegant helper line appears below the tab bar (e.g. "Ask. Seek. Return.")
- Ask cards show: status pill (top-left), scripture reference (top-right, if any), question as large hero text, short verse preview (subtle, 1–2 lines), date and chevron in footer
- Tapping an Ask card expands a detail view showing the full question, optional verse, and a "Has anything been revealed?" section with an "Add what HE showed me" button; if already received, this section shows a gold-accented "HIS ANSWER" block with the verse reference, verse text, and user note
- "Add what HE showed me" opens a modal with fields for verse reference, verse text, an optional note, and a date (defaults to today), and saves the answer back to the question while also surfacing it in the RECEIVED tab
- The RECEIVED tab subtitle reads "What HE has shown me" and cards feel calmer and more complete than Ask cards — gold verse reference on the left, date on the right, optional note title, short verse preview (2–3 lines)
- Received cards that originated from an answered Ask question show the original question when expanded
- Both empty states are spiritually worded ("Bring something before God" / "What HE shows you can be kept here") and contain a single clear call-to-action button
- All "Waiting" / "Answered" strings are gone from the codebase
- The overflow menus on Ask cards include: Edit question, Mark as received, Delete
- The overflow menus on Received cards include: Edit note, Delete
- The full aesthetic (dark navy, gold accents, soft glow, star dots, animations) is preserved and unbroken

## Out of scope
- Multi-language translation of the new copy (a separate translation task)
- A "Sunday Room" / church service note mode (data model is designed to support it but not built now)
- Any changes to how verses are saved from the read-along overlay (`SaveVerseSheet.tsx`) — entry points remain the same

## Steps

1. **Schema migration** — Add `answerVerseReference` and `answerVerseText` columns to `scripture_questions` to store the revealed verse separately from the free-text `answerText` note. Add a `receivedAt` timestamp column. Change the `status` default from `'waiting'` to `'seeking'` and update the allowed values to `'seeking' | 'received'`. Add an optional `title` column to `saved_verses` to support user-labelled direct revelations. Run the migration.

2. **Backend route updates** — Update the PATCH endpoint for `/api/scripture-questions/:id` to accept and persist `answerVerseReference`, `answerVerseText`, and `receivedAt`. Ensure `status` values written and returned use `'seeking'`/`'received'` (back-fill any legacy `'waiting'`/`'answered'` rows at migration time). Add a PATCH endpoint for `/api/saved-verses/:id` to allow updating the `title` field if not already present.

3. **Plus button action sheet** — Replace the current tab-conditional plus button with a single plus button that always appears in the header. Tapping it opens a bottom-sheet modal with two clearly labelled rows: (a) "Ask a question" with helper text "Bring something before God" and (b) "Save what HE showed me" with helper text "Record a verse and what it meant to you." Selecting (a) opens the existing add-question flow; selecting (b) opens the new direct-revelation modal.

4. **Direct revelation modal** — Build a new bottom-sheet modal for saving a direct revelation (not linked to a question). Fields: verse reference (text input), verse text (textarea), optional note ("What was shown to you?"), date (defaults to today). On submit, saves to `saved_verses` and invalidates the received tab query. This modal is also reused from the "Add what HE showed me" flow in step 5.

5. **"Add what HE showed me" flow (Ask → Received conversion)** — In the expanded Ask card detail view, replace the current answer UI with a "Has anything been revealed?" section. If unanswered, show a single "Add what HE showed me" button that opens the revelation modal pre-linked to the question. On submit, update the question's `answerVerseReference`, `answerVerseText`, `answerNote`, `receivedAt`, and set `status` to `'received'`. The answered question should then surface in the RECEIVED tab as a relational entry.

6. **Ask card redesign** — Restructure `QuestionCard` so the question text is the visually dominant element. Card layout from top to bottom: (row 1) SEEKING/RECEIVED status pill on the left + scripture reference on the right (gold, subtle); (row 2) question text in larger weight; (row 3, optional) verse preview in italic, muted, max 2 lines; (row 4) date on the left, overflow menu + chevron on the right. Remove visual clutter. Update the overflow menu items to: "Edit question", "Mark as received", "Delete".

7. **Ask card expanded / detail view** — When a card is expanded (or opens a detail screen), show: the full question at the top, the attached verse below it (if any), then a "Has anything been revealed?" section. If `status === 'received'`, show a "HIS ANSWER" block styled with a subtle gold border/glow: verse reference prominently, full verse text, user's note below it, and the date received. Keep animations soft and the layout feeling like opening a private letter.

8. **Received tab redesign** — Restructure `VerseCard` so the card feels settled and complete. Layout: (row 1) verse reference in gold on the left, date on the right; (row 2, optional) note title or topic label in small muted type; (row 3) verse preview, max 2–3 lines; (row 4, optional) "Saved as received" micro-label. If the saved verse originated from an answered Ask question, surface the original question in the expanded detail view under a "What I asked" section, above "HIS ANSWER". Update the overflow menu to: "Edit note", "Delete".

9. **Tab bar, subtitles, and helper text** — Update tab labels so each tab shows a two-line block: large "ASK" or "RECEIVED" label with a small elegant subtitle below ("What I'm bringing before God" / "What HE has shown me"). Add a single short helper line beneath the tab bar that switches per tab. For the Ask tab: "Ask. Seek. Return." For the Received tab: "A record of what HE has shown you." Style these as premium, subtle, and non-intrusive.

10. **Empty states** — Rewrite both empty states with the new copy and a single CTA button each. Ask empty: heading "Bring something before God", body "Save a question you want to return to later", button "Ask a question". Received empty: heading "What HE shows you can be kept here", body "Save verses, insights, and answers you want to remember", button "Save what HE showed me". Style both to feel reverent and beautiful, not corporate.

11. **Copy and status string cleanup** — Search the entire codebase for all occurrences of "waiting", "answered", "Waiting", "Answered", "Create note", "Journal entry", "Task" within Inner Room context and replace with the new vocabulary. Ensure no legacy status strings are shown anywhere in the UI.

## Relevant files
- `client/src/pages/InnerRoom.tsx`
- `client/src/components/SaveVerseSheet.tsx`
- `shared/schema.ts:464-517`
- `server/routes.ts`
- `client/src/App.tsx`
