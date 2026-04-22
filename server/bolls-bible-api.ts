// Bolls.life Bible API integration for Italian, English, and Spanish text
// Free, no API key required
const BOLLS_BASE = 'https://bolls.life';

export const BOLLS_VERSION_EN = 'KJV';
export const BOLLS_VERSION_ES = 'RV1960'; // Reina Valera 1960 — bolls.life identifier (not "RVR60")
export const BOLLS_VERSION_ES_RV1909 = 'RV1909'; // Reina Valera 1909 — preferred to match IQ Bible audio
export const BOLLS_VERSION_IT = 'NR06';

interface BollsVerse {
  pk: number;
  verse: number;
  text: string;
}

// Book name to number mapping (1-indexed, 1=Genesis, 66=Revelation)
const BOOK_NUMBER_MAP: { [key: string]: number } = {
  'Genesis': 1, 'GEN': 1,
  'Exodus': 2, 'EXO': 2,
  'Leviticus': 3, 'LEV': 3,
  'Numbers': 4, 'NUM': 4,
  'Deuteronomy': 5, 'DEU': 5,
  'Joshua': 6, 'JOS': 6,
  'Judges': 7, 'JDG': 7,
  'Ruth': 8, 'RUT': 8,
  '1 Samuel': 9, '1SA': 9,
  '2 Samuel': 10, '2SA': 10,
  '1 Kings': 11, '1KI': 11,
  '2 Kings': 12, '2KI': 12,
  '1 Chronicles': 13, '1CH': 13,
  '2 Chronicles': 14, '2CH': 14,
  'Ezra': 15, 'EZR': 15,
  'Nehemiah': 16, 'NEH': 16,
  'Esther': 17, 'EST': 17,
  'Job': 18, 'JOB': 18,
  'Psalms': 19, 'PSA': 19, 'Psalm': 19,
  'Proverbs': 20, 'PRO': 20,
  'Ecclesiastes': 21, 'ECC': 21,
  'Song of Solomon': 22, 'SNG': 22, 'Song of Songs': 22,
  'Isaiah': 23, 'ISA': 23,
  'Jeremiah': 24, 'JER': 24,
  'Lamentations': 25, 'LAM': 25,
  'Ezekiel': 26, 'EZK': 26,
  'Daniel': 27, 'DAN': 27,
  'Hosea': 28, 'HOS': 28,
  'Joel': 29, 'JOL': 29,
  'Amos': 30, 'AMO': 30,
  'Obadiah': 31, 'OBA': 31,
  'Jonah': 32, 'JON': 32,
  'Micah': 33, 'MIC': 33,
  'Nahum': 34, 'NAM': 34,
  'Habakkuk': 35, 'HAB': 35,
  'Zephaniah': 36, 'ZEP': 36,
  'Haggai': 37, 'HAG': 37,
  'Zechariah': 38, 'ZEC': 38,
  'Malachi': 39, 'MAL': 39,
  'Matthew': 40, 'MAT': 40,
  'Mark': 41, 'MRK': 41,
  'Luke': 42, 'LUK': 42,
  'John': 43, 'JHN': 43,
  'Acts': 44, 'ACT': 44,
  'Romans': 45, 'ROM': 45,
  '1 Corinthians': 46, '1CO': 46, 'I Corinthians': 46,
  '2 Corinthians': 47, '2CO': 47, 'II Corinthians': 47,
  'Galatians': 48, 'GAL': 48,
  'Ephesians': 49, 'EPH': 49,
  'Philippians': 50, 'PHP': 50,
  'Colossians': 51, 'COL': 51,
  '1 Thessalonians': 52, '1TH': 52, 'I Thessalonians': 52,
  '2 Thessalonians': 53, '2TH': 53, 'II Thessalonians': 53,
  '1 Timothy': 54, '1TI': 54, 'I Timothy': 54,
  '2 Timothy': 55, '2TI': 55, 'II Timothy': 55,
  'Titus': 56, 'TIT': 56,
  'Philemon': 57, 'PHM': 57,
  'Hebrews': 58, 'HEB': 58,
  'James': 59, 'JAS': 59,
  '1 Peter': 60, '1PE': 60, 'I Peter': 60,
  '2 Peter': 61, '2PE': 61, 'II Peter': 61,
  '1 John': 62, '1JN': 62, 'I John': 62,
  '2 John': 63, '2JN': 63, 'II John': 63,
  '3 John': 64, '3JN': 64, 'III John': 64,
  'Jude': 65, 'JUD': 65,
  'Revelation': 66, 'REV': 66
};

export function getBookNumber(bookName: string): number | null {
  if (BOOK_NUMBER_MAP[bookName]) {
    return BOOK_NUMBER_MAP[bookName];
  }
  
  const lowerName = bookName.toLowerCase();
  for (const [key, value] of Object.entries(BOOK_NUMBER_MAP)) {
    if (key.toLowerCase() === lowerName) {
      return value;
    }
  }
  
  return null;
}

export async function getChapterText(
  bookName: string,
  chapter: number,
  version: string = 'NR06'
): Promise<{ text: string; verses: BollsVerse[] } | null> {
  try {
    const bookNumber = getBookNumber(bookName);
    if (!bookNumber) {
      console.error(`[BollsBible] Unknown book: ${bookName}`);
      return null;
    }

    const url = `${BOLLS_BASE}/get-chapter/${version}/${bookNumber}/${chapter}/`;
    console.log(`[BollsBible] Fetching: ${url}`);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      console.error(`[BollsBible] API error: ${response.status}`);
      return null;
    }

    const verses = await response.json() as BollsVerse[];
    
    if (!verses || verses.length === 0) {
      return null;
    }

    const text = verses
      .map(v => {
        const clean = v.text
          .replace(/<S>\d+<\/S>/g, '')
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        return `${v.verse}. ${clean}`;
      })
      .join('\n');

    return { text, verses };
  } catch (error) {
    console.error('[BollsBible] Error fetching chapter:', error);
    return null;
  }
}

export function getVersionInfo() {
  return {
    id: 'NR06',
    name: 'Nuova Riveduta 2006',
    language: 'it',
    copyright: 'Nuova Riveduta 2006 - Geneva Bible Society'
  };
}
