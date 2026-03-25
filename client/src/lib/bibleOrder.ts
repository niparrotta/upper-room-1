export interface BibleBook {
  name: string;
  chapters: number;
}

export const BIBLE_BOOKS_IN_ORDER: BibleBook[] = [
  { name: "Genesis", chapters: 50 },
  { name: "Exodus", chapters: 40 },
  { name: "Leviticus", chapters: 27 },
  { name: "Numbers", chapters: 36 },
  { name: "Deuteronomy", chapters: 34 },
  { name: "Joshua", chapters: 24 },
  { name: "Judges", chapters: 21 },
  { name: "Ruth", chapters: 4 },
  { name: "1 Samuel", chapters: 31 },
  { name: "2 Samuel", chapters: 24 },
  { name: "1 Kings", chapters: 22 },
  { name: "2 Kings", chapters: 25 },
  { name: "1 Chronicles", chapters: 29 },
  { name: "2 Chronicles", chapters: 36 },
  { name: "Ezra", chapters: 10 },
  { name: "Nehemiah", chapters: 13 },
  { name: "Esther", chapters: 10 },
  { name: "Job", chapters: 42 },
  { name: "Psalms", chapters: 150 },
  { name: "Proverbs", chapters: 31 },
  { name: "Ecclesiastes", chapters: 12 },
  { name: "Song of Solomon", chapters: 8 },
  { name: "Isaiah", chapters: 66 },
  { name: "Jeremiah", chapters: 52 },
  { name: "Lamentations", chapters: 5 },
  { name: "Ezekiel", chapters: 48 },
  { name: "Daniel", chapters: 12 },
  { name: "Hosea", chapters: 14 },
  { name: "Joel", chapters: 3 },
  { name: "Amos", chapters: 9 },
  { name: "Obadiah", chapters: 1 },
  { name: "Jonah", chapters: 4 },
  { name: "Micah", chapters: 7 },
  { name: "Nahum", chapters: 3 },
  { name: "Habakkuk", chapters: 3 },
  { name: "Zephaniah", chapters: 3 },
  { name: "Haggai", chapters: 2 },
  { name: "Zechariah", chapters: 14 },
  { name: "Malachi", chapters: 4 },
  { name: "Matthew", chapters: 28 },
  { name: "Mark", chapters: 16 },
  { name: "Luke", chapters: 24 },
  { name: "John", chapters: 21 },
  { name: "Acts", chapters: 28 },
  { name: "Romans", chapters: 16 },
  { name: "1 Corinthians", chapters: 16 },
  { name: "2 Corinthians", chapters: 13 },
  { name: "Galatians", chapters: 6 },
  { name: "Ephesians", chapters: 6 },
  { name: "Philippians", chapters: 4 },
  { name: "Colossians", chapters: 4 },
  { name: "1 Thessalonians", chapters: 5 },
  { name: "2 Thessalonians", chapters: 3 },
  { name: "1 Timothy", chapters: 6 },
  { name: "2 Timothy", chapters: 4 },
  { name: "Titus", chapters: 3 },
  { name: "Philemon", chapters: 1 },
  { name: "Hebrews", chapters: 13 },
  { name: "James", chapters: 5 },
  { name: "1 Peter", chapters: 5 },
  { name: "2 Peter", chapters: 3 },
  { name: "1 John", chapters: 5 },
  { name: "2 John", chapters: 1 },
  { name: "3 John", chapters: 1 },
  { name: "Jude", chapters: 1 },
  { name: "Revelation", chapters: 22 },
];

export interface ChapterRef {
  bookName: string;
  chapter: number;
}

export interface PlanDay {
  day: number;
  chapters: ChapterRef[];
}

let _allChapters: ChapterRef[] | null = null;

function getAllChapters(): ChapterRef[] {
  if (_allChapters) return _allChapters;
  _allChapters = BIBLE_BOOKS_IN_ORDER.flatMap((book) =>
    Array.from({ length: book.chapters }, (_, i) => ({
      bookName: book.name,
      chapter: i + 1,
    }))
  );
  return _allChapters;
}

export function getChapterIndex(bookName: string, chapter: number): number {
  return getAllChapters().findIndex(
    (c) => c.bookName === bookName && c.chapter === chapter
  );
}

