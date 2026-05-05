# Remove All Text Overlays from Artwork Cards

## What & Why
Both the Today's Reading card (Home) and the Audio Bible card (Library) show text on top of the artwork image during playback. This needs to be removed from both pages so the artwork is fully visible with only the playback controls showing over it.

## Done looks like
- Home: pressing play shows ONLY the playback controls centered on the artwork — no book title, no chapter number, no "chapter X of Y" label
- Library: the artwork card shows ONLY the playback controls — no "Now Playing"/"Audio Bible" label, no book title, no chapter number, no progress percentage
- Both cards have a lighter gradient overlay so the artwork is clearly visible
- The chapter navigation tap target for long books in Library is preserved (still opens the chapter sheet) but without text on the image
- The "Following Host" label in Listen Together sessions stays near the controls but not overlaid on the artwork text area
- Book title, chapter number, and seek bar below the cards are unchanged

## Out of scope
- The seek bar below either card
- The chapter list navigation sheet
- Any other pages

## Tasks
1. **Home.tsx — strip text from the playing state overlay** — Remove the book+chapter heading and the "chapter X of Y" paragraph from the absolute overlay that appears when playback starts. Leave only the HomeAudioBiblePlayer controls.

2. **Library.tsx — strip text from the artwork overlay** — Remove the "Now Playing"/"Audio Bible" label, book title heading, chapter number, and progress percentage from the hero card overlay. Keep controls centered.

3. **Both — lighten gradient and refine play button** — Change the heavy gradient on both cards to a lighter version so the artwork breathes. Make the play button style consistent between the two pages.

## Relevant files
- `client/src/pages/Home.tsx:1722-1758`
- `client/src/pages/Library.tsx:411-532`
