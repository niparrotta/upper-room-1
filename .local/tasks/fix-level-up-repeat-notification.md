# Fix repeated level-up notification on sign-in

## What & Why
Every time the user signs in they see a "new level" popup, even though they haven't actually advanced. The bug is in the bootstrap logic inside `LevelUpContext`: when localStorage has no prior record, `TITLE_ORDER.indexOf('')` returns -1, so ANY valid level is treated as a promotion. The fix is to silently record the current level on bootstrap when no history exists, rather than showing the popup.

## Done looks like
- Signing in does not trigger the level-up popup unless the user genuinely advanced to a higher level during that session.
- A real level promotion (e.g., Seeker → Listener) still shows the popup correctly after the threshold is crossed.

## Out of scope
- Syncing the seen-level to the server (localStorage only).
- Changes to any other milestone or notification UI.

## Tasks
1. **Fix bootstrap guard in LevelUpContext** — In the bootstrap branch (`bootstrappedRef.current === false`), only show the popup if `prevIdx !== -1` AND `curIdx > prevIdx`. When `prevIdx === -1` (no history), always silently record the current level and return without showing the popup.

## Relevant files
- `client/src/contexts/LevelUpContext.tsx`
