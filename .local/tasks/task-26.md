---
title: Contacts permission UX improvements
---
# Contacts Permission UX Fix

## What & Why
The "Find from Contacts" feature on the Friends page shows a dead-end error message ("Enable it in Settings") when iOS contacts permission is denied. Users have no way to retry or open Settings directly. Now that NSContactsUsageDescription is in Info.plist and the native rebuild is done, the error UI needs to be polished so users can recover gracefully.

## Done looks like
- When contacts permission is denied, the error area shows a clear message plus two action buttons: "Try Again" (re-runs the permission request) and "Open Settings" (deep-links to the app's page in iOS Settings using the `app-settings:` URL scheme)
- The plugin-load failure case (catch on import) shows a distinct "not available" message rather than the generic permission-denied message
- All new strings are translated in English, Spanish, and Italian in i18n.ts

## Out of scope
- Changing any other part of the Friends page
- Any backend or server changes

## Tasks
1. **Split error states** — Introduce a second state flag (e.g. `contactPluginError`) so plugin-load failures and permission-denied failures show different messages. Update `handleContactSync` to set the correct flag in each catch/deny branch.

2. **Improve permission-denied UI** — Replace the single static text line with a small card containing: a clearer message ("Contacts access was denied. Tap Try Again or open Settings to allow access."), a "Try Again" button that calls `handleContactSync(true)`, and an "Open Settings" button that does `window.location.href = 'app-settings:'`.

3. **Add i18n keys** — Add EN/ES/IT translations for the new strings: `contactsPermDeniedRetry`, `contactsOpenSettings`, `contactsPluginError`.

## Relevant files
- `client/src/pages/Friends.tsx:499-532,850-853`
- `client/src/lib/i18n.ts:672-685,1691-1704`