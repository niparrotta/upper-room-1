# Fix nav hidden by read-along state

## What & Why
The mobile bottom navigation disappears site-wide whenever the "read-along" preference is set to `true` in localStorage. This preference persists across sessions and pages, so any user who ever enabled read-along in the Audio Bible loses their navigation on every page — including the Home screen — until they manually turn read-along off again in the Library. This is a critical regression: users see a beautiful "Today Complete" (or any Home screen state) with zero navigation and no way to move around the app.

## Done looks like
- The mobile bottom nav is always visible on all pages except when the user is actively in the Library with read-along mode open
- Navigating from the Library back to Home (or any other page) always restores the bottom nav, regardless of the read-along setting
- The read-along preference itself still persists and still activates correctly when the user is on the Library page
- No existing read-along functionality is broken

## Out of scope
- Changing the desktop sidebar behaviour
- Redesigning the read-along UX

## Tasks
1. **Scope the nav-hide to Library only** — Change the `MobileBottomNav` so it only returns `null` when `readAlongActive` is true AND the current route is `/library`. On all other routes the nav must always render regardless of the stored read-along preference.
2. **Reset read-along on Library unmount** — When the user navigates away from the Library page, call `setReadAlongActive(false)` so the full-screen immersive state is properly exited and the nav is guaranteed to reappear. The persisted preference can still be restored when the user returns to Library if that is the intended behaviour.

## Relevant files
- `client/src/components/Navigation.tsx:153-180`
- `client/src/pages/Library.tsx:184-311`
- `client/src/contexts/GlobalAudioContext.tsx:111-118`
