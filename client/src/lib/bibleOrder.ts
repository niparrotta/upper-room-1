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
  const all = getAllChapters();
  const startIdx = all.findIndex(c => c.bookName === startBook && c.chapter === startChapter);
  const currentIdx = all.findIndex(c => c.bookName === currentBook && c.chapter === currentChapter);
  if (startIdx === -1 || currentIdx === -1) return 1;
  const relative = currentIdx - startIdx;
  if (relative < 0) return 1;
  return Math.floor(relative / pace) + 1;
}

export function getPersonalPlanTotalDays(
  startBook: string,
  startChapter: number,
  pace: number
): number {
  const all = getAllChapters();
  const startIdx = all.findIndex(c => c.bookName === startBook && c.chapter === startChapter);
  if (startIdx === -1) return 0;
  return Math.ceil((all.length - startIdx) / pace);
}

export function getPersonalPlanDayChapters(
  startBook: string,
  startChapter: number,
  pace: number,
  dayNum: number
): ChapterRef[] {
  const all = getAllChapters();
  const startIdx = all.findIndex(c => c.bookName === startBook && c.chapter === startChapter);
  if (startIdx === -1) return [];
  const dayStartIdx = startIdx + (dayNum - 1) * pace;
  return all.slice(dayStartIdx, dayStartIdx + pace);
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
 * Builds one day's reading for a personal plan starting at (startBook, startChapter).
 * Applies smart book-transition logic:
 *   - Never ends on Ch 1 or Ch 2 of a new book (highest priority)
 *   - If a new book begins within the reading, includes at least 3 chapters (when possible)
 *   - Stays within the flexibility range for the given pace
 */
export function buildPersonalPlanDay(
  startBook: string,
  startChapter: number,
  pace: number
): ChapterRef[] {
  const all = getAllChapters();
  const startIdx = getChapterIndex(startBook, startChapter);
  if (startIdx === -1) return [];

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

    const newBookFirstIdx = endIdx - lastChap.chapter;
    const trimmedCount = newBookFirstIdx - startIdx;

    const bookInfo = BIBLE_BOOKS_IN_ORDER.find(b => b.name === lastChap.bookName);
    const bookTotal = bookInfo?.chapters ?? 3;
    const chaptersToInclude = Math.min(3, bookTotal);
    const chaptersNeeded = chaptersToInclude - lastChap.chapter;
    const extendedEndIdx = endIdx + chaptersNeeded;
    const extendedCount = extendedEndIdx - startIdx;

    if (trimmedCount >= minCount && trimmedCount >= 1) {
      endIdx = newBookFirstIdx;
    } else if (extendedCount <= maxCount && extendedEndIdx <= all.length) {
      endIdx = extendedEndIdx;
    } else if (trimmedCount >= 1) {
      endIdx = newBookFirstIdx;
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

  adjustForEndingOnNewBook();
  adjustForNewBookEntries();
  adjustForEndingOnNewBook();

  endIdx = Math.max(startIdx + 1, Math.min(endIdx, all.length));
  return all.slice(startIdx, endIdx);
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
