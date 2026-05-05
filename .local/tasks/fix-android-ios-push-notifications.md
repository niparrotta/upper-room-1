# Fix Push Notifications (Android + iOS)

## What & Why
Social push notifications (friend requests, encouragements, shared verses, etc.) are not being delivered on Android or iOS. The root cause is that the server only sends notifications through Apple's push service (APNs) and entirely ignores Android device tokens. Android users register tokens correctly, but the sending logic skips them. This fix adds Google FCM support for Android and audits the iOS path end-to-end.

## Done looks like
- Friend request notifications arrive on Android devices
- Encouragement notifications arrive on Android devices
- Shared verse notifications arrive on Android devices
- All social notifications continue to work on iOS as before
- Stale Android tokens are cleaned up when FCM reports them as invalid (same as how iOS stale tokens are already handled)

## Out of scope
- Daily scripture reminder notifications (separate scheduler; may work already for iOS)
- Changes to the notification settings UI
- Apple APNs credentials or certificate changes

## Steps
1. **Add Firebase Admin SDK** — Install the `firebase-admin` package and add FCM credentials as environment secrets (`FCM_SERVICE_ACCOUNT_JSON` or `FIREBASE_PROJECT_ID` + key). Document which secret to set.

2. **Implement FCM sending in server/pushNotifications.ts** — Initialize the Firebase Admin app at startup. In `sendPushToUser`, split tokens by platform: send APNs for `ios` tokens (existing logic) and FCM for `android` tokens (new logic). Handle FCM-specific error codes (`messaging/registration-token-not-registered`, `messaging/invalid-registration-token`) by deleting the stale token from the database, matching the existing APNs cleanup behavior.

3. **Verify social notification call sites** — Confirm that `sendSocialNotification` in `server/pushNotifications.ts` and all call sites in `server/routes.ts` (friend requests, encouragements, shared verses, verse reactions) pass the recipient user ID correctly so both platforms receive the notification.

4. **Validate Android token registration** — Review `client/src/lib/pushNotifications.ts` to ensure the Android registration path sends the correct FCM token format to `/api/push/register` with `platform: "android"`. Confirm the server stores it without modification.

## Relevant files
- `server/pushNotifications.ts`
- `client/src/lib/pushNotifications.ts`
- `server/routes.ts`
- `shared/schema.ts`
