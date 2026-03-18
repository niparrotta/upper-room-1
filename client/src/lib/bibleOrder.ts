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
