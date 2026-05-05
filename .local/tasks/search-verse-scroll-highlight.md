# Search Verse: Scroll & Highlight on Click

## What & Why
When a user searches for a specific verse (e.g. "Romans 12:2") and clicks it in the results, they should land directly on that verse with it visibly highlighted — not just at the top of the chapter. This makes it easy to hold-press the verse to save it or send it to someone else.

## Done looks like
- Clicking a verse in the audio Bible search results (e.g. "Romans 12:2") navigates to that chapter and automatically scrolls to verse 2 with it highlighted
- The highlighted verse has a clear visual glow or background color (using the primary accent color) so it stands out from the rest of the chapter text
- Read-along text view is automatically enabled when arriving from a verse search result, so the verse text is visible
- The user can immediately long-press the highlighted verse to save or share it
- The highlight fades away naturally after a few seconds (or after the user interacts elsewhere), not staying forever
- This works for both reference-style results (e.g. typing "Romans 12:2") and keyword search results (e.g. clicking a verse card from a keyword search)

## Out of scope
- Changing how the save/share sheet itself works
- Deep-linking or URL-based verse navigation
- Highlighting verses inside Today's Reading (audio Bible only)

## Tasks
1. **Capture and store target verse number** — When a verse is clicked in the search results (both the "Jump to reference" path and the keyword verse results), capture the verse number from the parsed reference and store it in a new `targetVerseNumber` state variable in the Library component. Clear this state when the user navigates back.

2. **Pass target verse to SingleChapterPlayer** — Add a `targetVerseNumber?: number` prop to `SingleChapterPlayer`. Pass the stored value when rendering the player. Also auto-enable read-along (`readAlongEnabled`) when `targetVerseNumber` is set, so the verse text is visible on arrival.

3. **Scroll to and highlight the target verse** — Inside `SingleChapterPlayer`, after chapter data loads and read-along paragraphs are available, find the paragraph whose leading verse number matches `targetVerseNumber`. Scroll to it smoothly and apply a highlighted style (glowing primary-color background or border) using a `targetHighlightIdx` state. The highlight fades out after ~3 seconds using a CSS transition. Ensure the long-press save/share behavior works normally on the highlighted verse.

## Relevant files
- `client/src/pages/Library.tsx`
