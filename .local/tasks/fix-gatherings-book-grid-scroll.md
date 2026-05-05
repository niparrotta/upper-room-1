# Fix Gatherings book grid scrolling

## What & Why
The "Follow Along" card in Gatherings has `overflow-hidden` on its outer container (needed for rounded corners), which clips the book grid. When there are many books — especially the Old Testament list — users can't scroll down to reach the last few books (3 John, Jude, Revelation, etc.).

## Done looks like
- Users can scroll through the complete list of books in both Old and New Testament
- All books are reachable without any content being cut off
- The card's rounded corners and visual styling are preserved

## Out of scope
- Any other changes to the Gatherings page layout or design

## Steps
1. **Make the book grid section scrollable** — Add a constrained max-height with `overflow-y-auto` to the inner content area of the "Follow Along" card (the `<div className="p-4">` wrapper at line 1440) so the book grid scrolls within the card rather than being clipped by the outer `overflow-hidden` container. Use a max-height that works well on small phone screens (e.g. `max-h-[60vh]` or similar).

## Relevant files
- `client/src/pages/Gatherings.tsx:1429-1566`
