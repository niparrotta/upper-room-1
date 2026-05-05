# Inner Room RECEIVED Card Visual Hierarchy

## What & Why
Rearrange the visual display order of each card on the RECEIVED tab in the Inner Room page to emphasize the personal note/takeaway as the primary content, with the scripture reference as secondary. Also update the tab subtitle copy. No logic, data, or interaction changes.

## Done looks like
- Each card on the RECEIVED tab shows content in this new visual order:
  1. Small label at top: "HE showed me:"
  2. Primary (large, prominent) text: the user's personal note (`v.note`) if present, otherwise `v.title`, shown with strong visual weight
  3. Scripture reference (e.g. "Matthew 6") in gold, styled as secondary
  4. Verse text in the existing serif/italic style but slightly softer
  5. Date, positioned cleanly
- When collapsed, the primary personal note (or title fallback) is the dominant element — not the scripture reference
- Expand/collapse, note editing, delete, and all other interactions remain completely unchanged
- The subtitle under the RECEIVED tab reads: "Moments where HE spoke to you" (English only; other languages unchanged)
- Dark theme, gold accents, and overall visual tone are preserved

## Out of scope
- Any changes to data model, API, storage, or state
- Translating the new subtitle into Spanish or Italian
- Changes to the ASK tab or any other screen
- Adding new fields, actions, or interactions
- Redesigning the empty state

## Steps
1. **Reorder card collapsed view** — In `VerseCard`, restructure the collapsed button content so: (a) a small dimmed label "HE showed me:" appears at the top, (b) the personal note (`v.note`) or title (`v.title`) fallback is rendered as the largest, most prominent text element, (c) the scripture reference (`v.verseReference`) follows in its gold styling but at a smaller/secondary size, (d) the verse text renders below that with slightly softer opacity, and (e) the date and chevron remain in their current positions. No logic branches or data fields change — only the JSX order and style weights.

2. **Adjust expanded view top section** — When the card is expanded, apply the same reordered hierarchy to the always-visible top portion (the `<button>` area), so the transition from collapsed to expanded feels consistent. The existing expanded-only content (full note block, note editor, action buttons) remains exactly as-is.

3. **Update English tab subtitle string** — In `client/src/lib/i18n.ts`, change the English `tabReceivedSub` value from `"What HE has shown me"` to `"Moments where HE spoke to you"`. Leave Spanish and Italian values untouched.

## Relevant files
- `client/src/pages/InnerRoom.tsx:1092-1252`
- `client/src/lib/i18n.ts`
