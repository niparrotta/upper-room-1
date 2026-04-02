/**
 * VerseTimingEngine
 *
 * Central timing module for read-along synchronization.
 *
 * Architecture supports:
 *   - Pre-verse spoken segments (chapter announcements, book titles)
 *   - Per-verse start/end timestamps (precise or estimated)
 *   - Future drop-in of real verse-level timestamps from an API
 *
 * When precise timestamps are not available, the engine falls back to a
 * syllable-weighted estimator with a book-aware pre-verse offset.  The
 * mapping from currentTime -> verse is always derived directly from
 * currentTime, never from a running timer, so seeks, pauses, speed
 * changes, and chapter transitions all re-anchor automatically.
 */

import { BIBLE_BOOKS_IN_ORDER } from './bibleOrder';

export interface VerseTimestamp {
  startSec: number;
  endSec: number;
}

export interface VerseTimingData {
  bookName: string;
  chapter: number;

  // Pre-verse spoken segment that is NOT present in the text.
  // Verse highlighting is suppressed until currentTime >= preVerseEndSec.
  preVerseStartSec: number;
  preVerseEndSec: number;

  // One entry per paragraph/verse (index 0 = first paragraph).
  verses: VerseTimestamp[];

  // Whether this data is estimated or from a precise external source.
  isEstimated: boolean;
  estimationMethod?: string;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Rough syllable count for a single word. */
function syllablesInWord(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length === 0) return 0;
  if (w.length <= 3) return 1;
  const vowelGroups = w.match(/[aeiouy]+/g);
  let n = vowelGroups ? vowelGroups.length : 1;
  if (w.endsWith('e') && !w.endsWith('le') && !w.endsWith('the')) n = Math.max(1, n - 1);
  return Math.max(1, n);
}

function syllablesInText(text: string): number {
  return text.trim().split(/\s+/).reduce((sum, w) => sum + syllablesInWord(w), 0);
}

/**
 * Returns true when `chapter` is the last chapter of `bookName`.
 * Uses the BIBLE_BOOKS_IN_ORDER array as the canonical source of chapter counts.
 */
export function isLastChapter(bookName: string, chapter: number): boolean {
  const book = BIBLE_BOOKS_IN_ORDER.find(b => b.name === bookName);
  if (!book) return false;
  return chapter === book.chapters;
}

/**
 * Estimate the pre-verse intro duration for IQ Bible audio.
 *
 * IQ Bible audio typically opens with:
 *   "[Book title] chapter [number]"   — for every chapter
 * Chapter 1 of each book additionally includes a book-level introduction
 * read by the narrator before the chapter announcement.
 *
 * Calibration targets (measured against real IQ Bible recordings):
 *   - Short book + small chapter number  → ~5.0 s
 *   - Normal book + chapter 1-9          → ~6.0 s
 *   - Normal book + chapter 10-99        → ~6.5 s
 *   - Chapter 1 of any book              → +8–14 s extra (book intro)
 *   - Books with long titular intros      → +2–3 s extra
 */
