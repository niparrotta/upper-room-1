---
title: Native iOS contacts invite
---
# Native Contacts Invite for iOS

## What & Why
The current "Choose from contacts" button in the Friends page uses the Web Contact Picker API, which only works on Chrome for Android and never on iOS. The app already has `@capacitor-community/contacts` (v7) installed in package.json and the iOS Podfile, and `NSContactsUsageDescription` is already set in `capacitor.config.ts`. The native plugin needs to be wired up in the frontend so iPhone users get a real contacts browsing experience instead of seeing nothing.

The `@capacitor/share` plugin is also already installed and should replace `navigator.share` on native so the OS-level share sheet is invoked through the correct Capacitor bridge.

## Done looks like
- On native iOS (Capacitor), tapping "Choose from contacts" triggers the OS contacts permission prompt the first time, then loads the device contact list
- A searchable, scrollable list of contacts is shown inline, filtered as the user types a name
- Each contact row shows the person's name with SMS and/or email buttons (only present when the contact has that field)
- Tapping SMS opens Messages with the invite text pre-filled; tapping Email opens Mail the same way
- "Share with contacts" uses the native Capacitor Share plugin on iOS (opens the iOS share sheet), and falls back to `navigator.share` on web
- "Choose from contacts" button is hidden on web (where the Capacitor plugin is not available) but always shown on native iOS
- After running `npx cap sync ios` the Xcode project picks up the change with no additional pod installs needed (all pods already present)

## Out of scope
- Android contacts support (Android uses the Web Contact Picker API, which already works)
- Storing or syncing contacts server-side
- Matching contacts against existing app users (a future "find friends" feature)
- Any changes to the backend

## Tasks
1. **Platform detection helper** — Add a local `isNative()` helper in Friends.tsx using the existing `(window as any).Capacitor?.isNativePlatform?.() === true` pattern already found in `ShareCard.tsx` and `auth-utils.ts`.

2. **Native contacts handler** — Replace `handleContactPicker` to call `Contacts.requestPermissions()` and then `Contacts.getContacts()` with name, phones, and emails in the projection when running on native iOS. Map the result to the existing `pickedContacts` state shape. Keep the Web Contact Picker API path for Android Chrome.

3. **Contacts list UI with search** — When contacts are loaded (could be hundreds), show an inline searchable list rather than a flat dump. Add a search input that filters by name. Each row shows the contact name with SMS and email action buttons, same styling as the existing picked-contacts rows.

4. **Native share handler** — Import `@capacitor/share` and call `Share.share()` inside `handleShareInvite` when `isNative()` is true, falling back to `navigator.share` otherwise.

5. **Button visibility fix** — Change the condition that shows "Choose from contacts" from `hasContactPicker` (Web API only) to `isNative() || hasContactPicker`, so the button always appears on native iOS.

6. **Cap sync** — Run `npx cap sync ios` after all code changes so the native Xcode project picks up the updated web bundle.

## Relevant files
- `client/src/pages/Friends.tsx:639-690`
- `client/src/pages/Friends.tsx:853-990`
- `client/src/components/ShareCard.tsx:19-22`
- `capacitor.config.ts`
- `ios/App/Podfile`