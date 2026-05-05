# Daily Reminder Push Notifications

## What & Why
Users want to receive a push notification reminder on their phone each day at a time they choose, prompting them to listen to the Word. The database already stores `scriptureReminderEnabled` and `scriptureReminderTime` per user, and the iOS APNs push pipeline is fully wired. What's missing is a time-picker UI in Settings and a backend scheduler that fires the notifications.

## Done looks like
- In the Settings page, the "Daily reminder to listen to scripture" toggle is accompanied by a time picker (when enabled) showing the current reminder time and allowing the user to change it.
- The chosen time is saved to the user's account and persists across sessions.
- Every minute (or on the hour boundary), the server checks which users have a reminder time matching the current UTC time and sends each an APNs push notification: "Time in the Word 📖 — Your daily reading is waiting for you."
- Notifications only send if: (a) `notificationsEnabled` is true, (b) `scriptureReminderEnabled` is true, and (c) the user has at least one registered device token.
- Users who have already completed today's reading still receive the reminder (it's a gentle daily prompt, not conditional).

## Out of scope
- Android / web push notifications (app is iOS only via Capacitor/APNs).
- Multiple reminders per day.
- Per-day-of-week customization.

## Tasks
1. **Settings time picker UI** — Add a native `<input type="time">` (or equivalent) beneath the scripture reminder toggle in Settings. Show it only when `scriptureReminderEnabled` is true. Wire it to read and save `scriptureReminderTime` via the existing user settings API.

2. **Backend reminder scheduler** — Add a `node-cron` (or `setInterval`-based) job in `server/index.ts` that runs every minute, queries for users whose `scriptureReminderTime` (stored as HH:MM) matches the current UTC time, and calls `sendPushToUser` for each with an encouraging reminder message. Ensure it respects `notificationsEnabled` and `scriptureReminderEnabled` flags, and add a storage method to efficiently fetch eligible users.

## Relevant files
- `client/src/pages/Settings.tsx`
- `shared/schema.ts`
- `server/pushNotifications.ts`
- `server/storage.ts`
- `server/routes.ts`
- `server/index.ts`
- `client/src/lib/pushNotifications.ts`
