# Streak-at-risk evening reminder

## What & Why
Send a push notification at 6:33 PM (local time) to users who have an active streak but haven't completed today's reading yet. This helps users protect a streak they've built up before it resets at midnight.

## Done looks like
- Users with an active streak receive a push around 6:33 PM their local time if they haven't listened today
- Users who already completed today's reading do NOT receive the notification
- Users with no active streak (0-day streak) do NOT receive the notification
- Notification copy references the user's current streak count (e.g. "Don't break your 7-day streak!")
- Notification taps open the app directly to the home/reading screen

## Out of scope
- Letting users configure the time of this reminder
- An opt-out toggle (can be added later)
- Android support (same limitation as daily reminder — iOS/APNs only for now)

## Steps
1. **Store user timezone** — Add an IANA `timezone` column to the `userSettings` table (e.g. `"America/New_York"`). Auto-detect it on the client via `Intl.DateTimeFormat().resolvedOptions().timeZone` and send it silently alongside every settings save and on initial app load/login so it stays current. Run a migration.

2. **Add storage query** — Add `getUsersEligibleForStreakReminder(utcHHMM: string)` to the storage interface and implementation. It should return user IDs where: notifications are enabled, the user has an active streak > 0, the user has NOT completed today's reading (lastJourneyDayCompletedAt is not today in their stored timezone), the user has a registered device token, and their local time (derived from their stored IANA timezone) currently maps to 18:33.

3. **Add scheduler** — In `server/index.ts`, add a `startStreakReminderScheduler` function (mirroring the existing daily reminder pattern). Each minute it calls the new storage query and fires push notifications. The notification title and body should mention the user's streak count — query each user's journey to get the count, then pass it into the push payload.

4. **Localize the notification body** — The push body should reflect the user's app language (from `userSettings.language`). Add translated strings for the streak-at-risk message in all supported languages (same set as the existing social/daily notifications).

## Relevant files
- `server/index.ts:118-161`
- `server/storage.ts:2528-2543`
- `server/pushNotifications.ts`
- `shared/schema.ts:139-158`
- `client/src/pages/Settings.tsx`
