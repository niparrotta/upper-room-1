# MY INNER ROOM sub-navigation redesign

## What & Why
The MY INNER ROOM tab currently shows a duplicate "MY INNER ROOM" heading inside the tab content (because the tab button already labels it), then immediately renders both sections flat. The user wants a two-button landing experience inside the tab instead.

## Done looks like
- The "MY INNER ROOM" heading that appears inside the tab content area is removed (no duplicate).
- In its place, two large tappable entry buttons occupy the tab:
  - A dove icon (Feather or Bird from lucide) + label "Questions for the Holy Spirit" (blue-tinted, soft)
  - A book icon (BookOpen or BookHeart) + label "Words He Gave Me" (gold-tinted, soft)
- Tapping either button opens that section as a sub-view within the same tab, with a back chevron/button at the top to return to the two-button landing.
- The questions sub-view contains everything currently in Section 1 (the journal entries, add-question form, etc.).
- The words sub-view contains everything currently in Section 2 (verse treasury, collections, etc.).
- The subtle gold divider between the two sections is removed (no longer needed).
- All existing functionality (add question, expand/collapse, delete, note editing, etc.) is preserved exactly.

## Out of scope
- No changes to i18n strings beyond what is already in place.
- No changes to backend, data model, or any other page.
- No changes to the "My Walk" (progress) tab.

## Tasks
1. In Profile.tsx, add a `innerRoomView` state: `'landing' | 'questions' | 'words'`, default `'landing'`.
2. Remove the sacred "MY INNER ROOM" title block (the duplicate heading + gold rule) from the tab content.
3. Render the landing view: two full-width, softly styled entry buttons with icon + label + a subtle right chevron. Questions button is blue-tinted; Words button is gold-tinted. Generous vertical padding and gap between them.
4. Render the questions sub-view: a back button row at the top (ChevronLeft + "MY INNER ROOM" label), then the existing questions section content.
5. Render the words sub-view: a back button row at the top (ChevronLeft + "MY INNER ROOM" label), then the existing verse treasury content.
6. When the tab is switched away from `walk` and back, reset `innerRoomView` to `'landing'` so the user always enters at the landing.
