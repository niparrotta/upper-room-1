# Wire Up APNs Credentials for iOS Push

## What & Why
iOS push notifications fail with "APNs not configured" because the three required Apple credentials are not present as environment secrets: `APNS_KEY_ID`, `APNS_TEAM_ID`, and `APNS_PRIVATE_KEY`. Without them the APNs provider cannot be initialised and no notification reaches the device.

## Done looks like
- The test notification sent from Settings delivers to the device without error.
- The Admin panel shows APNs status as "Configured".
- The Settings page shows a more actionable message if credentials are ever missing in future ("Apple push credentials not set up on the server").

## Out of scope
- FCM / Android credential changes.
- Any changes to notification scheduling or content.

## Steps
1. **Collect APNs credentials from the user** — Use the environment-secrets skill to request `APNS_KEY_ID` (10-character Key ID), `APNS_TEAM_ID` (Apple Team ID), and `APNS_PRIVATE_KEY` (full contents of the `.p8` file, newlines preserved) and store them as secrets.
2. **Verify the provider initialises** — Restart the server and check the logs for `[push] APNs provider created` to confirm the credentials are valid and the provider started correctly.
3. **Improve the user-facing error message** — Change the description shown in the "Notification not delivered" toast from the raw internal reason string to a clearer message like "Apple push credentials are not configured on the server" so it is actionable if this happens again.
4. **Send a test notification** — Trigger the test from Settings and confirm it delivers successfully.

## Relevant files
- `server/pushNotifications.ts`
- `client/src/pages/Settings.tsx:209-233`
