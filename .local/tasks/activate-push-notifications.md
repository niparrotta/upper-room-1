# Activate Push Notifications (iOS + Android)

## What & Why
The native mobile apps already register device tokens and send them to the server. However, the server is not delivering notifications because: (1) the Apple (APNS) credentials are not stored as environment secrets, and (2) the server has no Firebase Cloud Messaging (FCM) implementation for Android — Android tokens are stored but completely ignored when sending.

This task wires up both platforms so that friend request acceptances, reminder alerts, and social nudges are actually delivered to users' phones.

## Done looks like
- A user on iOS receives a push notification when someone accepts their friend request, when a reminder time arrives, or when they receive an encouragement
- A user on Android receives the same notifications
- The Apple APNS credentials (`APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY`) are stored as environment secrets and used by the existing iOS sending logic
- A Firebase service account credential (`FIREBASE_SERVICE_ACCOUNT_JSON`) is stored as an environment secret and used by new Android sending logic
- If credentials are missing for either platform, the server logs a clear warning rather than silently doing nothing

## Out of scope
- Changes to the native Xcode or Android Studio projects
- Any new notification types beyond what already exists (reminders, social, encouragements)
- Web/PWA notification changes

## Steps
1. **Store APNS secrets** — Add `APNS_KEY_ID`, `APNS_TEAM_ID`, and `APNS_PRIVATE_KEY` as environment secrets so the existing iOS path in `sendPushToUser` activates. Add a startup log that confirms whether APNS is configured or warns if credentials are missing.

2. **Add Firebase Admin SDK for Android** — Install the `firebase-admin` package. In `server/pushNotifications.ts`, initialise a Firebase app using a `FIREBASE_SERVICE_ACCOUNT_JSON` environment secret. Add a `getFcmApp` helper that follows the same lazy-init pattern as `getProvider`.

3. **Send to Android tokens** — Update `sendPushToUser` to also query Android tokens for the user and send each one a FCM message (title, body, data payload) using the Firebase Admin Messaging API. Handle `messaging/registration-token-not-registered` errors by deleting the stale token, matching the existing iOS cleanup behaviour.

4. **Store Firebase secret and smoke-test** — Add `FIREBASE_SERVICE_ACCOUNT_JSON` as an environment secret. Add a startup log confirming FCM is configured. Verify that both platforms are attempted when a notification is triggered.

## Relevant files
- `server/pushNotifications.ts`
- `server/index.ts`
- `server/routes.ts`
- `shared/schema.ts`
