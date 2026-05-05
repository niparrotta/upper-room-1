# Remove Translation Picker from Sunday Room Read-Along

## What & Why
Remove the Bible translation/version selector from the Sunday Room's read-along step. The picker (KJV, NKJV, ASV, etc.) is shown in the sticky bar when a user is following along with a chapter. The app should fall back to the user's default translation instead.

## Done looks like
- The sticky bar in the Sunday Room read-along view shows only the back button — no translation pill or dropdown
- Verses still load using the user's default translation (set in Settings)
- No broken UI or console errors

## Out of scope
- Removing the translation setting from the Settings page
- Changing any other part of the Sunday Room flow (book grid, chapter grid, keyword results)

## Steps
1. **Remove translation picker UI** — Delete the translation picker button and its dropdown from the sticky bar in the `ReadAlongView` component inside `SundayRoom.tsx`. Update the sticky bar to only contain the back button.
2. **Remove related state and props** — Remove the `translation` prop, `onTranslationChange` prop, and `showTranslationPicker` state from `ReadAlongView`. Remove the `SR_TRANSLATIONS` constant and the `srTranslation` state from the parent component. Clean up the `Languages` icon import if it's no longer used anywhere in the file.
3. **Fall back to default translation** — Update the verse-fetching logic (the call site that previously passed `srTranslation`) to use the user's default `bibleVersionId` from their settings instead.
4. **Cancel obsolete proposed tasks** — Tasks #183 (Let Sunday Room users pick their Bible translation) and #191 (Persist the selected translation) are now unnecessary; cancel them.

## Relevant files
- `client/src/pages/SundayRoom.tsx:67-77,828-934,1448-1460`
