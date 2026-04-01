import { BIBLE_BOOKS_IN_ORDER } from "@/lib/bibleOrder";
import { resources } from "@/lib/i18n";

const CANONICAL_BOOK_KEYS: ReadonlyArray<string> = BIBLE_BOOKS_IN_ORDER.map(b => b.name);
const CANONICAL_SET = new Set<string>(CANONICAL_BOOK_KEYS);

type LocaleResource = { translation: { bibleBooks?: Record<string, string> } };

function buildReverseMap(): Map<string, string> {
  const map = new Map<string, string>();
  for (const locale of Object.values(resources) as LocaleResource[]) {
    const bibleBooks = locale?.translation?.bibleBooks;
    if (!bibleBooks) continue;
    for (const canonicalKey of CANONICAL_BOOK_KEYS) {
      const translated: string | undefined = bibleBooks[canonicalKey];
      if (translated && translated !== canonicalKey) {
        map.set(translated, canonicalKey);
      }
    }
  }
  return map;
}

const REVERSE_MAP: Map<string, string> = buildReverseMap();

export function toCanonicalBook(name: string): string {
  if (!name) return name;
  if (CANONICAL_SET.has(name)) return name;
  return REVERSE_MAP.get(name) ?? name;
}

export function translateBookName(
  bookName: string,
  t: (key: string, fallback?: string) => string
): string {
  const canonical = toCanonicalBook(bookName);
  return t(`bibleBooks.${canonical}`, canonical);
}

export function translateVerseReference(
  verseRef: string,
  t: (key: string, fallback?: string) => string
): string {
  if (!verseRef) return verseRef;
  const match = verseRef.match(/^(.+?)\s+(\d.*)$/);
  if (!match) return verseRef;
  const [, rawBook, rest] = match;
  const canonical = toCanonicalBook(rawBook);
  const translatedBook = t(`bibleBooks.${canonical}`, canonical);
  return `${translatedBook} ${rest}`;
}
