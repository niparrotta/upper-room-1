---
title: Sunday Room: show book names in the user's language
---
# Sunday Room: show book names in the user's language

## What & Why
Spanish and Italian users see English book names in the Sunday Room book grid ("John", "Matthew" instead of "Juan", "Mateo" / "Giovanni", "Matteo"). Worse, if they type a book name in their language (e.g. "Juan") the filter returns nothing because the search only checks English names. This makes the book search unusable for non-English users.

All the translated book names already exist in i18n.ts. The fix is entirely in the frontend: display them, and search them.

## Done looks like
- Spanish users see "Génesis", "Mateo", "Juan" etc. in the book grid
- Italian users see "Genesi", "Matteo", "Giovanni" etc.
- Typing "Juan" in the filter finds John; "Mateo" finds Matthew; "Matteo" finds Matthew
- Typing "Juan 3:16" triggers the gold jump-to-verse pill and navigates to John 3:16
- English experience is unchanged

## Out of scope
- Translating the chapter grid or read-along panel book name display (internal canonical names only shown in headers)
- Adding Spanish/Italian abbreviation aliases ("mt", "jn" etc. already work via English aliases)

## Steps
1. **Display localized names in the grid** — In `SRBookGrid`, replace the raw `book.name` label in each grid button with `t('bibleBooks.${book.name}', book.name)` using the existing `useTranslation` hook already present in the component.
2. **Search localized names in the filter** — In the `books` useMemo, after the existing `suggestBooks()` call (which covers English names and aliases), add a second pass that searches each book's localized name (`t('bibleBooks.${book.name}', book.name)`) for prefix and substring matches, then merges and deduplicates the results.
3. **Make the jump pill understand localized references** — In the `parsedJump` useMemo, if `parseReference(filter)` returns null, try extracting the book-name portion of the filter, running it through `toCanonicalBook()` from `bookUtils.ts`, and retrying `parseReference()` with the canonical English name so "Juan 3:16" produces the same gold jump pill as "John 3:16".

## Relevant files
- `client/src/pages/SundayRoom.tsx:490-688`
- `client/src/lib/bibleReference.ts`
- `client/src/lib/bookUtils.ts`
- `client/src/lib/i18n.ts:1132-1230,2314-2383,3496-3580`