# Fix Gathering Room Bible Language for Spanish/Italian

## What & Why
Spanish and Italian users see the English (KJV) Bible in the Gathering Room because `Gatherings.tsx` never passes a `version` parameter to the Bible lookup API — only a `language` code. The backend then defaults everything to KJV. `SundayRoom.tsx` already has the correct language-to-translation mapping (`es` → RV1960, `it` → NR06) and passes the `version` parameter properly; `Gatherings.tsx` needs the same treatment.

## Done looks like
- Spanish users browsing the Gathering Room see the Reina Valera 1960 (RV1960) Bible by default
- Italian users see the Nuova Riveduta 2006 (NR06) Bible by default
- English and other language users continue to see KJV as before
- Both the chapter/verse lookup and the keyword search in `Gatherings.tsx` use the correct translation

## Out of scope
- Adding a manual translation picker UI to `Gatherings.tsx` (that is a separate feature)
- Changing translation logic in `SundayRoom.tsx` (already correct)
- Any other pages or components

## Steps
1. **Add translation mapping helpers** — Copy the `LANG_TRANSLATION_MAP` constant and `defaultTranslationForLang` helper from `SundayRoom.tsx` into `Gatherings.tsx` (or import from a shared location if one exists).
2. **Initialize translation state** — Add a `translation` state variable in the relevant component in `Gatherings.tsx`, initialized with `defaultTranslationForLang(lang)`. Add a `useEffect` that updates it when `lang` changes, mirroring the pattern in `SundayRoom.tsx`.
3. **Pass version to chapter lookup** — Update the `fetch` call to `/api/sunday-room/lookup` in `Gatherings.tsx` to include `&version=${translation}` so the correct Bible version is requested.
4. **Pass version to keyword search** — Update the `fetch` call to `/api/bible/search` in `Gatherings.tsx` to also include the `version` (or at minimum ensure `language` maps correctly on the backend; prefer passing `version` to be consistent).

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `client/src/pages/SundayRoom.tsx:79-83,1418,1443-1445`
