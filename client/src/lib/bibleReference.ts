import { BIBLE_CURRICULUM } from "@/lib/bibleCurriculum";
import type { BookCurriculum } from "@/lib/bibleCurriculum";

export const BOOK_ALIASES: Record<string, string> = {
  'ge': 'Genesis', 'gen': 'Genesis',
  'ex': 'Exodus', 'exo': 'Exodus', 'exod': 'Exodus',
  'lev': 'Leviticus', 'lv': 'Leviticus',
  'num': 'Numbers', 'nm': 'Numbers', 'nb': 'Numbers',
  'deut': 'Deuteronomy', 'dt': 'Deuteronomy', 'deu': 'Deuteronomy',
  'josh': 'Joshua', 'jos': 'Joshua', 'jsh': 'Joshua',
  'jdg': 'Judges', 'judg': 'Judges', 'jg': 'Judges',
  'rth': 'Ruth', 'ru': 'Ruth',
  '1sa': '1 Samuel', '1sam': '1 Samuel', '1sm': '1 Samuel',
  '2sa': '2 Samuel', '2sam': '2 Samuel', '2sm': '2 Samuel',
  '1ki': '1 Kings', '1kgs': '1 Kings', '1kin': '1 Kings',
  '2ki': '2 Kings', '2kgs': '2 Kings', '2kin': '2 Kings',
  '1ch': '1 Chronicles', '1chr': '1 Chronicles', '1chron': '1 Chronicles',
  '2ch': '2 Chronicles', '2chr': '2 Chronicles', '2chron': '2 Chronicles',
  'ezra': 'Ezra', 'ezr': 'Ezra',
  'neh': 'Nehemiah', 'ne': 'Nehemiah',
  'esth': 'Esther', 'est': 'Esther',
  'job': 'Job', 'jb': 'Job',
  'ps': 'Psalms', 'psa': 'Psalms', 'psalm': 'Psalms', 'pss': 'Psalms', 'psm': 'Psalms',
  'prov': 'Proverbs', 'pro': 'Proverbs', 'prv': 'Proverbs', 'pr': 'Proverbs',
  'eccl': 'Ecclesiastes', 'ecc': 'Ecclesiastes', 'qoh': 'Ecclesiastes',
  'song': 'Song of Solomon', 'sos': 'Song of Solomon', 'sg': 'Song of Solomon', 'sol': 'Song of Solomon', 'ss': 'Song of Solomon',
  'isa': 'Isaiah', 'is': 'Isaiah',
  'jer': 'Jeremiah', 'je': 'Jeremiah',
  'lam': 'Lamentations', 'la': 'Lamentations',
  'ezek': 'Ezekiel', 'eze': 'Ezekiel', 'ezk': 'Ezekiel',
  'dan': 'Daniel', 'dn': 'Daniel',
  'hos': 'Hosea', 'ho': 'Hosea',
  'joel': 'Joel', 'jl': 'Joel',
  'amos': 'Amos', 'am': 'Amos',
  'obad': 'Obadiah', 'ob': 'Obadiah',
  'jon': 'Jonah',
  'mic': 'Micah', 'mi': 'Micah',
  'nah': 'Nahum', 'na': 'Nahum',
  'hab': 'Habakkuk',
  'zeph': 'Zephaniah', 'zep': 'Zephaniah', 'zph': 'Zephaniah',
  'hag': 'Haggai', 'hg': 'Haggai',
  'zech': 'Zechariah', 'zec': 'Zechariah', 'zch': 'Zechariah',
  'mal': 'Malachi', 'ml': 'Malachi',
  'matt': 'Matthew', 'mt': 'Matthew',
  'mk': 'Mark', 'mrk': 'Mark',
  'lk': 'Luke', 'lke': 'Luke',
  'jn': 'John', 'joh': 'John',
  'acts': 'Acts', 'ac': 'Acts',
  'rom': 'Romans', 'rm': 'Romans',
  '1cor': '1 Corinthians', '1co': '1 Corinthians',
  '2cor': '2 Corinthians', '2co': '2 Corinthians',
  'gal': 'Galatians', 'ga': 'Galatians',
  'eph': 'Ephesians',
  'phil': 'Philippians', 'php': 'Philippians',
  'col': 'Colossians',
  '1thess': '1 Thessalonians', '1th': '1 Thessalonians', '1ths': '1 Thessalonians',
  '2thess': '2 Thessalonians', '2th': '2 Thessalonians', '2ths': '2 Thessalonians',
  '1tim': '1 Timothy', '1ti': '1 Timothy',
  '2tim': '2 Timothy', '2ti': '2 Timothy',
  'tit': 'Titus', 'ti': 'Titus',
  'phm': 'Philemon', 'phlm': 'Philemon',
  'heb': 'Hebrews',
  'jas': 'James', 'jam': 'James', 'jm': 'James',
  '1pet': '1 Peter', '1pe': '1 Peter',
  '2pet': '2 Peter', '2pe': '2 Peter',
  '1jn': '1 John', '1jo': '1 John',
  '2jn': '2 John', '2jo': '2 John',
  '3jn': '3 John', '3jo': '3 John',
  'jude': 'Jude', 'jud': 'Jude',
  'rev': 'Revelation', 'revel': 'Revelation', 'rv': 'Revelation',
};

