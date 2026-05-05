# Sunday Room: Audio-Bible-Style Search & Read-Along View

## What & Why
Replace the Sunday Room's current freeform text search with the same multi-step search experience used in the audio Bible (Library tab): book grid → chapter selection → verse display in a read-along-style layout. This gives users a familiar, tap-driven flow instead of requiring them to type out a full reference.

## Done looks like
- The Sunday Room search bar shows a **book grid** (matching the audio Bible's testament toggle + book list) when the user opens search, rather than a blank input
- Typing autocompletes/filters the book list by name or alias (same alias logic as `bibleReference.ts`)
- After selecting a book, a **chapter grid** appears for the user to tap a chapter number
- Selecting a book+chapter (and optionally a verse) navigates to a **full read-along-style view** showing the passage text with the selected verse highlighted — similar to `FullScreenReadAlongOverlay` but without audio sync (static highlight)
- Full-text keyword/topic search (typing a phrase instead of a reference) still works and surfaces matching verses
- Translation selection (KJV, NIV, ESV, etc.) is available in this view, consistent with task #183's intent
- The "Recent" references list is preserved and tapping a recent item goes straight to the read-along view
- Saving/bookmarking a verse from the read-along view still works as before

## Out of scope
- Audio playback inside Sunday Room
- Changing how verses are saved to the session (existing save flow is unchanged)
- Any changes to the audio Bible (Library tab) itself

## Steps
1. **Refactor the Sunday Room search entry point** — Replace the plain text input with a search entry that defaults to showing a book grid (testament toggle + scrollable book list), mirroring the Library page's book-selection UI. Typing filters the grid in real time.
2. **Add chapter grid step** — After a book is tapped, show a grid of chapter numbers the user can tap (same visual pattern as the Library's `BookView`). Allow the user to also type a chapter/verse in the search bar to skip the grid.
3. **Build the read-along result view** — When a book+chapter (or specific verse) is resolved, display the passage in a styled scroll view with the target verse visually highlighted. Reuse layout/styling conventions from `FullScreenReadAlongOverlay` but without audio timing. Include a translation picker (ESV, NIV, KJV, etc.) that re-fetches the passage via `/api/sunday-room/lookup`.
4. **Wire keyword/topic search** — When the input doesn't match a reference pattern, fall through to the existing keyword search (or the `/api/bible/search` endpoint used by the Library), and show matching verse results that each link to the read-along view.
5. **Update recent-refs and save flows** — Ensure tapping a recent reference goes directly to the read-along view, and that the bookmark/save action is available from the read-along view.

## Relevant files
- `client/src/pages/SundayRoom.tsx`
- `client/src/pages/Library.tsx`
- `client/src/components/FullScreenReadAlongOverlay.tsx`
- `client/src/lib/bibleReference.ts`
- `client/src/lib/bibleCurriculum.ts`
- `server/routes.ts`
- `server/bolls-bible-api.ts`