export function getNextChapters(
  bookName: string,
  chapter: number,
  count: number
): ChapterRef[] {
  const all = getAllChapters();
  const idx = all.findIndex(
    (c) => c.bookName === bookName && c.chapter === chapter
  );
  if (idx === -1) return [];
  return all.slice(idx, idx + count);
}

export function getTotalBibleChapters(): number {
  return getAllChapters().length;
}

export function formatChapterRange(chapters: ChapterRef[]): string {
  if (chapters.length === 0) return "";
  if (chapters.length === 1) {
    return `${chapters[0].bookName} ${chapters[0].chapter}`;
  }
  const first = chapters[0];
  const last = chapters[chapters.length - 1];
  if (first.bookName === last.bookName) {
    return `${first.bookName} ${first.chapter}-${last.chapter}`;
  }
  return `${first.bookName} ${first.chapter} - ${last.bookName} ${last.chapter}`;
}

const _planCache: Map<number, PlanDay[]> = new Map();

export function generateReadingPlan(chaptersPerDay: number): PlanDay[] {
  if (_planCache.has(chaptersPerDay)) return _planCache.get(chaptersPerDay)!;
  const all = getAllChapters();
  const plan: PlanDay[] = [];
  let dayNum = 1;
  for (let i = 0; i < all.length; i += chaptersPerDay) {
    plan.push({ day: dayNum++, chapters: all.slice(i, i + chaptersPerDay) });
  }
  _planCache.set(chaptersPerDay, plan);
  return plan;
}

export function findCurrentPlanDay(
  chaptersPerDay: number,
  bookName: string,
  chapter: number
): number {
  const plan = generateReadingPlan(chaptersPerDay);
  const chapterIdx = getChapterIndex(bookName, chapter);
  if (chapterIdx === -1) return 1;
  const dayIndex = Math.floor(chapterIdx / chaptersPerDay);
  return Math.min(dayIndex + 1, plan.length);
}

export function getPlanDayChapters(
  chaptersPerDay: number,
  dayNum: number
): ChapterRef[] {
  const plan = generateReadingPlan(chaptersPerDay);
  return plan[dayNum - 1]?.chapters ?? [];
}

export function getReadingPlanTotalDays(chaptersPerDay: number): number {
  return generateReadingPlan(chaptersPerDay).length;
}

export function findPersonalPlanDayNumber(
  startBook: string,
  startChapter: number,
  currentBook: string,
  currentChapter: number,
  pace: number
): number {
  const plan = generatePersonalPlan(startBook, startChapter, pace);
  // First look for a day whose FIRST chapter matches (fast path, used for navigation)
  for (let i = 0; i < plan.length; i++) {
    const first = plan[i][0];
    if (first?.bookName === currentBook && first?.chapter === currentChapter) return i + 1;
  }
  // Fallback: scan all chapters within each day (handles mid-day cursor positions)
  for (let i = 0; i < plan.length; i++) {
    if (plan[i].some(c => c.bookName === currentBook && c.chapter === currentChapter)) return i + 1;
  }
  return 1;
}

/**
 * Returns the first chapter of a specific plan day (1-indexed).
 * Uses the pre-computed plan so forward and backward navigation are identical.
 * Returns null when dayNum is out of range (< 1 or > total days).
 */
export function getPersonalPlanDayStart(
  startBook: string,
  startChapter: number,
  pace: number,
  dayNum: number
): ChapterRef | null {
  if (dayNum < 1) return null;
  const plan = generatePersonalPlan(startBook, startChapter, pace);
  return plan[dayNum - 1]?.[0] ?? null;
}

function getFlexRange(pace: number): [number, number] {
  if (pace === 1)  return [1, 1];
  if (pace === 3)  return [2, 4];
  if (pace === 10) return [9, 13];
  if (pace === 15) return [14, 18];
  if (pace === 20) return [19, 23];
  if (pace === 25) return [24, 28];
  return [Math.max(1, pace - 1), pace + 2];
}

