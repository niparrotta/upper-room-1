# Sunday Room search in Spanish & Italian

## What & Why
Spanish and Italian users can't search for Bible verses in Sunday Room because the book-name parser only recognises English names. Typing "Juan 3:16" or "Salmi 23" returns nothing. The app already has all 66 translated book names stored in the i18n files — they just aren't wired into the search parser. The backend also hardcodes KJV, so even a workaround would return English text instead of the user's language.

## Done looks like
- A Spanish user can type a book name in Spanish (e.g. "Juan", "Salmos", "Génesis") and get autocomplete suggestions and verse results in Spanish (RV1960)
- An Italian user can type a book name in Italian (e.g. "Giovanni", "Salmi", "Genesi") and get results in Italian (NR06)
- English users are unaffected — KJV is still used for English
- Book suggestions (autocomplete list) also show the localised book name, not the English one
- The search UI placeholder and labels remain correctly translated (already working)

## Out of scope
- Adding more languages beyond Spanish and Italian
- Changing the Bible translation picker (Task #183)
- Topic/keyword search (Task #184)

## Steps
1. **Build a localised book-name map** — Extract the Spanish and Italian book name arrays from the i18n translation resources and build a lookup table that maps each localised name (and common abbreviations/variants) back to the canonical book index so `resolveBookByAlias` and `suggestBooks` can match them.

2. **Make the reference parser language-aware** — Update `parseReference` and `suggestBooks` in `bibleReference.ts` to accept an optional `language` parameter. When `language` is `'es'` or `'it'`, include the localised book names in the alias resolution and autocomplete suggestions, so users see and type book names in their own language.

3. **Pass the user's language to the lookup endpoint** — In the Sunday Room frontend, read the current i18next language and include it as a query param (e.g. `?ref=...&lang=es`) when calling `/api/sunday-room/lookup`.

4. **Return localised verses from the backend** — In the `/api/sunday-room/lookup` route, read the `lang` param and select the correct Bolls translation (`RV1960` for Spanish, `NR06` for Italian, `KJV` as default). Use the existing `BOLLS_VERSION_*` constants already defined in `server/bolls-bible-api.ts`.

## Relevant files
- `client/src/lib/bibleReference.ts`
- `client/src/lib/i18n.ts`
- `client/src/pages/SundayRoom.tsx`
- `server/routes.ts`
- `server/bolls-bible-api.ts`
