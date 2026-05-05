# Gathering Tab Full Spanish & Italian Translation

## What & Why
The Gathering tab has accumulated new features and UI strings that are either not translated or not wired through the translation system at all. This is a comprehensive translation pass to ensure Spanish and Italian users see a fully localised experience — no English fallbacks, no hardcoded strings.

## Done looks like
- Every visible label, placeholder, error message, confirmation, and button in the Gathering tab renders in Spanish or Italian when the app language is set to those languages
- Category suggestion chips (Church, Bible Study, Small Group, etc.) display in the user's language
- Testament section headers ("Old Testament" / "New Testament") in the verse-search panel display in the user's language
- All i18n keys used in `Gatherings.tsx` and related sheets (GatheringModeSheet, GatheringDetailSheet, NewEntrySheet, Follow Along panel) are present and translated in both the `es` and `it` locale objects
- The English locale object is the single source of truth — any keys currently orphaned in Spanish/Italian but missing from English are reconciled
- Tasks #349 (End Gathering label) and #358 (search hint) are absorbed into this work so no duplicate effort remains

## Out of scope
- Sunday Room translations unrelated to the Gathering tab
- Any other page's translations

## Steps
1. **Audit the English gatherings keys** — Walk through every `t('gatherings.*')` and `t('sundayRoom.*')` call inside `Gatherings.tsx` and every sub-component it renders. Build a complete list of keys actually used.
2. **Fix hardcoded strings** — Replace all hardcoded English strings in `Gatherings.tsx` with `t()` calls: category suggestion array, category placeholder, testament section labels ("Old Testament" / "New Testament"), and any other literals found during the audit. Add the new keys to the English locale first.
3. **Sync Spanish locale** — Add every missing key from step 1 & 2 to the `es` translation object with accurate Spanish text.
4. **Sync Italian locale** — Add every missing key from step 1 & 2 to the `it` translation object with accurate Italian text.
5. **Reconcile orphaned keys** — Any keys that exist in `es` or `it` but not in `en` should either be added to `en` with correct English copy, or removed from the non-English locales if they are stale/unused.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `client/src/lib/i18n.ts`
