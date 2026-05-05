# Read-Along Default Off, Persist Preference

## What & Why
The Read Along toggle on Today's Reading (Home) and Audio Bible (Library) should default to off. Once a user manually turns it on, that preference should persist across both pages and across sessions — until they turn it off again.

## Done looks like
- Opening the app for the first time (or with no saved preference) shows Read Along as off on both Home and Library
- Turning Read Along on in either page saves the preference immediately
- Navigating between Home and Library keeps the toggle in whatever state the user last set it
- Turning it off on either page saves that too, and it stays off on next open

## Out of scope
- Server-side persistence of this preference
- Any changes to how Read Along functions when it is on

## Tasks
1. **Audit Home auto-enable** — Find and remove any code in Home.tsx that automatically enables or triggers read-along mode without user input. The read-along state on Home should only activate if the user's saved preference is `true`.
2. **Unify localStorage key** — Ensure both Home.tsx and Library.tsx read and write the same `readAlong` localStorage key with a default of `false` (not `true`). If no value is stored, treat it as off.
3. **Sync via context** — Wire the `readAlongActive` state in `GlobalAudioContext` to also initialize from and write to the `readAlong` localStorage key, so both pages stay in sync without needing separate local state.

## Relevant files
- `client/src/pages/Home.tsx`
- `client/src/pages/Library.tsx`
- `client/src/contexts/GlobalAudioContext.tsx`
- `client/src/components/GlobalMiniPlayer.tsx`
