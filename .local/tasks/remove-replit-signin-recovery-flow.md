# Remove Replit Sign-In + Recovery Link

## What & Why
Remove the "Sign in with Replit" button from the login screen so email/password is the only sign-in method. For users who never set a password, add a "Can't sign in?" recovery flow that sends them a one-time link — clicking it authenticates them via Replit one last time and immediately prompts them to create a password, after which they're fully migrated to email/password.

## Done looks like
- The login screen shows only the email/password form — no Replit button
- A "Can't sign in?" link is visible on the login screen
- User enters their email and receives a recovery email with a one-time link
- Clicking the link runs through Replit OIDC auth, then lands on a "Set your password" screen
- After setting a password, the user is logged in and can sign in with email/password from that point forward
- The Replit OIDC route remains functional only for this recovery path (not exposed as a general sign-in button)

## Out of scope
- Sending bulk emails to all 39 affected users proactively (they get the link when they ask for it)
- Removing the Replit OIDC server-side code entirely (keep it for the recovery route)
- Any changes to admin accounts

## Tasks
1. **Remove Replit sign-in button** — Hide or remove the "Sign in with Replit" button from the login/landing screen. Keep the underlying OIDC route intact on the server.

2. **Add "Can't sign in?" recovery entry point** — Add a link on the login screen that opens a simple form where the user enters their email to request a recovery link.

3. **Recovery link generation** — When a user submits their email, generate a short-lived signed token (e.g. JWT or random token stored in DB), and send them an email containing a link like `/recover?token=...`.

4. **One-time Replit auth redirect** — The `/recover` route validates the token, then redirects the user through the Replit OIDC flow. After Replit confirms their identity, redirect them to a "Set your password" screen instead of the normal post-login destination.

5. **Set password screen** — A simple form asking for a new password (with confirmation). On submit, save the password hash and mark the recovery token as used. Log the user in and send them to the home screen.

## Relevant files
- `server/replit_integrations/auth/replitAuth.ts`
- `server/replit_integrations/auth/storage.ts`
- `shared/models/auth.ts`
- `shared/schema.ts`
- `client/src/hooks/use-auth.ts`
