# Translate Search Bar Strings

## What & Why
Several search bar placeholders and related messages are hardcoded in English instead of using the translation system (i18n). Users in Spanish and Italian see English text in the search inputs.

## Done looks like
- The Audio Bible page search bar placeholder appears in Spanish and Italian for users in those languages
- The "No verses found" message in the Audio Bible search results is translated
- The contacts search bar on the Friends page is translated (the translation key exists but was missing from the translation file)
- All three languages (English, Spanish, Italian) have the new keys defined in i18n.ts

## Out of scope
- The Institutions search bar (that page is restricted to admin use)
- Adding new languages beyond the existing three

## Tasks
1. **Add missing translation keys to i18n.ts** — Add `bible.searchBarPlaceholder` and `bible.noVersesFound` keys in English, Spanish, and Italian. Also add the missing `friends.searchContacts` key in all three languages.
2. **Wire up translations in components** — Replace the hardcoded English placeholder and "no verses found" string in `Library.tsx` with `t()` calls using the new keys. Do the same for the contacts search in `Friends.tsx`.

## Relevant files
- `client/src/lib/i18n.ts`
- `client/src/pages/Library.tsx:1500-1615`
- `client/src/pages/Friends.tsx:988`
