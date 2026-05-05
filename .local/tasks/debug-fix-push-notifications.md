# Debug and Fix Push Notification Delivery

## What & Why
Push notifications are not arriving on iOS or Android test devices despite the delivery code (APNs + FCM) being in place. The failure is silent — no visible error on device or in the app. The causes are likely a combination of: APNs sandbox/production endpoint mismatch, device tokens not reliably reaching the server database, credential environment variables not being verified at startup, and no admin tooling to inspect or test the pipeline end-to-end.

## Done looks like
- Admin panel shows clearly whether APNs and FCM credentials are configured
- Admin can look up any user by email/name and see their registered device tokens (platform + truncated token)
- Admin can send a test push to a specific user and see success/failure inline
- Server logs clearly at startup whether push credentials are loaded, and logs success/failure for every push attempt including APNs/FCM response details
- Token registration from the device is retried and logged — silent failures are replaced with console warnings that identify exactly which step failed
- APNs correctly uses the sandbox endpoint for development builds and production endpoint for release/TestFlight builds, without relying solely on `NODE_ENV`
- Notifications arrive reliably on real iOS and Android devices during testing

## Out of scope
- Changes to notification copy or scheduling logic
- Adding new notification trigger types
- Notification settings UI

## Steps
1. **Improve server-side push logging** — In `server/pushNotifications.ts`, log every push attempt with userId, platform, and token suffix. Log the full APNs/FCM response (success or failure reason) so the server logs reveal exactly where delivery is breaking. Log clearly at startup whether each provider initialized correctly.

2. **Fix APNs sandbox/production detection** — The current code uses `NODE_ENV === "production"` to choose the APNs endpoint. Add a dedicated `APNS_PRODUCTION` environment variable (true/false) that explicitly controls which endpoint is used, falling back to `NODE_ENV` if not set. This prevents mismatch between debug device builds (which need sandbox) and release/TestFlight builds (which need production).

3. **Make token registration reliable** — In `client/src/lib/pushNotifications.ts`, stop silently swallowing errors in `registerTokenWithServer`. Log failures with the HTTP status code. Remove the guard that skips re-registration when the token matches localStorage — always send the token to the server on each app launch so the DB stays in sync even if tokens were cleared. Also remove the duplicate `recheckPushRegistration` call in App.tsx that runs in addition to `initPushNotifications`, since the improved init flow makes it redundant.

4. **Add push diagnostic admin page** — Add a new admin-only route and UI panel (reachable from the existing admin area) that shows: (a) whether APNs and FCM are configured with a green/red indicator, (b) a user search field to look up registered device tokens for any user (showing platform + last 8 chars of token + registration timestamp), and (c) a "Send test push" button per user that fires a real notification and shows the delivery result inline. Use the existing `/api/push/status` and `/api/push/send` endpoints as the base and extend them as needed.

5. **Verify environment secrets are present** — Check that `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY`, and `FCM_SERVICE_ACCOUNT_JSON` are all set in the deployment environment. If any are missing, add them. Document the correct values needed (without exposing them).

## Relevant files
- `server/pushNotifications.ts`
- `client/src/lib/pushNotifications.ts`
- `client/src/App.tsx:272-293`
- `server/routes.ts:2226-2274`
- `server/index.ts`
