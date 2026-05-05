# Fix All Four Notification Types

## What & Why
Notifications for friend requests, encouragements, messages (verse shares), and daily reminders need to work reliably on both iOS and Android. Investigation found a critical bug: the database queries that select users for daily reminders and streak-at-risk reminders explicitly filter for `platform = 'ios'`, so Android users never receive scheduled notifications. There is also a registration race condition where tokens fail to register if the app launches before authentication completes, and friend-request push notifications are dispatched without awaiting or logging errors, making delivery failures invisible.

## Done looks like
- Android users receive daily reminder and streak-at-risk notifications just like iOS users
- Friend request push notifications are logged so failures are visible (not silently swallowed)
- Push token registration retries or re-triggers after the user authenticates, so devices that were unauthenticated at launch still get registered
- Verse-share (message) notifications fire correctly on both platforms
- Encouragement notifications (building on the fixes from Task #400 and #404) reach both iOS and Android

## Out of scope
- Translating notification strings into other languages (covered by Task #228)
- Deep-linking verse-share notifications to specific conversations (covered by Task #128)
- Adding more reaction languages (covered by Task #131)
- Client-side platform field registration (covered by Task #404)

## Steps
1. **Fix Android daily reminder exclusion** — Remove the `platform = 'ios'` filter from `getUsersEligibleForReminder` and `getUsersEligibleForStreakReminder` in `server/storage.ts` so Android device tokens are included. Confirm that `sendPushToUser` already routes by platform, so no other change is needed in the sender.

2. **Add error logging for friend-request and message notifications** — In the friend-request send (`routes.ts` around line 2552) and verse-share send (around line 2938), replace the bare `.catch(() => {})` with a `.catch((err) => console.error(...))` so failures appear in server logs and can be diagnosed.

3. **Fix registration race condition** — In `client/src/lib/pushNotifications.ts`, after a successful sign-in the app should re-attempt push token registration if no token is on record for this session. Hook into the post-login flow so `recheckPushRegistration` is called once the user is confirmed authenticated, not just on cold launch.

4. **Smoke-test all four notification paths** — Trace each path end-to-end (friend request, encouragement, verse share, daily reminder) in code to confirm the token lookup, payload construction, and APNs/FCM dispatch are all correct given the fixes above.

## Relevant files
- `server/storage.ts`
- `server/pushNotifications.ts`
- `server/routes.ts`
- `server/index.ts`
- `client/src/lib/pushNotifications.ts`
