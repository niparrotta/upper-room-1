# Simplify Gathering Verse Search UX

## What & Why
When a user is searching for verses inside a Gathering, the current UI offers multiple actions per result (instant save, a "more" dots button opening a sheet with Add to Gathering / Add Note / Share / Inner Room). The intent in this context is singular: save the verse to the gathering. This change removes the clutter and makes the one meaningful action obvious. It also adds a sticky "Back to search" button so users can restart a search without scrolling all the way back up.

## Done looks like
- Each verse result in the Gathering search (both verse-list and keyword-results views) has only one action: tapping/clicking the verse saves it to the current gathering immediately. There is no dots/more button and no action sheet with Share or Inner Room options on search results.
- After scrolling down through a chapter's verse list, a sticky button (e.g. "Search again" or "↑ Back to search") is visible at the bottom or top of the screen so the user can return to the search input without scrolling.
- The sticky back button is only visible when the user is inside the verse-list or keyword-results step of the Gathering search, not on other parts of the page.

## Out of scope
- Changing actions on already-saved verses (the SavedVerseRow expand panel with Edit Note / Inner Room / Share remains untouched).
- Any changes to the Sunday Room or Inner Room search flows outside of Gatherings.

## Steps
1. **Remove the dots button and action sheet from search results** — Delete the `MoreHorizontal` button next to each verse result and the `selectedVerse` action sheet that renders Inner Room / Share / Add Note options. Keep only the main verse button that triggers an instant save on tap.
2. **Add a sticky "Back to search" control** — When the user is on the `verse-list` or `keyword-results` step inside the Gathering search panel, render a fixed/sticky button (bottom of the search panel or floating above the keyboard) that, when tapped, resets the search state back to the entry point (book-grid or search input) so the user can start a new search.

## Relevant files
- `client/src/pages/Gatherings.tsx`
