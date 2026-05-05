# Set Default Reminder Time to 7:33 PM

## What & Why
Change the default daily reminder notification time from 6:33 AM to 7:33 PM (19:33) in users' local time zones. Any user who hasn't manually chosen their own reminder time should automatically get 7:33 PM instead.

## Done looks like
- New users who sign up get a reminder set to 7:33 PM by default
- Existing users who were still on the old default (6:33 AM) have their reminder automatically updated to 7:33 PM
- Users who previously customized their reminder to a different time are not affected
- The Settings screen reflects 7:33 PM as the pre-filled time for anyone who hasn't changed it

## Out of scope
- Changing how reminders are delivered or the scheduler logic
- Modifying streak-protection reminder timing (currently 6:33 PM)
- Notification copy or content changes

## Steps
1. **Update schema default** — Change `scripture_reminder_time` default value in the database schema from `"06:33"` to `"19:33"`.
2. **Migrate existing users** — Add a one-time startup migration that updates all `user_settings` rows where `scripture_reminder_time = '06:33'` to `'19:33'`. This safely targets only users still on the old system default without touching anyone who intentionally set a custom time.
3. **Update any client-side fallbacks** — Find and update any hardcoded `"06:33"` default strings in the client notification utilities so the web/PWA scheduler also uses the new default time.

## Relevant files
- `shared/schema.ts:140-149`
- `client/src/lib/notifications.ts`
- `client/src/lib/pushNotifications.ts`
- `server/index.ts`
