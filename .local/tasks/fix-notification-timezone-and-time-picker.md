# Fix Notification Timezone and Time Picker

## What & Why
Two related bugs in the daily reminder notification system:

1. **Wrong delivery time**: The daily reminder scheduler compares stored `scripture_reminder_time` directly against UTC time. A user in Colombia (UTC-5) who sets 5:05 PM receives the notification at 12:05 PM local time because UTC 17:05 = Colombia 12:05. The streak reminder already handles this correctly using `now() AT TIME ZONE user_timezone` in PostgreSQL — the daily reminder needs the same treatment.

2. **Can't change the reminder time on mobile**: The settings page uses a native `<input type="time">` which is unreliable in many mobile browsers and in-app WebViews. Users report tapping it and nothing happening, or changes not sticking. Replace it with a simple, reliable hour/minute dropdown pair.

## Done looks like
- A user who sets their reminder to 5:05 PM in Colombia receives it at 5:05 PM Colombia time, not 12:05 PM
- The time picker in notification settings works reliably on mobile (Android and iOS WebView)
- The label no longer says "UTC time" — it reflects the user's local time
- Users without a stored timezone continue to receive notifications as before (graceful fallback)

## Out of scope
- Changing the streak reminder (already timezone-correct)
- Migrating existing stored reminder times (users may need to re-save, which is acceptable)

## Steps
1. **Fix the server-side query** — Update `getUsersEligibleForReminder` in `server/storage.ts` to join `pg_timezone_names` and compare `to_char(now() AT TIME ZONE tz.name, 'HH24:MI')` against `scripture_reminder_time`, matching the pattern already used by `getUsersEligibleForStreakReminder`. Users without a valid stored timezone should be excluded (or fall back to UTC comparison) rather than causing query errors.

2. **Update the scheduler call** — In `server/index.ts`, update `startDailyReminderScheduler` so it no longer passes a UTC time string to the query (the timezone-aware DB query no longer needs it). Adjust logging to reflect local-time delivery.

3. **Replace the time input in Settings** — In `client/src/pages/Settings.tsx`, replace the `<input type="time">` with two `<Select>` dropdowns (hour and minute, 5-minute increments) from shadcn. Keep the underlying state as an `HH:MM` string so no backend changes are needed. Update the label description from "UTC time for your daily reminder" to something like "Your local time".

## Relevant files
- `server/storage.ts:2611-2626`
- `server/storage.ts:2628-2680`
- `server/index.ts:160-180`
- `client/src/pages/Settings.tsx:42-64,106,156-203,437-451`
