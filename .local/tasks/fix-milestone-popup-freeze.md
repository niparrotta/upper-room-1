# Fix Milestone Popup Freeze

  ## What & Why
  Milestone popups can trap users with no way to exit. Root cause is a combination of three bugs in the shared `MilestoneOverlay` component:

  1. **ShareCard z-index below milestone overlay** — ShareCard uses a Radix `Dialog` at z-50, while the milestone overlay sits at z-[200]. Tapping Share opens the ShareCard invisibly behind the overlay. The user sees no change and may think the UI is frozen.

  2. **`showShare` state not reset on milestone change** — `showShare` is local state inside MilestoneOverlay. If a user taps Share on milestone A and then dismisses milestone A (via backdrop or "tap to continue"), `showShare` remains `true`. When the next milestone B enters the queue, `shareData` becomes truthy again and ShareCard re-renders with `open={true}`, automatically opening a Share dialog the user never asked for. This compounds the confusion and blocks interaction.

  3. **No explicit close button** — The only exits are (a) tapping the dark border around the card and (b) the low-opacity "tap to continue" text. On smaller devices "tap to continue" can be pushed below the visible area, and the card content's `stopPropagation` means tapping the card itself does nothing.

  All three bugs live in `MilestoneOverlay.tsx` only. The Context and Detector are correct.

  ## Done looks like
  - Every milestone popup has a visible X close button in the top-right corner that always works
  - Tapping Share opens the ShareCard visibly in front of the milestone (not behind it)
  - Dismissing a milestone while the Share sheet is open does NOT cause the ShareCard to auto-open on the next milestone
  - "tap to continue" and the backdrop continue to work as secondary dismissal paths
  - All milestone kinds (days, time, books, bible_complete, completions, encouragement, invite) benefit from the fix automatically because they all render through the same MilestoneOverlay component

  ## Out of scope
  - Changes to MilestoneContext (trigger logic, queuing, deduplication) — those are correct
  - Changes to MilestoneDetector — polling and threshold detection are correct
  - Visual redesign of the milestone card

  ## Tasks
  1. **Add explicit X close button** — Add a close button anchored to the top-right of the overlay (outside the stopPropagation card) so users always have a clear, tappable escape hatch regardless of card height or device size.

  2. **Fix ShareCard z-index** — Raise ShareCard above the milestone overlay by passing a className or wrapping it so the Radix Dialog portal renders above z-[200]. No new portal needed — a `DialogContent` classname override to z-[300] is sufficient.

  3. **Reset showShare on milestone change** — Add a `useEffect` that fires whenever `currentMilestone` changes and calls `setShowShare(false)`. This prevents the auto-open bug where a previously open Share state persists into the next milestone.

  ## Relevant files
  - `client/src/components/MilestoneOverlay.tsx`
  - `client/src/components/ui/dialog.tsx`
  