import { useState, useRef, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import i18nInstance from "@/lib/i18n";
import {
  Search, Loader2, X, ArrowLeft, BookOpen, Bookmark,
} from "lucide-react";
import { parseReference, suggestBooks } from "@/lib/bibleReference";
import { toCanonicalBook } from "@/lib/bookUtils";
import { BIBLE_CURRICULUM } from "@/lib/bibleCurriculum";
import type { BookCurriculum } from "@/lib/bibleCurriculum";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";

type SRStep = 'book-grid' | 'chapter-grid' | 'read-along' | 'keyword-results';

type LookupVerse = { verse: number; text: string };

type LookupResult = {
  book: string;
  chapter: number;
  verseStart: number | null;
  verseEnd: number | null;
  verses: LookupVerse[];
  reference: string;
  version?: string;
};

const LANG_TRANSLATION_MAP: Record<string, string> = { es: 'RV1960', it: 'NR06' };

function defaultTranslationForLang(lang: string): string {
  return LANG_TRANSLATION_MAP[lang] || 'KJV';
}

const ALL_SR_BOOKS: { testament: string; books: BookCurriculum[] }[] = [
  { testament: 'Old Testament', books: BIBLE_CURRICULUM['Old Testament'] },
  { testament: 'New Testament', books: BIBLE_CURRICULUM['New Testament'] },
];

const SR_VERSE_HINT_KEY = 'sr_verse_hint_seen';

function SRBookGrid({
  filter,
  onFilterChange,
  testament,
  onTestamentChange,
  recentRefs,
  onSelectBook,
  onRecentRef,
  onJumpRef,
  onKeywordSearch,
}: {
  filter: string;
  onFilterChange: (v: string) => void;
  testament: 'Old Testament' | 'New Testament';
  onTestamentChange: (t: 'Old Testament' | 'New Testament') => void;
  recentRefs: string[];
  onSelectBook: (book: BookCurriculum) => void;
  onRecentRef: (ref: string) => void;
  onJumpRef?: (book: BookCurriculum, chapter: number, verse: number | null) => void;
  onKeywordSearch?: (query: string) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(id);
  }, []);

  const books = useMemo(() => {
    if (!filter.trim()) {
      return ALL_SR_BOOKS.find(g => g.testament === testament)?.books ?? [];
    }
    const allBooks = ALL_SR_BOOKS.flatMap(g => g.books);
    const englishMatches = suggestBooks(filter, allBooks, allBooks.length);
    const seen = new Set(englishMatches.map(b => b.name));
    const q = filter.trim().toLowerCase();
    const localizedPrefix: BookCurriculum[] = [];
    const localizedSubstring: BookCurriculum[] = [];
    for (const book of allBooks) {
      if (seen.has(book.name)) continue;
      const localized = t(`bibleBooks.${book.name}`, book.name).toLowerCase();
      if (localized.startsWith(q)) {
        localizedPrefix.push(book);
        seen.add(book.name);
      } else if (localized.includes(q)) {
        localizedSubstring.push(book);
        seen.add(book.name);
      }
    }
    return [...englishMatches, ...localizedPrefix, ...localizedSubstring];
  }, [filter, testament, t]);

  const parsedJump = useMemo(() => {
    if (!filter.trim()) return null;
    const p = parseReference(filter);
    if (p && p.chapter > 0) return p;
    const m = filter.trim().match(/^((?:[123]\s+)?[^\d]+?)\s+(\d+(?::\d+)?)$/i);
    if (m) {
      const rawBook = m[1].trim();
      const titleCased = rawBook.replace(/\b\w/g, c => c.toUpperCase());
      const canonical = toCanonicalBook(titleCased) !== titleCased
        ? toCanonicalBook(titleCased)
        : toCanonicalBook(rawBook);
      if (canonical !== rawBook && canonical !== titleCased) {
        const p2 = parseReference(`${canonical} ${m[2]}`);
        if (p2 && p2.chapter > 0) return p2;
      }
    }
    return null;
  }, [filter]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    if (parsedJump && onJumpRef) {
      onJumpRef(parsedJump.book, parsedJump.chapter, parsedJump.verse ?? null);
    } else if (books.length === 0 && filter.trim() && onKeywordSearch) {
      onKeywordSearch(filter.trim());
    } else if (books.length === 1) {
      onSelectBook(books[0]);
    }
  };

  const inputStyle: React.CSSProperties = {
    background: 'rgba(255,255,255,0.04)',
    border: parsedJump ? '1px solid rgba(212,175,55,0.40)' : '1px solid rgba(255,255,255,0.10)',
    borderRadius: 14,
    color: 'rgba(255,255,255,0.82)',
    padding: '10px 14px 10px 38px',
    fontSize: 14,
    outline: 'none',
    width: '100%',
    caretColor: 'rgba(212,175,55,0.80)',
  };

  return (
    <div>
      <div className="relative mb-3">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
          style={{ color: parsedJump ? 'rgba(212,175,55,0.60)' : 'rgba(255,255,255,0.22)' }}
        />
        <input
          ref={inputRef}
          value={filter}
          onChange={e => onFilterChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('sundayRoom.searchBookOrVerse', 'Book, reference, or topic…')}
          style={inputStyle}
          autoComplete="off"
          spellCheck={false}
          data-testid="input-sr-book-filter"
        />
        {filter && (
          <button
            onMouseDown={e => { e.preventDefault(); onFilterChange(''); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center opacity-50 hover:opacity-100"
            aria-label="Clear filter"
          >
            <X className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.60)' }} />
          </button>
        )}
      </div>

      {parsedJump && onJumpRef && (
        <button
          onClick={() => onJumpRef(parsedJump.book, parsedJump.chapter, parsedJump.verse ?? null)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl mb-3 transition-all active:scale-[0.98]"
          style={{ background: 'rgba(212,175,55,0.10)', border: '1px solid rgba(212,175,55,0.25)' }}
          data-testid="button-sr-jump-ref"
        >
          <span className="text-[13px] font-semibold" style={{ color: 'rgba(212,175,55,0.90)' }}>
            {t(`bibleBooks.${parsedJump.book.name}`, parsedJump.book.name)} {parsedJump.chapter}{parsedJump.verse ? `:${parsedJump.verse}` : ''}
          </span>
          <span className="text-[11px]" style={{ color: 'rgba(212,175,55,0.55)' }}>
            {t('sundayRoom.jumpTo', 'Jump to')} ↵
          </span>
        </button>
      )}

      {!parsedJump && filter.trim() && books.length === 0 && onKeywordSearch && (
        <button
          onClick={() => onKeywordSearch(filter.trim())}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl mb-3 transition-all active:scale-[0.98]"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.10)' }}
          data-testid="button-sr-keyword-search"
        >
          <span className="text-[13px]" style={{ color: 'rgba(255,255,255,0.55)' }}>
            {t('sundayRoom.searchFor', 'Search for')} "<span style={{ color: 'rgba(255,255,255,0.80)' }}>{filter.trim()}</span>"
          </span>
          <Search className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.28)' }} />
        </button>
      )}

      {!filter.trim() && (
        <div className="flex gap-2 mb-3">
          {(['Old Testament', 'New Testament'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => onTestamentChange(tab)}
              className="flex-1 py-1.5 rounded-xl text-[11px] font-bold tracking-widest uppercase transition-all"
              style={{
                background: testament === tab ? 'rgba(212,175,55,0.14)' : 'rgba(255,255,255,0.03)',
                color: testament === tab ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.35)',
                border: testament === tab ? '1px solid rgba(212,175,55,0.25)' : '1px solid rgba(255,255,255,0.07)',
              }}
              data-testid={`button-sr-testament-${tab === 'Old Testament' ? 'ot' : 'nt'}`}
            >
              {tab === 'Old Testament' ? t('bible.oldTestament', 'Old') : t('bible.newTestament', 'New')}
            </button>
          ))}
        </div>
      )}

      {!parsedJump && (
        <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
          {books.map(book => (
            <button
              key={book.name}
              onClick={() => onSelectBook(book)}
              className="text-left px-3 py-2 rounded-xl transition-all active:scale-[0.97]"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.07)',
                color: 'rgba(255,255,255,0.75)',
                fontSize: 13,
              }}
              data-testid={`button-sr-book-${book.name.replace(/\s+/g, '-')}`}
            >
              <span className="font-medium leading-snug block">{t(`bibleBooks.${book.name}`, book.name)}</span>
              <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.28)' }}>{book.totalChapters} ch</span>
            </button>
          ))}
        </div>
      )}

      {recentRefs.length > 0 && !filter.trim() && (
        <div className="mt-3">
          <p className="text-[9px] font-bold tracking-[0.20em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.18)' }}>
            {t('sundayRoom.recent', 'Recent')}
          </p>
          <div className="flex flex-wrap gap-2">
            {recentRefs.map(ref => (
              <button
                key={ref}
                onClick={() => onRecentRef(ref)}
                className="text-[12px] font-medium px-3 py-1 rounded-full transition-all active:scale-95"
                style={{ background: 'rgba(212,175,55,0.07)', color: 'rgba(212,175,55,0.65)', border: '1px solid rgba(212,175,55,0.15)' }}
                data-testid={`button-sr-recent-${ref.replace(/[\s:]+/g, '-')}`}
              >
                {ref}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SRChapterGrid({
  book,
  onSelectChapter,
  onBack,
}: {
  book: BookCurriculum;
  onSelectChapter: (chapter: number, verse?: number) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [chInput, setChInput] = useState('');

  const parsedChInput = useMemo(() => {
    const m = chInput.trim().match(/^(\d+)(?::(\d+))?$/);
    if (!m) return null;
    const ch = parseInt(m[1], 10);
    if (ch < 1 || ch > book.totalChapters) return null;
    return { chapter: ch, verse: m[2] ? parseInt(m[2], 10) : undefined };
  }, [chInput, book.totalChapters]);

  return (
    <div>
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 mb-3 transition-all"
        style={{ color: 'rgba(255,255,255,0.40)', fontSize: 12 }}
        data-testid="button-sr-back-to-books"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {t('bible.backToBooks', 'Books')}
      </button>

      <div className="flex items-end justify-between mb-3">
        <div>
          <p className="font-bold text-[16px]" style={{ color: 'rgba(255,255,255,0.88)' }}>{book.name}</p>
          <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.30)' }}>
            {book.totalChapters} {t('bible.chapters', 'chapters')}
          </p>
        </div>
        <div className="relative">
          <input
            value={chInput}
            onChange={e => setChInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && parsedChInput) onSelectChapter(parsedChInput.chapter, parsedChInput.verse); }}
            placeholder={t('sundayRoom.chOrChVs')}
            className="rounded-xl py-1.5 px-3 text-[13px] outline-none text-right"
            style={{
              width: 100,
              background: parsedChInput ? 'rgba(212,175,55,0.10)' : 'rgba(255,255,255,0.04)',
              border: parsedChInput ? '1px solid rgba(212,175,55,0.35)' : '1px solid rgba(255,255,255,0.10)',
              color: parsedChInput ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.55)',
              caretColor: 'rgba(212,175,55,0.80)',
            }}
            data-testid="input-sr-chapter-direct"
          />
          {parsedChInput && (
            <button
              onClick={() => onSelectChapter(parsedChInput.chapter, parsedChInput.verse)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold px-1.5 py-0.5 rounded-lg"
              style={{ background: 'rgba(212,175,55,0.20)', color: 'rgba(212,175,55,0.85)' }}
              data-testid="button-sr-chapter-jump"
            >
              {t('sundayRoom.go')}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5 max-h-52 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
        {Array.from({ length: book.totalChapters }, (_, i) => i + 1).map(ch => (
          <button
            key={ch}
            onClick={() => onSelectChapter(ch)}
            className="py-3 rounded-xl text-[13px] font-semibold transition-all active:scale-95"
            style={{
              background: parsedChInput?.chapter === ch ? 'rgba(212,175,55,0.12)' : 'rgba(255,255,255,0.04)',
              border: parsedChInput?.chapter === ch ? '1px solid rgba(212,175,55,0.30)' : '1px solid rgba(255,255,255,0.07)',
              color: parsedChInput?.chapter === ch ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.75)',
            }}
            data-testid={`button-sr-chapter-${ch}`}
          >
            {ch}
          </button>
        ))}
      </div>
    </div>
  );
}

function SRReadAlongPanel({
  result,
  targetVerse,
  onBack,
  onLongPressVerse,
  isLoading,
  error,
}: {
  result: LookupResult | null;
  targetVerse: number | null;
  onBack: () => void;
  onLongPressVerse: (verse: LookupVerse) => void;
  isLoading: boolean;
  error: string;
}) {
  const { t } = useTranslation();
  const targetRef = useRef<HTMLDivElement | null>(null);

  const [srHintVisible, setSrHintVisible] = useState(false);
  const [srHintExiting, setSrHintExiting] = useState(false);
  const srHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const srHintExitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissSRHint = () => {
    if (localStorage.getItem(SR_VERSE_HINT_KEY)) return;
    localStorage.setItem(SR_VERSE_HINT_KEY, '1');
    if (srHintTimer.current) clearTimeout(srHintTimer.current);
    setSrHintExiting(true);
    srHintExitTimer.current = setTimeout(() => {
      setSrHintVisible(false);
      setSrHintExiting(false);
    }, 380);
  };

  useEffect(() => {
    if (localStorage.getItem(SR_VERSE_HINT_KEY)) return;
    const showTimer = setTimeout(() => {
      setSrHintVisible(true);
      srHintTimer.current = setTimeout(() => dismissSRHint(), 3600);
    }, 1800);
    return () => {
      clearTimeout(showTimer);
      if (srHintTimer.current) clearTimeout(srHintTimer.current);
      if (srHintExitTimer.current) clearTimeout(srHintExitTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!targetRef.current) return;
    const timer = setTimeout(() => {
      targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 220);
    return () => clearTimeout(timer);
  }, [result?.chapter, result?.book]);

  return (
    <div>
      <style>{`
        @keyframes srHintIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes srHintOut { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(3px); } }
        .sr-hint-enter { animation: srHintIn 0.45s cubic-bezier(0.25,0.1,0.25,1) both; }
        .sr-hint-exit  { animation: srHintOut 0.38s ease-in both; }
        @keyframes verseGoldGlow {
          0%   { box-shadow: 0 0 0 0 rgba(212,175,55,0); background: rgba(212,175,55,0.04); }
          40%  { box-shadow: 0 0 0 6px rgba(212,175,55,0.12), 0 0 20px rgba(212,175,55,0.10); background: rgba(212,175,55,0.12); }
          100% { box-shadow: 0 0 0 0 rgba(212,175,55,0); background: rgba(212,175,55,0.04); }
        }
        .verse-gold-glow { animation: verseGoldGlow 0.85s ease-out both; }
      `}</style>

      <button
        onClick={onBack}
        className="flex items-center gap-1.5 mb-3 transition-all"
        style={{ color: 'rgba(255,255,255,0.40)', fontSize: 12 }}
        data-testid="button-sr-back-to-chapters"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {result ? `${result.book} · ${t('sundayRoom.chapters', 'Ch')}` : t('sundayRoom.back', 'Back')}
      </button>

      {result && (
        <p className="text-[11px] font-bold tracking-[0.18em] uppercase mb-3" style={{ color: 'rgba(212,175,55,0.45)' }}>
          {result.book} {result.chapter}{result.version ? ` · ${result.version}` : ''} · {t('sundayRoom.holdToSave', 'hold to save')}
        </p>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
        </div>
      )}

      {!isLoading && error && (
        <div className="py-6 text-center">
          <BookOpen className="w-8 h-8 mx-auto mb-2" style={{ color: 'rgba(255,255,255,0.20)' }} />
          <p className="text-[13px]" style={{ color: 'rgba(255,100,100,0.65)' }}>{error}</p>
        </div>
      )}

      {!isLoading && !error && result && (
        <div className="space-y-0.5 rounded-2xl p-3 pb-8" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
          {result.verses.map(v => {
            const isTarget = v.verse === targetVerse;
            const pressTimer = { current: null as ReturnType<typeof setTimeout> | null };

            return (
              <div
                key={v.verse}
                ref={isTarget ? (el: HTMLDivElement | null) => { targetRef.current = el; } : undefined}
                className="flex items-start gap-2.5 py-2 px-2 rounded-xl transition-all select-none"
                style={{
                  background: isTarget ? 'rgba(212,175,55,0.08)' : 'transparent',
                  boxShadow: isTarget ? '0 0 0 1px rgba(212,175,55,0.18), 0 0 12px rgba(212,175,55,0.08)' : 'none',
                  cursor: 'pointer',
                }}
                onPointerDown={() => {
                  pressTimer.current = setTimeout(() => {
                    dismissSRHint();
                    onLongPressVerse(v);
                  }, 500);
                }}
                onPointerUp={() => { if (pressTimer.current) clearTimeout(pressTimer.current); }}
                onPointerLeave={() => { if (pressTimer.current) clearTimeout(pressTimer.current); }}
                onPointerCancel={() => { if (pressTimer.current) clearTimeout(pressTimer.current); }}
                data-testid={`sr-verse-row-${v.verse}`}
              >
                <span
                  className="text-[11px] font-bold w-6 flex-shrink-0 mt-1 text-right"
                  style={{ color: isTarget ? 'rgba(212,175,55,0.75)' : 'rgba(212,175,55,0.35)' }}
                >
                  {v.verse}
                </span>
                <p className="flex-1 text-[15.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.82)', fontFamily: 'Georgia, serif' }}>
                  {v.text}
                </p>
                <button
                  onClick={e => { e.stopPropagation(); onLongPressVerse(v); }}
                  className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90 mt-0.5 opacity-30 hover:opacity-100"
                  aria-label={t('sundayRoom.saveVerseAria')}
                  data-testid={`button-save-verse-${v.verse}`}
                >
                  <Bookmark className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.50)' }} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {srHintVisible && (
        <div
          className={`${srHintVisible ? (srHintExiting ? 'sr-hint-exit' : 'sr-hint-enter') : ''}`}
          style={{
            display: 'flex',
            justifyContent: 'center',
            marginTop: '-20px',
            marginBottom: '8px',
            pointerEvents: 'none',
            position: 'relative',
            zIndex: 10,
          }}
          data-testid="hint-sr-hold-to-save"
        >
          <div
            style={{
              background: 'rgba(10,14,24,0.86)',
              border: '1px solid rgba(212,175,55,0.22)',
              borderRadius: '100px',
              padding: '9px 18px',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.35), 0 0 16px rgba(212,175,55,0.08)',
            }}
          >
            <p style={{
              fontSize: '12px',
              letterSpacing: '0.04em',
              color: 'rgba(255,255,255,0.58)',
              fontFamily: 'Georgia, serif',
              fontStyle: 'italic',
              whiteSpace: 'nowrap',
            }}>
              {t('sundayRoom.holdToSaveInnerRoom')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function SRKeywordResults({
  query,
  onBack,
  onOpenReadAlong,
  onSaveVerse,
}: {
  query: string;
  onBack: () => void;
  onOpenReadAlong?: (book: BookCurriculum, chapter: number, verse: number | null) => void;
  onSaveVerse: (verse: LookupVerse, book: string, chapter: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const [results, setResults] = useState<{ reference: string; text: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    const lang = i18n.language.split('-')[0];
    fetch(`/api/bible/search?q=${encodeURIComponent(query)}&limit=20&language=${encodeURIComponent(lang)}`, { credentials: 'include' })
      .then(async r => {
        if (!r.ok) throw new Error('Search failed');
        const data = await r.json();
        setResults(Array.isArray(data) ? data : (data.results ?? []));
      })
      .catch(() => setError(t('sundayRoom.searchFailed', 'Search failed')))
      .finally(() => setLoading(false));
  }, [query, i18n.language]);

  return (
    <div>
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 mb-3 transition-all"
        style={{ color: 'rgba(255,255,255,0.40)', fontSize: 12 }}
        data-testid="button-sr-keyword-back"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {t('sundayRoom.back', 'Back')}
      </button>

      <p className="text-[11px] font-bold tracking-widest uppercase mb-3" style={{ color: 'rgba(212,175,55,0.45)' }}>
        {t('sundayRoom.resultsFor', 'Results for')} "{query}"
      </p>

      {loading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
        </div>
      )}

      {!loading && error && (
        <p className="text-[13px] text-center py-5" style={{ color: 'rgba(255,100,100,0.65)' }}>{error}</p>
      )}

      {!loading && !error && results.length === 0 && (
        <p className="text-[13px] text-center py-5" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>
          {t('sundayRoom.noResults', 'No results found')}
        </p>
      )}

      {!loading && results.length > 0 && (
        <div className="space-y-2">
          {results.map((r, i) => {
            const parsed = parseReference(r.reference);
            return (
              <div
                key={i}
                className="rounded-xl p-3.5 transition-all"
                style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
                data-testid={`sr-keyword-result-${i}`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <button
                    onClick={() => parsed && onOpenReadAlong && onOpenReadAlong(parsed.book, parsed.chapter, parsed.verse ?? null)}
                    className="text-[11px] font-bold tracking-wider transition-all active:opacity-70"
                    style={{ color: 'rgba(212,175,55,0.65)', textDecoration: 'underline', textUnderlineOffset: 3 }}
                    data-testid={`button-sr-keyword-open-${i}`}
                  >
                    {r.reference}
                  </button>
                  {parsed && (
                    <button
                      onClick={e => { e.stopPropagation(); onSaveVerse({ verse: parsed.verse ?? 1, text: r.text }, parsed.book.name, parsed.chapter); }}
                      className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-full transition-all active:scale-90"
                      style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.08)' }}
                      aria-label={t('sundayRoom.saveVerseAria')}
                      data-testid={`button-sr-keyword-save-${i}`}
                    >
                      <Bookmark className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.28)' }} />
                    </button>
                  )}
                </div>
                <p className="text-[13.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)', fontFamily: 'Georgia, serif' }}>{r.text}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ReadAlongOverlay({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0] || 'en';

  const [srStep, setSrStep] = useState<SRStep>('book-grid');
  const [srSelectedBook, setSrSelectedBook] = useState<BookCurriculum | null>(null);
  const [srTargetVerse, setSrTargetVerse] = useState<number | null>(null);
  const [srTranslation] = useState(() => defaultTranslationForLang(i18nInstance.language?.split('-')[0] || 'en'));
  const [srFilter, setSrFilter] = useState('');
  const [srTestament, setSrTestament] = useState<'Old Testament' | 'New Testament'>('Old Testament');
  const [srKeywordQuery, setSrKeywordQuery] = useState('');

  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const lookupAbortRef = useRef<AbortController | null>(null);

  const [recentRefs, setRecentRefs] = useState<string[]>(() => {
    try {
      const s = localStorage.getItem('sr_recent_refs');
      return s ? JSON.parse(s) : [];
    } catch { return []; }
  });

  const [saveSheetTarget, setSaveSheetTarget] = useState<{
    verseText: string;
    bookName: string;
    chapter: number;
    verseReference: string;
  } | null>(null);

  useEffect(() => {
    return () => { lookupAbortRef.current?.abort(); };
  }, []);

  const saveToRecent = (ref: string) => {
    setRecentRefs(prev => {
      const next = [ref, ...prev.filter(r => r !== ref)].slice(0, 5);
      try { localStorage.setItem('sr_recent_refs', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const doLookup = (ref: string, version: string) => {
    if (lookupAbortRef.current) lookupAbortRef.current.abort();
    const ctrl = new AbortController();
    lookupAbortRef.current = ctrl;
    setLookupLoading(true);
    setLookupError('');
    setLookupResult(null);
    fetch(`/api/sunday-room/lookup?ref=${encodeURIComponent(ref)}&version=${encodeURIComponent(version)}`, {
      credentials: 'include',
      signal: ctrl.signal,
    })
      .then(async r => {
        if (!r.ok) {
          const e = await r.json();
          setLookupError(e.error || t('sundayRoom.notFound', 'Not found'));
          setLookupResult(null);
        } else {
          const result = await r.json();
          setLookupResult(result);
          setLookupError('');
          saveToRecent(ref);
        }
      })
      .catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setLookupError(t('sundayRoom.lookupFailed', 'Could not look up reference'));
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLookupLoading(false);
      });
  };

  const openReadAlong = (book: BookCurriculum, chapter: number, targetVerse: number | null = null, version: string = srTranslation) => {
    setSrSelectedBook(book);
    setSrTargetVerse(targetVerse);
    setSrStep('read-along');
    doLookup(`${book.name} ${chapter}`, version);
  };

  const handleLongPressVerse = (verse: LookupVerse) => {
    const b = lookupResult?.book;
    const c = lookupResult?.chapter;
    if (!b || !c) return;
    const reference = `${b} ${c}:${verse.verse}`;
    setSaveSheetTarget({
      verseText: verse.text,
      bookName: b,
      chapter: c,
      verseReference: reference,
    });
  };

  const handleKeywordSaveVerse = (verse: LookupVerse, book: string, chapter: number) => {
    const reference = `${book} ${chapter}:${verse.verse}`;
    setSaveSheetTarget({
      verseText: verse.text,
      bookName: book,
      chapter,
      verseReference: reference,
    });
  };

  const stepLabel = srStep === 'read-along' && lookupResult
    ? t('sundayRoom.followAlongInstruction', {
        book: lookupResult.book,
        ch: lookupResult.chapter,
        translation: srTranslation,
      })
    : srStep === 'book-grid'
      ? t('sundayRoom.followAlongStart')
      : t('sundayRoom.followAlong');

  return (
    <div className="fixed inset-0 flex flex-col" style={{ background: '#060c18', zIndex: 70 }} data-testid="read-along-overlay">
      <style>{`
        @keyframes raSlideIn { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
        .ra-slide-in { animation: raSlideIn 0.28s cubic-bezier(0.25,0.1,0.25,1) both; }
      `}</style>

      <div className="absolute inset-0 pointer-events-none" style={{
        background: [
          'radial-gradient(ellipse at 20% 10%, rgba(212,175,55,0.055) 0%, transparent 50%)',
          'radial-gradient(ellipse at 80% 90%, rgba(100,130,255,0.03) 0%, transparent 50%)',
        ].join(', '),
      }} />

      <div className="relative z-10 flex flex-col h-full">
        <div
          className="flex items-center justify-between px-5"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)',
            paddingBottom: 12,
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <p className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
            {t('sundayRoom.followAlong', 'Follow Along')}
          </p>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
            data-testid="button-close-read-along"
          >
            <X className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.45)' }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' } as React.CSSProperties}>
          <div
            className="max-w-xl mx-auto px-5 py-4 ra-slide-in"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)' }}
          >
            <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.28)' }}>
              {stepLabel}
            </p>

            {srStep === 'book-grid' && (
              <SRBookGrid
                filter={srFilter}
                onFilterChange={setSrFilter}
                testament={srTestament}
                onTestamentChange={setSrTestament}
                recentRefs={recentRefs}
                onSelectBook={book => {
                  setSrSelectedBook(book);
                  setSrFilter('');
                  setSrStep('chapter-grid');
                }}
                onRecentRef={ref => {
                  const parsed = parseReference(ref);
                  if (parsed) {
                    openReadAlong(parsed.book, parsed.chapter, parsed.verse ?? null);
                  } else {
                    setSrKeywordQuery(ref);
                    setSrStep('keyword-results');
                  }
                }}
                onJumpRef={(book, chapter, verse) => {
                  setSrFilter('');
                  openReadAlong(book, chapter, verse);
                }}
                onKeywordSearch={q => {
                  setSrFilter('');
                  setSrKeywordQuery(q);
                  setSrStep('keyword-results');
                }}
              />
            )}

            {srStep === 'chapter-grid' && srSelectedBook && (
              <SRChapterGrid
                book={srSelectedBook}
                onSelectChapter={(ch, verse) => openReadAlong(srSelectedBook, ch, verse ?? null)}
                onBack={() => setSrStep('book-grid')}
              />
            )}

            {srStep === 'read-along' && (
              <SRReadAlongPanel
                result={lookupResult}
                targetVerse={srTargetVerse}
                onBack={() => setSrStep(srSelectedBook ? 'chapter-grid' : 'book-grid')}
                onLongPressVerse={handleLongPressVerse}
                isLoading={lookupLoading}
                error={lookupError}
              />
            )}

            {srStep === 'keyword-results' && (
              <SRKeywordResults
                query={srKeywordQuery}
                onBack={() => setSrStep('book-grid')}
                onOpenReadAlong={(book, chapter, verse) => openReadAlong(book, chapter, verse)}
                onSaveVerse={handleKeywordSaveVerse}
              />
            )}
          </div>
        </div>
      </div>

      {saveSheetTarget && (
        <SaveVerseSheet
          open={true}
          onClose={() => setSaveSheetTarget(null)}
          verseText={saveSheetTarget.verseText}
          bookName={saveSheetTarget.bookName}
          chapter={saveSheetTarget.chapter}
          verseReference={saveSheetTarget.verseReference}
        />
      )}
    </div>
  );
}
