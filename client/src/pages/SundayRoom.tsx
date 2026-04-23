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
  BookmarkCheck, Loader2, X,
  Pencil, Check, Trash2, ArrowLeft, BookOpen, Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { parseReference, suggestBooks } from "@/lib/bibleReference";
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
  theme: string | null;
  keyVerseId: number | null;
  notes: string | null;
  summary: string | null;
  themes: string | null;
  weeklyAction: string | null;
  prayer: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type SundayPreferences = {
  defaultChurchName: string | null;
  defaultPastorName: string | null;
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
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="w-full text-left rounded-2xl p-5 transition-all active:scale-[0.98]"
      style={{
        background: hovered ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.02)',
        border: hovered ? '1px solid rgba(255,255,255,0.10)' : '1px solid rgba(255,255,255,0.07)',
        transition: 'background 0.18s ease, border 0.18s ease',
      }}
      data-testid={`card-sunday-session-${session.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold tracking-[0.18em] uppercase mb-1.5" style={{ color: 'rgba(212,175,55,0.50)' }}>
            {formatShortDate(session.date, lang)}
          </p>
          {/* Church name — primary */}
          <p className="text-white/85 font-semibold text-[15px] leading-snug truncate">
            {session.churchName || <span style={{ color: 'rgba(255,255,255,0.35)', fontStyle: 'italic' }}>{t('sundayRoom.service')}</span>}
          </p>
          {/* Pastor name — secondary */}
          {session.pastorName && (
            <p className="text-[12.5px] mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.48)' }}>
              {session.pastorName}
            </p>
          )}
          {/* Sermon title — tertiary */}
          {session.messageTitle && (
            <p className="text-[11.5px] mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.32)', fontStyle: 'italic' }}>
              "{session.messageTitle}"
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          {verseCount !== undefined && verseCount > 0 && (
            <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.65)', border: '1px solid rgba(212,175,55,0.15)' }}>
              {verseCount} {verseCount === 1 ? t('sundayRoom.verseThatSpokeToYou', 'verse that spoke to you') : t('sundayRoom.versesThatSpokeToYou', 'verses that spoke to you')}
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
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: async () => {
      const updated = await apiRequest('PATCH', `/api/sunday-room/sessions/${session.id}`, {
        churchName: churchName.trim(),
        pastorName: pastorName.trim() || null,
        messageTitle: messageTitle.trim() || null,
      }).then(r => r.json());
      if (saveAsDefault) {
        await apiRequest('PUT', '/api/sunday-room/preferences', {
          defaultChurchName: churchName.trim() || null,
          defaultPastorName: pastorName.trim() || null,
        });
      }
      return updated;
    },
    onSuccess: (updated: SundaySession) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onSaved(updated);
      onClose();
    },
    onError: () => toast({ title: t('sundayRoom.couldNotSaveDetails'), variant: 'destructive' }),
  });

  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputFocusedRef = useRef(false);
  const isScrollingRef = useRef(false);
  const scrollIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    const vv = window.visualViewport;
    const container = scrollRef.current;
    if (!vv) return;
    function onViewportChange() {
      if (!inputFocusedRef.current) return;
      const offset = Math.max(0, window.innerHeight - (vv!.height + vv!.offsetTop));
      setKeyboardOffset(offset);
    }
    function onFocusIn(e: FocusEvent) {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        inputFocusedRef.current = true;
        onViewportChange();
      }
    }
    function onFocusOut() {
      requestAnimationFrame(() => {
        if (!container?.contains(document.activeElement as Node)) {
          inputFocusedRef.current = false;
          setKeyboardOffset(0);
        }
      });
    }
    vv.addEventListener('resize', onViewportChange);
    vv.addEventListener('scroll', onViewportChange);
    container?.addEventListener('focusin', onFocusIn);
    container?.addEventListener('focusout', onFocusOut);
    return () => {
      vv.removeEventListener('resize', onViewportChange);
      vv.removeEventListener('scroll', onViewportChange);
      container?.removeEventListener('focusin', onFocusIn);
      container?.removeEventListener('focusout', onFocusOut);
      if (scrollIdleTimerRef.current) clearTimeout(scrollIdleTimerRef.current);
    };
  }, []);

  function scrollFocusedIntoView() {
    if (isScrollingRef.current) return;
    const container = scrollRef.current;
    if (!container) return;
    const active = document.activeElement as HTMLElement | null;
    if (!active || !container.contains(active)) return;
    const containerRect = container.getBoundingClientRect();
    const elRect = active.getBoundingClientRect();
    const relBottom = elRect.bottom - containerRect.top;
    const visibleHeight = container.clientHeight;
    if (relBottom > visibleHeight) container.scrollTop += relBottom - visibleHeight + 16;
  }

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
        ref={scrollRef}
        className="relative w-full max-w-lg rounded-t-3xl md:rounded-3xl p-6 pb-10 overflow-y-auto overscroll-contain"
        style={{
          background: '#0d1424',
          border: '1px solid rgba(255,255,255,0.08)',
          maxHeight: '88vh',
          transform: keyboardOffset > 0 ? `translateY(-${keyboardOffset}px)` : undefined,
          transition: 'transform 0.2s ease-out',
        }}
        onFocus={scrollFocusedIntoView}
        onScroll={() => {
          isScrollingRef.current = true;
          if (scrollIdleTimerRef.current) clearTimeout(scrollIdleTimerRef.current);
          scrollIdleTimerRef.current = setTimeout(() => { isScrollingRef.current = false; }, 150);
        }}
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
              {t('sundayRoom.groupNameLabel')}
            </label>
            <input
              value={churchName}
              onChange={e => setChurchName(e.target.value)}
              placeholder={t('sundayRoom.groupNamePlaceholder')}
              style={inputStyle}
              autoFocus
              data-testid="input-church-name"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              {t('sundayRoom.locationLabel')}
            </label>
            <input
              value={messageTitle}
              onChange={e => setMessageTitle(e.target.value)}
              placeholder={t('sundayRoom.locationPlaceholder')}
              style={inputStyle}
              data-testid="input-message-title"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              {t('sundayRoom.teacherNameLabel')}
            </label>
            <input
              value={pastorName}
              onChange={e => setPastorName(e.target.value)}
              placeholder={t('sundayRoom.teacherNamePlaceholder')}
              style={inputStyle}
              data-testid="input-pastor-name"
            />
          </div>

          {/* Save as default toggle */}
          <button
            type="button"
            onClick={() => setSaveAsDefault(prev => !prev)}
            className="w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl transition-all mt-1"
            style={{
              background: saveAsDefault ? 'rgba(212,175,55,0.08)' : 'rgba(255,255,255,0.02)',
              border: saveAsDefault ? '1px solid rgba(212,175,55,0.20)' : '1px solid rgba(255,255,255,0.06)',
            }}
            data-testid="toggle-save-as-default"
          >
            <span className="text-[12px] font-medium text-left" style={{ color: saveAsDefault ? 'rgba(212,175,55,0.85)' : 'rgba(255,255,255,0.45)' }}>
              {t('sundayRoom.saveChurchForFuture')}
            </span>
            <div
              className="w-9 h-5 rounded-full flex-shrink-0 relative transition-all"
              style={{ background: saveAsDefault ? 'rgba(212,175,55,0.55)' : 'rgba(255,255,255,0.12)' }}
            >
              <div
                className="absolute top-0.5 w-4 h-4 rounded-full transition-all"
                style={{
                  background: saveAsDefault ? 'rgba(212,175,55,1)' : 'rgba(255,255,255,0.45)',
                  left: saveAsDefault ? '18px' : '2px',
                }}
              />
            </div>
          </button>
        </div>

        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="mt-6 w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-semibold text-[14px] transition-all disabled:opacity-40 active:scale-[0.98]"
          style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
          data-testid="button-save-service-details"
        >
          {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          {saveAsDefault ? t('sundayRoom.saveAndUseEverySunday') : t('sundayRoom.saveDetails')}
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
  const { t } = useTranslation();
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
      style={{ background: isSaved ? 'rgba(212,175,55,0.04)' : 'transparent', touchAction: 'pan-y' }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onPointerCancel={handlePointerUp}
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
        aria-label={isSaved ? t('sundayRoom.savedAria') : t('sundayRoom.saveVerseAria')}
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
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    function onViewportChange() {
      const offset = Math.max(0, window.innerHeight - (vv!.height + vv!.offsetTop));
      setKeyboardOffset(offset);
    }
    vv.addEventListener('resize', onViewportChange);
    vv.addEventListener('scroll', onViewportChange);
    onViewportChange();
    return () => {
      vv.removeEventListener('resize', onViewportChange);
      vv.removeEventListener('scroll', onViewportChange);
    };
  }, []);

  return (
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: 90 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl p-5 pb-10"
        style={{
          background: '#0d1424',
          border: '1px solid rgba(255,255,255,0.08)',
          transform: keyboardOffset > 0 ? `translateY(-${keyboardOffset}px)` : undefined,
          transition: 'transform 0.2s ease-out',
        }}
      >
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
          placeholder={t('sundayRoom.searchPlaceholderNew', 'Book, reference, or topic…')}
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
      {(!filter.trim() || (filter.trim() && books.length === 0 && !parsedJump)) && (
        <p className="text-[11px] mb-3" style={{ color: 'rgba(255,255,255,0.25)', fontStyle: 'italic' }}>
          {t('sundayRoom.searchHelper')}
        </p>
      )}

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
        <div className="grid grid-cols-2 gap-1.5">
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

      <div className="grid grid-cols-5 gap-1.5">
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

const SR_VERSE_HINT_KEY = 'sr_verse_hint_seen';

function SRReadAlongPanel({
  result,
  targetVerse,
  onBack,
  savedRefs,
  onSaveVerse,
  onLongPressVerse,
  isLoading,
  error,
}: {
  result: LookupResult | null;
  targetVerse: number | null;
  onBack: () => void;
  savedRefs: Set<string>;
  onSaveVerse: (verse: LookupVerse) => void;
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

  // Track recently-saved verse numbers for glow + "Saved" feedback
  const [justSaved, setJustSaved] = useState<Set<number>>(new Set());
  const [justUnsaved, setJustUnsaved] = useState<Set<number>>(new Set());

  const handleSaveWithFeedback = (verse: LookupVerse) => {
    const ref = result ? `${result.book} ${result.chapter}:${verse.verse}` : null;
    const wasSaved = ref ? savedRefs.has(ref) : false;
    onSaveVerse(verse);
    if (!wasSaved) {
      setJustSaved(prev => { const next = new Set(Array.from(prev)); next.add(verse.verse); return next; });
      setTimeout(() => {
        setJustSaved(prev => { const next = new Set(Array.from(prev)); next.delete(verse.verse); return next; });
      }, 1000);
    } else {
      setJustUnsaved(prev => { const next = new Set(Array.from(prev)); next.add(verse.verse); return next; });
      setTimeout(() => {
        setJustUnsaved(prev => { const next = new Set(Array.from(prev)); next.delete(verse.verse); return next; });
      }, 500);
    }
  };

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
        @keyframes srHintIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes srHintOut {
          from { opacity: 1; transform: translateY(0); }
          to   { opacity: 0; transform: translateY(3px); }
        }
        .sr-hint-enter { animation: srHintIn 0.45s cubic-bezier(0.25,0.1,0.25,1) both; }
        .sr-hint-exit  { animation: srHintOut 0.38s ease-in both; }
        @keyframes verseGoldGlow {
          0%   { box-shadow: 0 0 0 0 rgba(212,175,55,0); background: rgba(212,175,55,0.04); }
          40%  { box-shadow: 0 0 0 6px rgba(212,175,55,0.12), 0 0 20px rgba(212,175,55,0.10); background: rgba(212,175,55,0.12); }
          100% { box-shadow: 0 0 0 0 rgba(212,175,55,0); background: rgba(212,175,55,0.04); }
        }
        .verse-gold-glow { animation: verseGoldGlow 0.85s ease-out both; }
      `}</style>

      {/* Sticky top back bar */}
      <div className="sticky top-0 z-30 flex items-center gap-2 mb-3 -mx-1 px-1 py-1.5" style={{ backdropFilter: 'blur(12px)', background: 'hsl(220 20% 8% / 0.85)' }}>
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all active:scale-95"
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
        {result && (
          <span className="text-[11px] font-bold tracking-[0.15em] uppercase truncate" style={{ color: 'rgba(212,175,55,0.45)' }}>
            {result.book} {result.chapter}{result.version ? ` · ${result.version}` : ''}
          </span>
        )}
      </div>

      {/* Chapter subtitle hint */}
      {result && (
        <p className="text-[11px] font-bold tracking-[0.18em] uppercase mb-3" style={{ color: 'rgba(212,175,55,0.45)' }}>
          {t('sundayRoom.holdToSave', 'hold to save')}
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
        <div className="space-y-0.5 rounded-2xl p-3 pb-8" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
          {result.verses.map(v => {
            const ref = `${result.book} ${result.chapter}:${v.verse}`;
            const isTarget = v.verse === targetVerse;
            const isSaved = savedRefs.has(ref);
            const isJustSaved = justSaved.has(v.verse);
            const isJustUnsaved = justUnsaved.has(v.verse);
            const pressTimer = { current: null as ReturnType<typeof setTimeout> | null };

            return (
              <div
                key={v.verse}
                ref={isTarget ? (el: HTMLDivElement | null) => { targetRef.current = el; } : undefined}
                className={`flex items-start gap-2.5 py-2 px-2 rounded-xl transition-all ${isJustSaved ? 'verse-gold-glow' : ''}`}
                style={{
                  background: isTarget ? 'rgba(212,175,55,0.08)' : isSaved ? 'rgba(212,175,55,0.04)' : 'transparent',
                  boxShadow: isTarget ? '0 0 0 1px rgba(212,175,55,0.18), 0 0 12px rgba(212,175,55,0.08)' : 'none',
                  transition: isJustSaved ? undefined : 'background 0.5s ease, box-shadow 0.5s ease',
                  opacity: isJustUnsaved ? 0.5 : 1,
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
                  onClick={() => handleSaveWithFeedback(v)}
                  className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90 mt-0.5"
                  style={{
                    background: isSaved ? 'rgba(212,175,55,0.14)' : 'transparent',
                    border: isSaved ? '1px solid rgba(212,175,55,0.22)' : '1px solid transparent',
                    minWidth: isJustSaved ? '3.5rem' : undefined,
                    width: isJustSaved ? 'auto' : undefined,
                    padding: isJustSaved ? '0 8px' : undefined,
                    borderRadius: isJustSaved ? '100px' : undefined,
                  }}
                  aria-label={isSaved ? t('sundayRoom.savedAria') : t('sundayRoom.saveVerseAria')}
                  data-testid={`button-sr-save-verse-${v.verse}`}
                >
                  {isJustSaved ? (
                    <span className="text-[11px] font-semibold" style={{ color: 'rgba(212,175,55,0.90)', whiteSpace: 'nowrap' }}>
                      {t('sundayRoom.verseSavedFeedback')}
                    </span>
                  ) : isSaved ? (
                    <BookmarkCheck className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.80)' }} />
                  ) : (
                    <Bookmark className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.28)' }} />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating hint — "Hold to save to your Inner Room" */}
      {srHintVisible && !isLoading && !error && result && (
        <div
          className={srHintExiting ? 'sr-hint-exit' : 'sr-hint-enter'}
          style={{
            display: 'flex',
            justifyContent: 'center',
            marginTop: '-60px',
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
                      aria-label={isSaved ? t('sundayRoom.savedAria') : t('sundayRoom.saveAria')}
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
  defaultsUsed,
}: {
  session: SundaySession;
  onBack: () => void;
  onEnd: () => void;
  onSessionUpdate?: (updated: Partial<SundaySession>) => void;
  defaultsUsed?: { church: boolean; pastor: boolean } | null;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0] || 'en';
  const { toast } = useToast();
  const [session, setSession] = useState(initialSession);
  const [showDetailsSheet, setShowDetailsSheet] = useState(false);
  const [endingService, setEndingService] = useState(false);
  const [verseSavedVisible, setVerseSavedVisible] = useState(false);
  const [verseSavedFading, setVerseSavedFading] = useState(false);

  const SR_LIVE_HINT_KEY = 'sr_live_hint_seen';
  const SR_CHURCH_HELPER_KEY = 'sr_church_helper_seen';
  const [liveHintVisible, setLiveHintVisible] = useState(false);
  const [liveHintExiting, setLiveHintExiting] = useState(false);
  const [churchHelperVisible, setChurchHelperVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(SR_LIVE_HINT_KEY)) {
      const timer = setTimeout(() => {
        setLiveHintVisible(true);
        const fadeTimer = setTimeout(() => {
          setLiveHintExiting(true);
          setTimeout(() => {
            setLiveHintVisible(false);
            setLiveHintExiting(false);
            localStorage.setItem(SR_LIVE_HINT_KEY, '1');
          }, 400);
        }, 3000);
        return () => clearTimeout(fadeTimer);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!localStorage.getItem(SR_CHURCH_HELPER_KEY) && !session.churchName && !session.pastorName) {
      setChurchHelperVisible(true);
      localStorage.setItem(SR_CHURCH_HELPER_KEY, '1');
    }
  }, [session.churchName, session.pastorName]);

  // Multi-step search state
  const [srStep, setSrStep] = useState<SRStep>('book-grid');
  const [srSelectedBook, setSrSelectedBook] = useState<BookCurriculum | null>(null);
  const [srSelectedChapter, setSrSelectedChapter] = useState<number | null>(null);
  const [srTargetVerse, setSrTargetVerse] = useState<number | null>(null);
  const [srTranslation, setSrTranslation] = useState(() => defaultTranslationForLang(i18nInstance.language?.split('-')[0] || 'en'));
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
      setVerseSavedVisible(true);
      setVerseSavedFading(false);
      setTimeout(() => setVerseSavedFading(true), 1800);
      setTimeout(() => { setVerseSavedVisible(false); setVerseSavedFading(false); }, 2300);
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

  const hasChurchOrPastor = !!(session.churchName || session.pastorName);
  const detailsButtonLabel = hasChurchOrPastor
    ? t('sundayRoom.editChurch')
    : t('sundayRoom.setChurch');
  const bothDefaultsUsed = defaultsUsed?.church && defaultsUsed?.pastor && session.churchName && session.pastorName;
  const eitherDefaultUsed = (defaultsUsed?.church && session.churchName) || (defaultsUsed?.pastor && session.pastorName);

  const handleFinishService = () => {
    setEndingService(true);
    setTimeout(() => {
      onEnd();
    }, 1100);
  };

  return (
    <div className="space-y-8">
      <style>{`
        @keyframes liveHintIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes liveHintOut { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(4px); } }
        .live-hint-enter { animation: liveHintIn 0.45s cubic-bezier(0.25,0.1,0.25,1) both; }
        .live-hint-exit  { animation: liveHintOut 0.4s ease-in both; }
        @keyframes badgeScaleIn { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .badge-scale-in { animation: badgeScaleIn 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }
        @keyframes verseGoldGlow { 0% { box-shadow: 0 0 0 0 rgba(212,175,55,0); background: rgba(212,175,55,0.04); } 40% { box-shadow: 0 0 0 6px rgba(212,175,55,0.12), 0 0 20px rgba(212,175,55,0.10); background: rgba(212,175,55,0.12); } 100% { box-shadow: 0 0 0 0 rgba(212,175,55,0); background: rgba(212,175,55,0.04); } }
        .verse-gold-glow { animation: verseGoldGlow 0.85s ease-out both; }
      `}</style>

      {/* Session header — presence-first */}
      <div className="flex flex-col items-center text-center pt-2 pb-1">
        <div className="flex items-center gap-2.5 mb-3">
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'rgba(212,175,55,0.80)' }} />
          <span className="text-[13px] font-bold tracking-[0.28em] uppercase" style={{ color: 'rgba(212,175,55,0.75)' }}>{t('sundayRoom.liveService')}</span>
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'rgba(212,175,55,0.80)' }} />
        </div>
        <p
          className="text-[15px] mb-1"
          style={{ color: 'rgba(255,255,255,0.50)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}
        >
          {t('sundayRoom.youAreHereWithHim')}
        </p>
        {!hasChurchOrPastor && (
          <p className="text-[11px] mb-2" style={{ color: 'rgba(255,255,255,0.28)', fontStyle: 'italic' }}>
            {t('sundayRoom.setChurchHelper')}
          </p>
        )}
        <p className="text-[10px] mb-1" style={{ color: 'rgba(255,255,255,0.22)' }}>
          {formatShortDate(session.date)}
        </p>
        <p className="text-[11px] mb-3" style={{ color: 'rgba(255,255,255,0.28)', fontStyle: 'italic' }}>
          {t('sundayRoom.liveSessionHelper')}
        </p>
        {/* Combined defaults used label */}
        {eitherDefaultUsed && (
          <p className="text-[11px] mb-2" style={{ color: 'rgba(212,175,55,0.45)', fontStyle: 'italic' }}>
            {bothDefaultsUsed
              ? t('sundayRoom.usingYourSavedChurchAndPastor')
              : defaultsUsed?.church && session.churchName
                ? `${t('sundayRoom.usingYourSavedChurchAndPastor')} · ${session.churchName}`
                : `${t('sundayRoom.usingYourSavedChurchAndPastor')} · ${session.pastorName}`
            }
          </p>
        )}
        <button
          onClick={() => {
            setChurchHelperVisible(false);
            setShowDetailsSheet(true);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all active:scale-95"
          style={{
            background: hasChurchOrPastor ? 'rgba(255,255,255,0.03)' : 'rgba(212,175,55,0.08)',
            border: hasChurchOrPastor ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(212,175,55,0.20)',
            color: hasChurchOrPastor ? 'rgba(255,255,255,0.30)' : 'rgba(212,175,55,0.70)',
          }}
          aria-label={t('sundayRoom.editServiceDetailsAria')}
          data-testid="button-edit-service-details"
        >
          <Pencil className="w-3 h-3" />
          <span className="text-[11px] font-medium tracking-wide">{detailsButtonLabel}</span>
        </button>
        <p className="text-[10px] mt-1.5" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic' }}>
          {t('sundayRoom.detailsHelper')}
        </p>
        {/* First-time church helper label */}
        {churchHelperVisible && !hasChurchOrPastor && (
          <p className="text-[11px] mt-2" style={{ color: 'rgba(255,255,255,0.35)', fontStyle: 'italic' }}>
            {t('sundayRoom.addChurchHelper')}
          </p>
        )}
        {/* First-time live service tap hint */}
        {liveHintVisible && (
          <div
            className={`mt-3 px-4 py-2 rounded-full ${liveHintExiting ? 'live-hint-exit' : 'live-hint-enter'}`}
            style={{
              background: 'rgba(10,14,24,0.86)',
              border: '1px solid rgba(212,175,55,0.22)',
              backdropFilter: 'blur(12px)',
            }}
            data-testid="hint-live-tap-or-hold"
          >
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.60)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
              {t('sundayRoom.tapOrHoldHint')}
            </p>
          </div>
        )}
      </div>

      {/* Follow along — multi-step book → chapter → read-along */}
      <div
        className="rounded-2xl p-4"
        style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)' }}
      >
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.28)' }}>
          {srStep === 'read-along' && lookupResult
            ? t('sundayRoom.followAlongInstruction', {
                book: lookupResult.book,
                ch: lookupResult.chapter,
                translation: srTranslation,
              })
            : t('sundayRoom.followAlong')}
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

      {/* Notes section */}
      <div>
        <p className="text-[10px] font-bold tracking-[0.26em] uppercase mb-1" style={{ color: 'rgba(255,255,255,0.45)', fontWeight: 700 }}>
          {t('sundayRoom.notesTitle')}
        </p>
        <p className="text-[11px] mb-3" style={{ color: 'rgba(255,255,255,0.28)', fontStyle: 'italic' }}>
          {t('sundayRoom.notesHelper')}
        </p>
        <textarea
          value={sessionNotes}
          onChange={e => setSessionNotes(e.target.value)}
          onBlur={handleNotesBlur}
          placeholder={t('sundayRoom.notesPlaceholderNew')}
          rows={7}
          className="w-full resize-none outline-none rounded-2xl text-[15px] leading-loose"
          style={{
            padding: '1.1rem 1.25rem',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.14)',
            color: 'rgba(255,255,255,0.75)',
            caretColor: 'rgba(212,175,55,0.85)',
            fontFamily: 'Georgia, serif',
          }}
          data-testid="textarea-session-notes"
        />
      </div>

      <GoldDivider />

      {/* Saved verses panel */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
            {t('sundayRoom.savedInGatheringTitle')}
          </p>
          {savedVerses.length > 0 && (
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${savedVerses.length === 1 ? 'badge-scale-in' : ''}`}
              style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.55)', border: '1px solid rgba(212,175,55,0.15)' }}
              data-testid="badge-saved-verses-count"
            >
              {savedVerses.length}
            </span>
          )}
          {verseSavedVisible && (
            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-full"
              style={{
                background: 'rgba(212,175,55,0.12)',
                color: 'rgba(212,175,55,0.80)',
                border: '1px solid rgba(212,175,55,0.22)',
                opacity: verseSavedFading ? 0 : 1,
                transition: 'opacity 0.5s ease',
              }}
              data-testid="indicator-verse-saved"
            >
              {t('sundayRoom.savedToGathering')}
            </span>
          )}
        </div>
        {savedVerses.length === 0 ? (
          <p className="text-[13px] text-center py-5" style={{ color: 'rgba(255,255,255,0.25)', fontStyle: 'italic', fontFamily: 'Georgia, serif' }}>
            {t('sundayRoom.savedInGatheringEmpty')}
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

      {/* Finish & Save This Sunday */}
      <button
        onClick={handleFinishService}
        disabled={endingService}
        className="w-full py-4 rounded-2xl font-semibold text-[14px] tracking-wide transition-all active:scale-[0.98] flex items-center justify-center gap-2"
        style={{
          background: endingService ? 'rgba(212,175,55,0.12)' : 'rgba(212,175,55,0.05)',
          color: endingService ? 'rgba(212,175,55,0.85)' : 'rgba(212,175,55,0.55)',
          border: '1px solid rgba(212,175,55,0.22)',
        }}
        data-testid="button-end-service"
      >
        {endingService ? (
          <>
            <Check className="w-4 h-4" />
            {t('sundayRoom.savedForThisSunday')}
          </>
        ) : (
          t('sundayRoom.finishAndSaveThisSunday')
        )}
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

// ── Field Edit Bottom Sheet ────────────────────────────────────────────────

const SR_DEFAULTS_HINT_KEY = 'sr_defaults_hint_seen';

type EditableField = 'church' | 'pastor' | 'title' | 'theme';

function FieldEditSheet({
  field,
  currentValue,
  onSave,
  onClose,
  showSaveAsDefault,
  isPending,
}: {
  field: EditableField;
  currentValue: string;
  onSave: (value: string, saveAsDefault: boolean) => void;
  onClose: () => void;
  showSaveAsDefault: boolean;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(currentValue);
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    function onViewportChange() {
      const offset = Math.max(0, window.innerHeight - (vv!.height + vv!.offsetTop));
      setKeyboardOffset(offset);
    }
    vv.addEventListener('resize', onViewportChange);
    vv.addEventListener('scroll', onViewportChange);
    onViewportChange();
    return () => {
      vv.removeEventListener('resize', onViewportChange);
      vv.removeEventListener('scroll', onViewportChange);
    };
  }, []);

  const labels: Record<EditableField, string> = {
    church: t('sundayRoom.churchLabel', 'Church'),
    pastor: t('sundayRoom.pastorLabel', 'Pastor'),
    title: t('sundayRoom.messageTitleLabel', 'Sermon Title'),
    theme: t('sundayRoom.themeLabel', 'Theme'),
  };
  const placeholders: Record<EditableField, string> = {
    church: t('sundayRoom.churchPlaceholder', 'e.g. Grace Community Church'),
    pastor: t('sundayRoom.pastorPlaceholder', 'e.g. Pastor David'),
    title: t('sundayRoom.messageTitlePlaceholder', 'e.g. Walking in Faith'),
    theme: t('sundayRoom.themePlaceholder', 'e.g. Surrender, Hope, Identity in Christ…'),
  };

  return (
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: 90 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl p-6 pb-10"
        style={{
          background: '#0d1424',
          border: '1px solid rgba(255,255,255,0.08)',
          transform: keyboardOffset > 0 ? `translateY(-${keyboardOffset}px)` : undefined,
          transition: 'transform 0.2s ease-out',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <p className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
            {labels[field]}
          </p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full" style={{ color: 'rgba(255,255,255,0.30)' }} data-testid="button-close-field-sheet">
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder={placeholders[field]}
          autoFocus
          className="w-full rounded-2xl px-4 py-3 text-[15px] outline-none"
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: 'rgba(255,255,255,0.85)',
            caretColor: 'rgba(212,175,55,0.80)',
          }}
          data-testid={`input-field-edit-${field}`}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onSave(value.trim(), saveAsDefault); } }}
        />

        {showSaveAsDefault && (
          <button
            onClick={() => setSaveAsDefault(v => !v)}
            className="mt-3 flex items-center gap-2.5 w-full px-1 py-0.5"
            data-testid={`checkbox-save-default-${field}`}
          >
            <div
              className="w-4.5 h-4.5 rounded flex items-center justify-center flex-shrink-0 transition-all"
              style={{
                width: 18, height: 18,
                background: saveAsDefault ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.04)',
                border: saveAsDefault ? '1px solid rgba(212,175,55,0.50)' : '1px solid rgba(255,255,255,0.15)',
                borderRadius: 5,
              }}
            >
              {saveAsDefault && <Check className="w-2.5 h-2.5" style={{ color: 'rgba(212,175,55,0.90)' }} />}
            </div>
            <span className="text-[12.5px]" style={{ color: saveAsDefault ? 'rgba(212,175,55,0.75)' : 'rgba(255,255,255,0.40)' }}>
              {t('sundayRoom.saveAsDefault', 'Remember for future Sundays')}
            </span>
          </button>
        )}

        <button
          onClick={() => onSave(value.trim(), saveAsDefault)}
          disabled={isPending}
          className="mt-5 w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-semibold text-[14px] transition-all disabled:opacity-40 active:scale-[0.98]"
          style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
          data-testid="button-save-field-edit"
        >
          {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          {t('sundayRoom.save', 'Save')}
        </button>
      </div>
    </div>
  );
}

// ── Detail view ────────────────────────────────────────────────────────────

function DetailView({ sessionId, onBack }: { sessionId: number; onBack: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0] || 'en';
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editField, setEditField] = useState<EditableField | null>(null);
  const [notes, setNotes] = useState('');
  const savedNotes = useRef('');
  const initialized = useRef(false);

  // First-use defaults tooltip
  const [showDefaultsHint, setShowDefaultsHint] = useState(() => {
    try { return !localStorage.getItem(SR_DEFAULTS_HINT_KEY); } catch { return false; }
  });
  const dismissDefaultsHint = () => {
    try { localStorage.setItem(SR_DEFAULTS_HINT_KEY, '1'); } catch {}
    setShowDefaultsHint(false);
  };

  const { data: session, isLoading: sessionLoading } = useQuery<SundaySession>({
    queryKey: ['/api/sunday-room/sessions', sessionId],
    queryFn: async () => {
      const r = await fetch(`/api/sunday-room/sessions/${sessionId}`, { credentials: 'include' });
      if (!r.ok) throw new Error('Not found');
      return r.json();
    },
  });

  const { data: verses = [], isLoading: versesLoading } = useQuery<SundaySavedVerse[]>({
    queryKey: ['/api/sunday-room/sessions', sessionId, 'verses'],
    queryFn: async () => {
      const r = await fetch(`/api/sunday-room/sessions/${sessionId}/verses`, { credentials: 'include' });
      if (!r.ok) throw new Error('Failed');
      return r.json();
    },
  });

  useEffect(() => {
    if (session && !initialized.current) {
      setNotes(session.notes || '');
      savedNotes.current = session.notes || '';
      initialized.current = true;
    }
  }, [session?.id]);

  const patchMutation = useMutation({
    mutationFn: (fields: Record<string, unknown>) =>
      apiRequest('PATCH', `/api/sunday-room/sessions/${sessionId}`, fields).then(async r => {
        if (!r.ok) throw new Error('Failed to save');
        return r.json();
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions', sessionId] });
    },
    onError: () => {
      toast({ title: t('sundayRoom.couldNotSave', 'Could not save changes'), variant: 'destructive' });
    },
  });

  const prefsMutation = useMutation({
    mutationFn: (data: { defaultChurchName?: string | null; defaultPastorName?: string | null }) =>
      apiRequest('PUT', '/api/sunday-room/preferences', data).then(async r => {
        if (!r.ok) throw new Error('Failed to save preferences');
        return r.json();
      }),
    onError: () => {
      toast({ title: t('sundayRoom.couldNotSaveDefaults', 'Could not save church/pastor defaults'), variant: 'destructive' });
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

  const handleFieldSave = (field: EditableField, value: string, saveAsDefault: boolean) => {
    const updates: Record<string, unknown> = {};
    if (field === 'church') updates.churchName = value;
    if (field === 'pastor') updates.pastorName = value || null;
    if (field === 'title') updates.messageTitle = value || null;
    if (field === 'theme') updates.theme = value || null;
    patchMutation.mutate(updates);
    if (saveAsDefault) {
      if (field === 'church') prefsMutation.mutate({ defaultChurchName: value || null });
      if (field === 'pastor') prefsMutation.mutate({ defaultPastorName: value || null });
    }
    setEditField(null);
  };

  const setKeyVerse = (verseId: number | null) => {
    patchMutation.mutate({ keyVerseId: verseId });
  };

  if (sessionLoading || versesLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
      </div>
    );
  }

  if (!session) return <p className="text-center text-white/40 py-12">{t('sundayRoom.sessionNotFound')}</p>;

  // Key verse: user-selected or default to first verse
  const keyVerse = session.keyVerseId
    ? verses.find(v => v.id === session.keyVerseId) ?? (verses[0] || null)
    : (verses[0] || null);
  const otherVerses = verses.filter(v => v !== keyVerse);

  const inputStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    outline: 'none',
    resize: 'none',
  };

  const editIconStyle: React.CSSProperties = {
    color: 'rgba(255,255,255,0.20)',
    cursor: 'pointer',
    flexShrink: 0,
  };

  const getFieldValue = (field: EditableField): string => {
    if (field === 'church') return session.churchName || '';
    if (field === 'pastor') return session.pastorName || '';
    if (field === 'title') return session.messageTitle || '';
    if (field === 'theme') return session.theme || '';
    return '';
  };

  return (
    <div className="space-y-5" data-testid="page-sunday-detail">

      {/* ── First-use defaults hint ── */}
      {showDefaultsHint && (
        <div
          className="rounded-2xl px-4 py-3 flex items-start gap-3"
          style={{ background: 'rgba(212,175,55,0.06)', border: '1px solid rgba(212,175,55,0.18)' }}
          data-testid="hint-defaults-first-use"
        >
          <Star className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" style={{ color: 'rgba(212,175,55,0.60)' }} />
          <div className="flex-1">
            <p className="text-[12.5px] leading-snug" style={{ color: 'rgba(255,255,255,0.60)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
              {t('sundayRoom.defaultsHint', 'Set your church and pastor once, and we\'ll remember them for future Sundays.')}
            </p>
          </div>
          <button onClick={dismissDefaultsHint} className="flex-shrink-0" data-testid="button-dismiss-defaults-hint">
            <X className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.25)' }} />
          </button>
        </div>
      )}

      {/* ── Header card ── */}
      <div className="rounded-2xl p-5" style={{ background: 'rgba(212,175,55,0.03)', border: '1px solid rgba(212,175,55,0.12)' }}>
        <p className="text-[10px] font-bold tracking-[0.25em] uppercase mb-4" style={{ color: 'rgba(212,175,55,0.45)' }}>
          {formatDate(session.date, lang)}
        </p>

        {/* Church name */}
        <div className="flex items-center gap-2 mb-1">
          <p
            className="text-[19px] font-bold flex-1 leading-snug"
            style={{ color: session.churchName ? 'rgba(255,255,255,0.90)' : 'rgba(255,255,255,0.28)', fontStyle: session.churchName ? 'normal' : 'italic' }}
          >
            {session.churchName || t('sundayRoom.addChurchName', 'Add church name')}
          </p>
          <button onClick={() => setEditField('church')} className="w-7 h-7 flex items-center justify-center rounded-full transition-all active:scale-90 hover:bg-white/5" aria-label="Edit church name" data-testid="button-edit-church">
            <Pencil className="w-3.5 h-3.5" style={editIconStyle} />
          </button>
        </div>

        {/* Pastor name */}
        <div className="flex items-center gap-2 mb-1">
          <p
            className="text-[13px] flex-1"
            style={{ color: session.pastorName ? 'rgba(255,255,255,0.50)' : 'rgba(255,255,255,0.22)', fontStyle: session.pastorName ? 'normal' : 'italic' }}
          >
            {session.pastorName || t('sundayRoom.addPastorName', 'Add pastor name')}
          </p>
          <button onClick={() => setEditField('pastor')} className="w-7 h-7 flex items-center justify-center rounded-full transition-all active:scale-90 hover:bg-white/5" aria-label="Edit pastor name" data-testid="button-edit-pastor">
            <Pencil className="w-3 h-3" style={editIconStyle} />
          </button>
        </div>

        {/* Sermon title */}
        <div className="flex items-center gap-2 mb-2">
          <p
            className="text-[12px] flex-1 italic"
            style={{ color: session.messageTitle ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.20)' }}
          >
            {session.messageTitle ? `"${session.messageTitle}"` : t('sundayRoom.addSermonTitle', 'Add sermon title')}
          </p>
          <button onClick={() => setEditField('title')} className="w-7 h-7 flex items-center justify-center rounded-full transition-all active:scale-90 hover:bg-white/5" aria-label="Edit sermon title" data-testid="button-edit-title">
            <Pencil className="w-3 h-3" style={editIconStyle} />
          </button>
        </div>

        <p className="text-[11px] mt-1" style={{ color: 'rgba(212,175,55,0.40)' }}>
          {verses.length === 0
            ? t('sundayRoom.noVersesYet', 'No verses saved')
            : verses.length === 1
              ? t('sundayRoom.verseThatSpokeToYou', '1 verse that spoke to you')
              : `${verses.length} ${t('sundayRoom.versesThatSpokeToYou', 'verses that spoke to you')}`}
        </p>
      </div>

      {/* ── Helper caption ── */}
      <p className="text-[11.5px] text-center" style={{ color: 'rgba(255,255,255,0.28)', fontStyle: 'italic', fontFamily: 'Georgia, serif' }}>
        {t('sundayRoom.editableAnytime', 'Your church and pastor can be edited anytime')}
      </p>

      {/* ── Theme ── */}
      <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)' }}>
        <div className="flex items-center gap-2">
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase flex-1" style={{ color: 'rgba(255,255,255,0.28)' }}>
            {t('sundayRoom.themeLabel', 'Theme')}
          </p>
          <button onClick={() => setEditField('theme')} className="w-7 h-7 flex items-center justify-center rounded-full transition-all active:scale-90 hover:bg-white/5" aria-label="Edit theme" data-testid="button-edit-theme">
            <Pencil className="w-3 h-3" style={editIconStyle} />
          </button>
        </div>
        <p
          className="text-[14px] mt-1 leading-snug"
          style={{
            color: session.theme ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.22)',
            fontStyle: session.theme ? 'normal' : 'italic',
            fontFamily: session.theme ? 'Georgia, serif' : 'inherit',
          }}
          data-testid="text-session-theme"
        >
          {session.theme || t('sundayRoom.themePlaceholder', 'e.g. Surrender, Hope, Identity in Christ…')}
        </p>
      </div>

      {/* ── Key Verse ── */}
      {verses.length > 0 && keyVerse && (
        <div>
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(212,175,55,0.50)' }}>
            {t('sundayRoom.keyVerse', 'Key Verse')}
          </p>
          <div
            className="rounded-2xl p-5"
            style={{ background: 'rgba(212,175,55,0.05)', border: '1px solid rgba(212,175,55,0.20)', boxShadow: '0 0 20px 4px rgba(212,175,55,0.06)' }}
            data-testid="card-key-verse"
          >
            <p className="text-[11px] font-bold tracking-wider mb-2" style={{ color: 'rgba(212,175,55,0.65)' }}>{keyVerse.reference}</p>
            <p className="text-[16px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.85)', fontFamily: 'Georgia, serif' }}>
              {keyVerse.text}
            </p>
            {keyVerse.note && (
              <p className="text-[12px] mt-2.5 italic" style={{ color: 'rgba(255,255,255,0.42)' }}>"{keyVerse.note}"</p>
            )}
          </div>
        </div>
      )}

      {/* ── What spoke to you (notes) ── */}
      <div>
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.28)' }}>
          {t('sundayRoom.whatSpokeToYouLabel', 'What spoke to you')}
        </p>
        <textarea
          rows={4}
          value={notes}
          onChange={e => setNotes(e.target.value)}
          onBlur={() => {
            if (notes !== savedNotes.current) {
              patchMutation.mutate({ notes: notes || null });
              savedNotes.current = notes;
            }
          }}
          placeholder={t('sundayRoom.notesPlaceholder', 'What moved your heart today…')}
          className="w-full outline-none resize-none rounded-2xl px-4 py-3"
          style={{
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.07)',
            fontSize: 14,
            lineHeight: 1.7,
            color: notes ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.22)',
            fontFamily: 'Georgia, serif',
            fontStyle: notes ? 'normal' : 'italic',
            caretColor: 'rgba(212,175,55,0.80)',
          }}
          data-testid="textarea-detail-notes"
        />
      </div>

      {/* ── Saved Verses list (excludes the featured key verse above) ── */}
      {otherVerses.length > 0 && (
        <div>
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.22)' }}>
            {t('sundayRoom.savedVerses', 'Saved Verses')}
          </p>
          <div className="space-y-2.5">
            {otherVerses.map(v => {
              const isKey = v.id === session.keyVerseId || (!session.keyVerseId && v === verses[0]);
              return (
                <div
                  key={v.id}
                  className="rounded-xl p-4 transition-all"
                  style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
                  data-testid={`detail-verse-${v.id}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-bold tracking-wider mb-1.5" style={{ color: 'rgba(212,175,55,0.55)' }}>{v.reference}</p>
                      <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.75)', fontFamily: 'Georgia, serif' }}>{v.text}</p>
                      {v.note && <p className="text-[12px] mt-2 italic" style={{ color: 'rgba(255,255,255,0.40)' }}>"{v.note}"</p>}
                    </div>
                    <button
                      onClick={() => setKeyVerse(isKey && session.keyVerseId ? null : v.id)}
                      className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 transition-all active:scale-90"
                      style={{
                        background: isKey ? 'rgba(212,175,55,0.12)' : 'transparent',
                        border: isKey ? '1px solid rgba(212,175,55,0.28)' : '1px solid transparent',
                      }}
                      title={isKey ? 'Key verse' : 'Mark as key verse'}
                      aria-label={isKey ? 'Key verse' : 'Mark as key verse'}
                      data-testid={`button-key-verse-${v.id}`}
                    >
                      <Star
                        className="w-3.5 h-3.5"
                        style={{ color: isKey ? 'rgba(212,175,55,0.80)' : 'rgba(255,255,255,0.20)' }}
                        fill={isKey ? 'rgba(212,175,55,0.80)' : 'none'}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Soft completion card ── */}
      {verses.length > 0 && (
        <div
          className="rounded-2xl p-5 text-center"
          style={{ background: 'rgba(212,175,55,0.03)', border: '1px solid rgba(212,175,55,0.09)' }}
          data-testid="card-soft-completion"
        >
          <div className="w-8 h-8 mx-auto mb-2 rounded-full flex items-center justify-center" style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.16)' }}>
            <Church className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.55)' }} />
          </div>
          <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.38)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
            {t('sundayRoom.completionMessage', 'The Word you received today is alive and working in you.')}
          </p>
        </div>
      )}

      {/* ── Delete section ── */}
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

      {/* ── Field edit sheet ── */}
      {editField && (
        <FieldEditSheet
          field={editField}
          currentValue={getFieldValue(editField)}
          onSave={(value, saveAsDefault) => handleFieldSave(editField, value, saveAsDefault)}
          onClose={() => setEditField(null)}
          showSaveAsDefault={editField === 'church' || editField === 'pastor'}
          isPending={patchMutation.isPending}
        />
      )}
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
  const [sessionDefaultsUsed, setSessionDefaultsUsed] = useState<{ church: boolean; pastor: boolean } | null>(null);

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
    onSuccess: (data: SundaySession & { defaultsUsed?: { church: boolean; pastor: boolean } }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      const { defaultsUsed, ...session } = data;
      setSessionDefaultsUsed(defaultsUsed ?? null);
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
        className="absolute inset-0 overflow-y-auto overscroll-contain"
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
                  {activeSession.pastorName && (
                    <p className="text-[12px] mt-0.5" style={{ color: 'rgba(255,255,255,0.45)' }}>{activeSession.pastorName}</p>
                  )}
                  <p className="text-[12px] mt-0.5" style={{ color: 'rgba(255,255,255,0.40)' }}>{formatShortDate(activeSession.date)}</p>
                  {(!activeSession.churchName || !activeSession.pastorName) && (
                    <p className="text-[11.5px] mt-2" style={{ color: 'rgba(212,175,55,0.50)', fontStyle: 'italic' }}>
                      {!activeSession.churchName && !activeSession.pastorName
                        ? t('sundayRoom.addChurchAndPastor', 'Add your church and pastor')
                        : t('sundayRoom.continueSettingUp', 'Continue setting up this service')}
                    </p>
                  )}
                  <p className="text-[12px] mt-2 font-semibold" style={{ color: 'rgba(212,175,55,0.65)' }}>{t('sundayRoom.continueSession')} →</p>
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
              onBack={() => { setSessionDefaultsUsed(null); setView({ type: 'home' }); }}
              onEnd={() => { setSessionDefaultsUsed(null); endSession(view.session); }}
              onSessionUpdate={(updated) => {
                if (view.type === 'live') {
                  setView({ type: 'live', session: { ...view.session, ...updated } });
                }
              }}
              defaultsUsed={sessionDefaultsUsed}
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
