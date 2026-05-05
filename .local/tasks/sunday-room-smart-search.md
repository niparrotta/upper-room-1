# Sunday Room Smart Predictive Search

## What & Why
The Sunday Room verse search bar currently only works when the user types a perfectly-formatted reference (e.g., "John 3:16"). It gives no guidance while typing, so users who type a partial book name like "jo" or "phi" get nothing. Replace it with a smart, predictive search that autocompletes Bible book names as the user types and then smoothly accepts the chapter and verse.

## Done looks like
- Typing any partial book name (e.g., "jo", "phil", "gen") shows a dropdown list of matching Bible books ranked by relevance (prefix matches first, then partial matches)
- Tapping/clicking a suggestion auto-fills the input with the full book name and a space so the user can immediately type the chapter (e.g., "Philippians ")
- After the book is filled, typing the chapter (and optionally ":verse") triggers the existing lookup automatically — no button tap required
- The suggestion dropdown closes once a full valid reference is detected and the lookup fires
- Recent references still appear when the input is empty and focused, as before
- The input border/glow still responds to a valid parsed reference (gold glow) or error (red tint) as before
- No suggestions appear for numbered-book prefixes that are ambiguous until the user types enough to narrow it down (e.g., "1" alone shows all books starting with "1", but "1co" autocompletes immediately to "1 Corinthians")

## Out of scope
- Switching to a different Bible translation
- Full-text keyword search (e.g., searching by topic or word)
- Backend changes — the existing `/api/sunday-room/lookup` endpoint is unchanged

## Steps
1. **Book suggestion engine** — Add a `suggestBooks(input)` function in `bibleReference.ts` that takes raw partial input and returns an ordered list of matching `BookCurriculum` entries: prefix matches first, then substring matches, limited to ~5 results.

2. **Predictive dropdown UI** — In `SundayRoom.tsx`, render a styled suggestion dropdown below the search input that appears while the user is typing a book name (before a chapter number is entered). Style it to match the dark immersive theme (semi-transparent dark background, gold accent on hover/selection, keyboard navigable).

3. **Autocomplete selection** — When the user taps a suggestion, set the input value to `"<BookName> "` (with trailing space), close the dropdown, and focus the input so the user can immediately type the chapter.

4. **Wire up trigger logic** — Ensure the existing debounced lookup and canonical reference preview continue to work after autocomplete selection. The dropdown should not appear once a chapter number has been typed.

## Relevant files
- `client/src/pages/SundayRoom.tsx`
- `client/src/lib/bibleReference.ts`
- `client/src/lib/bibleCurriculum.ts`
