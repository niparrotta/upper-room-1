# ASK Screen Answer Card Polish

## What & Why
Refine the visual hierarchy and emotional presentation of the Inner Room ASK screen's answer cards. The screen already works correctly — this is purely a UI polish pass to make the spiritual moment feel more spacious, personal, and reverent.

## Done looks like
- The "HIS ANSWER" card feels more sacred and spacious — more padding, more breathing room
- `answerText` (the user's personal note/reflection) is displayed **above** the scripture reference inside the answer card, labelled "What this showed me:" with warm but understated styling, instead of being buried at the bottom after the verse
- Vertical spacing between the question block and the answer card is increased so there's a visible pause/breath between them
- The scripture reference is slightly more prominent and easier to read
- The verse text remains elegant and italic — unchanged in feel, just given more room
- Timestamps remain small and quiet, perhaps with a touch more elegance in display
- Expand/collapse transition on the card detail section is smoothed with a subtle CSS animation (no flashy effects)
- Dark theme, gold accents, and all existing functionality remain completely intact

## Out of scope
- No backend, API, or database changes
- No new fields, inputs, or saving logic
- No changes to question card behavior, tabs, menu actions, or verse linking
- No redesign — only polish of existing elements

## Steps
1. **Reorder and relabel answerText** — Inside the received answer card (`q.status === 'received'` block), move the `answerText` display to appear above `answerVerseReference`, giving it a label like "What this showed me:" with styling that is warm, readable, slightly more prominent than the timestamp but smaller than the question text.

2. **Improve answer card spacing and hierarchy** — Increase internal padding of the gold answer card (`rounded-2xl p-4` → more generous padding). Increase the vertical gap between the question section and the answer card below it. Make the `answerVerseReference` text slightly larger/brighter for clarity. Give the `answerVerseText` more line-height breathing room.

3. **Quiet the timestamp and smooth the expansion** — Keep the received timestamp small and dim. Add a smooth CSS `max-height` or `opacity` transition to the expanded detail section (`.reveal-in` or inline `transition` style) for a calm, premium feel — no behavior change, just smoother visual reveal.

## Relevant files
- `client/src/pages/InnerRoom.tsx:724-1072`
