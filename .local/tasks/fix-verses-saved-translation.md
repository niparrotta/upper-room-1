# Translate "verses saved" count label

## What & Why
The subtitle under "WORDS HE GAVE ME / PALABRAS QUE ME DIO" on the My Inner Room landing card shows "5 verses saved" hardcoded in English regardless of the user's language. It must be translated through the i18n system just like all the surrounding strings.

## Done looks like
- Spanish users see e.g. "5 versículos guardados" (plural) or "1 versículo guardado" (singular)
- Italian users see the equivalent Italian translation
- English users still see "5 verses saved" / "1 verse saved"
- The empty/no-verses case already uses an i18n key and is unchanged

## Out of scope
- Adding new languages beyond English, Spanish, Italian
- Any other untranslated strings outside of this specific label

## Tasks
1. **Add i18n keys** — Add `versesSaved` (plural) and `verseSavedSingular` (or a single parameterized string) to the English, Spanish, and Italian profile sections in `i18n.ts`. Use natural phrasing for each language.
2. **Wire up in Profile** — Replace the hardcoded template literal on the verse count line in Profile.tsx with the appropriate i18n lookup (singular vs plural based on count).

## Relevant files
- `client/src/pages/Profile.tsx:565-568`
- `client/src/lib/i18n.ts:354-370,1486-1502,2614-2630`
