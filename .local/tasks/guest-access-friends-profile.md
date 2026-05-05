# Guest Access: Friends & Profile Pages

## What & Why
Allow unauthenticated visitors to access the Friends and Profile pages so they can see what the app experience looks like before signing up. Currently both pages immediately redirect to a sign-in prompt. Instead, pages should render with empty/placeholder data and subtly invite guests to sign in when they try to interact.

## Done looks like
- Visiting `/friends` without being signed in shows the full Friends page UI (header, empty friend list sections, search bar) rather than a sign-in wall
- Visiting `/profile` without being signed in shows the full Profile page UI (avatar placeholder, zero stats, empty tabs) rather than a sign-in wall
- Interactive actions that require an account (adding a friend, sending an encouragement, editing profile, etc.) either show a small sign-in prompt/toast or are visually disabled for guests — they do not silently fail
- A subtle "Sign in to connect" or "Sign in to track your journey" banner/button is visible within the page so guests know how to get started
- Signed-in users see no change in behaviour

## Out of scope
- Showing real data from other users to guests
- Changing other pages' auth behaviour
- Persisting any guest state

## Tasks
1. **Profile page — remove auth wall, show guest state** — Remove the early `!isAuthenticated` return block. Allow all queries to remain disabled when unauthenticated (they already use `enabled: isAuthenticated`). Render the page using the zero/null fallback values already in place (name placeholder, 0 stats, empty collections). Show a prominent but non-intrusive "Sign in to track your journey" CTA banner near the top. Disable or gate any interactive controls (edit profile, logout button, etc.) for guests.

2. **Friends page — remove auth wall, show guest state** — Remove the early `!isAuthenticated` return block. Queries already use `enabled: isAuthenticated` so they return no data for guests. Render the page with the empty friend list state. Show a "Sign in to connect with friends" CTA banner. For interactive actions (add friend, send encouragement, accept request), show a brief sign-in prompt instead of performing the action.

## Relevant files
- `client/src/pages/Profile.tsx:150-163`
- `client/src/pages/Friends.tsx:671-689`
- `client/src/lib/auth-utils.ts`
- `client/src/hooks/use-auth.ts`
