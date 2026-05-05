# Remove Sunday Tab Translation Picker

## What & Why
Remove the floating Bible translation picker pill from the Sunday Room read-along view. Since the app already defaults to an appropriate translation, the picker adds UI noise and is no longer needed.

## Done looks like
- The floating translation pill button is gone from the Sunday Room read-along screen
- Verses still load using a sensible hardcoded default (KJV) or the app-language default set by the in-progress language task
- No broken layouts or missing props errors

## Out of scope
- Changes to how translations are fetched or stored in other parts of the app
- Removing translation support from the backend API

## Steps
1. Remove the floating translation picker pill UI and its associated `showTranslationPicker` state from the read-along component in SundayRoom.tsx.
2. Remove the `translation` and `onTranslationChange` props from the read-along component interface; replace with a fixed internal default (keep existing `srTranslation` state in the parent but stop passing the change handler down).
3. Clean up any now-unused variables or imports related to the picker.

## Relevant files
- `client/src/pages/SundayRoom.tsx`
