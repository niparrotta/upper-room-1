# Enhance Gatherings Category Field

## What & Why
Extend the Category field in Gatherings to support user-created categories while keeping the existing built-in options intact. Users should be able to type their own category, see it remembered in future entries, and always have clear guidance through placeholder text and UI labeling.

## Done looks like
- The three core categories (Church, Bible Study, Personal Reflection) — plus the existing Small Group and Prayer — still appear as selectable suggestions in the dropdown.
- A clearly labeled "Or create your own" section appears below the built-in suggestions whenever the user has not typed something that matches an existing option.
- The placeholder text reads: "e.g. Church, Bible Study, Sunday Service, Podcast, Personal Reflection"
- After a user types and saves a custom category, it appears as a selectable chip/row under a "Your categories" heading next time they open the category field.
- Only one category can be selected/entered per gathering (single-value behavior is preserved).
- No extra steps or modal flows are introduced; the interaction remains a single-field dropdown.

## Out of scope
- Changing category filtering or sorting logic on the Gatherings list view.
- Removing or renaming any existing built-in category.
- Syncing custom categories to the database (localStorage is sufficient per spec).
- Multi-select or tagging behavior.

## Steps
1. **Update placeholder text** — Change the placeholder on `CategorySuggestionInput` to match the specified copy: "e.g. Church, Bible Study, Sunday Service, Podcast, Personal Reflection". Update the matching i18n key in `i18n.ts` as well.

2. **Wire up localStorage persistence** — Integrate the existing `useFieldSuggestions` hook into `CategorySuggestionInput` using the field key `"category"`. Call `addValue` when the user commits a value that is not one of the five built-in suggestions.

3. **Enhance the dropdown UI** — Restructure the dropdown to show:
   - Built-in suggestions first (existing behavior).
   - If the user has previously saved custom categories, show them under a "Your categories" heading below the built-in list (filtered by the current input, same as built-in items).
   - If the user has typed something that doesn't match any existing option, show an "Or create your own" label/row at the bottom to confirm they can press Enter or click away to save it.

4. **Enforce single selection** — Confirm that selecting any suggestion (built-in or custom) replaces the current value and closes the dropdown immediately, preserving the existing single-value behavior.

## Relevant files
- `client/src/pages/Gatherings.tsx:58-78`
- `client/src/pages/Gatherings.tsx:121-148`
- `client/src/pages/Gatherings.tsx:334-443`
- `client/src/lib/i18n.ts`
