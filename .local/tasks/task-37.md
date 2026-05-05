---
title: Remove Institutions button from navigation
---
# Remove Institutions Nav Button

## What & Why
The Institutions link appears in the desktop sidebar (via the `navLinks` array in
`Navigation.tsx`) but was never added to the mobile bottom nav. The user wants the
button removed from navigation entirely for now, while keeping the underlying pages
and routes intact so they can be reinstated later.

## Done looks like
- No Institutions link in the desktop sidebar
- Mobile bottom nav unchanged (it was never there)
- /institutions and /institution/:slug routes still exist and work if accessed directly
- Building2 icon import can be removed from Navigation.tsx if no longer used

## Change
- `client/src/components/Navigation.tsx`: remove the
  `{ href: "/institutions", ... Building2 ... }` entry from the `navLinks` array
- Remove `Building2` from the lucide-react import in the same file if unused
- Remove the `'/institutions'` active-match special-case in the `isActive` expression