---
title: Today's Reading read-along parity with Audio Bible
---
# Today's Reading Read-Along Parity

## What & Why
The Today's Reading page has an older read-along implementation (`FollowAlongText` in `Home.tsx`) that diverged from the Audio Bible (`Library.tsx`) after the Audio Bible received a full auto-center and user-scroll redesign. The behavior should be identical across both places. Users who are used to the Audio Bible read-along will find the Today's Reading version inferior and confusing.

## Done looks like
- Active verse scrolls to the center of the text container (not just "nearest" edge)
- If the user manually scrolls within the text, auto-follow pauses and two floating buttons appear: a gold "locate" icon (snaps back to live verse and re-enables auto-follow) and a grey "top" icon (scrolls to top of text)
- Auto-follow re-enables automatically when the chapter changes
- No jitter or self-interference between the user's manual scroll and the auto-scroll (programmatic scroll guard in place)
- Hold-to-save verse behavior unchanged
- The toggle and overall look/feel of the text panel remain the same

## Out of scope
- Any changes to the Audio Bible Library page (already correct)
- Backend, schema, or API changes
- Any other Home.tsx feature outside the `FollowAlongText` component

## Tasks
1. **Add autoFollow state and programmatic scroll guard** — Add `autoFollow` boolean state (default true), `isProgrammaticScrollRef`, `programmaticScrollTimerRef`, and `firstVerseRef` to `FollowAlongText`. Implement `programmaticScrollTo()` helper that sets the guard, calls `scrollIntoView({ block: 'center' })`, and clears the guard after 700ms.

2. **Update scroll behavior** — Replace the existing `scrollIntoView({ block: 'nearest' })` call with `programmaticScrollTo(..., { block: 'center' })` gated behind `autoFollow`. Add a scroll listener on the container div (`containerRef.current`) that sets `autoFollow` to false when a non-programmatic scroll is detected. Add a `useEffect` on `[bookName, chapter]` that resets `autoFollow` to true.

3. **Add floating navigation buttons** — When `!autoFollow`, show two small round buttons positioned at the bottom-right corner of the text container (using a relative wrapper and absolute positioning). The gold LocateFixed button re-enables autoFollow and snaps to the active verse. The muted ChevronsUp button scrolls the container back to the top. Same visual style as Library: `w-9 h-9 rounded-full backdrop-blur-md`, gold border and icon for locate, muted border and icon for top.

## Relevant files
- `client/src/pages/Home.tsx:57-194`
- `client/src/pages/Library.tsx:175-400,1068-1135`