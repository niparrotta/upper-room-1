---
title: iOS native email/password sign-in
---
# iOS Native Email/Password Sign-In

## What & Why

The Replit OAuth flow requires opening a browser window to complete login. Apple's WebView rules make this unreliable on iOS — we have spent six hours proving this. The fix is to add a simple email and password login that works entirely inside the native app with no browser redirects.

Existing users keep all their data. Their email is already in the database from when they signed in via Replit. We match on that email, so their user ID and everything attached to it (streak, chapters, journey score, friends, settings) is preserved.

The web version of the app is untouched. Replit OAuth still works for web users.

## Done looks like

- On the iOS native app, tapping Sign In shows an email and password form (no browser opens)
- Existing users: they set a password once in Settings on the web version, then use email + that password on iOS going forward
- New users on iOS: enter email + password to create a fresh account
- After signing in on iOS, the user sees their profile, streak, and all their data
- Wrong password shows a clear error message
- The web app sign-in via Replit is completely unchanged
- No existing user loses any data

## Out of scope

- Password reset via email (no email service is currently set up)
- Sign in with Apple / Face ID (future)
- Migrating the web auth away from Replit

## Tasks

1. **Database: add passwordHash column** — Add a nullable `passwordHash` varchar column to the users table and run db:push to apply it. Existing rows get NULL (no password set yet), which is safe.

2. **Backend: email/password endpoints** — Add three endpoints: `POST /api/auth/email/login` (email + password, returns session), `POST /api/auth/email/register` (email + password, creates new account with UUID user ID), and `POST /api/auth/email/set-password` (requires an active web session, sets the password for the current logged-in user). Hash passwords with bcrypt. On login, if email exists in users table but passwordHash is null, return a specific error code so the app can tell the user to set their password on the web first.

3. **Web settings: Set App Password** — Add a "Mobile App Password" card to the Settings page (web only, hidden on native). Shows a form with "New password" and "Confirm password" fields. Calls `POST /api/auth/email/set-password`. On success shows a confirmation. This is the one-time step existing users need before logging in on iOS.

4. **iOS native sign-in screen** — When `Capacitor.isNativePlatform()` is true, replace the "Sign in with Replit" button with an email/password form. Include fields for email and password, a Submit button, and a "Create Account" toggle for new users. Show appropriate error messages (wrong password, email not found, "visit the website to set your password first"). On success, call `queryClient.invalidateQueries` on `/api/auth/user` so the app reflects the signed-in state immediately.

## Relevant files

- `shared/models/auth.ts`
- `server/replit_integrations/auth/replitAuth.ts`
- `server/replit_integrations/auth/routes.ts`
- `server/replit_integrations/auth/storage.ts`
- `client/src/pages/Settings.tsx`
- `client/src/components/auth/LoginButton.tsx`
- `client/src/main.tsx`