const ALL_BOOKS: BookCurriculum[] = [
  ...BIBLE_CURRICULUM["Old Testament"],
  ...BIBLE_CURRICULUM["New Testament"],
];

export function resolveBookByAlias(input: string, allBooks: BookCurriculum[] = ALL_BOOKS): BookCurriculum | null {
  const noSpaces = input.trim().toLowerCase().replace(/\s+/g, '');
  if (BOOK_ALIASES[noSpaces]) {
    const target = BOOK_ALIASES[noSpaces];
    return allBooks.find(b => b.name === target) ?? null;
  }
  const exact = allBooks.find(b => b.name.toLowerCase() === input.trim().toLowerCase());
  if (exact) return exact;
  const prefix = allBooks.find(b => b.name.toLowerCase().startsWith(input.trim().toLowerCase()));
  return prefix ?? null;
}

export function suggestBooks(input: string, allBooks: BookCurriculum[] = ALL_BOOKS, limit = 5): BookCurriculum[] {
  const q = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return [];

  const prefixMatches: BookCurriculum[] = [];
  const substringMatches: BookCurriculum[] = [];
  const seen = new Set<string>();

  for (const book of allBooks) {
    const bookLower = book.name.toLowerCase();
    if (bookLower.startsWith(q)) {
      prefixMatches.push(book);
      seen.add(book.name);
    } else if (bookLower.includes(q)) {
      substringMatches.push(book);
      seen.add(book.name);
    }
  }

  const aliasPrefixBooks: BookCurriculum[] = [];
  for (const [alias, bookName] of Object.entries(BOOK_ALIASES)) {
    if (!seen.has(bookName) && alias.startsWith(q)) {
      const book = allBooks.find(b => b.name === bookName);
      if (book) {
        aliasPrefixBooks.push(book);
        seen.add(bookName);
      }
    }
  }

  return [...prefixMatches, ...aliasPrefixBooks, ...substringMatches].slice(0, limit);
}

export function parseReference(query: string, allBooks: BookCurriculum[] = ALL_BOOKS): { book: BookCurriculum; chapter: number; verse?: number } | null {
  const m = query.trim().match(/^((?:[123]\s+)?[a-zA-Z]+(?:\s+[a-zA-Z]+){0,2})\s+(\d+)(?::(\d+))?$/i);
  if (!m) return null;
  const chapter = parseInt(m[2]);
  const verse = m[3] ? parseInt(m[3]) : undefined;
  if (isNaN(chapter) || chapter < 1) return null;
  const book = resolveBookByAlias(m[1], allBooks);
  if (!book) return null;
  if (chapter > book.totalChapters) return null;
  return { book, chapter, verse };
}
