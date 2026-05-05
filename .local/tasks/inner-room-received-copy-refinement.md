# Inner Room Received Tab Copy Refinement

## What & Why
Update the copy on the Inner Room RECEIVED tab to make it immediately clear that this tab is for verses that spoke to the user directly, and that verses can be saved by holding them anywhere in the app — not only while reading. This is a text-only change across English, Spanish, and Italian.

## Done looks like
- Tab subtitle reads "Moments where HE spoke to you" (EN), "Momentos en los que ÉL te habló" (ES), "Momenti in cui LUI ti ha parlato" (IT)
- Description line under the tabs reads "A record of verses that spoke to you directly" in all three languages
- Empty state title reads "No moments yet" / "Aún no hay momentos" / "Ancora nessun momento"
- Empty state body text mentions reading, listening, or being in a gathering — removing the "Audio Bible" specificity
- Guidance box text reads "Hold a verse to save it here" / "Mantén presionado un versículo para guardarlo aquí" / "Tieni premuto un versetto per salvarlo qui"
- No layout, spacing, functionality, or logic has changed
- No console errors; all three languages render correctly on mobile

## Out of scope
- ASK tab — untouched
- Any backend, state, navigation, or verse-saving logic
- Layout or visual redesign
- Any other tab or page

## Steps
1. **Update 5 translation keys for all 3 locales** — In `client/src/lib/i18n.ts`, update `tabReceivedSub`, `helperReceived`, `emptyReceivedTitle`, `emptyReceivedDesc`, and `emptyReceivedGuidance` for English, Spanish, and Italian to match the specified copy exactly.

## Relevant files
- `client/src/lib/i18n.ts:1329-1331,2770-2773,4208-4211`
- `client/src/pages/InnerRoom.tsx:362,380,1402-1444`
