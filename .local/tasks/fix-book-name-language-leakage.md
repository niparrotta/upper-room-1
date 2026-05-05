# Fix Book Name Language Leakage Site-Wide

## What & Why
When a user views any content belonging to another user (their profile, a Listen Together session, community activity, etc.), Bible book names appear in the *other user's* language instead of the viewer's own language. For example, an English-speaking user sees "Salmi" on an Italian user's profile instead of "Psalms."

There are two root causes:
1. Some code paths save translated book names to the database instead of canonical English (e.g., storing "Salmi" instead of "Psalms"). This corrupts the canonical data layer.
2. Where other users' book names are displayed, the viewer's translation function `t()` is never applied — the raw stored string is rendered directly.

## Done looks like
- A user with English settings sees "Psalms" everywhere, regardless of whether the content belongs to an Italian, Spanish, or any other language user.
- Another user's profile page ("Recent Reading"), Listen Together participant panel, and every other social surface all show book names in the *viewer's* language.
- No book name is ever stored in the database in a translated form — only canonical English (e.g., "Psalms", "Genesis", "1 Corinthians").
- Existing stored translated names (e.g., "Salmi 45" in `scripture_progress`) are tolerated gracefully: the display layer attempts to reverse-map them to canonical English before translating, or falls back to the raw string if mapping fails.

## Out of scope
- Changing how the user's own reading content is displayed to themselves (that already works correctly).
- Adding new languages.

## Tasks
1. **Audit and fix canonical storage** — Search all client-side code paths that write book names to the API (chapter tracking hook, audio context, session context, etc.) and ensure only the canonical English book name from `BIBLE_BOOKS_IN_ORDER` / `currentTrack.bookName` is ever sent — never a translated string. Add a `toCanonical(bookName)` helper if needed that reverse-maps any translated name back to canonical English using the i18n tables.

2. **Fix display on UserProfile** — Wrap the `lastListened.bookName` render with the viewer's `t('bibleBooks.{name}', name)` call. Also add a fallback: if the stored name doesn't match a known key (i.e., it was stored in translation), reverse-map it to canonical before translating.

3. **Fix display in Listen Together (ParticipantRoomPanel)** — Apply the same `t('bibleBooks.{hostBook}', hostBook)` translation to `hostBook` before rendering in `ParticipantRoomPanel`.

4. **Audit all remaining social surfaces** — Search the entire codebase for any other location that renders a book name sourced from another user (Community feed, Friends activity, notifications, verse messages, etc.) and apply the same `t()` translation pattern with the canonical fallback.

5. **Graceful reverse-map for legacy data** — Add a utility (e.g., `toCanonicalBook(name): string`) that checks all language translation tables to find which canonical English key a given string (even a translated one) maps to. Use this utility in the display layer so that any legacy translated strings already in the database display correctly in the viewer's language instead of showing raw foreign text.

## Relevant files
- `client/src/pages/UserProfile.tsx`
- `client/src/components/ParticipantRoomPanel.tsx`
- `client/src/contexts/ListeningSessionContext.tsx`
- `client/src/contexts/GlobalAudioContext.tsx`
- `client/src/hooks/use-chapter-tracking.ts`
- `client/src/lib/i18n.ts`
- `client/src/lib/bibleOrder.ts`
- `client/src/pages/Friends.tsx`
- `client/src/pages/Community.tsx`
- `server/storage.ts`
