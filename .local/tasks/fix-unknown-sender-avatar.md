# Fix Unknown Sender Avatar Display

## What & Why
When a verse is received from a user who hasn't filled out their profile (no display name, no profile photo), the conversation list and thread header show a "?" inside the avatar circle and "A friend" as the name. The "?" looks broken and unintentional. Replacing it with a proper person/user icon makes the placeholder feel polished and deliberate.

## Done looks like
- The avatar for a profile-incomplete sender shows a person silhouette icon (from lucide-react) instead of a "?"
- The name still shows "A friend" (that part is fine)
- The fix applies in both places: the conversation list row and the thread header bar
- No other avatar or name display is changed

## Out of scope
- Changing the "A friend" fallback text
- Forcing users to fill out their profiles
- Any push notification changes

## Steps
1. In both the conversation list avatar fallback and the thread header avatar fallback, replace the `(conv.partnerName || '?').charAt(0).toUpperCase()` text with a `<UserRound>` (or `<User>`) icon from `lucide-react`, sized and colored to fit the existing circle.

## Relevant files
- `client/src/pages/Friends.tsx:1450-1456,1641-1647`
