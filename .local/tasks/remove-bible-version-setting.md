# Remove Bible Version Setting

## What & Why
The app only has one Bible version per language, so the Bible version selector in Settings is unnecessary and confusing. Language alone should determine which version is used — English gets KJV, Spanish gets Reina Valera, Italian gets Giovanni Diodati. Remove the version picker entirely and wire the language selection directly to the correct default version.

## Done looks like
- The Bible version dropdown is gone from the Settings page
- Changing the language in Settings automatically applies the correct Bible version for that language (no extra step required)
- The app behaves identically to before for reading and audio — just without the user-facing version picker

## Out of scope
- Adding new languages or Bible versions
- Changing how audio or text content is served

## Tasks
1. **Remove the Bible version UI from Settings** — Delete the version selector dropdown and its associated query, state, and auto-select logic from the Settings page. Clean up any related i18n label (e.g., "Bible Version" translation key) if it is only used there.
2. **Auto-assign version on language save** — When the user saves a language change (or on initial save), the backend should automatically set `bible_version_id` to the correct default for that language (English → `de4e12af7f28f599-02`, Spanish → `592420522e16049f-01`, Italian → `41f25b97f468e10b-01`). The frontend no longer needs to send `bibleVersionId` in the PATCH body.

## Relevant files
- `client/src/pages/Settings.tsx`
- `client/src/lib/i18n.ts`
- `server/bible-api.ts`
- `shared/schema.ts`
