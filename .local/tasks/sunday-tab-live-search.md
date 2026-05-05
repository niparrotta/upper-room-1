# Sunday Tab Live Verse Search

## What & Why
The Sunday Room's verse lookup currently requires the user to press Enter or tap Search before anything happens. When a pastor calls out "Revelation 22:7", the user should be able to start typing and see the verse populate immediately — the same way the Audio Bible search works in the Library tab.

## Done looks like
- Typing a reference like "Rev 22:7" into the Sunday Room search bar begins populating the result as the user types, without needing to press Enter or Search
- Common abbreviations (Rev, Jn, Mt, Ps, etc.) are understood and resolved instantly, matching the alias map used in the Audio Bible search
- A short debounce (similar to the Library's ~450ms) prevents excessive API calls while the user is still typing
- The existing save/long-press note behavior on matched verses is preserved
- The Search button still works as before as a fallback (pressing Enter still triggers lookup)

## Out of scope
- Full-text keyword search (only reference-style lookups like "John 3:16")
- Any changes to the Audio Bible / Library search
- Redesigning the Sunday Room layout

## Steps
1. **Add debounce state** — Introduce a debounced version of the search input value in `LiveSessionView`, mirroring the pattern from `Library.tsx`.
2. **Wire up reactive lookup** — Replace (or supplement) the manual submit handler with a `useEffect` or `useQuery` that fires the `/api/sunday-room/lookup` call automatically whenever the debounced value changes and looks like a valid reference.
3. **Import alias and parse logic** — Pull in the `parseReference` helper and `BOOK_ALIASES` map from `Library.tsx` (or a shared utility) so abbreviations are resolved client-side before the API call, giving instant feedback.
4. **Loading state** — Show a subtle loading indicator while the debounced query is in-flight, consistent with the Library's spinner treatment.

## Relevant files
- `client/src/pages/SundayRoom.tsx`
- `client/src/pages/Library.tsx`
