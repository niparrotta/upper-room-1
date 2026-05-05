# Remove Chapter Nav Button from Book Art

## What & Why
In the audio Bible listening view, there is a small dropdown arrow button in the top-right corner of the book artwork that opens a chapter selection panel. The user wants this button removed entirely.

## Done looks like
- The dropdown/chevron button no longer appears on the book artwork in the audio Bible listening view, for any book (long or short).
- The rest of the player controls and layout are unaffected.

## Out of scope
- Removing the chapter navigation panel itself (just the trigger button is removed).
- Any other UI changes.

## Tasks
1. Delete the chapter nav trigger button (the ChevronDown button wrapped in the `isLongBook` condition) from the book artwork overlay in the audio Bible player component.

## Relevant files
- `client/src/pages/Library.tsx:796-803`
