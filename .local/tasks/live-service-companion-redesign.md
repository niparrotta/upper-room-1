# Live Service Screen Redesign

## What & Why
Redesign the LiveSessionView inside SundayRoom.tsx to feel like a guided in-church companion, not a form. The current layout leads with metadata (church, title, pastor) as heavy friction. The new layout leads with presence and search, making the screen immediately usable the moment service starts.

## Done looks like
- The top of the live screen shows "LIVE SERVICE" as the main title with "You are here with HIM" as a centered, calm subtitle — replacing the large metadata card
- Church, pastor, and sermon title are moved behind a small discreet edit/details button (pencil icon or "Details" link), no longer the first thing the user sees
- The date continues to be captured automatically in the background
- The search section label reads "FOLLOW ALONG" instead of "GO TO VERSE"
- The search input placeholder reads "Type the verse your pastor says…"
- The saved verses section header reads "Verses from today" instead of "SAVED THIS SERVICE · 0 VERSES"
- The saved verses empty state reads "Verses you save during service will appear here" (warm, expectant tone)
- The reflection section label reads "WHAT DID GOD SHOW YOU?" instead of "WHAT STOOD OUT TODAY?"
- The reflection textarea feels spacious and sacred — uses the serif font, generous padding, and a subtle gold caret
- The End Service button is styled to feel intentional and closing, not just a generic exit — slightly more prominent or meaningful in label/design
- Visual hierarchy is clear: title → search → saved verses → reflection → end service
- All existing functionality (verse lookup, save, delete, notes autosave, service details sheet, recent refs) is fully preserved

## Out of scope
- Any backend changes
- The RecapView or DetailView screens
- The Sunday Room home/landing screen
- AI recap feature
- Any new navigation or routing changes

## Steps
1. **Replace the metadata card header** — Remove the large rounded card showing church name, message title, and pastor as the primary header. Replace it with a centered text block: "LIVE SERVICE" (existing title style) and below it a subtitle line "You are here with HIM" in a calm, slightly italic serif style. Move the date display to be very subtle beneath the subtitle or remove it from this spot entirely. Keep the pencil/edit button as a small icon or a tiny "Details" text link that opens the existing ServiceDetailsSheet — it should feel secondary, not prominent.

2. **Update search section copy and placeholder** — Change the section label from "Go to verse" to "FOLLOW ALONG". Update the input placeholder from "John 3:16  ·  Romans 12  ·  Psalm 23" to "Type the verse your pastor says…". Keep all lookup logic, debounce behavior, recent refs, and canonical pill unchanged.

3. **Update saved verses section copy and empty state** — Change the header from "Saved this service · N verses" to "Verses from today" (keep the count somewhere subtle if needed, e.g., as a small badge or secondary text). Change the empty state from "Tap the bookmark on any verse to save it here" to "Verses you save during service will appear here". Keep all verse card rendering and delete functionality unchanged.

4. **Update reflection section copy and style** — Change the label from "What stood out today?" to "WHAT DID GOD SHOW YOU?" in the same small caps tracking style. Ensure the textarea has slightly more generous padding, the serif font, gold caret, and a placeholder that feels sacred (keep existing "Write anything that spoke to your heart…" or refine it slightly). Keep autosave on blur behavior unchanged.

5. **Refine the End Service button** — Give the button a slightly more intentional visual presence: keep it subtle but not invisible. Consider a faint gold border or a label refinement like "Close Service" or keeping "End Service" — whichever feels more meaningful. The button should communicate closure with intention, not just exit.

6. **Adjust overall spacing and hierarchy** — Increase spacing between sections where needed to give the screen more breathing room. Ensure the eye flows naturally from title → search → saved verses → reflection → end service. Remove any visual competition between sections.

## Relevant files
- `client/src/pages/SundayRoom.tsx:460-960`
