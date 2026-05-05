# Fix Encouragement Push Notifications

## What & Why
Encouragement push notifications are silently failing to deliver. Three specific bugs were found during code investigation: errors are swallowed silently so nothing is logged when delivery fails, Android devices can get mis-registered as iOS (causing their tokens to be sent through Apple's push service instead of Firebase, which always fails), and the `sendSocialNotification` function produces no log output when it skips sending due to user settings — making it impossible to diagnose delivery issues.

## Done looks like
- When a user receives an encouragement, a push notification appears on their phone
- If delivery fails for any reason, the server logs a clear error with context (user ID, reason)
- Android devices are never registered under the iOS platform by accident
- The server logs show whether a notification was attempted, skipped due to settings, or failed

## Out of scope
- Changing the notification content or copy
- Adding new notification types
- Changing user-facing notification settings UI

## Steps
1. **Fix silent error suppression on encourage route** — Replace the `.catch(() => {})` on the `sendSocialNotification` call inside the encourage endpoint with proper error logging so failures surface in the server logs.

2. **Fix the Android platform default bug** — On the push token registration endpoint, remove the `platform = 'ios'` default. If the platform is missing or unrecognised, log a warning and reject the registration with a clear error rather than silently mislabelling it.

3. **Add diagnostic logging to `sendSocialNotification`** — Log when the function is entered (with user ID), when it skips due to notifications being disabled, and when it successfully hands off to `sendPushToUser`. This makes the delivery chain traceable in production logs.

4. **Apply consistent error logging to other social notification calls** — Apply the same fix (replacing `.catch(() => {})` with logged error handling) to the friend request and verse-share notification calls in routes.ts so all social notifications are equally observable.

## Relevant files
- `server/routes.ts:2390-2402,2550-2585,2658,2938,3047`
- `server/pushNotifications.ts:277-295`
