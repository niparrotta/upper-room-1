# Gatherings: Details Reuse & Filtering

## What & Why
Improve the Gatherings feature with two additive UX enhancements:
1. Remember previously entered Group Name, Location, and Instructor Name values and surface them as autocomplete suggestions in the Details panel — so users don't have to retype common values on future gatherings.
2. Add lightweight filter chips to the Gatherings list so users can filter their saved gatherings by Location (Church) and Group Name in addition to the existing Category filter.

No existing behavior, data structures, or flows change — this is purely additive.

## Done looks like
- When a user opens the Details panel on a gathering and focuses one of the three fields (Group Name, Location, Instructor Name), previously used values appear as tappable suggestions below the input.
- Typing filters the suggestions in real time; tapping a suggestion fills the field instantly.
- Free-form typing still works — suggestions are optional, not forced.
- When starting a new gathering, the three fields are pre-populated with the most recently used value for each field.
- On the main Gatherings list, a second row of filter chips appears (below the existing Category chips) allowing users to filter by Location and by Group Name. Selecting a filter shows only matching gatherings; the default "All" view is unchanged.
- Filters do not affect the underlying data.
- All new UI text renders correctly in English, Spanish, and Italian using the existing i18n system.
- No console errors and no regressions to creation, verse saving, notes, or navigation.

## Out of scope
- Backend API changes beyond what already exists.
- Redesigning the Details panel layout or Gatherings list layout.
- Adding suggestions to any fields outside Group Name, Location, and Instructor Name.
- Syncing suggestion history across devices (localStorage is sufficient).
- Filtering by fields other than Location and Group Name (e.g. teacher/instructor as a separate axis is optional and only if trivial).

## Steps

1. **Create a local storage suggestion hook** — Build a small custom hook (e.g. `useFieldSuggestions`) that reads and writes a capped list (max 20) of unique previously used values per field key from localStorage. Expose helpers to add a value, retrieve the list, and clear duplicates on save.

2. **Wire suggestions into DetailsPanel inputs** — For the Group Name (`messageTitle`), Location, and Instructor Name (`pastorName`) inputs inside `DetailsPanel`, attach the hook per field. On `onBlur` (when the value is saved to the API), also call the hook to persist the value. On `onFocus` and `onChange`, show a styled dropdown of matching suggestions beneath the input using the same visual pattern already in use for the Category suggestion dropdown (`CategoryInput` component, lines ~120–225).

3. **Prefill new gatherings from recent values** — When `startGatheringMutation` creates a new session and opens `GatheringModeSheet`, read the most recently saved value for each field from localStorage and pass them as the `initial*` props (for `initialLocation`, `initialPastorName`, and `initialChurchName`/group name). Only apply prefill when the preferences API returns nothing for that field, so existing default prefs take priority.

4. **Add Location and Group Name filter chips to the Gatherings list** — In the `Gatherings` main component, derive `distinctLocations` and `distinctGroupNames` from `allSessionsUnfiltered` (same pattern as existing `distinctCategories`). Add a second filter row (or extend the existing row with a separator) with an "All" chip plus one chip per distinct value for each dimension. Track a `activeLocation` and `activeGroupName` state. Apply these as client-side filters over `sessions` before passing to `GatheringList`, so no backend query changes are needed.

5. **Add i18n keys** — Add new translation keys to English, Spanish, and Italian in `i18n.ts` for: filter row labels (e.g. "Location", "Group"), the "All" label reuse, and any suggestion-related aria/placeholder text needed. Follow the existing `gatherings.*` key namespace.

## Relevant files
- `client/src/pages/Gatherings.tsx:1-100,120-225,1099-1248,2185-2360,2591-2634`
- `client/src/lib/i18n.ts:1232-1330`
