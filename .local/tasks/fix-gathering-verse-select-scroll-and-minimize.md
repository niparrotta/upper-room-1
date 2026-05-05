# Fix verse select scroll & minimize in Gathering

## What & Why
When a user taps a verse in the Gathering "Follow Along" panel, the page auto-scrolls to the bottom of the "Verses from Today" list, pulling them away from the search. There is also no quick way to collapse the search panel — users are forced to step backward one level at a time. Both issues make it hard to select multiple verses in one session.

## Done looks like
- Selecting a verse no longer auto-scrolls the page; the user stays exactly where they are in the verse list so they can immediately tap another verse.
- The Follow Along card has a visible minimize/collapse toggle (e.g., a chevron-down icon in the card header). Tapping it collapses the search panel to just the header row; tapping again expands it.
- When collapsed, the header shows a brief summary (e.g., the current book/chapter if one is in progress, or a neutral label if at the book-grid step).
- The saved verse still appears in the "Verses from Today" list (the refetch still happens), but no scroll is triggered.

## Out of scope
- Changing how verses are saved or displayed in the detail/archive view.
- Redesigning the step-by-step book → chapter → verse navigation.

## Steps
1. **Remove the auto-scroll on verse save** — In `handleVerseAdded`, remove (or comment out) the `setTimeout(() => versesEndRef.current?.scrollIntoView(...))` call. Keep the `refetchVerses` and `setExpandedVerseId` calls as-is so the list updates in the background.

2. **Add a collapsible state to the Follow Along card** — Add a `searchOpen` boolean state (default `true`). Wire it to a toggle button (chevron icon) in the card header row, next to the "Follow Along" label. When `searchOpen` is `false`, render only the card header; hide the search input and step content.

3. **Show context in the collapsed header** — When collapsed, display the current book + chapter if the user is mid-navigation (e.g., "John 3"), or just the "Follow Along" label if at the book-grid root. This gives users a quick reminder and lets them tap to expand back in.

## Relevant files
- `client/src/pages/Gatherings.tsx:1342-1405,1554-1612`
