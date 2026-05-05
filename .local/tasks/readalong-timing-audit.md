# Read-Along Timing: Outro, Intro & Audit

## What & Why
The read-along highlighting runs inconsistently across chapters. Three structural audio segments are not being accounted for correctly:
1. **Book intro on chapter 1** — When a new book starts, the narrator reads a book-level introduction before the chapter announcement. This is longer than a regular chapter opening.
2. **Chapter intro on every chapter** — The narrator announces "Book Chapter N" before verse 1. The current estimation exists but needs calibration tuning.
3. **45-second outro on the last chapter of every book** — The narrator reads a closing/outro segment after the final verse of the last chapter of each book. Currently only ~2.5 seconds is reserved, causing the last verse to hold highlighted for nearly a minute of silence/outro.

The result is highlighting that is too fast in some chapters (runs out before audio ends) and too slow in others (starts highlighting before narrator reaches verse 1).

## Done looks like
- On chapter 1 of any book, the first verse does not highlight until after the full book intro + chapter announcement finishes.
- On every chapter, the chapter announcement intro offset is well-calibrated so verse 1 highlights near when the narrator actually begins reading it.
- On the last chapter of any book, the last verse stops being highlighted and the screen holds gracefully when the 45-second outro begins — the highlighting does not run out early or stick awkwardly.
- Highlighting feels consistently paced across short books, long books, psalms, epistles, and historical books.

## Out of scope
- Real per-verse timestamps from an external API (future work).
- Per-language calibration (English only for now).
- Any UI changes to the read-along view.

## Tasks
1. **Add last-chapter detection and 45-second outro reservation** — Import the `BIBLE_BOOKS` array from `bibleOrder.ts` into `verseTimingEngine.ts`. Add a helper `isLastChapter(bookName, chapter)` that checks against the total chapter count. In `estimateTimingData`, accept an `isLastChapter` boolean parameter and reserve 45 seconds (or 15% of track, whichever is less) as outro when true, replacing the current flat 2.5-second reservation.

2. **Add book-intro extra offset for chapter 1** — In `estimatePreVerseOffset`, when `chapter === 1`, add an additional book-intro segment duration. This should be proportional to the book name length (narrators read the full book title in the intro) plus a fixed "book opening" constant (~6–10 s). This is on top of the existing chapter announcement estimate.

3. **Calibrate speaking rate and pause constants** — Re-tune the syllable-to-second ratio (currently 0.22 s/syllable) and the post-announcement pause (currently 0.6 s) based on how the highlighting behaves across a range of chapters. Psalms (short verses), Epistles (dense text), and narrative books (long verses) should all feel consistently paced. Adjust the safety cap (currently 12% of track) if needed for edge cases.

4. **Thread the new parameters through call sites** — Update all callers of `estimateTimingData` in `Home.tsx` and `Library.tsx` to pass the `isLastChapter` flag. These call sites already have access to the current book name and chapter number, so they can compute the flag using the same `BIBLE_BOOKS` lookup.

## Relevant files
- `client/src/lib/verseTimingEngine.ts`
- `client/src/lib/bibleOrder.ts`
- `client/src/pages/Home.tsx`
- `client/src/pages/Library.tsx`
