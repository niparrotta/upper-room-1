# Smart Scripture Search for Gatherings

## What & Why
When a user starts a gathering (at church, Bible study, etc.), their primary need is to quickly save the scripture the pastor is teaching on. The current search overlay is basic, broken, and visually cut off at the top. It needs to be replaced with the same smart book → chapter → verse flow that already exists in the Audio Bible (Sunday Room), so users can keep up with the pastor in real time without friction.

## Done looks like
- Opening the scripture search in a gathering shows a full-screen, properly centered overlay (not cut off at the top)
- A smart search bar auto-populates book suggestions as the user types, using alias-aware matching (e.g. "gen" → Genesis, "ro" → Romans, "1 cor" → 1 Corinthians) just like the Audio Bible search
- Typing a full reference like "Romans 12:2" immediately shows a gold "Jump to" pill that the user can tap to go straight to that verse — no extra steps
- After selecting a book, a chapter grid appears; after selecting a chapter, the verses for that chapter are listed
- Tapping a verse saves it to the current gathering instantly
- Old Testament / New Testament toggle is visible when no text is typed, so users can browse if they don't know the exact reference
- Keyword search is still available as a fallback when the typed text doesn't match any book
- The flow is fast: hearing "Romans 12:2" → type "Romans 12:2" → tap gold pill → tap verse → saved. No unnecessary screens.

## Out of scope
- Changing the gathering details panel (church name, pastor name, notes, date)
- Changing how verses are displayed after being saved to a gathering
- Changing the Sunday Room / Audio Bible search bar

## Steps
1. **Reuse the smart search utilities** — The existing `suggestBooks`, `parseReference`, `toCanonicalBook`, and `ALL_SR_BOOKS` from `bibleReference.ts` and `SundayRoom.tsx` are already battle-tested. Import and reuse them in the gathering's scripture overlay rather than duplicating logic.

2. **Replace `ScriptureSearchOverlay` with a multi-step picker** — Replace the single search-and-results overlay with a three-step flow mirroring `SRBookGrid` and `SRChapterGrid` from SundayRoom: (a) Book grid with smart search bar, (b) Chapter grid after a book is selected, (c) Verse list for the selected chapter. The direct-jump pill should skip straight to step (c) when a full reference is typed.

3. **Fix the layout and positioning** — The overlay must be `fixed inset-0` with proper safe-area top padding so it is never cut off on any device. The content area should be centered with a max-width container and the search bar must be the first visible element, prominently placed.

4. **Instant save on verse tap** — When the user taps a verse in the list, save it to the gathering immediately (with a brief loading state), then show a checkmark and let the user keep browsing. Remove the intermediate action sheet step for the primary "add to gathering" action. Keep the secondary options (note, share, Inner Room) accessible via a long-press or secondary button so the default tap is always fast.

## Relevant files
- `client/src/pages/Gatherings.tsx:847-1175`
- `client/src/pages/SundayRoom.tsx:539-768`
- `client/src/lib/bibleReference.ts`
- `client/src/lib/bookUtils.ts`
