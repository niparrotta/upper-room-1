# Sunday Room Bible text respects app language

## What & Why
When a user sets their app language to Spanish or Italian and opens the Sunday Room, the verse lookup still returns English text (KJV) because `srTranslation` defaults to "KJV" regardless of the user's language. Only keyword search respects the language setting. This makes the feature broken for non-English users.

## Done looks like
- User sets language to Spanish → Sunday Room verse lookups return Spanish text (RV1960) by default
- User sets language to Italian → Sunday Room verse lookups return Italian text (NR06) by default
- User sets language to English → Sunday Room verse lookups return English text (KJV) by default
- If the user manually changes the translation picker in the Sunday Room, that selection overrides the language default
- Keyword search (already working) continues to return results in the correct language

## Out of scope
- Adding new Bible translations or language support beyond English, Spanish, and Italian
- Persisting the manually-selected translation across sessions (separate task #191)

## Steps
1. **Default translation by language** — Derive the initial `srTranslation` state from the current `i18n.language` at mount time: `es` → `RV1960`, `it` → `NR06`, everything else → `KJV`.
2. **React to language changes** — Add a `useEffect` that watches `i18n.language` and updates `srTranslation` to the language-appropriate default whenever the app language changes, unless the user has already manually picked a translation in the current session.
3. **Verify keyword search path** — Confirm the existing `/api/bible/search` language parameter is still flowing correctly and no regression was introduced.

## Relevant files
- `client/src/pages/SundayRoom.tsx`
- `client/src/lib/i18n.ts`
- `server/routes.ts`
