// IQ Bible API integration for audio narration
import { storage } from './storage';

const IQ_BIBLE_BASE = 'https://iq-bible.p.rapidapi.com';
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY || '';
const RAPIDAPI_HOST = 'iq-bible.p.rapidapi.com';

// In-memory cache for audio URLs (fast lookups within a server session)
// Key format: "bookId-chapterId-versionId", Value: { url: string, cachedAt: number }
const audioCache = new Map<string, { url: string; cachedAt: number }>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface AudioNarrationResponse {
  fileName: string;
}

interface VerseResponse {
  id: string;
  b: string;
  c: string;
  v: string;
  t: string;
}

// Book ID mapping from standard names to IQ Bible numeric IDs
const BOOK_ID_MAP: { [key: string]: string } = {
  'Genesis': '01', 'GEN': '01',
  'Exodus': '02', 'EXO': '02',
  'Leviticus': '03', 'LEV': '03',
  'Numbers': '04', 'NUM': '04',
  'Deuteronomy': '05', 'DEU': '05',
  'Joshua': '06', 'JOS': '06',
  'Judges': '07', 'JDG': '07',
  'Ruth': '08', 'RUT': '08',
  '1 Samuel': '09', '1SA': '09',
  '2 Samuel': '10', '2SA': '10',
  '1 Kings': '11', '1KI': '11',
  '2 Kings': '12', '2KI': '12',
  '1 Chronicles': '13', '1CH': '13',
  '2 Chronicles': '14', '2CH': '14',
  'Ezra': '15', 'EZR': '15',
  'Nehemiah': '16', 'NEH': '16',
  'Esther': '17', 'EST': '17',
  'Job': '18', 'JOB': '18',
  'Psalms': '19', 'PSA': '19', 'Psalm': '19',
  'Proverbs': '20', 'PRO': '20',
  'Ecclesiastes': '21', 'ECC': '21',
  'Song of Solomon': '22', 'SNG': '22', 'Song of Songs': '22',
  'Isaiah': '23', 'ISA': '23',
  'Jeremiah': '24', 'JER': '24',
  'Lamentations': '25', 'LAM': '25',
  'Ezekiel': '26', 'EZK': '26',
  'Daniel': '27', 'DAN': '27',
  'Hosea': '28', 'HOS': '28',
  'Joel': '29', 'JOL': '29',
  'Amos': '30', 'AMO': '30',
  'Obadiah': '31', 'OBA': '31',
  'Jonah': '32', 'JON': '32',
  'Micah': '33', 'MIC': '33',
  'Nahum': '34', 'NAM': '34',
  'Habakkuk': '35', 'HAB': '35',
  'Zephaniah': '36', 'ZEP': '36',
  'Haggai': '37', 'HAG': '37',
  'Zechariah': '38', 'ZEC': '38',
  'Malachi': '39', 'MAL': '39',
  'Matthew': '40', 'MAT': '40',
  'Mark': '41', 'MRK': '41',
  'Luke': '42', 'LUK': '42',
  'John': '43', 'JHN': '43',
  'Acts': '44', 'ACT': '44',
  'Romans': '45', 'ROM': '45',
  'I Corinthians': '46', '1CO': '46', '1 Corinthians': '46',
  'II Corinthians': '47', '2CO': '47', '2 Corinthians': '47',
  'Galatians': '48', 'GAL': '48',
  'Ephesians': '49', 'EPH': '49',
  'Philippians': '50', 'PHP': '50',
  'Colossians': '51', 'COL': '51',
  'I Thessalonians': '52', '1TH': '52', '1 Thessalonians': '52',
  'II Thessalonians': '53', '2TH': '53', '2 Thessalonians': '53',
  'I Timothy': '54', '1TI': '54', '1 Timothy': '54',
  'II Timothy': '55', '2TI': '55', '2 Timothy': '55',
  'Titus': '56', 'TIT': '56',
  'Philemon': '57', 'PHM': '57',
  'Hebrews': '58', 'HEB': '58',
  'James': '59', 'JAS': '59',
  'I Peter': '60', '1PE': '60', '1 Peter': '60',
  'II Peter': '61', '2PE': '61', '2 Peter': '61',
  'I John': '62', '1JN': '62', '1 John': '62',
  'II John': '63', '2JN': '63', '2 John': '63',
  'III John': '64', '3JN': '64', '3 John': '64',
  'Jude': '65', 'JUD': '65',
  'Revelation': '66', 'REV': '66'
};

