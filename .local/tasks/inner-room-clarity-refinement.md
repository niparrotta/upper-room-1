# Inner Room Ask/Received Clarity Refinement

## What & Why
Refine the Inner Room Ask/Received experience with clearer microcopy, better guidance for first-time users, and subtle visual improvements — without redesigning the feature. The goal is to make the Ask → Received loop feel immediately intuitive and spiritually meaningful.

## Done looks like
- The sub-header under the tabs reads: "Ask something. Then as you read, save the verse that answers you."
- The creation prompt inside the "+" flow reads: "What are you bringing before God?"
- After saving a question, a gentle message appears below the entry: "Now return to the Word and listen."
- The "SEEKING" label is replaced with "ASKING" everywhere in the UI (tabs, cards, status badges) — the backend `status` field value remains `seeking` unchanged
- When a verse is attached to an Ask entry but not yet marked as the answer, a small label reads "Possible answer" or "What spoke to you" above the verse
- A subtle hint line ("When something speaks to you, hold the verse and mark it as the answer.") appears on Ask entries that have no attached answer yet, and disappears once an answer exists
- In the Received tab, answered entries have a subtle gold accent or soft glow to signal completion — no heavy animation
- Spacing in Received cards clearly separates the user's question from the scripture response
- All microcopy changes are reflected in the i18n strings (English), so existing Spanish and Italian translation tasks can pick them up

## Out of scope
- Redesigning the layout or feature structure
- Changing backend status values (`seeking`, `received` remain as-is in the database)
- Updating Spanish and Italian translations (covered by Task #195)
- Adding navigation between Inner Room and reading view
- Any AI-generated answer functionality

## Steps
1. **Update i18n strings** — Add or update all affected English keys: tab sub-header, creation prompt, post-save nudge, "ASKING" status label, verse relationship labels ("Possible answer", "What spoke to you"), and the conditional hint line.

2. **Replace "SEEKING" with "ASKING" in the UI** — Update every display location in `InnerRoom.tsx` that renders the status label. Do not change the `status` field value in the schema or API.

3. **Update the "+" creation flow prompt** — In `SaveVerseSheet.tsx` (QuestionView), change the heading to "What are you bringing before God?" and ensure the post-save nudge message renders below the newly created entry in the Ask tab.

4. **Add verse relationship label and conditional hint** — On Ask-tab question cards that have an attached verse, add a small label above the verse ("Possible answer" / "What spoke to you"). On entries with no answer yet, show the hint line; hide it once an answer exists.

5. **Received tab visual polish** — Apply a subtle gold accent or soft glow (CSS only, no animation library) to Received question cards to signal completion. Increase spacing between the question text and the scripture block for clear visual separation.

## Relevant files
- `client/src/pages/InnerRoom.tsx`
- `client/src/components/SaveVerseSheet.tsx`
- `client/src/lib/i18n.ts`
- `shared/schema.ts`
