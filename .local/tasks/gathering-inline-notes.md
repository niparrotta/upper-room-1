# Inline Notes in Gathering Session

## What & Why
When a user has an active gathering session open, they should be able to jot notes directly below the Bible search bar. The notes text area should sit between the "Follow Along" search card and the saved verses list, making it easy to write thoughts mid-service without digging into a hidden Details panel. Notes should save automatically so nothing is lost.

## Done looks like
- A labelled notes textarea is visible in the main gathering mode view, positioned below the Follow Along card and above the saved verses
- The textarea is pre-populated with any notes already saved on the session
- Typing and leaving the textarea (blur) auto-saves notes to the session via the existing PATCH endpoint
- If notes are also edited from the Details panel, both stay in sync (both panels read from the same session state)
- Saved verses continue to appear beneath the notes area, unchanged in appearance

## Out of scope
- Markdown formatting or rich text in notes
- Per-verse annotations
- Notes export or sharing

## Steps
1. **Add notes card to gathering mode** — Below the Follow Along card and above the saved verses section in `GatheringModeSheet`, render a new card containing a textarea bound to `detailNotes`. On blur, PATCH the session's `notes` field using the existing save-field logic already used by the Details panel.

2. **Sync state between inline notes and the Details panel** — Ensure that when the user edits notes in the inline area, the Details panel reflects the same updated value, and vice versa. Both already share `detailNotes` state, so this should just be a matter of wiring the inline textarea to the same state setter and blur handler.

3. **Translations** — Add a label/placeholder string for the notes area (e.g. "Your notes…" / "Notes") in the i18n keys for English, Spanish, and Italian.

## Relevant files
- `client/src/pages/Gatherings.tsx:1153-1900`