export function getBookId(bookName: string): string | null {
  // Try direct lookup
  if (BOOK_ID_MAP[bookName]) {
    return BOOK_ID_MAP[bookName];
  }
  
  // Try case-insensitive match
  const lowerName = bookName.toLowerCase();
  for (const [key, value] of Object.entries(BOOK_ID_MAP)) {
    if (key.toLowerCase() === lowerName) {
      return value;
    }
  }
  
  return null;
}

export function isConfigured(): boolean {
  return true; // WordProject CDN is always available as a fallback for English and Spanish
}

// WordProject audio CDN — no API key required, free public domain
// Version 1 = English KJV, Version 6 = Spanish Reina-Valera 1909
const WORDPROJECT_BASE = 'https://www.wordproaudio.net/bibles/app/audio';
const WORDPROJECT_VERSION: Record<string, number> = { kjv: 1, rv1909: 6 };

export function getWordProjectAudioUrl(bookId: string, chapterId: number, versionId: string): string | null {
  const version = WORDPROJECT_VERSION[versionId];
  if (!version) return null;
  const bookNum = parseInt(bookId, 10);
  if (!bookNum) return null;
  return `${WORDPROJECT_BASE}/${version}/${bookNum}/${chapterId}.mp3`;
}

export async function getAudioNarration(
  bookId: string, 
  chapterId: number, 
  versionId: string = 'kjv'
): Promise<string | null> {
  const cacheKey = `${bookId}-${chapterId}-${versionId}`;

  // 1. Check in-memory cache first (fastest)
  const cached = audioCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.url;
  }

  // 2. Check persistent DB cache (survives restarts and API outages)
  const dbCached = await storage.getCachedAudioUrl(cacheKey);
  if (dbCached) {
    audioCache.set(cacheKey, { url: dbCached, cachedAt: Date.now() });
  }

  // 3. Try the live API if key is available
  if (RAPIDAPI_KEY) {
    try {
      const chapterStr = chapterId.toString().padStart(2, '0');
      const url = `${IQ_BIBLE_BASE}/GetAudioNarration?bookId=${bookId}&chapterId=${chapterStr}&versionId=${versionId}`;
      console.log(`[IQBible] Fetching audio: ${url}`);

      const response = await fetch(url, {
        headers: { 'x-rapidapi-host': RAPIDAPI_HOST, 'x-rapidapi-key': RAPIDAPI_KEY }
      });

      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await response.json() as AudioNarrationResponse;
          const audioUrl = data.fileName || null;
          if (audioUrl) {
            audioCache.set(cacheKey, { url: audioUrl, cachedAt: Date.now() });
            storage.setCachedAudioUrl(cacheKey, audioUrl).catch(() => {});
            return audioUrl;
          }
        } else {
          const body = await response.text();
          console.error(`[IQBible] API returned non-JSON. Key may be invalid or API server is down. Preview: ${body.slice(0, 120)}`);
        }
      } else {
        console.error(`[IQBible] API error: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error('[IQBible] Error fetching audio:', error);
    }
  }

  // 4. Try WordProject CDN as a free fallback (no API key required)
  const wordProjectUrl = getWordProjectAudioUrl(bookId, chapterId, versionId);
  if (wordProjectUrl) {
    console.log(`[IQBible] IQ Bible unavailable — using WordProject fallback for ${cacheKey}`);
    storage.setCachedAudioUrl(cacheKey, wordProjectUrl).catch(() => {});
    audioCache.set(cacheKey, { url: wordProjectUrl, cachedAt: Date.now() });
    return wordProjectUrl;
  }

  // 5. Last resort: return whatever is in DB cache
  if (dbCached) {
    console.log(`[IQBible] Serving ${cacheKey} from persistent DB cache`);
    return dbCached;
  }

  return null;
}

export async function getChapter(
  bookId: string,
  chapterId: number,
  versionId: string = 'kjv'
): Promise<VerseResponse[] | null> {
  if (!RAPIDAPI_KEY) {
    console.error('[IQBible] RapidAPI key not configured');
    return null;
  }

  try {
    const chapterStr = chapterId.toString().padStart(2, '0');
    const url = `${IQ_BIBLE_BASE}/GetChapter?bookId=${bookId}&chapterId=${chapterStr}&versionId=${versionId}`;
    
    const response = await fetch(url, {
      headers: {
        'x-rapidapi-host': RAPIDAPI_HOST,
        'x-rapidapi-key': RAPIDAPI_KEY
      }
    });

    if (!response.ok) {
      console.error(`[IQBible] API error: ${response.status} ${response.statusText}`);
      return null;
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const body = await response.text();
      console.error(`[IQBible] Chapter API returned non-JSON (${contentType}). RapidAPI key may be expired or rate-limited. Preview: ${body.slice(0, 120)}`);
      return null;
    }

    const data = await response.json() as VerseResponse[];
    return data;
  } catch (error) {
    console.error('[IQBible] Error fetching chapter:', error);
    return null;
  }
}

// Map version IDs between api.bible and IQ Bible
export function mapVersionId(apiBibleVersion: string): string {
  // IQ Bible supports: kjv, rv1909 (Spanish), svd (Arabic)
  // Default to KJV for English
  if (apiBibleVersion.includes('rv') || apiBibleVersion.includes('spa')) {
    return 'rv1909';
  }
  return 'kjv';
}

// Health check: tests IQ Bible API and WordProject fallback
export async function checkIQBibleHealth(): Promise<{ ok: boolean; status: string; detail: string }> {
  // Always test WordProject fallback first
  const wpUrl = getWordProjectAudioUrl('01', 1, 'kjv');
  let wpOk = false;
  if (wpUrl) {
    try {
      const wpRes = await fetch(wpUrl, { method: 'HEAD' });
      wpOk = wpRes.ok;
    } catch {}
  }

  // Then test IQ Bible primary API
  if (RAPIDAPI_KEY) {
    try {
      const response = await fetch(
        `${IQ_BIBLE_BASE}/GetAudioNarration?bookId=01&chapterId=01&versionId=kjv`,
        { headers: { 'x-rapidapi-host': RAPIDAPI_HOST, 'x-rapidapi-key': RAPIDAPI_KEY } }
      );
      const contentType = response.headers.get('content-type') || '';
      if (response.status === 401 || response.status === 403) {
        const msg = `IQ Bible key rejected (HTTP ${response.status}). Update RAPIDAPI_KEY at rapidapi.com.`;
        return { ok: wpOk, status: wpOk ? 'FALLBACK_OK' : 'KEY_INVALID', detail: wpOk ? `${msg} Audio is serving from WordProject backup.` : msg };
      }
      if (contentType.includes('application/json')) {
        return { ok: true, status: 'OK', detail: 'IQ Bible API is healthy and returning audio URLs.' };
      }
      const body = await response.text();
      const reason = body.includes('mysqli') || body.includes('database')
        ? 'IQ Bible server has a database error (their problem — wait for them to fix it).'
        : `IQ Bible returned unexpected response.`;
      return { ok: wpOk, status: wpOk ? 'FALLBACK_OK' : 'API_SERVER_DOWN', detail: wpOk ? `${reason} Audio is serving from WordProject backup (KJV + Spanish).` : reason };
    } catch (err: any) {
      return { ok: wpOk, status: wpOk ? 'FALLBACK_OK' : 'NETWORK_ERROR', detail: wpOk ? `IQ Bible unreachable. Audio is serving from WordProject backup.` : err.message };
    }
  }

  return { ok: wpOk, status: wpOk ? 'FALLBACK_OK' : 'NO_KEY', detail: wpOk ? 'No IQ Bible key set. Audio is serving from WordProject backup (KJV + Spanish).' : 'No IQ Bible key and WordProject is unreachable.' };
}

// Get IQ Bible version ID for a user's language preference
export function getVersionIdForLanguage(language: string): string {
  // IQ Bible supports: kjv (English), rv1909 (Spanish Reina-Valera), svd (Arabic)
  // Italian not supported - falls back to English
  const langLower = language.toLowerCase();
  
  if (langLower === 'es' || langLower === 'spanish' || langLower.startsWith('es-')) {
    return 'rv1909'; // Spanish Reina-Valera 1909
  }
  
  // Italian and other languages fall back to English KJV
  return 'kjv';
}
