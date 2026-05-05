# Contact Sync Phone Number Matching

## What & Why
The contact sync feature only matches contacts by email, but most people's contact cards on their phones only have a phone number — no email saved. This means contacts who are on the app simply never appear in sync results. The fix is to let users optionally add a phone number to their profile and extend the contact sync to also match by hashed phone number.

## Done looks like
- Users can add/edit their phone number in their profile settings
- When a user saves their phone number, a privacy toggle "Allow friends to find me by phone number" is available (mirrors the existing allowFindByEmail toggle)
- Tapping "Sync Contacts" now finds contacts whose phone numbers match a registered user's saved phone (in addition to the existing email matching)
- Users who were previously not appearing in sync results (because their contact card had no email) now appear if their phone number matches
- The 24-hour sync cache is cleared when the user manually taps "Sync Contacts" so a fresh search always runs on explicit tap (background auto-sync still respects the cache)

## Out of scope
- Requiring a phone number (it remains fully optional)
- SMS verification of the phone number
- Changing how email matching works (it remains in place alongside phone matching)

## Steps
1. **Schema changes** — Add a `phone` column (nullable text) to the `profiles` table and an `allowFindByPhone` boolean (default true) to the `userSettings` table. Run `npm run db:push` to apply.

2. **Profile API** — Add/update the profile update endpoint so users can save their phone number. Normalize the number server-side (strip spaces and dashes, keep the + prefix) before storing. Update the storage interface accordingly.

3. **Profile settings UI** — In the profile/settings screen, add an optional phone number input field beneath the existing email display. Include an inline privacy toggle "Allow friends to find me by phone" that writes to `allowFindByPhone`. Match the visual style of the existing `allowFindByEmail` toggle.

4. **Extend the matching endpoint** — Update `/api/social/contacts-match` (and `matchContactsByEmailHashes` in storage) to also accept a `phoneHashes` array. For each app user, hash their stored phone number (normalized) and check it against the submitted phone hashes. Combine email and phone matches into a single deduplicated result list.

5. **Update client contact sync** — In `Friends.tsx`, update `handleContactSync` to also extract phone numbers from device contacts (alongside emails), hash them, and include them in the request body as `phoneHashes`. Clear the local cache before running when triggered by an explicit user tap (not background auto-sync) so every manual sync fetches fresh results.

## Relevant files
- `shared/schema.ts:11-21,139-165`
- `server/storage.ts:2321-2357`
- `server/routes.ts:2328-2335`
- `client/src/pages/Friends.tsx:432-461,700-793`
