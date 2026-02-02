import { READING_PLAN, DayReading } from './readingPlan';

export interface ChapterGroup {
  start: number;
  end: number;
}

export interface BookCurriculum {
  name: string;
  totalChapters: number;
  groups: ChapterGroup[];
}

function extractBookGroupings(): Map<string, ChapterGroup[]> {
  const bookGroups = new Map<string, ChapterGroup[]>();
  
  for (const day of READING_PLAN) {
    for (const reading of day.readings) {
      const existing = bookGroups.get(reading.book) || [];
      existing.push({ start: reading.startChapter, end: reading.endChapter });
      bookGroups.set(reading.book, existing);
    }
  }
  
  return bookGroups;
}

const BOOK_GROUPS = extractBookGroupings();

export const BIBLE_CURRICULUM: { [testament: string]: BookCurriculum[] } = {
  "Old Testament": [
    { name: "Genesis", totalChapters: 50, groups: BOOK_GROUPS.get("Genesis") || [] },
    { name: "Exodus", totalChapters: 40, groups: BOOK_GROUPS.get("Exodus") || [] },
    { name: "Leviticus", totalChapters: 27, groups: BOOK_GROUPS.get("Leviticus") || [] },
    { name: "Numbers", totalChapters: 36, groups: BOOK_GROUPS.get("Numbers") || [] },
    { name: "Deuteronomy", totalChapters: 34, groups: BOOK_GROUPS.get("Deuteronomy") || [] },
    { name: "Joshua", totalChapters: 24, groups: BOOK_GROUPS.get("Joshua") || [] },
    { name: "Judges", totalChapters: 21, groups: BOOK_GROUPS.get("Judges") || [] },
    { name: "Ruth", totalChapters: 4, groups: BOOK_GROUPS.get("Ruth") || [] },
    { name: "1 Samuel", totalChapters: 31, groups: BOOK_GROUPS.get("1 Samuel") || [] },
    { name: "2 Samuel", totalChapters: 24, groups: BOOK_GROUPS.get("2 Samuel") || [] },
    { name: "1 Kings", totalChapters: 22, groups: BOOK_GROUPS.get("1 Kings") || [] },
    { name: "2 Kings", totalChapters: 25, groups: BOOK_GROUPS.get("2 Kings") || [] },
    { name: "1 Chronicles", totalChapters: 29, groups: BOOK_GROUPS.get("1 Chronicles") || [] },
    { name: "2 Chronicles", totalChapters: 36, groups: BOOK_GROUPS.get("2 Chronicles") || [] },
    { name: "Ezra", totalChapters: 10, groups: BOOK_GROUPS.get("Ezra") || [] },
    { name: "Nehemiah", totalChapters: 13, groups: BOOK_GROUPS.get("Nehemiah") || [] },
    { name: "Esther", totalChapters: 10, groups: BOOK_GROUPS.get("Esther") || [] },
    { name: "Job", totalChapters: 42, groups: BOOK_GROUPS.get("Job") || [] },
    { name: "Psalms", totalChapters: 150, groups: BOOK_GROUPS.get("Psalms") || [] },
    { name: "Proverbs", totalChapters: 31, groups: BOOK_GROUPS.get("Proverbs") || [] },
    { name: "Ecclesiastes", totalChapters: 12, groups: BOOK_GROUPS.get("Ecclesiastes") || [] },
    { name: "Song of Solomon", totalChapters: 8, groups: BOOK_GROUPS.get("Song of Solomon") || [] },
    { name: "Isaiah", totalChapters: 66, groups: BOOK_GROUPS.get("Isaiah") || [] },
    { name: "Jeremiah", totalChapters: 52, groups: BOOK_GROUPS.get("Jeremiah") || [] },
    { name: "Lamentations", totalChapters: 5, groups: BOOK_GROUPS.get("Lamentations") || [] },
    { name: "Ezekiel", totalChapters: 48, groups: BOOK_GROUPS.get("Ezekiel") || [] },
    { name: "Daniel", totalChapters: 12, groups: BOOK_GROUPS.get("Daniel") || [] },
    { name: "Hosea", totalChapters: 14, groups: BOOK_GROUPS.get("Hosea") || [] },
    { name: "Joel", totalChapters: 3, groups: BOOK_GROUPS.get("Joel") || [] },
    { name: "Amos", totalChapters: 9, groups: BOOK_GROUPS.get("Amos") || [] },
    { name: "Obadiah", totalChapters: 1, groups: BOOK_GROUPS.get("Obadiah") || [] },
    { name: "Jonah", totalChapters: 4, groups: BOOK_GROUPS.get("Jonah") || [] },
    { name: "Micah", totalChapters: 7, groups: BOOK_GROUPS.get("Micah") || [] },
    { name: "Nahum", totalChapters: 3, groups: BOOK_GROUPS.get("Nahum") || [] },
    { name: "Habakkuk", totalChapters: 3, groups: BOOK_GROUPS.get("Habakkuk") || [] },
    { name: "Zephaniah", totalChapters: 3, groups: BOOK_GROUPS.get("Zephaniah") || [] },
    { name: "Haggai", totalChapters: 2, groups: BOOK_GROUPS.get("Haggai") || [] },
    { name: "Zechariah", totalChapters: 14, groups: BOOK_GROUPS.get("Zechariah") || [] },
    { name: "Malachi", totalChapters: 4, groups: BOOK_GROUPS.get("Malachi") || [] },
  ],
  "New Testament": [
    { name: "Matthew", totalChapters: 28, groups: BOOK_GROUPS.get("Matthew") || [] },
    { name: "Mark", totalChapters: 16, groups: BOOK_GROUPS.get("Mark") || [] },
    { name: "Luke", totalChapters: 24, groups: BOOK_GROUPS.get("Luke") || [] },
    { name: "John", totalChapters: 21, groups: BOOK_GROUPS.get("John") || [] },
    { name: "Acts", totalChapters: 28, groups: BOOK_GROUPS.get("Acts") || [] },
    { name: "Romans", totalChapters: 16, groups: BOOK_GROUPS.get("Romans") || [] },
    { name: "1 Corinthians", totalChapters: 16, groups: BOOK_GROUPS.get("1 Corinthians") || [] },
    { name: "2 Corinthians", totalChapters: 13, groups: BOOK_GROUPS.get("2 Corinthians") || [] },
    { name: "Galatians", totalChapters: 6, groups: BOOK_GROUPS.get("Galatians") || [] },
    { name: "Ephesians", totalChapters: 6, groups: BOOK_GROUPS.get("Ephesians") || [] },
    { name: "Philippians", totalChapters: 4, groups: BOOK_GROUPS.get("Philippians") || [] },
    { name: "Colossians", totalChapters: 4, groups: BOOK_GROUPS.get("Colossians") || [] },
    { name: "1 Thessalonians", totalChapters: 5, groups: BOOK_GROUPS.get("1 Thessalonians") || [] },
    { name: "2 Thessalonians", totalChapters: 3, groups: BOOK_GROUPS.get("2 Thessalonians") || [] },
    { name: "1 Timothy", totalChapters: 6, groups: BOOK_GROUPS.get("1 Timothy") || [] },
    { name: "2 Timothy", totalChapters: 4, groups: BOOK_GROUPS.get("2 Timothy") || [] },
    { name: "Titus", totalChapters: 3, groups: BOOK_GROUPS.get("Titus") || [] },
    { name: "Philemon", totalChapters: 1, groups: BOOK_GROUPS.get("Philemon") || [] },
    { name: "Hebrews", totalChapters: 13, groups: BOOK_GROUPS.get("Hebrews") || [] },
    { name: "James", totalChapters: 5, groups: BOOK_GROUPS.get("James") || [] },
    { name: "1 Peter", totalChapters: 5, groups: BOOK_GROUPS.get("1 Peter") || [] },
    { name: "2 Peter", totalChapters: 3, groups: BOOK_GROUPS.get("2 Peter") || [] },
    { name: "1 John", totalChapters: 5, groups: BOOK_GROUPS.get("1 John") || [] },
    { name: "2 John", totalChapters: 1, groups: BOOK_GROUPS.get("2 John") || [] },
    { name: "3 John", totalChapters: 1, groups: BOOK_GROUPS.get("3 John") || [] },
    { name: "Jude", totalChapters: 1, groups: BOOK_GROUPS.get("Jude") || [] },
    { name: "Revelation", totalChapters: 22, groups: BOOK_GROUPS.get("Revelation") || [] },
  ],
};

export function getBookGroups(bookName: string): ChapterGroup[] {
  for (const testament of Object.values(BIBLE_CURRICULUM)) {
    const book = testament.find(b => b.name === bookName);
    if (book) {
      return book.groups;
    }
  }
  return [];
}

export function getBookTotalChapters(bookName: string): number {
  for (const testament of Object.values(BIBLE_CURRICULUM)) {
    const book = testament.find(b => b.name === bookName);
    if (book) {
      return book.totalChapters;
    }
  }
  return 0;
}
