# Invite Section: Link + Main Action Buttons

## What & Why
Simplify the "Invite someone to join" section: remove the "Share with Contacts" and "Choose from Contacts" buttons, promote "Send a Text" and "Send an Email" to be the primary visible action buttons, and add proper translations for all supported languages.

## Done looks like
- The invite section shows the copyable link row as before
- "Send a Text" and "Send an Email" appear immediately below the link as prominent, full-weight buttons (not small muted links)
- The "Share with Contacts" and "Choose from Contacts" buttons are gone
- The contacts list/search UI that appeared under "Choose from Contacts" is gone
- Button labels are correctly translated in English, Spanish, and Italian
- Copying the link still works as before

## Out of scope
- Any changes to the invite link logic, SMS/email href logic, or copy behavior
- Any backend or contacts-matching changes

## Tasks
1. Remove the "Share with Contacts" button and its handler, the "Choose from Contacts" button and its handler, and the contacts list/search UI from the invite section.
2. Promote the "Send a Text" and "Send an Email" anchors into styled primary-looking buttons (full opacity, readable size, distinct button appearance) that are visible immediately when the invite section expands.
3. Add `friends.sendText` and `friends.sendEmail` translation keys to all three languages (English, Spanish, Italian) in i18n.ts. Use accurate translations, not placeholders.

## Relevant files
- `client/src/pages/Friends.tsx:902-1080`
- `client/src/lib/i18n.ts`
