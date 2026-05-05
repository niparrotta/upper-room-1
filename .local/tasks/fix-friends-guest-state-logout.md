# Fix Friends tab guest state after logout

## What & Why
After signing out, the Friends tab still renders personal friend data (friend list, pending requests, notifications, messages) from the previous session's cache. Guests should only see a polished preview/exploration state — never real personal data from a prior sign-in.

## Done looks like
- Signing out and visiting the Friends tab shows only the guest exploration view: a "Connect with friends on your walk" header, descriptive copy, and preview sections for Find Friends / Encourage One Another / Walk Together — no real friends, no requests, no notifications, no messages
- Refreshing the page while signed out still shows only the guest view (no stale hydration)
- Signing back in loads real friend data correctly
- Interactive actions (search, add friend, send encouragement, respond to invite) prompt sign-in rather than silently failing or showing toasts
- Signing out clears all social/friend-related React Query cache entries and any related sessionStorage keys before the redirect happens

## Out of scope
- Profile page guest state (separate concern)
- Other pages' auth behaviour
- Redesigning the authenticated Friends tab

## Tasks
1. **Replace authenticated UI with full guest view** — In `Friends.tsx`, when `!isAuthenticated`, render a polished guest exploration state in place of the entire tabs/friend-list section. Include an inviting headline ("Connect with friends on your walk"), supporting copy, and placeholder preview cards for Find Friends, Encourage One Another, and Walk Together. No real data should be read or displayed. The existing guest CTA banner can be absorbed into this layout.

2. **Clear friend/social cache on logout** — In `use-auth.ts`, before calling `window.location.href = "/api/logout"`, explicitly remove all social and friend-related React Query cache keys (`/api/social/friends`, `/api/social/friends/pending`, `/api/social/notifications`, `/api/verse-messages/received`, and related keys). Also clear any `sessionStorage` entries tied to friend data (e.g. `pendingShareFriend`).

3. **Audit all data reads in Friends.tsx for auth guards** — Ensure every variable that derives from friend queries (`friends`, `pending`, `notifData`, `conversations`, etc.) is never passed to any JSX when `!isAuthenticated`. Verify the guest rendering path is the exclusive branch — not an additional overlay on top of real data.

## Relevant files
- `client/src/pages/Friends.tsx`
- `client/src/hooks/use-auth.ts`
- `client/src/lib/queryClient.ts`
