import { useState, useRef, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import i18nInstance from "@/lib/i18n";
import {
  Church, ChevronLeft, Search, Bookmark,
  BookmarkCheck, Loader2, X, ChevronDown,
  Pencil, Check, Trash2, ArrowLeft, Languages, BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { parseReference, resolveBookByAlias, suggestBooks } from "@/lib/bibleReference";
import { toCanonicalBook } from "@/lib/bookUtils";
import { BIBLE_CURRICULUM } from "@/lib/bibleCurriculum";
import type { BookCurriculum } from "@/lib/bibleCurriculum";

// Types

type SundaySession = {
  id: number;
  userId: string;
  churchName: string;
  date: string;
  messageTitle: string | null;
  pastorName: string | null;
  notes: string | null;
  summary: string | null;
  themes: string | null;
  weeklyAction: string | null;
  prayer: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type SundaySavedVerse = {
  id: number;
  sessionId: number;
  reference: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number | null;
  text: string;
  note: string | null;
  tag: string | null;
  savedAt: string;
};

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

type SRStep = 'book-grid' | 'chapter-grid' | 'read-along' | 'keyword-results';

const SR_TRANSLATIONS: { id: string; label: string; unavailable?: boolean }[] = [
  { id: 'KJV',    label: 'KJV'  },
  { id: 'NKJV',   label: 'NKJV' },
  { id: 'ASV',    label: 'ASV'  },
  { id: 'WEB',    label: 'WEB'  },
  { id: 'YLT',    label: "Young's (YLT)" },
  { id: 'DBY',    label: 'Darby (DBY)' },
  { id: 'RV1960', label: 'Reina Valera (RV1960)' },
  { id: 'NR06',   label: 'Nuova Riveduta (NR06)' },
  // NIV and ESV require a licensed API — not available via the open Bolls.life provider
  { id: 'NIV',    label: 'NIV (licensed)', unavailable: true },
  { id: 'ESV',    label: 'ESV (licensed)', unavailable: true },
];

// Helpers

const LOCALE_MAP: Record<string, string> = { en: 'en-US', es: 'es-ES', it: 'it-IT' };

const LANG_TRANSLATION_MAP: Record<string, string> = { es: 'RV1960', it: 'NR06' };

function defaultTranslationForLang(lang: string): string {
  return LANG_TRANSLATION_MAP[lang] || 'KJV';
}

function formatDate(str: string, lang = 'en'): string {
  try {
    const d = new Date(str + 'T12:00:00');
    return new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  } catch { return str; }
}

function formatShortDate(str: string, lang = 'en'): string {
  try {
    const d = new Date(str + 'T12:00:00');
    return new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
  } catch { return str; }
}

function todayString(): string {
  return new Date().toISOString().split('T')[0];
}

// Ambient background dots

function Ambient() {
  return (
    <>
      <style>{`
        @keyframes srPulse {
          0%, 100% { opacity: 0.07; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 0.12; transform: translate(-50%, -50%) scale(1.08); }
        }
        .sr-pulse { animation: srPulse 5s ease-in-out infinite; }
      `}</style>
      <div className="pointer-events-none absolute inset-0" style={{
        background: [
          'radial-gradient(ellipse at 20% 10%, rgba(212,175,55,0.055) 0%, transparent 50%)',
          'radial-gradient(ellipse at 80% 90%, rgba(100,130,255,0.03) 0%, transparent 50%)',
        ].join(', '),
      }} />
      {/* Animated ambient shimmer centered behind icon area */}
      <div
        className="sr-pulse pointer-events-none absolute"
        style={{
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '340px',
          height: '340px',
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at center, rgba(212,175,55,0.10) 0%, rgba(212,175,55,0.04) 40%, transparent 70%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0" style={{
        backgroundImage: [
          'radial-gradient(1px 1px at 15% 20%, rgba(255,255,255,0.10) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 40% 60%, rgba(255,255,255,0.07) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 70% 25%, rgba(255,255,255,0.09) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 85% 70%, rgba(255,255,255,0.06) 0%, transparent 100%)',
          'radial-gradient(1.5px 1.5px at 55% 80%, rgba(212,175,55,0.09) 0%, transparent 100%)',
        ].join(', '),
      }} />
    </>
  );
}

// Gold divider

function GoldDivider() {
  return <div className="h-px w-full my-5" style={{ background: 'linear-gradient(90deg, transparent, rgba(212,175,55,0.2), transparent)' }} />;
}

// Enter Service button with haptic + fade

function EnterServiceButton({ isPending, onEnter }: { isPending: boolean; onEnter: () => void }) {
  const { t } = useTranslation();
  const [fading, setFading] = useState(false);
  const prevPendingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (prevPendingRef.current && !isPending) {
      setFading(false);
    }
    prevPendingRef.current = isPending;
  }, [isPending]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  function handleClick() {
    if (isPending || fading) return;
    navigator.vibrate?.(12);
    setFading(true);
    timerRef.current = setTimeout(() => {
      onEnter();
      timerRef.current = setTimeout(() => setFading(false), 5000);
    }, 180);
  }

  return (
    <button
      onClick={handleClick}
      disabled={isPending || fading}
      className="w-full flex items-center justify-center gap-2.5 font-semibold text-[15px] transition-all active:scale-[0.97] mb-8"
      style={{
        paddingTop: 20,
        paddingBottom: 20,
        borderRadius: 20,
        background: 'linear-gradient(135deg, rgba(212,175,55,0.18), rgba(212,175,55,0.10))',
        color: 'rgba(212,175,55,0.92)',
        border: '1px solid rgba(212,175,55,0.26)',
        boxShadow: '0 0 18px 4px rgba(212,175,55,0.08)',
        opacity: fading ? 0 : (isPending ? 0.40 : 1),
        transition: 'opacity 0.18s ease, transform 0.15s ease',
      }}
      data-testid="button-start-service"
    >
      {isPending
        ? <Loader2 className="w-4 h-4 animate-spin" />
        : <Church className="w-4 h-4" />}
      {isPending ? t('sundayRoom.opening') : t('sundayRoom.enterService')}
    </button>
  );
}

// Past session card

function PastSessionCard({ session, verseCount, onClick }: {
  session: SundaySession;
  verseCount?: number;
  onClick: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0] || 'en';
  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-2xl p-5 transition-all active:scale-[0.98]"
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.07)',
      }}
      data-testid={`card-sunday-session-${session.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold tracking-[0.18em] uppercase mb-1" style={{ color: 'rgba(212,175,55,0.55)' }}>
            {formatShortDate(session.date, lang)}
          </p>
          <p className="text-white/85 font-semibold text-[15px] leading-snug truncate">
            {session.churchName || <span style={{ color: 'rgba(255,255,255,0.35)', fontStyle: 'italic' }}>{t('sundayRoom.service')}</span>}
          </p>
          {session.messageTitle && (
            <p className="text-[12px] mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.42)' }}>
              "{session.messageTitle}"
            </p>
          )}
          {session.pastorName && (
            <p className="text-[11px] mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.30)' }}>
              {session.pastorName}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          {verseCount !== undefined && verseCount > 0 && (
            <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full" style={{ background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.65)', border: '1px solid rgba(212,175,55,0.15)' }}>
              {t('sundayRoom.verse', { count: verseCount })}
            </span>
          )}
          {session.summary && (
            <span className="text-[9px] font-bold tracking-wide px-2 py-0.5 rounded-full" style={{ background: 'rgba(212,175,55,0.06)', color: 'rgba(212,175,55,0.40)', border: '1px solid rgba(212,175,55,0.12)' }}>
              {t('sundayRoom.recap')}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// Service details edit sheet (optional metadata, shown inline during/after service)

function ServiceDetailsSheet({ session, onClose, onSaved }: {
  session: SundaySession;
  onClose: () => void;
  onSaved: (updated: Partial<SundaySession>) => void;
}) {
  const { t } = useTranslation();
  const [churchName, setChurchName] = useState(session.churchName || '');
  const [pastorName, setPastorName] = useState(session.pastorName || '');
  const [messageTitle, setMessageTitle] = useState(session.messageTitle || '');
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: () => apiRequest('PATCH', `/api/sunday-room/sessions/${session.id}`, {
      churchName: churchName.trim(),
      pastorName: pastorName.trim() || null,
      messageTitle: messageTitle.trim() || null,
    }).then(r => r.json()),
    onSuccess: (updated: SundaySession) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onSaved(updated);
      onClose();
    },
    onError: () => toast({ title: t('sundayRoom.couldNotSaveDetails'), variant: 'destructive' }),
  });

  const inputStyle: React.CSSProperties = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.10)',
    borderRadius: 12,
    color: 'rgba(255,255,255,0.80)',
    padding: '10px 14px',
    fontSize: 14,
    outline: 'none',
    width: '100%',
    caretColor: 'rgba(212,175,55,0.80)',
  };

  return (
    <div className="fixed inset-0 flex items-end md:items-center justify-center" style={{ zIndex: 80 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl md:rounded-3xl p-6 pb-10"
        style={{ background: '#0d1424', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center justify-between mb-5">
          <p className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
            {t('sundayRoom.serviceDetails')}
          </p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full" style={{ color: 'rgba(255,255,255,0.30)' }} data-testid="button-close-details-sheet">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              {t('sundayRoom.churchLabel')} <span style={{ color: 'rgba(255,255,255,0.18)' }}>{t('sundayRoom.optional')}</span>
            </label>
            <input
              value={churchName}
              onChange={e => setChurchName(e.target.value)}
              placeholder={t('sundayRoom.churchPlaceholder')}
              style={inputStyle}
              autoFocus
              data-testid="input-church-name"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              {t('sundayRoom.pastorLabel')} <span style={{ color: 'rgba(255,255,255,0.18)' }}>{t('sundayRoom.optional')}</span>
            </label>
            <input
              value={pastorName}
              onChange={e => setPastorName(e.target.value)}
              placeholder={t('sundayRoom.pastorPlaceholder')}
              style={inputStyle}
              data-testid="input-pastor-name"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              {t('sundayRoom.messageTitleLabel')} <span style={{ color: 'rgba(255,255,255,0.18)' }}>{t('sundayRoom.optional')}</span>
            </label>
            <input
              value={messageTitle}
              onChange={e => setMessageTitle(e.target.value)}
              placeholder={t('sundayRoom.messageTitlePlaceholder')}
              style={inputStyle}
              data-testid="input-message-title"
            />
          </div>
        </div>

        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="mt-6 w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-semibold text-[14px] transition-all disabled:opacity-40 active:scale-[0.98]"
          style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
          data-testid="button-save-service-details"
        >
          {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          {t('sundayRoom.saveDetails')}
        </button>
      </div>
    </div>
  );
}

// Verse row (long-press for note)

function VerseRow({
  verse, bookName, chapter, isSaved, onSave, onLongPress,
}: {
  verse: LookupVerse;
  bookName: string;
  chapter: number;
  isSaved: boolean;
  onSave: () => void;
  onLongPress: () => void;
}) {
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlePointerDown = () => {
    pressTimer.current = setTimeout(() => { onLongPress(); }, 500);
  };
  const handlePointerUp = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  };

  return (
    <div
      className="flex items-start gap-3 py-2.5 rounded-xl px-2 transition-all"
      style={{ background: isSaved ? 'rgba(212,175,55,0.04)' : 'transparent' }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      data-testid={`verse-row-${chapter}-${verse.verse}`}
    >
      <span className="text-[11px] font-bold w-6 flex-shrink-0 mt-1 text-right" style={{ color: 'rgba(212,175,55,0.40)' }}>
        {verse.verse}
      </span>
      <p className="flex-1 text-[15.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.82)', fontFamily: 'Georgia, serif' }}>
        {verse.text}
      </p>
      <button
        onClick={onSave}
        className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90 mt-0.5"
        style={{
          background: isSaved ? 'rgba(212,175,55,0.14)' : 'transparent',
          border: isSaved ? '1px solid rgba(212,175,55,0.22)' : '1px solid transparent',
        }}
        aria-label={isSaved ? 'Saved' : 'Save verse'}
        data-testid={`button-save-verse-${verse.verse}`}
      >
        {isSaved
          ? <BookmarkCheck className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.80)' }} />
          : <Bookmark className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.28)' }} />
        }
      </button>
    </div>
  );
}

// Note input modal

function NoteModal({ verse, existingNote, onSave, onClose }: {
  verse: { reference: string; text: string };
  existingNote?: string | null;
  onSave: (note: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [note, setNote] = useState(existingNote || '');
  return (
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: 90 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-t-3xl p-5 pb-10" style={{ background: '#0d1424', border: '1px solid rgba(255,255,255,0.08)' }}>
        <p className="text-[11px] font-bold tracking-[0.20em] uppercase mb-2" style={{ color: 'rgba(212,175,55,0.50)' }}>{t('sundayRoom.noteOn', { reference: verse.reference })}</p>
        <p className="text-[13px] italic mb-4 leading-relaxed" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'Georgia, serif' }}>
          "{verse.text.slice(0, 80)}{verse.text.length > 80 ? '…' : ''}"
        </p>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder={t('sundayRoom.whatSpokeToYou')}
          rows={3}
          className="w-full resize-none outline-none rounded-2xl px-4 py-3 text-[14px]"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.10)',
            color: 'rgba(255,255,255,0.80)',
            caretColor: 'rgba(212,175,55,0.80)',
          }}
          autoFocus
          data-testid="textarea-verse-note"
        />
        <div className="flex gap-3 mt-4">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl text-[13px] font-semibold"
            style={{ color: 'rgba(255,255,255,0.30)', border: '1px solid rgba(255,255,255,0.08)' }}
            data-testid="button-cancel-verse-note"
          >
            {t('sundayRoom.cancel')}
          </button>
          <button
            onClick={() => onSave(note.trim())}
            className="flex-1 py-3 rounded-2xl text-[13px] font-semibold"
            style={{ background: 'rgba(212,175,55,0.14)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.22)' }}
            data-testid="button-save-verse-note"
          >
            {t('sundayRoom.saveNote')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Sunday Room Book Grid ──────────────────────────────────────────────────

const ALL_SR_BOOKS: { testament: string; books: BookCurriculum[] }[] = [
  { testament: 'Old Testament', books: BIBLE_CURRICULUM['Old Testament'] },
  { testament: 'New Testament', books: BIBLE_CURRICULUM['New Testament'] },
];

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

  // Alias-aware book filtering using suggestBooks (handles abbreviations like "gen", "rev", etc.)
  // When filter is active, search across BOTH testaments so typing "John" on OT still works.
  // A second pass also matches the localized book name so Spanish/Italian users can type in their language.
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

  // Detect if typed text is a valid chapter (or verse) reference for direct jump.
  // Falls back to toCanonicalBook() so localized references like "Juan 3:16" work.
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
      {/* Search / reference input */}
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

      {/* Direct-jump pill when a valid reference is typed */}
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

      {/* Keyword search prompt when nothing matches */}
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

      {/* Testament toggle (hide when filtering by text) */}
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

      {/* Book grid */}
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

      {/* Recent refs */}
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

// ── Sunday Room Chapter Grid ───────────────────────────────────────────────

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
  const chInputRef = useRef<HTMLInputElement>(null);

  // Parse "3" or "3:16" from the input
  const parsedChInput = useMemo(() => {
    const m = chInput.trim().match(/^(\d+)(?::(\d+))?$/);
    if (!m) return null;
    const ch = parseInt(m[1], 10);
    if (ch < 1 || ch > book.totalChapters) return null;
    return { chapter: ch, verse: m[2] ? parseInt(m[2], 10) : undefined };
  }, [chInput, book.totalChapters]);

  const handleChKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && parsedChInput) {
      onSelectChapter(parsedChInput.chapter, parsedChInput.verse);
    }
  };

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
        {/* Chapter:verse direct input */}
        <div className="relative">
          <input
            ref={chInputRef}
            value={chInput}
            onChange={e => setChInput(e.target.value)}
            onKeyDown={handleChKeyDown}
            placeholder="ch or ch:vs"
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
              Go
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

// ── Sunday Room Read-Along Panel ───────────────────────────────────────────

function SRReadAlongPanel({
  result,
  targetVerse,
  translation,
  onTranslationChange,
  onBack,
  savedRefs,
  onSaveVerse,
  onLongPressVerse,
  isLoading,
  error,
}: {
  result: LookupResult | null;
  targetVerse: number | null;
  translation: string;
  onTranslationChange: (v: string) => void;
  onBack: () => void;
  savedRefs: Set<string>;
  onSaveVerse: (verse: LookupVerse) => void;
  onLongPressVerse: (verse: LookupVerse) => void;
  isLoading: boolean;
  error: string;
}) {
  const { t } = useTranslation();
  const targetRef = useRef<HTMLDivElement | null>(null);
  const [showTranslationPicker, setShowTranslationPicker] = useState(false);

  useEffect(() => {
    if (!targetRef.current) return;
    const timer = setTimeout(() => {
      targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 220);
    return () => clearTimeout(timer);
  }, [result?.chapter, result?.book]);

  return (
    <div>
      {/* Floating back button — fixed bottom-center, clear of scripture text */}
      <button
        onClick={onBack}
        className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full backdrop-blur-md transition-all active:scale-95 pointer-events-auto"
        style={{
          background: 'hsl(var(--primary) / 0.15)',
          border: '1px solid hsl(var(--primary) / 0.28)',
          boxShadow: '0 2px 12px hsl(220 50% 5% / 0.35)',
          fontSize: 12,
        }}
        data-testid="button-sr-back-to-chapters"
      >
        <ArrowLeft className="w-3.5 h-3.5" style={{ color: 'hsl(var(--primary) / 0.80)' }} />
        <span style={{ color: 'hsl(var(--primary) / 0.80)' }}>
          {result ? `${result.book} · Ch` : t('sundayRoom.back', 'Back')}
        </span>
      </button>

      {/* Translation picker — fixed bottom-right floating pill */}
      <div className="fixed bottom-6 right-4 z-30 pointer-events-auto">
        <div className="relative">
          <button
            onClick={() => setShowTranslationPicker(p => !p)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all"
            style={{
              background: 'rgba(212,175,55,0.08)',
              border: '1px solid rgba(212,175,55,0.18)',
              color: 'rgba(212,175,55,0.75)',
              fontSize: 11,
              fontWeight: 600,
            }}
            data-testid="button-sr-translation-picker"
          >
            <Languages className="w-3 h-3" />
            {translation}
            <ChevronDown className="w-3 h-3" />
          </button>

          {showTranslationPicker && (
            <div
              className="absolute right-0 bottom-full mb-1 rounded-xl overflow-hidden"
              style={{
                background: 'rgba(13,20,36,0.97)',
                border: '1px solid rgba(212,175,55,0.18)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.45)',
                zIndex: 50,
                minWidth: 140,
              }}
            >
              {SR_TRANSLATIONS.map(tr => (
                <button
                  key={tr.id}
                  onClick={() => { if (!tr.unavailable) { onTranslationChange(tr.id); setShowTranslationPicker(false); } }}
                  disabled={tr.unavailable}
                  className="w-full text-left px-3 py-2 text-[12px] font-semibold transition-colors"
                  style={{
                    background: tr.id === translation ? 'rgba(212,175,55,0.12)' : 'transparent',
                    color: tr.unavailable
                      ? 'rgba(255,255,255,0.22)'
                      : tr.id === translation
                        ? 'rgba(212,175,55,0.90)'
                        : 'rgba(255,255,255,0.65)',
                    cursor: tr.unavailable ? 'not-allowed' : 'pointer',
                  }}
                  title={tr.unavailable ? 'Requires a licensed Bible API (not available via our open provider)' : undefined}
                  data-testid={`button-sr-trans-${tr.id}`}
                >
                  {tr.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chapter title */}
      {result && (
        <p className="text-[11px] font-bold tracking-[0.18em] uppercase mb-3" style={{ color: 'rgba(212,175,55,0.45)' }}>
          {result.book} {result.chapter} · {translation} · {t('sundayRoom.holdToSave', 'hold to save')}
        </p>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
        </div>
      )}

      {/* Error */}
      {!isLoading && error && (
        <div className="py-6 text-center">
          <BookOpen className="w-8 h-8 mx-auto mb-2" style={{ color: 'rgba(255,255,255,0.20)' }} />
          <p className="text-[13px]" style={{ color: 'rgba(255,100,100,0.65)' }}>{error}</p>
        </div>
      )}

      {/* Verses */}
      {!isLoading && !error && result && (
        <div className="space-y-0.5 rounded-2xl p-3 pb-24" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
          {result.verses.map(v => {
            const ref = `${result.book} ${result.chapter}:${v.verse}`;
            const isTarget = v.verse === targetVerse;
            const isSaved = savedRefs.has(ref);
            const pressTimer = { current: null as ReturnType<typeof setTimeout> | null };

            return (
              <div
                key={v.verse}
                ref={isTarget ? (el: HTMLDivElement | null) => { targetRef.current = el; } : undefined}
                className="flex items-start gap-2.5 py-2 px-2 rounded-xl transition-all"
                style={{
                  background: isTarget ? 'rgba(212,175,55,0.08)' : isSaved ? 'rgba(212,175,55,0.04)' : 'transparent',
                  boxShadow: isTarget ? '0 0 0 1px rgba(212,175,55,0.18), 0 0 12px rgba(212,175,55,0.08)' : 'none',
                  transition: 'background 0.5s ease, box-shadow 0.5s ease',
                }}
                onPointerDown={() => {
                  pressTimer.current = setTimeout(() => onLongPressVerse(v), 500);
                }}
                onPointerUp={() => { if (pressTimer.current) clearTimeout(pressTimer.current); }}
                onPointerLeave={() => { if (pressTimer.current) clearTimeout(pressTimer.current); }}
                data-testid={`sr-verse-row-${v.verse}`}
              >
                <span
                  className="text-[11px] font-bold w-6 flex-shrink-0 mt-1 text-right"
                  style={{ color: isTarget ? 'rgba(212,175,55,0.75)' : 'rgba(212,175,55,0.35)' }}
                >
                  {v.verse}
                </span>
                <p
                  className="flex-1 text-[15px] leading-relaxed"
                  style={{
                    color: isTarget ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.78)',
                    fontFamily: 'Georgia, serif',
                    fontWeight: isTarget ? 500 : 400,
                  }}
                >
                  {v.text}
                </p>
                <button
                  onClick={() => onSaveVerse(v)}
                  className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90 mt-0.5"
                  style={{
                    background: isSaved ? 'rgba(212,175,55,0.14)' : 'transparent',
                    border: isSaved ? '1px solid rgba(212,175,55,0.22)' : '1px solid transparent',
                  }}
                  aria-label={isSaved ? 'Saved' : 'Save verse'}
                  data-testid={`button-sr-save-verse-${v.verse}`}
                >
                  {isSaved
                    ? <BookmarkCheck className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.80)' }} />
                    : <Bookmark className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.28)' }} />
                  }
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Sunday Room Keyword Results ────────────────────────────────────────────

function SRKeywordResults({
  query,
  onBack,
  savedRefs,
  onSaveVerse,
  onOpenReadAlong,
  sessionId,
}: {
  query: string;
  onBack: () => void;
  savedRefs: Set<string>;
  onSaveVerse: (verse: LookupVerse, book: string, chapter: number) => void;
  onOpenReadAlong?: (book: BookCurriculum, chapter: number, verse: number | null) => void;
  sessionId: number;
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
            const isSaved = savedRefs.has(r.reference);
            const parsed = parseReference(r.reference);
            return (
              <div
                key={i}
                className="rounded-xl p-3.5 transition-all"
                style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
                data-testid={`sr-keyword-result-${i}`}
              >
                {/* Reference chip + save button */}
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
                      style={{
                        background: isSaved ? 'rgba(212,175,55,0.14)' : 'transparent',
                        border: isSaved ? '1px solid rgba(212,175,55,0.22)' : '1px solid rgba(255,255,255,0.08)',
                      }}
                      aria-label={isSaved ? 'Saved' : 'Save'}
                      data-testid={`button-sr-keyword-save-${i}`}
                    >
                      {isSaved
                        ? <BookmarkCheck className="w-3.5 h-3.5" style={{ color: 'rgba(212,175,55,0.80)' }} />
                        : <Bookmark className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.28)' }} />
                      }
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

// ── Live session view ──────────────────────────────────────────────────────

function LiveSessionView({
  session: initialSession,
  onBack,
  onEnd,
  onSessionUpdate,
}: {
  session: SundaySession;
  onBack: () => void;
  onEnd: () => void;
  onSessionUpdate?: (updated: Partial<SundaySession>) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0] || 'en';
  const { toast } = useToast();
  const [session, setSession] = useState(initialSession);
  const [showDetailsSheet, setShowDetailsSheet] = useState(false);

  // Multi-step search state
  const [srStep, setSrStep] = useState<SRStep>('book-grid');
  const [srSelectedBook, setSrSelectedBook] = useState<BookCurriculum | null>(null);
  const [srSelectedChapter, setSrSelectedChapter] = useState<number | null>(null);
  const [srTargetVerse, setSrTargetVerse] = useState<number | null>(null);
  const [srTranslation, setSrTranslation] = useState(() => defaultTranslationForLang(i18nInstance.language?.split('-')[0] || 'en'));
  const srTranslationManualRef = useRef(false);
  const [srFilter, setSrFilter] = useState('');
  const [srTestament, setSrTestament] = useState<'Old Testament' | 'New Testament'>('Old Testament');
  const [srKeywordQuery, setSrKeywordQuery] = useState('');

  // Lookup state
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
  const [sessionNotes, setSessionNotes] = useState(session.notes || '');

  useEffect(() => {
    if (srTranslationManualRef.current) return;
    setSrTranslation(defaultTranslationForLang(lang));
  }, [lang]);

  const { data: savedVerses = [] } = useQuery<SundaySavedVerse[]>({
    queryKey: ['/api/sunday-room/sessions', session.id, 'verses'],
    queryFn: async () => {
      const r = await fetch(`/api/sunday-room/sessions/${session.id}/verses`, { credentials: 'include' });
      if (!r.ok) throw new Error('Failed to fetch verses');
      return r.json();
    },
  });

  const savedRefs = new Set(savedVerses.map(v => v.reference));

  const versesQueryKey = ['/api/sunday-room/sessions', session.id, 'verses'];

  const saveVerseMutation = useMutation({
    mutationFn: (data: { reference: string; book: string; chapter: number; verseStart: number; verseEnd?: number | null; text: string; note?: string | null }) =>
      apiRequest('POST', `/api/sunday-room/sessions/${session.id}/verses`, data).then(r => r.json()),
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: versesQueryKey });
      const previous = queryClient.getQueryData<SundaySavedVerse[]>(versesQueryKey);
      const optimistic: SundaySavedVerse = {
        id: -Date.now(),
        sessionId: session.id,
        reference: data.reference,
        book: data.book,
        chapter: data.chapter,
        verseStart: data.verseStart,
        verseEnd: data.verseEnd ?? null,
        text: data.text,
        note: data.note ?? null,
        tag: null,
        savedAt: new Date().toISOString(),
      };
      queryClient.setQueryData<SundaySavedVerse[]>(versesQueryKey, (old = []) => [...old, optimistic]);
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(versesQueryKey, context.previous);
      }
      toast({ title: t('sundayRoom.couldNotSaveVerse'), variant: 'destructive' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: versesQueryKey });
    },
  });

  const deleteVerseMutation = useMutation({
    mutationFn: (verseId: number) =>
      apiRequest('DELETE', `/api/sunday-room/sessions/${session.id}/verses/${verseId}`),
    onMutate: async (verseId) => {
      await queryClient.cancelQueries({ queryKey: versesQueryKey });
      const previous = queryClient.getQueryData<SundaySavedVerse[]>(versesQueryKey);
      queryClient.setQueryData<SundaySavedVerse[]>(versesQueryKey, (old = []) => old.filter(v => v.id !== verseId));
      return { previous };
    },
    onError: (_err, _verseId, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(versesQueryKey, context.previous);
      }
      toast({ title: t('sundayRoom.couldNotSaveVerse'), variant: 'destructive' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: versesQueryKey });
    },
  });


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
    setSrSelectedChapter(chapter);
    setSrTargetVerse(targetVerse);
    setSrStep('read-along');
    const ref = `${book.name} ${chapter}`;
    doLookup(ref, version);
  };

  const handleSaveVerse = (verse: LookupVerse, book?: string, chapter?: number) => {
    const b = book ?? lookupResult?.book;
    const c = chapter ?? lookupResult?.chapter;
    if (!b || !c) return;
    const reference = `${b} ${c}:${verse.verse}`;
    if (savedRefs.has(reference)) {
      const existing = savedVerses.find(v => v.reference === reference);
      if (existing) deleteVerseMutation.mutate(existing.id);
      return;
    }
    saveVerseMutation.mutate({
      reference,
      book: b,
      chapter: c,
      verseStart: verse.verse,
      text: verse.text,
      note: null,
    });
  };

  const handleLongPress = (verse: LookupVerse) => {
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

  const handleNotesBlur = () => {
    fetch(`/api/sunday-room/sessions/${session.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ notes: sessionNotes }),
    }).catch(() => {});
  };

  const handleDetailsUpdated = (updated: Partial<SundaySession>) => {
    setSession(prev => ({ ...prev, ...updated }));
    if (onSessionUpdate) onSessionUpdate(updated);
  };

  return (
    <div className="space-y-8">
      {/* Session header — presence-first */}
      <div className="flex flex-col items-center text-center pt-2 pb-1">
        <div className="flex items-center gap-2.5 mb-3">
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'rgba(212,175,55,0.80)' }} />
          <span className="text-[13px] font-bold tracking-[0.28em] uppercase" style={{ color: 'rgba(212,175,55,0.75)' }}>{t('sundayRoom.liveService')}</span>
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'rgba(212,175,55,0.80)' }} />
        </div>
        <p
          className="text-[15px] mb-3"
          style={{ color: 'rgba(255,255,255,0.50)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}
        >
          {t('sundayRoom.youAreHereWithHim')}
        </p>
        <p className="text-[10px] mb-4" style={{ color: 'rgba(255,255,255,0.22)' }}>
          {formatShortDate(session.date)}
        </p>
        <button
          onClick={() => setShowDetailsSheet(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all active:scale-95"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'rgba(255,255,255,0.30)',
          }}
          aria-label="Edit service details"
          data-testid="button-edit-service-details"
        >
          <Pencil className="w-3 h-3" />
          <span className="text-[11px] font-medium tracking-wide">{t('sundayRoom.details')}</span>
        </button>
      </div>

      {/* Follow along — multi-step book → chapter → read-along */}
      <div
        className="rounded-2xl p-4"
        style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)' }}
      >
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.28)' }}>
          {t('sundayRoom.followAlong')}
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
            translation={srTranslation}
            onTranslationChange={v => {
              srTranslationManualRef.current = true;
              setSrTranslation(v);
              if (srSelectedBook && srSelectedChapter) {
                openReadAlong(srSelectedBook, srSelectedChapter, srTargetVerse, v);
              }
            }}
            onBack={() => setSrStep(srSelectedBook ? 'chapter-grid' : 'book-grid')}
            savedRefs={savedRefs}
            onSaveVerse={verse => handleSaveVerse(verse)}
            onLongPressVerse={handleLongPress}
            isLoading={lookupLoading}
            error={lookupError}
          />
        )}

        {srStep === 'keyword-results' && (
          <SRKeywordResults
            query={srKeywordQuery}
            onBack={() => setSrStep('book-grid')}
            savedRefs={savedRefs}
            onSaveVerse={(verse, book, chapter) => handleSaveVerse(verse, book, chapter)}
            onOpenReadAlong={(book, chapter, verse) => openReadAlong(book, chapter, verse)}
            sessionId={session.id}
          />
        )}
      </div>

      <GoldDivider />

      {/* Saved verses panel */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
            {t('sundayRoom.versesFromToday')}
          </p>
          {savedVerses.length > 0 && (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
              style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.55)', border: '1px solid rgba(212,175,55,0.15)' }}
            >
              {savedVerses.length}
            </span>
          )}
        </div>
        {savedVerses.length === 0 ? (
          <p className="text-[13px] text-center py-5" style={{ color: 'rgba(255,255,255,0.25)', fontStyle: 'italic', fontFamily: 'Georgia, serif' }}>
            {t('sundayRoom.versesFromTodayEmpty')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {savedVerses.map(sv => (
              <div
                key={sv.id}
                className="rounded-xl p-3.5"
                style={{ background: 'rgba(212,175,55,0.03)', border: '1px solid rgba(212,175,55,0.10)' }}
                data-testid={`saved-verse-${sv.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold tracking-wider mb-1" style={{ color: 'rgba(212,175,55,0.55)' }}>{sv.reference}</p>
                    <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.70)', fontFamily: 'Georgia, serif' }}>
                      {sv.text.slice(0, 100)}{sv.text.length > 100 ? '…' : ''}
                    </p>
                    {sv.note && (
                      <p className="text-[12px] mt-1.5 italic" style={{ color: 'rgba(255,255,255,0.40)' }}>
                        "{sv.note}"
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => deleteVerseMutation.mutate(sv.id)}
                    className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0"
                    style={{ color: 'rgba(255,255,255,0.20)' }}
                    data-testid={`button-delete-saved-verse-${sv.id}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <GoldDivider />

      {/* What did God show you */}
      <div>
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.28)' }}>
          {t('sundayRoom.whatDidGodShowYou')}
        </p>
        <textarea
          value={sessionNotes}
          onChange={e => setSessionNotes(e.target.value)}
          onBlur={handleNotesBlur}
          placeholder={t('sundayRoom.notesPlaceholder')}
          rows={5}
          className="w-full resize-none outline-none rounded-2xl text-[15px] leading-loose"
          style={{
            padding: '1.1rem 1.25rem',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'rgba(255,255,255,0.75)',
            caretColor: 'rgba(212,175,55,0.85)',
            fontFamily: 'Georgia, serif',
          }}
          data-testid="textarea-session-notes"
        />
      </div>

      {/* End service */}
      <button
        onClick={onEnd}
        className="w-full py-4 rounded-2xl font-semibold text-[14px] tracking-wide transition-all active:scale-[0.98]"
        style={{
          background: 'rgba(212,175,55,0.05)',
          color: 'rgba(212,175,55,0.55)',
          border: '1px solid rgba(212,175,55,0.22)',
        }}
        data-testid="button-end-service"
      >
        {t('sundayRoom.endService')}
      </button>

      {/* Save verse sheet (long-press) */}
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

      {/* Service details sheet */}
      {showDetailsSheet && (
        <ServiceDetailsSheet
          session={session}
          onClose={() => setShowDetailsSheet(false)}
          onSaved={handleDetailsUpdated}
        />
      )}
    </div>
  );
}

// Recap view

function RecapView({ session, verseCount, onDone }: { session: SundaySession; verseCount: number; onDone: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <div className="text-center py-4">
        <div className="w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-4" style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.18)' }}>
          <Church className="w-6 h-6" style={{ color: 'rgba(212,175,55,0.65)' }} />
        </div>
        <p className="text-[11px] font-bold tracking-[0.22em] uppercase mb-1" style={{ color: 'rgba(212,175,55,0.50)' }}>
          {formatShortDate(session.date)}
        </p>
        <p className="text-white/85 font-bold text-[18px]">
          {session.churchName || <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.45)' }}>{t('sundayRoom.service')}</span>}
        </p>
        {session.messageTitle && <p className="text-[13px] mt-1" style={{ color: 'rgba(255,255,255,0.45)' }}>"{session.messageTitle}"</p>}
        <div className="flex items-center justify-center gap-4 mt-3">
          <span className="text-[12px]" style={{ color: 'rgba(212,175,55,0.50)' }}>
            {t('sundayRoom.verseSaved', { count: verseCount })}
          </span>
          {session.notes && (
            <span className="text-[12px]" style={{ color: 'rgba(255,255,255,0.25)' }}>{t('sundayRoom.plusNotes')}</span>
          )}
        </div>
      </div>

      {/* AI recap button and display hidden temporarily */}

      <button
        onClick={onDone}
        className="w-full py-3.5 rounded-2xl font-semibold text-[14px] mt-2"
        style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.40)', border: '1px solid rgba(255,255,255,0.07)' }}
        data-testid="button-recap-done"
      >
        {t('sundayRoom.done')}
      </button>
    </div>
  );
}

// Detail view

function DetailView({ sessionId, onBack }: { sessionId: number; onBack: () => void }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [churchName, setChurchName] = useState('');
  const [pastorName, setPastorName] = useState('');
  const [notes, setNotes] = useState('');

  const savedChurchName = useRef('');
  const savedPastorName = useRef('');
  const savedNotes = useRef('');
  const initialized = useRef(false);

  const { data: session, isLoading: sessionLoading } = useQuery<SundaySession>({
    queryKey: ['/api/sunday-room/sessions', sessionId],
    queryFn: async () => {
      const r = await fetch(`/api/sunday-room/sessions/${sessionId}`, { credentials: 'include' });
      if (!r.ok) throw new Error('Not found');
      return r.json();
    },
  });

  useEffect(() => {
    if (session && !initialized.current) {
      const cn = session.churchName || '';
      const pn = session.pastorName || '';
      const n = session.notes || '';
      setChurchName(cn);
      setPastorName(pn);
      setNotes(n);
      savedChurchName.current = cn;
      savedPastorName.current = pn;
      savedNotes.current = n;
      initialized.current = true;
    }
  }, [session?.id, session?.churchName, session?.pastorName, session?.notes]);

  const { data: verses = [], isLoading: versesLoading } = useQuery<SundaySavedVerse[]>({
    queryKey: ['/api/sunday-room/sessions', sessionId, 'verses'],
    queryFn: async () => {
      const r = await fetch(`/api/sunday-room/sessions/${sessionId}/verses`, { credentials: 'include' });
      if (!r.ok) throw new Error('Failed');
      return r.json();
    },
  });

  const patchMutation = useMutation({
    mutationFn: (fields: { churchName?: string; pastorName?: string | null; notes?: string | null }) =>
      apiRequest('PATCH', `/api/sunday-room/sessions/${sessionId}`, fields).then(async r => {
        if (!r.ok) throw new Error('Failed to save');
        return r.json();
      }),
    onSuccess: (data: SundaySession, fields) => {
      if ('churchName' in fields) savedChurchName.current = fields.churchName ?? '';
      if ('pastorName' in fields) savedPastorName.current = fields.pastorName ?? '';
      if ('notes' in fields) savedNotes.current = fields.notes ?? '';
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions', sessionId] });
    },
    onError: () => {
      toast({ title: t('sundayRoom.couldNotSave', 'Could not save changes'), variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiRequest('DELETE', `/api/sunday-room/sessions/${sessionId}`).then(async r => {
        if (!r.ok) throw new Error('Failed to delete');
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onBack();
    },
    onError: () => {
      toast({ title: t('sundayRoom.couldNotDelete', 'Could not delete session'), variant: 'destructive' });
      setConfirmDelete(false);
    },
  });

  if (sessionLoading || versesLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
      </div>
    );
  }

  if (!session) return <p className="text-center text-white/40 py-12">{t('sundayRoom.sessionNotFound')}</p>;

  const inputBase = "w-full bg-transparent outline-none resize-none";

  return (
    <div className="space-y-6" data-testid="page-sunday-detail">
      <div className="rounded-2xl p-5" style={{ background: 'rgba(212,175,55,0.03)', border: '1px solid rgba(212,175,55,0.10)' }}>
        <p className="text-[10px] font-bold tracking-[0.25em] uppercase mb-3" style={{ color: 'rgba(212,175,55,0.45)' }}>
          {formatDate(session.date)}
        </p>

        {/* Editable church name */}
        <input
          className={inputBase}
          value={churchName}
          onChange={e => setChurchName(e.target.value)}
          onBlur={() => { if (churchName !== savedChurchName.current) patchMutation.mutate({ churchName }); }}
          placeholder={t('sundayRoom.service')}
          style={{
            fontSize: 18,
            fontWeight: 700,
            color: churchName ? 'rgba(255,255,255,0.90)' : 'rgba(255,255,255,0.35)',
            fontStyle: churchName ? 'normal' : 'italic',
          }}
          data-testid="input-detail-church-name"
        />

        {session.messageTitle && (
          <p className="text-[13px] mt-0.5 italic" style={{ color: 'rgba(255,255,255,0.45)' }}>"{session.messageTitle}"</p>
        )}

        {/* Editable pastor name */}
        <input
          className={cn(inputBase, "mt-1")}
          value={pastorName}
          onChange={e => setPastorName(e.target.value)}
          onBlur={() => { if (pastorName !== savedPastorName.current) patchMutation.mutate({ pastorName: pastorName || null }); }}
          placeholder={t('sundayRoom.pastorNamePlaceholder', 'Pastor name')}
          style={{
            fontSize: 12,
            color: pastorName ? 'rgba(255,255,255,0.30)' : 'rgba(255,255,255,0.18)',
            fontStyle: pastorName ? 'normal' : 'italic',
          }}
          data-testid="input-detail-pastor-name"
        />

        <p className="text-[11px] mt-2" style={{ color: 'rgba(212,175,55,0.40)' }}>
          {t('sundayRoom.verseSaved', { count: verses.length })}
        </p>
      </div>

      {/* Verses */}
      {verses.length > 0 && (
        <div>
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.25)' }}>
            {t('sundayRoom.savedVerses')}
          </p>
          <div className="space-y-3">
            {verses.map(v => (
              <div key={v.id} className="rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }} data-testid={`detail-verse-${v.id}`}>
                <p className="text-[11px] font-bold tracking-wider mb-2" style={{ color: 'rgba(212,175,55,0.55)' }}>{v.reference}</p>
                <p className="text-[14.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.75)', fontFamily: 'Georgia, serif' }}>{v.text}</p>
                {v.note && <p className="text-[12px] mt-2 italic" style={{ color: 'rgba(255,255,255,0.40)' }}>"{v.note}"</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Editable personal notes */}
      <GoldDivider />
      <div>
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.25)' }}>
          {t('sundayRoom.personalNotes')}
        </p>
        <textarea
          className={inputBase}
          rows={4}
          value={notes}
          onChange={e => setNotes(e.target.value)}
          onBlur={() => { if (notes !== savedNotes.current) patchMutation.mutate({ notes: notes || null }); }}
          placeholder={t('sundayRoom.notesPlaceholder', 'Add personal notes…')}
          style={{
            fontSize: 14,
            lineHeight: 1.6,
            color: notes ? 'rgba(255,255,255,0.60)' : 'rgba(255,255,255,0.22)',
            fontFamily: 'Georgia, serif',
            fontStyle: notes ? 'normal' : 'italic',
          }}
          data-testid="textarea-detail-notes"
        />
      </div>

      {/* Delete section */}
      <GoldDivider />
      {!confirmDelete ? (
        <button
          onClick={() => setConfirmDelete(true)}
          className="flex items-center gap-2 text-[12px] font-semibold transition-opacity active:opacity-60"
          style={{ color: 'rgba(220,60,60,0.55)' }}
          data-testid="button-delete-session"
        >
          <Trash2 className="w-3.5 h-3.5" />
          {t('sundayRoom.deleteSession', 'Delete this session')}
        </button>
      ) : (
        <div className="rounded-xl p-4" style={{ background: 'rgba(220,60,60,0.06)', border: '1px solid rgba(220,60,60,0.18)' }}>
          <p className="text-[13px] font-semibold mb-3" style={{ color: 'rgba(255,255,255,0.70)' }}>
            {t('sundayRoom.deleteConfirmMessage', 'Delete this session permanently? This cannot be undone.')}
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              className="flex-1 rounded-lg py-2 text-[13px] font-bold transition-opacity active:opacity-70 disabled:opacity-40"
              style={{ background: 'rgba(220,60,60,0.20)', color: 'rgba(220,100,100,0.90)', border: '1px solid rgba(220,60,60,0.25)' }}
              data-testid="button-confirm-delete-session"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : (
                t('sundayRoom.deleteConfirm', 'Delete')
              )}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="flex-1 rounded-lg py-2 text-[13px] font-semibold transition-opacity active:opacity-70"
              style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.08)' }}
              data-testid="button-cancel-delete-session"
            >
              {t('sundayRoom.deleteCancel', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      {/* AI recap section hidden temporarily */}
    </div>
  );
}

// Main page component

type View =
  | { type: 'home' }
  | { type: 'live'; session: SundaySession }
  | { type: 'recap'; session: SundaySession }
  | { type: 'detail'; sessionId: number };

export default function SundayRoom() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [view, setView] = useState<View>({ type: 'home' });

  const { data: sessions = [], isLoading } = useQuery<SundaySession[]>({
    queryKey: ['/api/sunday-room/sessions'],
    enabled: isAuthenticated,
    queryFn: async () => {
      const r = await fetch('/api/sunday-room/sessions', { credentials: 'include' });
      if (!r.ok) throw new Error('Failed to fetch sessions');
      return r.json();
    },
  });

  const startServiceMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/sunday-room/sessions', {
      churchName: '',
      date: todayString(),
      messageTitle: null,
      pastorName: null,
    }).then(async r => {
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body?.error || `HTTP ${r.status}`);
      }
      return r.json();
    }),
    onSuccess: (session: SundaySession) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      setView({ type: 'live', session });
    },
    onError: (err: Error) => {
      console.error('Start service failed:', err);
      toast({ title: `${t('sundayRoom.couldNotStartService')}: ${err.message}`, variant: 'destructive' });
    },
  });

  // Verse counts for each session card (lazy-loaded map)
  const [verseCounts, setVerseCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!sessions.length) return;
    const pastSessions = sessions.filter(s => s.endedAt);
    for (const s of pastSessions) {
      if (verseCounts[s.id] !== undefined) continue;
      fetch(`/api/sunday-room/sessions/${s.id}/verses`, { credentials: 'include' })
        .then(r => r.json())
        .then((verses: SundaySavedVerse[]) => {
          setVerseCounts(prev => ({ ...prev, [s.id]: verses.length }));
        })
        .catch(() => {});
    }
  }, [sessions]);

  useEffect(() => {
    if (!isAuthenticated) navigate('/profile');
  }, [isAuthenticated, navigate]);

  // Find the active session if any
  const activeSession = sessions.find(s => !s.endedAt) || null;

  const endSession = async (session: SundaySession) => {
    try {
      await fetch(`/api/sunday-room/sessions/${session.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endedAt: new Date().toISOString() }),
      });
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      const verses = await fetch(`/api/sunday-room/sessions/${session.id}/verses`, { credentials: 'include' }).then(r => r.json());
      setView({ type: 'recap', session: { ...session, endedAt: new Date().toISOString() } });
      setVerseCounts(prev => ({ ...prev, [session.id]: verses.length }));
    } catch {
      toast({ title: t('sundayRoom.couldNotEndService'), variant: 'destructive' });
    }
  };

  const getTitle = () => {
    if (view.type === 'live') return t('sundayRoom.liveServiceTitle').toUpperCase();
    if (view.type === 'recap') return t('sundayRoom.serviceRecapTitle').toUpperCase();
    if (view.type === 'detail') return t('sundayRoom.serviceRecordTitle').toUpperCase();
    return t('sundayRoom.pageTitle').toUpperCase();
  };

  const handleBack = () => {
    if (view.type === 'home') navigate('/');
    else setView({ type: 'home' });
  };

  const pastSessions = sessions.filter(s => s.endedAt);

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ background: '#060c18', zIndex: 60 }}
      data-testid="page-sunday-room"
    >
      <Ambient />

      <div
        className="absolute inset-0 overflow-y-auto"
        style={{ WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
      >
        <div
          className="max-w-xl mx-auto px-5"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 64px)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-8" style={{ minHeight: 48 }}>
            <button
              onClick={handleBack}
              className="w-10 h-10 flex items-center justify-center rounded-full transition-all active:scale-90"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
              data-testid="button-sunday-room-back"
            >
              <ChevronLeft className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.45)' }} />
            </button>

            <div className="text-center">
              <p className="text-[11px] font-bold tracking-[0.28em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
                {getTitle()}
              </p>
            </div>

            <div className="w-10 h-10" />
          </div>

          {/* ── HOME ── */}
          {view.type === 'home' && (
            <div data-testid="sunday-room-home">
              {/* Active session banner */}
              {activeSession && (
                <div
                  className="mb-6 rounded-2xl p-5 cursor-pointer transition-all active:scale-[0.98]"
                  style={{ background: 'rgba(212,175,55,0.06)', border: '1px solid rgba(212,175,55,0.18)' }}
                  onClick={() => setView({ type: 'live', session: activeSession })}
                  data-testid="banner-active-session"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'rgba(212,175,55,0.80)' }} />
                    <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.65)' }}>{t('sundayRoom.activeService')}</p>
                  </div>
                  <p className="text-white/85 font-bold text-[16px]">
                    {activeSession.churchName || <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.50)' }}>{t('sundayRoom.serviceInProgress')}</span>}
                  </p>
                  <p className="text-[12px] mt-0.5" style={{ color: 'rgba(255,255,255,0.40)' }}>{formatShortDate(activeSession.date)}</p>
                  <p className="text-[12px] mt-3 font-semibold" style={{ color: 'rgba(212,175,55,0.65)' }}>{t('sundayRoom.continueSession')} →</p>
                </div>
              )}

              {/* Hero / empty state */}
              {!activeSession && pastSessions.length === 0 && (
                <div className="text-center pt-6 pb-7 mb-2">
                  {/* Icon focal point with layered glow rings */}
                  <div className="relative mx-auto mb-6 flex items-center justify-center" style={{ width: 88, height: 88 }}>
                    {/* Outer glow ring */}
                    <div className="absolute inset-0 rounded-full" style={{
                      boxShadow: '0 0 40px 16px rgba(212,175,55,0.07), 0 0 80px 32px rgba(212,175,55,0.04)',
                    }} />
                    {/* Mid glow ring */}
                    <div className="absolute rounded-full" style={{
                      inset: 8,
                      boxShadow: '0 0 20px 8px rgba(212,175,55,0.10)',
                      borderRadius: '50%',
                    }} />
                    {/* Icon container */}
                    <div className="relative w-full h-full rounded-full flex items-center justify-center" style={{
                      background: 'rgba(212,175,55,0.07)',
                      border: '1px solid rgba(212,175,55,0.22)',
                      boxShadow: '0 0 0 1px rgba(212,175,55,0.10) inset',
                    }}>
                      <Church style={{ width: 38, height: 38, color: 'rgba(212,175,55,0.70)' }} />
                    </div>
                  </div>
                  <p className="font-bold mb-3" style={{ fontSize: 24, letterSpacing: '0.04em', color: 'rgba(255,255,255,0.88)' }}>{t('sundayRoom.heroTitle')}</p>
                  <p className="text-[13px] leading-relaxed max-w-xs mx-auto" style={{ color: 'rgba(255,255,255,0.50)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
                    {t('sundayRoom.heroTagline')}
                  </p>
                </div>
              )}

              {!activeSession && (
                <EnterServiceButton
                  isPending={startServiceMutation.isPending}
                  onEnter={() => startServiceMutation.mutate()}
                />
              )}

              {/* Past Sundays */}
              {pastSessions.length > 0 && (
                <div>
                  {pastSessions.length > 0 && !activeSession && <GoldDivider />}
                  <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-4" style={{ color: 'rgba(255,255,255,0.22)' }}>
                    {t('sundayRoom.pastSundays')}
                  </p>
                  {isLoading ? (
                    <div className="space-y-3">
                      {[0, 1, 2].map(i => (
                        <div key={i} className="h-20 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.03)' }} />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pastSessions.map(s => (
                        <PastSessionCard
                          key={s.id}
                          session={s}
                          verseCount={verseCounts[s.id]}
                          onClick={() => setView({ type: 'detail', sessionId: s.id })}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── LIVE SESSION ── */}
          {view.type === 'live' && (
            <LiveSessionView
              session={view.session}
              onBack={() => setView({ type: 'home' })}
              onEnd={() => endSession(view.session)}
              onSessionUpdate={(updated) => {
                if (view.type === 'live') {
                  setView({ type: 'live', session: { ...view.session, ...updated } });
                }
              }}
            />
          )}

          {/* ── RECAP ── */}
          {view.type === 'recap' && (
            <RecapView
              session={view.session}
              verseCount={verseCounts[view.session.id] ?? 0}
              onDone={() => setView({ type: 'home' })}
            />
          )}

          {/* ── DETAIL ── */}
          {view.type === 'detail' && (
            <DetailView
              sessionId={view.sessionId}
              onBack={() => setView({ type: 'home' })}
            />
          )}
        </div>
      </div>

    </div>
  );
}
