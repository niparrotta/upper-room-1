# Push Notification Diagnostics

## What & Why
Users report not receiving push notifications on iOS despite having them enabled in both device settings and the app. The server logs show tokens registering correctly and APNs as configured, but there are no logs of actual send attempts visible. We need a way to test delivery on demand and see exactly what Apple responds with.

## Done looks like
- A "Send me a test notification" button appears in the Settings page
- Tapping it triggers a push notification to the user's own device within seconds
- The production server logs show the full APNs response for every send attempt (success, failure reason, or rejection code) so failures can be diagnosed from logs
- If APNs returns an error (e.g. bad token, wrong environment, auth failure), that reason appears clearly in the log

## Out of scope
- Fixing any underlying APNs configuration issues discovered (that is a follow-up once the root cause is known)
- Android / FCM equivalent (iOS only for now)

## Steps
1. **Test-push API endpoint** — Add a `POST /api/push/test` route that sends a push notification to the authenticated user's own registered device tokens. No admin privilege required — users can only send to themselves.

2. **Richer APNs response logging** — In `sendPushToUser`, expand the logging so every APNs send attempt records the full response object from Apple (status code, reason string, and any rejection detail), not just "delivered" or "failed". This makes production log triage possible.

3. **Settings UI button** — Add a "Send test notification" button to the Settings page. On tap it calls the new endpoint and shows a brief confirmation (e.g. "Notification sent — check your device"). If the request fails it shows the error.

## Relevant files
- `server/pushNotifications.ts`
- `server/routes.ts`
- `client/src/pages/Settings.tsx`
