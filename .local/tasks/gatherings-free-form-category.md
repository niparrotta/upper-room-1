# Free-form Category in Gatherings

## What & Why
Replace the hardcoded category buttons (Church, Bible Study, Small Group, Prayer, Personal Reflection, Other) with a free-text input that shows suggestions as you type — just like the audio/verse search field. This lets users describe their gathering in their own words (e.g. "Youth Camp", "Men's Breakfast", "Home Church") rather than being forced into a fixed list.

The top-of-list filter row should adapt to show only the categories the user has actually used, instead of always showing every preset option.

## Done looks like
- The category picker in both the live session details panel and the edit form is now a text input with a dropdown of suggestions that appear as the user types
- Suggestions include common types (Church, Bible Study, Small Group, Prayer, Personal Reflection) but the user can type and save any value they want
- The placeholder reads something like "e.g. Church, Bible Study, Youth Camp…" to communicate it's freeform
- The filter pill row at the top of the Gatherings list shows "All" plus only the distinct categories the user has actually saved, not a fixed preset list
- Selecting a filter pill still works to filter sessions by that category
- Default category when starting a new gathering is blank (no preset)
- Existing sessions with the old preset categories continue to display correctly and can be filtered

## Out of scope
- Changing how categories are stored in the database (still a plain string field)
- Adding a global category management/settings screen
- Translating user-typed custom category values

## Steps
1. **Remove the CATEGORIES constant and related preset colour map** — Replace the fixed array and its per-key colour map with a small list of suggestion strings and a generic colour fallback that works for any string value.

2. **Build a suggestion-input component** — Create an inline combobox: a text input that, when focused or typed into, drops a small list of filtered suggestions below it. Selecting a suggestion fills the input; typing anything else and moving on saves it as-is. Style it to match the existing `inputStyle` and mirror the feel of the verse search field.

3. **Replace category buttons in the live session details panel** — Swap the `CATEGORIES.map(…)` button row at line ~968 for the new suggestion-input component.

4. **Replace category buttons in the edit form** — Do the same at line ~277 in the edit form inside `GatheringDetailSheet`.

5. **Update default category value** — Change all places that default to `'Church'` (lines ~144, ~190, ~1117, ~1952, ~1971, ~2159) to empty string so no category is pre-selected.

6. **Make the list filter row dynamic** — Derive the set of distinct non-empty categories from the loaded sessions and render those as filter pills alongside "All". Remove the hardcoded `allFilterLabels` array and the `Category` type constraint so `activeCategory` accepts any string.

## Relevant files
- `client/src/pages/Gatherings.tsx:51-86,144,190,277-302,940-997,1117,1950-1972,1997-2080`
