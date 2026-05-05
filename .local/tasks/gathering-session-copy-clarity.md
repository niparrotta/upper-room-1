# Gathering Session Copy Clarity

## What & Why
The live Gathering session screen (shown after a user taps "Start Gathering") needs clearer copy so first-time users immediately understand what it is for: search the verses the pastor is teaching, tap them to save, and write notes while listening. This is a copy-only update — no layout redesign, no logic changes.

## Done looks like
- A subtle instruction line appears under the header area: "Follow the message. Search the verses being taught, save them, and take notes as you listen."
- The "FOLLOW ALONG" section heading reads "Follow the message"
- The search field placeholder reads "Search the verse the pastor is reading..."
- A small helper line below the search field reads "Type a verse or keyword, then tap a verse below to save it to this Gathering"
- The notes section placeholder reads "Notes from the message..." and a helper line above/below the textarea reads "Write down what is being taught as you listen"
- The saved-verses section title reads "Saved in this Gathering"
- The empty-state message in that section reads "Saved verses will appear here as you tap them above"
- When a verse is tapped and saved, a brief inline toast/label shows "Saved to this Gathering"
- All copy renders correctly in English, Spanish, and Italian
- All existing functionality (search, save, notes, End Gathering, Details modal) works exactly as before
- No layout issues or console errors

## Out of scope
- Any changes to search logic, verse selection/saving logic, notes persistence, End Gathering flow, Details modal, or navigation
- Layout redesign or spacing system changes
- Any other screens beyond the live session view

## Steps
1. **Add new translation keys** — Add the 9 new i18n keys (session helper line, updated follow-along label, updated search placeholder, search helper, updated notes placeholder, notes helper, updated saved-verses title, updated empty state, verse-saved feedback) to the `gatherings` namespace for English, Spanish, and Italian in `i18n.ts`. Use the exact copy from the spec for all three languages.
2. **Update Gatherings.tsx UI** — In the `GatheringModeSheet` component, wire each new/changed key to the correct element: add the helper line after the header area, replace the section titles and placeholders, add the helper text lines, and show the brief "Saved to this Gathering" feedback when a verse is saved (using an existing or minimal toast mechanism — do not change save logic).

## Relevant files
- `client/src/pages/Gatherings.tsx:1581-2100`
- `client/src/lib/i18n.ts:1292-1330,2770-2800,4227-4260`
