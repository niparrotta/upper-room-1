const BIBLE_API_BASE = 'https://api.scripture.api.bible/v1';
const BIBLE_API_KEY = process.env.BIBLE_APP_API_KEY || '';

const KJV_BIBLE_ID = 'de4e12af7f28f599-02';
const RVR_BIBLE_ID = '592420522e16049f-01';
const NR2006_BIBLE_ID = '41aa925271d2c823-01';

interface BibleBook {
  id: string;
  bibleId: string;
  abbreviation: string;
  name: string;
  nameLong: string;
}

interface BibleChapter {
  id: string;
  bibleId: string;
  bookId: string;
  number: string;
  reference: string;
}

interface ChapterContent {
  id: string;
  bibleId: string;
  bookId: string;
  number: string;
  content: string;
  reference: string;
  copyright: string;
}

export function getBibleIdForLanguage(language: string): string {
  switch (language) {
    case 'es':
      return RVR_BIBLE_ID;
    case 'it':
      return NR2006_BIBLE_ID;
    case 'en':
    default:
      return KJV_BIBLE_ID;
  }
}

export async function fetchBibleBooks(language: string = 'en'): Promise<BibleBook[]> {
  if (!BIBLE_API_KEY) {
    throw new Error('Bible API key not configured');
  }

  const bibleId = getBibleIdForLanguage(language);
  
  const response = await fetch(`${BIBLE_API_BASE}/bibles/${bibleId}/books`, {
    headers: {
      'api-key': BIBLE_API_KEY
    }
  });

  if (!response.ok) {
    throw new Error(`Bible API error: ${response.status}`);
  }

  const data = await response.json();
  return data.data;
}

export async function fetchBookChapters(bookId: string, language: string = 'en'): Promise<BibleChapter[]> {
  if (!BIBLE_API_KEY) {
    throw new Error('Bible API key not configured');
  }

  const bibleId = getBibleIdForLanguage(language);
  
  const response = await fetch(`${BIBLE_API_BASE}/bibles/${bibleId}/books/${bookId}/chapters`, {
    headers: {
      'api-key': BIBLE_API_KEY
    }
  });

  if (!response.ok) {
    throw new Error(`Bible API error: ${response.status}`);
  }

  const data = await response.json();
  return data.data.filter((ch: BibleChapter) => ch.number !== 'intro');
}

export async function fetchChapterContent(chapterId: string, language: string = 'en'): Promise<ChapterContent> {
  if (!BIBLE_API_KEY) {
    throw new Error('Bible API key not configured');
  }

  const bibleId = getBibleIdForLanguage(language);
  
  const response = await fetch(`${BIBLE_API_BASE}/bibles/${bibleId}/chapters/${chapterId}?content-type=text&include-notes=false&include-titles=true&include-chapter-numbers=false&include-verse-numbers=true`, {
    headers: {
      'api-key': BIBLE_API_KEY
    }
  });

  if (!response.ok) {
    throw new Error(`Bible API error: ${response.status}`);
  }

  const data = await response.json();
  return data.data;
}

export async function searchBible(query: string, language: string = 'en'): Promise<any> {
  if (!BIBLE_API_KEY) {
    throw new Error('Bible API key not configured');
  }

  const bibleId = getBibleIdForLanguage(language);
  
  const response = await fetch(`${BIBLE_API_BASE}/bibles/${bibleId}/search?query=${encodeURIComponent(query)}`, {
    headers: {
      'api-key': BIBLE_API_KEY
    }
  });

  if (!response.ok) {
    throw new Error(`Bible API error: ${response.status}`);
  }

  const data = await response.json();
  return data.data;
}
