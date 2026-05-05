# Fix Past Gathering Edit Sheet Scroll & Delete

## What & Why
When a user taps a past gathering to view or edit it, the detail sheet opens scrolled to the bottom instead of the top, making the title and Edit button invisible. The delete button is also buried at the bottom of a long form, requiring the user to scroll all the way down to find it.

## Done looks like
- Opening any past gathering detail sheet always starts scrolled to the top
- The delete button is visible without scrolling — placed in the header row alongside the Edit button
- Delete still requires a confirmation tap before anything is removed
- Behaviour is consistent in both read-only and edit modes

## Out of scope
- Redesigning the overall sheet layout
- The active-gathering DetailsPanel (covered by task #346)

## Steps
1. **Scroll to top on mount** — Add a `useEffect` with empty deps (`[]`) to `GatheringDetailSheet` that resets `scrollRef.current.scrollTop = 0` when the sheet first opens, so it always starts at the top regardless of previous scroll position.
2. **Move delete button to the header** — Add a small trash icon button in the header row (next to the existing Edit button) visible in read-only mode. In edit mode, keep or remove the bottom delete section — the header button is enough. The confirmation flow (two-tap to confirm) stays the same.

## Relevant files
- `client/src/pages/Gatherings.tsx:208-624`
