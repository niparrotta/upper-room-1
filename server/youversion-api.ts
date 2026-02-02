const YOUVERSION_API_KEY = process.env.YOUVERSION_API_KEY;
const BASE_URL = 'https://api.youversion.com/v1';

interface PassageResponse {
  id: string;
  content: string;
}

const BOOK_CODE_MAP: { [key: string]: string } = {
  'genesis': 'GEN', 'exodus': 'EXO', 'leviticus': 'LEV', 'numbers': 'NUM',
  'deuteronomy': 'DEU', 'joshua': 'JOS', 'judges': 'JDG', 'ruth': 'RUT',
  '1 samuel': '1SA', '2 samuel': '2SA', '1 kings': '1KI', '2 kings': '2KI',
  '1 chronicles': '1CH', '2 chronicles': '2CH', 'ezra': 'EZR', 'nehemiah': 'NEH',
  'esther': 'EST', 'job': 'JOB', 'psalms': 'PSA', 'proverbs': 'PRO',
  'ecclesiastes': 'ECC', 'song of solomon': 'SNG', 'isaiah': 'ISA', 'jeremiah': 'JER',
  'lamentations': 'LAM', 'ezekiel': 'EZK', 'daniel': 'DAN', 'hosea': 'HOS',
  'joel': 'JOL', 'amos': 'AMO', 'obadiah': 'OBA', 'jonah': 'JON',
  'micah': 'MIC', 'nahum': 'NAM', 'habakkuk': 'HAB', 'zephaniah': 'ZEP',
  'haggai': 'HAG', 'zechariah': 'ZEC', 'malachi': 'MAL',
  'matthew': 'MAT', 'mark': 'MRK', 'luke': 'LUK', 'john': 'JHN',
  'acts': 'ACT', 'romans': 'ROM', '1 corinthians': '1CO', '2 corinthians': '2CO',
  'galatians': 'GAL', 'ephesians': 'EPH', 'philippians': 'PHP', 'colossians': 'COL',
  '1 thessalonians': '1TH', '2 thessalonians': '2TH', '1 timothy': '1TI', '2 timothy': '2TI',
  'titus': 'TIT', 'philemon': 'PHM', 'hebrews': 'HEB', 'james': 'JAS',
  '1 peter': '1PE', '2 peter': '2PE', '1 john': '1JN', '2 john': '2JN',
  '3 john': '3JN', 'jude': 'JUD', 'revelation': 'REV'
};

const VERSION_MAP: { [key: string]: { id: number; name: string } } = {
  'en': { id: 12, name: 'ASV' },
  'es': { id: 147, name: 'RVES' },
  'it': { id: 54, name: 'DB1885' }
};

function getBookCode(bookName: string): string | null {
  const normalized = bookName.toLowerCase().trim();
  return BOOK_CODE_MAP[normalized] || null;
}

export async function getChapterText(
  bookName: string,
  chapter: number,
  language: string = 'en'
): Promise<{ text: string; version: string } | null> {
  if (!YOUVERSION_API_KEY) {
    console.error('YouVersion API key not configured');
    return null;
  }

  const bookCode = getBookCode(bookName);
  if (!bookCode) {
    console.error(`Unknown book: ${bookName}`);
    return null;
  }

  const versionInfo = VERSION_MAP[language] || VERSION_MAP['en'];
  const reference = `${bookCode}.${chapter}`;
  const url = `${BASE_URL}/bibles/${versionInfo.id}/passages/${reference}?format=text`;

  try {
    const response = await fetch(url, {
      headers: {
        'X-YVP-App-Key': YOUVERSION_API_KEY
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`YouVersion API error: ${response.status} - ${errorText}`);
      return null;
    }

    const data: PassageResponse = await response.json();
    return {
      text: data.content,
      version: versionInfo.name
    };
  } catch (error) {
    console.error('Error fetching from YouVersion API:', error);
    return null;
  }
}

export function getSupportedLanguages(): string[] {
  return Object.keys(VERSION_MAP);
}

export function getVersionForLanguage(language: string): { id: number; name: string } {
  return VERSION_MAP[language] || VERSION_MAP['en'];
}
