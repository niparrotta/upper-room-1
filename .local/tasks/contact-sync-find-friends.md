# Contact Sync: Find Friends on App

## What & Why
The backend already has a privacy-safe endpoint (`/api/social/contacts-match`) that accepts SHA-256 hashed emails and returns which contacts are already on the app. The mobile app already has contact permissions configured. This task wires up the frontend so users can tap "Sync" on the Friends tab, grant contacts permission, and see which of their contacts are already using The Upper Room — with a one-tap "Add" button to send a friend request.

## Done looks like
- A "Find from Contacts" / "Sync" button appears in the Friends tab search/add card (on native iOS/Android only)
- Tapping it requests contacts permission; if already granted, it skips the prompt
- If permission is denied, the existing error UI (already built in Task #26) is shown with the "Open Settings" button
- After permission is granted, device contact emails are SHA-256 hashed client-side (never sent raw to the server) and posted to `/api/social/contacts-match`
- Matched contacts (people already on the app) are displayed in a list below the search bar with their display name, avatar, and an "Add" button
- "Add" sends a friend request using the existing `/api/social/request` endpoint; the button changes to a pending state after tapping
- If no contacts are on the app yet, a short "No contacts found on Upper Room yet." message is shown
- On web (non-native), the button is hidden since the Contacts plugin is not available
- All UI strings use existing i18n keys (`syncContacts`, `checkingContacts`, `noContacts`, `contactsError`, `contactsPermDenied`, `contactsOpenSettings`, `contactsPluginError`)

## Out of scope
- Storing or persisting the contact list server-side
- Auto-syncing contacts on a schedule (manual tap only)
- Android-specific contact picker UI (the Capacitor Contacts plugin works cross-platform)
- Any changes to the backend endpoints

## Steps
1. **Install / verify the Contacts plugin** — Confirm `@capacitor-community/contacts` is available in package.json and importable. If not installed, install it and run `npx cap sync`.

2. **Add SHA-256 hashing utility** — Add a small client-side helper using the Web Crypto API (`crypto.subtle.digest`) to hash a list of email strings to SHA-256 hex strings. This must run entirely in the browser with no server involvement.

3. **Build `handleContactSync` function** — In `Friends.tsx`, add a function that: (a) checks if running on native using the existing `isNative()` pattern, (b) calls `Contacts.requestPermissions()`, (c) calls `Contacts.getContacts()` projecting name and emails, (d) extracts all email addresses, hashes them, and posts to `/api/social/contacts-match`, (e) stores the matched user list in state.

4. **Add matched contacts UI** — Below the search bar and above the invite section, render the matched contacts list when results exist. Each row should reuse the same card style as the existing search result row (`card-search-result`), showing avatar, display name, and an "Add" button that calls the existing `sendRequestMutation`.

5. **Add "Sync" button** — Inside the existing search/add card, add a secondary button (next to or below the search bar) labeled with `t('friends.syncContacts')` that triggers `handleContactSync`. Show a spinner (`checkingContacts` text) while loading. Hide the button entirely when `!isNative()`.

6. **Handle error and empty states** — Show `contactsPermDenied` + "Open Settings" button on permission denial (same pattern as Task #26). Show `contactsPluginError` if the plugin fails to load. Show `noContacts` if the matched array is empty.

7. **Run `npx cap sync`** — After code changes, sync the Capacitor project so the iOS and Android native projects pick up the updated web bundle.

## Relevant files
- `client/src/pages/Friends.tsx:860-917`
- `client/src/lib/i18n.ts:729-747`
- `server/routes.ts:2277-2289`
- `server/storage.ts`
- `capacitor.config.ts`