/**
 * Core flex-aware day builder. Works entirely on indices into the `all` array.
 * Called by both buildPersonalPlanDay (browse mode) and generatePersonalPlan
 * (pre-computed fixed schedule), ensuring both use identical chunk logic.
 *
 * Rules applied in order:
 *  1. adjustForEndingOnNewBook   - avoid stopping on Ch 1 or Ch 2 of a fresh book
 *  2. adjustForNewBookEntries    - avoid introducing < 3 chapters of a new book mid-day
 *  3. adjustForShortBookTail     - avoid leaving 1-2 orphan chapters of the current
 *                                  book for the very next day (e.g. Titus 2 + Titus 3)
 *  4. adjustForEndingOnNewBook   - re-check after the two interior adjustments
 */
function _buildDayFromIdx(all: ChapterRef[], startIdx: number, pace: number): ChapterRef[] {
  if (startIdx >= all.length) return [];

  const [minCount, maxCount] = getFlexRange(pace);
  let endIdx = Math.min(startIdx + pace, all.length);

  if (pace === 1) {
    return all.slice(startIdx, endIdx);
  }

  const adjustForEndingOnNewBook = (): void => {
    if (endIdx <= startIdx + 1) return;
    const lastChap = all[endIdx - 1];
    const prevChap = all[endIdx - 2];
    if (!lastChap || !prevChap) return;
    if (lastChap.bookName === prevChap.bookName || lastChap.chapter > 2) return;

    const newBookStartIdx = endIdx - lastChap.chapter;
    const trimmedCount = newBookStartIdx - startIdx;

    const bookInfo = BIBLE_BOOKS_IN_ORDER.find(b => b.name === lastChap.bookName);
    const bookTotal = bookInfo?.chapters ?? 3;
    const chaptersToInclude = Math.min(3, bookTotal);
    const chaptersNeeded = chaptersToInclude - lastChap.chapter;
    const extendedEndIdx = endIdx + chaptersNeeded;
    const extendedCount = extendedEndIdx - startIdx;

    if (trimmedCount >= minCount && trimmedCount >= 1) {
      endIdx = newBookStartIdx;
    } else if (extendedCount <= maxCount && extendedEndIdx <= all.length) {
      endIdx = extendedEndIdx;
    } else if (trimmedCount >= 1) {
      endIdx = newBookStartIdx;
    }
  };

  const adjustForNewBookEntries = (): void => {
    if (pace < 3) return;
    for (let i = startIdx + 1; i < endIdx; i++) {
      const curr = all[i];
      const prev = all[i - 1];
      if (!curr || !prev || curr.bookName === prev.bookName || curr.chapter !== 1) continue;

      const chaptersOfNewBook = endIdx - i;
      const bookInfo = BIBLE_BOOKS_IN_ORDER.find(b => b.name === curr.bookName);
      const bookTotal = bookInfo?.chapters ?? 3;
      const targetChapters = Math.min(3, bookTotal);

      if (chaptersOfNewBook > 0 && chaptersOfNewBook < targetChapters) {
        const additionalNeeded = targetChapters - chaptersOfNewBook;
        const extendedEndIdx = endIdx + additionalNeeded;
        const extendedCount = extendedEndIdx - startIdx;

        if (extendedCount <= maxCount && extendedEndIdx <= all.length) {
          endIdx = extendedEndIdx;
        } else {
          const trimmedCount = i - startIdx;
          if (trimmedCount >= minCount) {
            endIdx = i;
          }
        }
        break;
      }
    }
  };

  /**
   * If the chapter immediately after our cutoff is in the SAME book as the
   * last included chapter, and only 1-2 chapters of that book remain after
   * the cutoff, extend to finish the book cleanly.
   *
   * Example: 15-chapter day ends at Titus 2. Next chapter is Titus 3 (1 left
   * in Titus). Extend to include Titus 3 so the book ends cleanly.
   */
  const adjustForShortBookTail = (): void => {
    if (endIdx >= all.length) return;
    const nextChap = all[endIdx];
    const lastIncluded = all[endIdx - 1];
    if (!nextChap || !lastIncluded) return;
    if (nextChap.bookName !== lastIncluded.bookName) return;

    const bookInfo = BIBLE_BOOKS_IN_ORDER.find(b => b.name === nextChap.bookName);
    const bookTotal = bookInfo?.chapters ?? 99;
    const remaining = bookTotal - nextChap.chapter + 1;

    if (remaining <= 2) {
      const extendedEndIdx = endIdx + remaining;
      const extendedCount = extendedEndIdx - startIdx;
      if (extendedCount <= maxCount && extendedEndIdx <= all.length) {
        endIdx = extendedEndIdx;
      }
    }
  };

  adjustForEndingOnNewBook();
  adjustForNewBookEntries();
  adjustForShortBookTail();
  adjustForEndingOnNewBook();

  endIdx = Math.max(startIdx + 1, Math.min(endIdx, all.length));
  return all.slice(startIdx, endIdx);
}

