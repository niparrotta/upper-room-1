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
 * Estimate the pre-verse intro duration for IQ Bible audio.
 *
 * IQ Bible audio typically opens with:
 *   "[Book title] chapter [number]"   — for every chapter
 * Some books also include a preamble like "The Epistle of Paul the apostle
 * to the Galatians" before the chapter number announcement.
 *
 * Calibration targets (measured against real IQ Bible recordings):
 *   - Short book + small chapter number  → ~4.5 s
 *   - Normal book + chapter 1-9          → ~5.5 s
 *   - Normal book + chapter 10-99        → ~6.0 s
 *   - Books with long titular intros      → +2–3 s extra
 */
function estimatePreVerseOffset(bookName: string, chapter: number, audioDuration: number): number {
  // Base announcement: "[Book] chapter [N]"
  const bookSyllables = syllablesInText(bookName);
  const chapterAnnounceSyllables = syllablesInText(`chapter ${chapter}`);
  const baseAnnounceSecs = (bookSyllables + chapterAnnounceSyllables) * 0.22;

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

  // Narrators often pause briefly after the announcement
  const pauseSecs = 0.6;

  const totalOffset = baseAnnounceSecs + preambleSecs + pauseSecs;

  // Safety: never consume more than 12 % of the track as "intro"
  return Math.min(totalOffset, audioDuration * 0.12);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Build timing data using syllable-weighted estimation.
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

  // Reserve a small outro at the end (narrator fade-out).
  const outroSecs = Math.min(2.5, audioDuration * 0.025);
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
    `available=${availableSecs.toFixed(1)}s, verses=${verses.length}, ` +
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
