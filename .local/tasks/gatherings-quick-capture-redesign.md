# Gatherings Quick Capture Entry

## What & Why
Replace the current multi-field "New Entry" form in Gatherings with a streamlined Quick Capture modal. The goal is to make capturing a thought during a live church or group setting feel instant — a large text area as the primary focus, with optional fields discoverable after saving.

## Done looks like
- The "New Entry" modal opens with a title of "NEW ENTRY", one large textarea (placeholder: "What did God show you?"), two small inline optional action links below it ("+ Add Verse" and "+ Add Category"), and a single "Save" button
- Date is set automatically on the backend — no date field shown
- Church/Group Name, Pastor/Speaker, and all category pills are removed from the default view
- Tapping "Save" saves the entry immediately, then shows a lightweight "Add more details?" prompt with secondary options: Add Church, Add Speaker, Add Verse — each opens a small inline input without blocking the saved state
- The "+ Add Verse" and "+ Add Category" inline actions reveal compact inputs inline (not a new screen)
- The modal is scrollable when the keyboard is open, with `padding-bottom: calc(120px + env(safe-area-inset-bottom))` so no input is hidden behind the keyboard
- The textarea is the visually dominant element — larger than current, no competing form rows around it
- Dark theme and existing styling is preserved

## Out of scope
- Changes to how entries are displayed or edited after creation
- Changes to the Gatherings list or entry detail views
- Any changes to the Sunday Room / read-along feature

## Steps
1. **Redesign the NewEntryForm component** — Replace the existing multi-field layout with a single large textarea as the primary element. Remove date, groupName, pastorName, and category pill fields from the initial view. Add "title" as "NEW ENTRY" (static header, not an editable field). Add "+ Add Verse" and "+ Add Category" as small text-style links below the textarea.
2. **Inline optional field expansion** — When user taps "+ Add Verse", reveal a compact inline verse input. When user taps "+ Add Category", reveal a compact inline category selector. Both should appear inline without navigating away or blocking the save flow.
3. **Quick Save + post-save detail prompt** — On Save, submit the entry immediately with just the textarea content (and any inline fields the user filled). After saving, show a lightweight "Add more details?" prompt with buttons for Add Church, Add Speaker, Add Verse. Each opens a secondary inline input that patches the just-created entry. Dismissing the prompt closes the modal.
4. **Keyboard and safe-area layout** — Set `padding-bottom: calc(120px + env(safe-area-inset-bottom))` on the modal container. Ensure the modal scrolls when the keyboard is open so the textarea and save button remain accessible.

## Relevant files
- `client/src/pages/Gatherings.tsx:632-812`