/**
 * Pre-generates the complete personal reading plan from the given start
 * position, applying flex book-boundary logic to every day. The result is
 * cached so repeated lookups are instant.
 *
 * This is the single source of truth for personal plan daily assignments.
 * Both getPersonalPlanDayChapters and getPersonalPlanTotalDays use it.
 */
const _personalPlanCache = new Map<string, ChapterRef[][]>();

function generatePersonalPlan(
  startBook: string,
  startChapter: number,
  pace: number
): ChapterRef[][] {
  const key = `${startBook}-${startChapter}-${pace}`;
  if (_personalPlanCache.has(key)) return _personalPlanCache.get(key)!;

  const all = getAllChapters();
  const startIdx = all.findIndex(c => c.bookName === startBook && c.chapter === startChapter);
  if (startIdx === -1) return [];

  const days: ChapterRef[][] = [];
  let cursor = startIdx;

  while (cursor < all.length) {
    const dayChapters = _buildDayFromIdx(all, cursor, pace);
    if (dayChapters.length === 0) break;
    days.push(dayChapters);
    cursor += dayChapters.length;
  }

  _personalPlanCache.set(key, days);
  return days;
}

export function getPersonalPlanTotalDays(
  startBook: string,
  startChapter: number,
  pace: number
): number {
  return generatePersonalPlan(startBook, startChapter, pace).length;
}

export function getPersonalPlanDayChapters(
  startBook: string,
  startChapter: number,
  pace: number,
  dayNum: number
): ChapterRef[] {
  const plan = generatePersonalPlan(startBook, startChapter, pace);
  return plan[dayNum - 1] ?? [];
}

// ─── CYCLE-AWARE HELPERS (wrap-around support) ────────────────────────────────
// For non-Genesis starts the full Bible cycle has two phases:
//   Phase 1: startBook/startChapter → Revelation 22
//   Phase 2: Genesis 1 → chapter just before startBook/startChapter
// Genesis-start plans are unchanged (phase 2 is empty, total = phase 1 only).

const _cyclePhase2Cache = new Map<string, ChapterRef[][]>();

function getPhase2Plan(startBook: string, startChapter: number, pace: number): ChapterRef[][] {
  if (startBook === 'Genesis' && startChapter === 1) return [];
  const key = `${startBook}-${startChapter}-${pace}`;
  if (_cyclePhase2Cache.has(key)) return _cyclePhase2Cache.get(key)!;

  const startIdx = getChapterIndex(startBook, startChapter);
  const fullFromGenesis = generatePersonalPlan('Genesis', 1, pace);
  const phase2: ChapterRef[][] = [];

  for (const day of fullFromGenesis) {
    const firstIdx = getChapterIndex(day[0].bookName, day[0].chapter);
    const lastIdx  = getChapterIndex(day[day.length - 1].bookName, day[day.length - 1].chapter);

    if (lastIdx < startIdx) {
      phase2.push(day);
    } else if (firstIdx < startIdx) {
      const truncated = day.filter(c => getChapterIndex(c.bookName, c.chapter) < startIdx);
      if (truncated.length > 0) phase2.push(truncated);
      break;
    } else {
      break;
    }
  }

  _cyclePhase2Cache.set(key, phase2);
  return phase2;
}

export function getPersonalPlanCycleTotalDays(
  startBook: string,
  startChapter: number,
  pace: number
): number {
  return generatePersonalPlan(startBook, startChapter, pace).length
    + getPhase2Plan(startBook, startChapter, pace).length;
}

