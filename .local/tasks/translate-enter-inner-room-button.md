# Translate "Enter the Inner Room" Button

## What & Why
The "Enter the Inner Room" button and its subtitle "Be still. And know." on the Profile page are hardcoded in English. They need to go through the i18n translation system so users see them in Spanish and Italian (the two other supported languages).

## Done looks like
- A Spanish-language user sees the button label and subtitle in Spanish
- An Italian-language user sees them in Italian
- English remains unchanged

## Out of scope
- Adding any new languages beyond the existing three (en, es, it)
- Translating any other hardcoded strings not part of this button

## Steps
1. **Add translation keys** — Add `profile.enterInnerRoom` and `profile.beStillAndKnow` (or equivalent key names) to all three language blocks (en, es, it) in `client/src/lib/i18n.ts`. Use natural, reverent translations for each language.
2. **Wire up the component** — Replace the two hardcoded strings in `client/src/pages/Profile.tsx` with `t()` calls using the new keys.

## Relevant files
- `client/src/lib/i18n.ts:1,1202,2382`
- `client/src/pages/Profile.tsx:358-378`
