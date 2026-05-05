# Restore Sunday Room Read-Along & Search

## What & Why
The Sunday Room's read-along and verse search feature needs to be restored/surfaced so users can follow along during a live service — searching a book or reference, tapping to a chapter, reading the verses, and holding to save. This was previously functional but the user reports it is no longer accessible.

## Done looks like
- In the Sunday Room, the search input allows users to type a book name, full reference (e.g. "John 3:16"), or keyword/topic
- After selecting a book, a chapter grid appears so users can tap a chapter without typing
- Selecting a chapter opens the read-along panel showing the full chapter's verses
- Users can hold any verse to save it to their Inner Room
- Keyword/topic search returns matching verse results the user can tap into
- The feature is reachable from the Sunday Room page without needing to navigate elsewhere

## Out of scope
- Translation picker changes (covered by existing separate tasks)
- Persisting selected translation across sessions (covered separately)
- Any changes to the Gatherings new entry flow

## Steps
1. **Audit current Sunday Room state** — Review the current SundayRoom.tsx to identify whether the `book-grid`, `chapter-grid`, `read-along`, and `keyword-results` steps are reachable from the UI. Check if any recent merge removed or hid the entry point to this flow.
2. **Restore or re-wire the search and step flow** — Ensure the search input is visible and functional on the Sunday Room page, and that each `SRStep` transition (book-grid → chapter-grid → read-along / keyword-results) works correctly end-to-end.
3. **Verify hold-to-save** — Confirm the hold-to-save interaction on verses in the read-along panel is functional and saves to the user's Inner Room.

## Relevant files
- `client/src/pages/SundayRoom.tsx`
- `client/src/lib/bibleReference.ts`