export function getPersonalPlanCycleDayChapters(
  startBook: string,
  startChapter: number,
  pace: number,
  dayNum: number
): ChapterRef[] {
  const phase1 = generatePersonalPlan(startBook, startChapter, pace);
  if (dayNum >= 1 && dayNum <= phase1.length) return phase1[dayNum - 1] ?? [];
  const phase2 = getPhase2Plan(startBook, startChapter, pace);
  return phase2[dayNum - phase1.length - 1] ?? [];
}

export function getPersonalPlanCycleDayStart(
  startBook: string,
  startChapter: number,
  pace: number,
  dayNum: number
): ChapterRef | null {
  if (dayNum < 1) return null;
  if (dayNum > getPersonalPlanCycleTotalDays(startBook, startChapter, pace)) return null;
  return getPersonalPlanCycleDayChapters(startBook, startChapter, pace, dayNum)[0] ?? null;
}

export function findPersonalPlanCycleDayNumber(
  startBook: string,
  startChapter: number,
  currentBook: string,
  currentChapter: number,
  pace: number
): number {
  const phase1 = generatePersonalPlan(startBook, startChapter, pace);
  for (let i = 0; i < phase1.length; i++) {
    const day = phase1[i];
    if (day[0]?.bookName === currentBook && day[0]?.chapter === currentChapter) return i + 1;
    if (day.some(c => c.bookName === currentBook && c.chapter === currentChapter)) return i + 1;
  }
  const phase2 = getPhase2Plan(startBook, startChapter, pace);
  for (let i = 0; i < phase2.length; i++) {
    const day = phase2[i];
    if (day[0]?.bookName === currentBook && day[0]?.chapter === currentChapter) return phase1.length + i + 1;
    if (day.some(c => c.bookName === currentBook && c.chapter === currentChapter)) return phase1.length + i + 1;
  }
  return 1;
}

/**
 * Builds one day's reading for a personal plan starting at (startBook, startChapter).
 * Used for browse mode (previous/next day navigation) where the cursor position
 * is known. Delegates to the same _buildDayFromIdx logic as the pre-computed plan.
 */
export function buildPersonalPlanDay(
  startBook: string,
  startChapter: number,
  pace: number
): ChapterRef[] {
  const all = getAllChapters();
  const startIdx = getChapterIndex(startBook, startChapter);
  if (startIdx === -1) return [];
  return _buildDayFromIdx(all, startIdx, pace);
}

/**
 * Returns the starting position (book + chapter) for the day AFTER the given start.
 * Wraps back to Genesis 1 after Revelation 22.
 */
export function getNextPersonalPlanStart(
  startBook: string,
  startChapter: number,
  pace: number
): ChapterRef {
  const all = getAllChapters();
  const chapters = buildPersonalPlanDay(startBook, startChapter, pace);

  if (chapters.length === 0) return { bookName: 'Genesis', chapter: 1 };

  const last = chapters[chapters.length - 1];
  const lastIdx = getChapterIndex(last.bookName, last.chapter);

  if (lastIdx === -1 || lastIdx + 1 >= all.length) {
    return { bookName: 'Genesis', chapter: 1 };
  }

  return all[lastIdx + 1];
}

/**
 * Returns the starting position (book + chapter) for the day BEFORE the given start.
 * Returns null if already at the very first chapter (cannot go further back).
 */
export function getPrevPersonalPlanStart(
  startBook: string,
  startChapter: number,
  pace: number
): ChapterRef | null {
  const all = getAllChapters();
  const startIdx = getChapterIndex(startBook, startChapter);

  if (startIdx <= 0) return null;

  const [, maxCount] = getFlexRange(pace);
  const searchFrom = Math.max(0, startIdx - maxCount - 6);

  for (let i = searchFrom; i < startIdx; i++) {
    const candidate = all[i];
    if (!candidate) continue;
    const next = getNextPersonalPlanStart(candidate.bookName, candidate.chapter, pace);
    if (next.bookName === startBook && next.chapter === startChapter) {
      return candidate;
    }
  }

  return all[Math.max(0, startIdx - pace)] ?? null;
}
