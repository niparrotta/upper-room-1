# Fix Community Badge and iOS Push Notifications

## What & Why
Two notification-related issues need fixing:

1. The red notification badge (unread count) never appears on the Community nav item in the sidebar or the mobile bottom bar — even when a user has unread encouragements, verse shares, or friend requests. This is because `Navigation.tsx` hardcodes `badge: null` for all nav items and never fetches unread counts.

2. iOS push notifications for social actions (encouragements, verse shares, friend requests) are not being delivered. The APNs sending pipeline exists but likely has a sandbox-vs-production endpoint mismatch, missing environment-variable guards, or silent failures that are swallowed before delivery.

## Done looks like
- A red badge with the unread count appears on the Community icon in the sidebar (desktop) and mobile bottom nav whenever the user has unread social notifications or unread verse messages.
- The badge clears when the user opens the Community page and reads the notifications.
- iOS push notifications are delivered reliably when another user sends an encouragement, verse, or friend request.
- Any APNs configuration issues are surfaced clearly in server logs rather than silently dropped.

## Out of scope
- Android FCM push notifications (separate system).
- Notification preferences UI changes.
- Push notifications for non-social actions (streak reminders, daily reading).

## Steps
1. **Wire unread count into Navigation.tsx** — In `Navigation.tsx`, fetch `/api/social/notifications` (for social unread count) and `/api/verse-messages/received` (for unread verse messages) using React Query. Compute the total unread count and pass it as the `badge` value for the Community nav link in both the desktop `navLinks` array and the mobile bottom nav. Use the same polling/invalidation logic already present in Leaderboard.tsx so the badge updates in real time via the existing RealtimeContext socket events.

2. **Audit and fix APNs sandbox/production configuration** — In `server/pushNotifications.ts`, audit the logic that selects the APNs endpoint (`sandbox` vs `production`). Ensure the `APNS_PRODUCTION` environment variable is checked correctly and that the production endpoint is used when the app is deployed. Add explicit server-startup logging that prints whether APNs is in sandbox or production mode, and whether all required secrets (`APNS_PRIVATE_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`) are present — failing loudly instead of silently skipping.

3. **Add push notification error logging for social actions** — In `server/routes.ts`, wrap the non-awaited `sendSocialNotification` calls for encouragement, verse share, friend request, and friend accept so that any APNs errors are logged with enough detail (user ID, action type, error reason) to diagnose delivery failures in production logs.

4. **Verify iOS token registration path** — In `client/src/lib/pushNotifications.ts`, confirm the device token is registered immediately on app launch (not just on first login) and that the `POST /api/push/register` call includes the platform field (`ios`) correctly. Add a console log on successful registration and on failure so token-registration issues are visible during debugging.

## Relevant files
- `client/src/components/Navigation.tsx`
- `client/src/pages/Leaderboard.tsx`
- `client/src/contexts/RealtimeContext.tsx`
- `server/pushNotifications.ts`
- `server/routes.ts`
- `client/src/lib/pushNotifications.ts`
