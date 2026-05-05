# Fix Encourage Button in "View All" Friends Drawer

## What & Why
When a user opens the "View All" friends drawer (shown when they have more than 6 friends) and taps the Encourage button on any friend card, the encouragement flow is broken. The root cause is an interaction conflict between the `EncourageSheet` portal and the Drawer's stacking context/event handling. The outer card's `onClick={goToProfile}` navigation may also fire unexpectedly inside the drawer.

## Done looks like
- Tapping Encourage on any friend card inside the "View All" drawer opens the message picker without triggering navigation
- Selecting a message from the picker sends the encouragement successfully
- The EncourageSheet appears visually on top of the friends drawer (not hidden behind it)
- The "Encouraged" confirmation state shows correctly after sending
- The same FriendCard works identically whether shown in the main circle list or in the "View All" drawer

## Out of scope
- Changing the encourage feature on the main circle view (already working)
- Redesigning the friends drawer UI

## Steps
1. **Diagnose the stacking/z-index conflict** — Confirm whether the EncourageSheet portal (z-[9998]/z-[9999]) is appearing behind the Drawer overlay. If the Drawer creates a new CSS stacking context (via `transform`, `will-change`, or similar), adjust z-index values or the portal target so the EncourageSheet always renders above the Drawer.

2. **Fix event propagation in the drawer** — Ensure clicking the Encourage button inside the friends drawer calls `e.stopPropagation()` effectively and does not trigger the card's `goToProfile` navigation or the Drawer's drag/close handlers. Add `e.preventDefault()` where necessary.

3. **Verify encourage mutation works from the drawer** — Confirm the `/api/social/encourage` POST request fires correctly and the success/error toast and state reset (`encouraged`, `heartBurst`) behave the same as in the main circle view.

## Relevant files
- `client/src/pages/Leaderboard.tsx:352-470,1253-1276`
- `client/src/components/EncourageSheet.tsx`
