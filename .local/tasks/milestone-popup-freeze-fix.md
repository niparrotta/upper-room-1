# Fix Milestone Popup Freeze Globally

## What & Why
Users can get trapped inside a milestone popup with no way to exit. The confirmed root causes are:

1. **No Escape key handler** — the overlay has no keyboard listener, so pressing Escape does nothing.
2. **No explicit close button** — dismissal depends entirely on clicking the dark backdrop or the small "tap to continue" text. If either is obstructed or missed, the user is stuck.
3. **ShareCard unmount race condition** — `shareData` is derived from `currentMilestone`. The ShareCard is conditionally rendered as `{shareData && <ShareCard open={showShare}>}`. If the milestone dismisses (e.g., via another code path) while the ShareCard is open, `shareData` becomes null, the ShareCard component unmounts mid-open, and the Radix UI Dialog portal leaves its backdrop div in the DOM as an invisible blocking overlay. This is the most likely cause of the "33 encouragements" freeze.
4. **Exit animation intercepts clicks** — during the 0.8s `AnimatePresence` fade-out, the overlay `motion.div` is still in the DOM and catches pointer events. If something prevents the queue from draining, clicks are silently absorbed.
5. **Inner card blocks backdrop clicks via stopPropagation** — the content card stops all click propagation, meaning the only dismiss triggers are the backdrop (outside the card) and the small "tap to continue" text inside the card. If a user only taps within the card area and misses that text, nothing happens.

The fix must be applied at the shared `MilestoneOverlay` component level so every milestone type (consistency, time, encouragement, invite, Bible completion, books) benefits automatically.

## Done looks like
- Every milestone popup has a clearly visible X/close button in the top-right corner that is always clickable, not subject to animation delay, and not affected by stopPropagation.
- Pressing Escape on any milestone popup dismisses it immediately.
- The ShareCard is rendered in a way that prevents its Radix backdrop from orphaning in the DOM (controlled by fixing the conditional rendering and resetting `showShare` when the milestone dismisses).
- During the exit animation, the overlay sets `pointer-events: none` so clicks are never silently absorbed.
- `dismissCurrent` also resets `showShare` to false to keep the two states in sync.
- All milestone kinds (bible_complete, completions, books, days, time, encouragement, invite) use this same fixed overlay — no per-milestone patches.

## Out of scope
- Changes to the milestone detection logic or thresholds in `MilestoneContext.tsx`.
- UI/visual redesign of the milestone popup.
- Changes to the ShareCard's internal UI.
- Any other milestone feature work.

## Tasks
1. **Fix ShareCard conditional rendering** — Always render `<ShareCard>` when `shareData` has ever existed in this popup session (or keep it mounted), controlled only via the `open` prop, not by unmounting the component. Reset `showShare` to false inside `dismissCurrent` or via a `useEffect` that watches `currentMilestone`.

2. **Add always-visible close button** — Add an X icon button fixed to the top-right of the overlay (outside the `e.stopPropagation()` content card, directly on the overlay layer) with no animation delay (`initial={{ opacity: 1 }}`). Clicking it calls `dismissCurrent`.

3. **Add Escape key listener** — Add a `useEffect` in `MilestoneOverlay` that binds a `keydown` listener for `"Escape"` while `currentMilestone` is non-null, calling `dismissCurrent`.

4. **Disable pointer events during exit animation** — Add `style={{ pointerEvents: currentMilestone ? 'auto' : 'none' }}` to the overlay `motion.div` so that once dismissed (while AnimatePresence is still animating out), it no longer blocks interaction.

5. **Test across all milestone types** — After changes are applied, trigger test milestones and verify: close button appears and works, Escape dismisses, backdrop click dismisses, Share flow does not orphan an overlay after close, and no milestone type can trap the user.

## Relevant files
- `client/src/components/MilestoneOverlay.tsx`
- `client/src/contexts/MilestoneContext.tsx`
- `client/src/components/ShareCard.tsx`