function estimatePreVerseOffset(bookName: string, chapter: number, audioDuration: number): number {
  // Base announcement: "[Book] chapter [N]"
  const bookSyllables = syllablesInText(bookName);
  const chapterAnnounceSyllables = syllablesInText(`chapter ${chapter}`);
  // Tuned speaking rate: 0.25 s/syllable (was 0.22 — slightly slower for accuracy)
  const baseAnnounceSecs = (bookSyllables + chapterAnnounceSyllables) * 0.25;

  // Many epistles have a formal preamble spoken before the chapter verse:
  // e.g. "The epistle of Paul the apostle to the church of Galatia"
  const epistlePreambleBooks = [
    'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
    'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians',
    '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews',
    'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John',
    'Jude', 'Revelation',
  ];
  const hasPreamble = epistlePreambleBooks.some(b => bookName.includes(b.replace(/^[123] /, '')));
  const preambleSecs = hasPreamble ? 2.8 : 0;

  // Book-level introduction spoken before any chapter announcement on chapter 1.
  // The narrator reads the full book title (sometimes in formal/archaic form) plus
  // an opening dedication or attribution — calibrated to ~8–14 s depending on title length.
  let bookIntroSecs = 0;
  if (chapter === 1) {
    // Fixed "book opening" constant (~8 s) plus proportional book-title read time.
    const bookTitleSyllables = syllablesInText(bookName);
    bookIntroSecs = 8.0 + bookTitleSyllables * 0.30;
  }

  // Narrators often pause briefly after the announcement — tuned to 0.8 s (was 0.6)
  const pauseSecs = 0.8;

  // Syllable-estimated portion — cap at 15% of the track so it never swamps short tracks.
  const estimatedOffset = baseAnnounceSecs + preambleSecs + bookIntroSecs + pauseSecs;
  const cappedEstimate = Math.min(estimatedOffset, audioDuration * 0.15);

  // Psalms recordings have a fixed ~10 s musical/spoken intro before verse 1 begins.
  // This is added after the 15% cap so the Psalm intro is always fully preserved,
  // even for short tracks where the cap would otherwise clip it below 10 s.
  const psalmIntroSecs = bookName === 'Psalms' ? 10.0 : 0;

  return cappedEstimate + psalmIntroSecs;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Build timing data using syllable-weighted estimation.
 *
 * Pass `isLastChapter = true` when building timing for the final chapter of a
 * book so that the engine reserves a 45-second outro at the end of the track
 * (narrator reads a closing/dedication segment after the final verse).
 *
 * This is the current fallback.  When real per-verse timestamps become
 * available (e.g. from an API), replace the call to this function with one
 * that returns a VerseTimingData with isEstimated = false and accurate
 * VerseTimestamp values.
 */
export function estimateTimingData(
  bookName: string,
  chapter: number,
  verses: string[],
  audioDuration: number,
  isLastChapterOfBook: boolean = false,
): VerseTimingData {
  const empty: VerseTimingData = {
    bookName, chapter,
    preVerseStartSec: 0,
    preVerseEndSec: 0,
    verses: [],
    isEstimated: true,
    estimationMethod: 'empty',
  };
  if (verses.length === 0 || audioDuration <= 0) return empty;

  const preVerseEndSec = estimatePreVerseOffset(bookName, chapter, audioDuration);

  // Reserve outro at the end — narrator reads a closing segment after the final verse.
  // Last chapter of a book: reserve 45 s or up to 15% of the track (whichever is less).
  // All other chapters: reserve a small 2.5 s fade-out buffer.
  const outroSecs = isLastChapterOfBook
    ? Math.min(45, audioDuration * 0.15)
    : Math.min(2.5, audioDuration * 0.025);

  const availableSecs = Math.max(1, audioDuration - preVerseEndSec - outroSecs);

  // Syllable-weighted verse durations.
  const syllables = verses.map(v => Math.max(1, syllablesInText(v)));
  const totalSyllables = syllables.reduce((a, b) => a + b, 0);

  let cursor = preVerseEndSec;
  const verseTimestamps: VerseTimestamp[] = syllables.map((syl) => {
    const dur = (syl / totalSyllables) * availableSecs;
    const start = cursor;
    const end = cursor + dur;
    cursor = end;
    return { startSec: start, endSec: end };
  });

  console.log(
    `[ReadAlong] estimateTimingData ${bookName} ${chapter}: ` +
    `dur=${audioDuration.toFixed(1)}s, preVerse=${preVerseEndSec.toFixed(1)}s, ` +
    `outro=${outroSecs.toFixed(1)}s, available=${availableSecs.toFixed(1)}s, ` +
    `verses=${verses.length}, isLastChapter=${isLastChapterOfBook}, ` +
    `method=syllable-weighted`,
  );

  return {
    bookName, chapter,
    preVerseStartSec: 0,
    preVerseEndSec,
    verses: verseTimestamps,
    isEstimated: true,
    estimationMethod: 'syllable-weighted',
  };
}

/**
 * Map audio currentTime to a verse index.
 *
 * Returns -1 while the audio is in the pre-verse spoken segment (chapter
 * announcement, book intro, etc.) — the caller should suppress highlighting
 * during this period rather than highlight verse 0 prematurely.
 *
 * This is the ONLY place that maps time -> verse.  It always reads from the
 * authoritative audio currentTime and never accumulates state, so it
 * re-anchors automatically on seek, pause, resume, speed change, and chapter
 * transition.
 */
export function getVerseAtTime(timing: VerseTimingData, currentTimeSec: number): number {
  if (!timing || timing.verses.length === 0) return -1;

  // Still inside the pre-verse spoken intro — no verse should be highlighted.
  if (currentTimeSec < timing.preVerseEndSec) {
    return -1;
  }

  // Walk verse windows to find the active one.
  for (let i = 0; i < timing.verses.length; i++) {
    if (currentTimeSec < timing.verses[i].endSec) {
      return i;
    }
  }

  // Past the final verse end — hold on the last verse.
  return timing.verses.length - 1;
}

/**
 * Drift-correction check.
 *
 * Compares the currently displayed verse index against what the timing data
 * says should be active at currentTimeSec.  Returns the corrected index if a
 * drift is detected (they differ), or the current index if already correct.
 *
 * Because the engine derives everything directly from currentTime, drift in
 * the sense of a runaway counter cannot occur.  This function exists as an
 * explicit audit point so callers can log when the UI index and the computed
 * index diverge — which happens on seek or very fast playback.
 */
export function auditDrift(
  timing: VerseTimingData,
  currentTimeSec: number,
  displayedIdx: number,
): { corrected: number; driftDetected: boolean } {
  const expected = getVerseAtTime(timing, currentTimeSec);
  const driftDetected = expected !== displayedIdx;
  if (driftDetected) {
    console.log(
      `[ReadAlong] drift correction: displayedIdx=${displayedIdx} → expected=${expected} ` +
      `at t=${currentTimeSec.toFixed(2)}s`,
    );
  }
  return { corrected: expected, driftDetected };
}
