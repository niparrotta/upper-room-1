import { useState, useRef, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Church, Plus, ChevronLeft, Search, Bookmark,
  BookmarkCheck, Loader2, X, ChevronDown,
  ChevronUp, Pencil, Check, Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { parseReference } from "@/lib/bibleReference";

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
};

// Helpers

function formatDate(str: string): string {
  try {
    const d = new Date(str + 'T12:00:00');
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  } catch { return str; }
}

function formatShortDate(str: string): string {
  try {
    const d = new Date(str + 'T12:00:00');
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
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
      {isPending ? 'Opening…' : 'Enter Service'}
    </button>
  );
}

// Past session card

function PastSessionCard({ session, verseCount, onClick }: {
  session: SundaySession;
  verseCount?: number;
  onClick: () => void;
}) {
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
            {formatShortDate(session.date)}
          </p>
          <p className="text-white/85 font-semibold text-[15px] leading-snug truncate">
            {session.churchName || <span style={{ color: 'rgba(255,255,255,0.35)', fontStyle: 'italic' }}>Service</span>}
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
              {verseCount} verse{verseCount !== 1 ? 's' : ''}
            </span>
          )}
          {session.summary && (
            <span className="text-[9px] font-bold tracking-wide px-2 py-0.5 rounded-full" style={{ background: 'rgba(212,175,55,0.06)', color: 'rgba(212,175,55,0.40)', border: '1px solid rgba(212,175,55,0.12)' }}>
              RECAP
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
    onError: () => toast({ title: 'Could not save details', variant: 'destructive' }),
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
            Service Details
          </p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full" style={{ color: 'rgba(255,255,255,0.30)' }} data-testid="button-close-details-sheet">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              Church <span style={{ color: 'rgba(255,255,255,0.18)' }}>(optional)</span>
            </label>
            <input
              value={churchName}
              onChange={e => setChurchName(e.target.value)}
              placeholder="e.g. Grace Community Church"
              style={inputStyle}
              autoFocus
              data-testid="input-church-name"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              Pastor <span style={{ color: 'rgba(255,255,255,0.18)' }}>(optional)</span>
            </label>
            <input
              value={pastorName}
              onChange={e => setPastorName(e.target.value)}
              placeholder="e.g. Pastor David"
              style={inputStyle}
              data-testid="input-pastor-name"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold tracking-widest uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
              Message title <span style={{ color: 'rgba(255,255,255,0.18)' }}>(optional)</span>
            </label>
            <input
              value={messageTitle}
              onChange={e => setMessageTitle(e.target.value)}
              placeholder="e.g. The Prodigal Son"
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
          Save Details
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
  const [note, setNote] = useState(existingNote || '');
  return (
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: 90 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-t-3xl p-5 pb-10" style={{ background: '#0d1424', border: '1px solid rgba(255,255,255,0.08)' }}>
        <p className="text-[11px] font-bold tracking-[0.20em] uppercase mb-2" style={{ color: 'rgba(212,175,55,0.50)' }}>Note on {verse.reference}</p>
        <p className="text-[13px] italic mb-4 leading-relaxed" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'Georgia, serif' }}>
          "{verse.text.slice(0, 80)}{verse.text.length > 80 ? '…' : ''}"
        </p>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="What spoke to you here?"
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
            Cancel
          </button>
          <button
            onClick={() => onSave(note.trim())}
            className="flex-1 py-3 rounded-2xl text-[13px] font-semibold"
            style={{ background: 'rgba(212,175,55,0.14)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.22)' }}
            data-testid="button-save-verse-note"
          >
            Save Note
          </button>
        </div>
      </div>
    </div>
  );
}

// Live session view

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
  const { toast } = useToast();
  const [session, setSession] = useState(initialSession);
  const [showDetailsSheet, setShowDetailsSheet] = useState(false);
  const [refInput, setRefInput] = useState('');
  const [debouncedRef, setDebouncedRef] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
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

  const { data: savedVerses = [] } = useQuery<SundaySavedVerse[]>({
    queryKey: ['/api/sunday-room/sessions', session.id, 'verses'],
    queryFn: async () => {
      const r = await fetch(`/api/sunday-room/sessions/${session.id}/verses`, { credentials: 'include' });
      if (!r.ok) throw new Error('Failed to fetch verses');
      return r.json();
    },
  });

  const savedRefs = new Set(savedVerses.map(v => v.reference));

  const saveVerseMutation = useMutation({
    mutationFn: (data: { reference: string; book: string; chapter: number; verseStart: number; verseEnd?: number | null; text: string; note?: string | null }) =>
      apiRequest('POST', `/api/sunday-room/sessions/${session.id}/verses`, data).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions', session.id, 'verses'] });
    },
    onError: () => toast({ title: 'Could not save verse', variant: 'destructive' }),
  });

  const deleteVerseMutation = useMutation({
    mutationFn: (verseId: number) =>
      apiRequest('DELETE', `/api/sunday-room/sessions/${session.id}/verses/${verseId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions', session.id, 'verses'] });
    },
  });


  useEffect(() => {
    const t = setTimeout(() => setDebouncedRef(refInput), 450);
    return () => clearTimeout(t);
  }, [refInput]);

  useEffect(() => {
    if (!refInput.trim()) {
      setLookupResult(null);
      setLookupError('');
    }
  }, [refInput]);

  const parsedRef = useMemo(() => parseReference(debouncedRef), [debouncedRef]);

  const canonicalRef = useMemo(() => {
    if (!parsedRef) return null;
    const { book, chapter, verse } = parsedRef;
    return verse !== undefined
      ? `${book.name} ${chapter}:${verse}`
      : `${book.name} ${chapter}`;
  }, [parsedRef]);

  useEffect(() => {
    if (debouncedRef.trim() && !parsedRef) {
      setLookupResult(null);
    }
  }, [debouncedRef, parsedRef]);

  useEffect(() => {
    return () => { lookupAbortRef.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!canonicalRef) return;

    if (lookupAbortRef.current) lookupAbortRef.current.abort();
    const ctrl = new AbortController();
    lookupAbortRef.current = ctrl;

    setLookupLoading(true);
    setLookupError('');

    fetch(`/api/sunday-room/lookup?ref=${encodeURIComponent(canonicalRef)}`, {
      credentials: 'include',
      signal: ctrl.signal,
    })
      .then(async r => {
        if (!r.ok) {
          const e = await r.json();
          setLookupError(e.error || 'Not found');
          setLookupResult(null);
        } else {
          const result = await r.json();
          setLookupResult(result);
          setLookupError('');
          if (canonicalRef) saveToRecent(canonicalRef);
        }
      })
      .catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setLookupError('Could not look up reference');
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLookupLoading(false);
      });
  }, [canonicalRef]);

  const lookup = async () => {
    const parsed = parseReference(refInput);
    const ref = parsed
      ? (parsed.verse !== undefined
          ? `${parsed.book.name} ${parsed.chapter}:${parsed.verse}`
          : `${parsed.book.name} ${parsed.chapter}`)
      : refInput.trim();
    if (!ref) return;
    if (lookupAbortRef.current) lookupAbortRef.current.abort();
    const ctrl = new AbortController();
    lookupAbortRef.current = ctrl;
    setLookupLoading(true);
    setLookupError('');
    try {
      const r = await fetch(`/api/sunday-room/lookup?ref=${encodeURIComponent(ref)}`, { credentials: 'include', signal: ctrl.signal });
      if (!r.ok) {
        const e = await r.json();
        setLookupError(e.error || 'Not found');
        setLookupResult(null);
      } else {
        setLookupResult(await r.json());
        setLookupError('');
        saveToRecent(ref);
      }
    } catch (err: unknown) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setLookupError('Could not look up reference');
      }
    } finally {
      if (!ctrl.signal.aborted) setLookupLoading(false);
    }
  };

  const handleSaveVerse = (verse: LookupVerse, note?: string) => {
    if (!lookupResult) return;
    const reference = `${lookupResult.book} ${lookupResult.chapter}:${verse.verse}`;
    if (savedRefs.has(reference)) {
      const existing = savedVerses.find(v => v.reference === reference);
      if (existing) deleteVerseMutation.mutate(existing.id);
      return;
    }
    saveVerseMutation.mutate({
      reference,
      book: lookupResult.book,
      chapter: lookupResult.chapter,
      verseStart: verse.verse,
      text: verse.text,
      note: note || null,
    });
  };

  const handleLongPress = (verse: LookupVerse) => {
    if (!lookupResult) return;
    const reference = `${lookupResult.book} ${lookupResult.chapter}:${verse.verse}`;
    setSaveSheetTarget({
      verseText: verse.text,
      bookName: lookupResult.book,
      chapter: lookupResult.chapter,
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

  const saveToRecent = (ref: string) => {
    setRecentRefs(prev => {
      const next = [ref, ...prev.filter(r => r !== ref)].slice(0, 5);
      try { localStorage.setItem('sr_recent_refs', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const clearSearch = () => {
    setRefInput('');
    setLookupResult(null);
    setLookupError('');
  };

  const handleDetailsUpdated = (updated: Partial<SundaySession>) => {
    setSession(prev => ({ ...prev, ...updated }));
    if (onSessionUpdate) onSessionUpdate(updated);
  };

  return (
    <div className="space-y-6">
      {/* Session header */}
      <div className="rounded-2xl p-5" style={{ background: 'rgba(212,175,55,0.04)', border: '1px solid rgba(212,175,55,0.12)' }}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold tracking-[0.25em] uppercase mb-1" style={{ color: 'rgba(212,175,55,0.45)' }}>
              {formatShortDate(session.date)}
            </p>
            {session.churchName ? (
              <p className="text-white/90 font-bold text-[17px] leading-snug">{session.churchName}</p>
            ) : (
              <button
                onClick={() => setShowDetailsSheet(true)}
                className="text-[14px] font-medium"
                style={{ color: 'rgba(212,175,55,0.45)' }}
                data-testid="button-add-church"
              >
                Add church
              </button>
            )}
            <div className="flex flex-wrap items-center gap-x-2 mt-1">
              {session.messageTitle ? (
                <p className="text-[12px]" style={{ color: 'rgba(255,255,255,0.42)' }}>"{session.messageTitle}"</p>
              ) : (
                <button onClick={() => setShowDetailsSheet(true)} className="text-[12px]" style={{ color: 'rgba(255,255,255,0.25)' }} data-testid="button-add-title">
                  Add title
                </button>
              )}
              {session.pastorName ? (
                <p className="text-[12px]" style={{ color: 'rgba(255,255,255,0.28)' }}>{session.pastorName}</p>
              ) : (
                <button onClick={() => setShowDetailsSheet(true)} className="text-[12px]" style={{ color: 'rgba(255,255,255,0.22)' }} data-testid="button-add-pastor">
                  Add pastor
                </button>
              )}
            </div>
          </div>
          <button
            onClick={() => setShowDetailsSheet(true)}
            className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
            aria-label="Edit service details"
            data-testid="button-edit-service-details"
          >
            <Pencil className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.30)' }} />
          </button>
        </div>
        <div className="flex items-center gap-2 mt-3">
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'rgba(212,175,55,0.70)' }} />
          <span className="text-[10px] font-semibold tracking-widest uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>Live</span>
        </div>
      </div>

      {/* Go to verse */}
      <div>
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.28)' }}>
          Go to verse
        </p>

        {/* Smart input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors duration-200"
            style={{ color: parsedRef ? 'rgba(212,175,55,0.70)' : 'rgba(255,255,255,0.22)' }}
          />
          <input
            value={refInput}
            onChange={e => { setRefInput(e.target.value); if (lookupResult) setLookupResult(null); }}
            onKeyDown={e => { if (e.key === 'Enter') lookup(); }}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setTimeout(() => setInputFocused(false), 150)}
            placeholder="John 3:16  ·  Romans 12  ·  Psalm 23"
            className="w-full rounded-2xl py-3 text-[14px] outline-none transition-all duration-200"
            style={{
              paddingLeft: '2.5rem',
              paddingRight: refInput ? '2.5rem' : '1rem',
              background: 'rgba(255,255,255,0.04)',
              border: parsedRef
                ? '1px solid rgba(212,175,55,0.45)'
                : lookupError
                  ? '1px solid rgba(255,100,100,0.35)'
                  : '1px solid rgba(255,255,255,0.10)',
              boxShadow: parsedRef ? '0 0 14px rgba(212,175,55,0.10)' : 'none',
              color: 'rgba(255,255,255,0.85)',
              caretColor: 'rgba(212,175,55,0.80)',
            }}
            data-testid="input-verse-lookup"
          />
          {/* Right-side: spinner or clear */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {lookupLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(212,175,55,0.60)' }} />
            ) : refInput ? (
              <button
                onMouseDown={e => { e.preventDefault(); clearSearch(); }}
                className="w-5 h-5 flex items-center justify-center rounded-full transition-opacity hover:opacity-100 opacity-50"
                aria-label="Clear search"
                data-testid="button-clear-search"
              >
                <X className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.60)' }} />
              </button>
            ) : null}
          </div>
        </div>

        {/* Canonical reference preview pill */}
        {parsedRef && !lookupResult && !lookupError && (
          <div className="flex items-center gap-2 mt-2">
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.70)', border: '1px solid rgba(212,175,55,0.18)' }}
            >
              {canonicalRef}
            </span>
            {!lookupLoading && (
              <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.22)' }}>searching...</span>
            )}
          </div>
        )}

        {/* Error message */}
        {lookupError && (
          <p className="text-[12px] mt-2" style={{ color: 'rgba(255,100,100,0.70)' }}>{lookupError}</p>
        )}

        {/* Recent searches */}
        {inputFocused && !refInput && recentRefs.length > 0 && (
          <div className="mt-3">
            <p className="text-[9px] font-bold tracking-[0.20em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.18)' }}>
              Recent
            </p>
            <div className="flex flex-wrap gap-2">
              {recentRefs.map(ref => (
                <button
                  key={ref}
                  onMouseDown={e => { e.preventDefault(); setRefInput(ref); }}
                  className="text-[12px] font-medium px-3 py-1 rounded-full transition-all active:scale-95"
                  style={{ background: 'rgba(212,175,55,0.07)', color: 'rgba(212,175,55,0.65)', border: '1px solid rgba(212,175,55,0.15)' }}
                  data-testid={`button-recent-ref-${ref.replace(/\s+/g, '-')}`}
                >
                  {ref}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bible text */}
      {lookupResult && (
        <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)' }}>
          <p className="text-[11px] font-bold tracking-[0.18em] uppercase mb-4" style={{ color: 'rgba(212,175,55,0.45)' }}>
            {lookupResult.book} {lookupResult.chapter} · KJV · Hold a verse to save or ask
          </p>
          <div className="space-y-1">
            {lookupResult.verses.map(v => {
              const ref = `${lookupResult.book} ${lookupResult.chapter}:${v.verse}`;
              return (
                <VerseRow
                  key={v.verse}
                  verse={v}
                  bookName={lookupResult.book}
                  chapter={lookupResult.chapter}
                  isSaved={savedRefs.has(ref)}
                  onSave={() => handleSaveVerse(v)}
                  onLongPress={() => handleLongPress(v)}
                />
              );
            })}
          </div>
        </div>
      )}

      <GoldDivider />

      {/* Saved verses panel */}
      <div>
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(212,175,55,0.45)' }}>
          Saved this service · {savedVerses.length} verse{savedVerses.length !== 1 ? 's' : ''}
        </p>
        {savedVerses.length === 0 ? (
          <p className="text-[13px] text-center py-4" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic', fontFamily: 'Georgia, serif' }}>
            Tap the bookmark on any verse to save it here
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

      {/* What stood out */}
      <div>
        <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.28)' }}>
          What stood out today?
        </p>
        <textarea
          value={sessionNotes}
          onChange={e => setSessionNotes(e.target.value)}
          onBlur={handleNotesBlur}
          placeholder="Write anything that spoke to your heart…"
          rows={4}
          className="w-full resize-none outline-none rounded-2xl px-4 py-3 text-[14px] leading-relaxed"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'rgba(255,255,255,0.75)',
            caretColor: 'rgba(212,175,55,0.80)',
            fontFamily: 'Georgia, serif',
          }}
          data-testid="textarea-session-notes"
        />
      </div>

      {/* End service */}
      <button
        onClick={onEnd}
        className="w-full py-3.5 rounded-2xl font-semibold text-[14px] transition-all active:scale-[0.98]"
        style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.08)' }}
        data-testid="button-end-service"
      >
        End Service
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
          {session.churchName || <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.45)' }}>Service</span>}
        </p>
        {session.messageTitle && <p className="text-[13px] mt-1" style={{ color: 'rgba(255,255,255,0.45)' }}>"{session.messageTitle}"</p>}
        <div className="flex items-center justify-center gap-4 mt-3">
          <span className="text-[12px]" style={{ color: 'rgba(212,175,55,0.50)' }}>
            {verseCount} verse{verseCount !== 1 ? 's' : ''} saved
          </span>
          {session.notes && (
            <span className="text-[12px]" style={{ color: 'rgba(255,255,255,0.25)' }}>+ notes</span>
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
        Done
      </button>
    </div>
  );
}

// Detail view

function DetailView({ sessionId, onBack }: { sessionId: number; onBack: () => void }) {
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

  if (sessionLoading || versesLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
      </div>
    );
  }

  if (!session) return <p className="text-center text-white/40 py-12">Session not found</p>;

  return (
    <div className="space-y-6" data-testid="page-sunday-detail">
      <div className="rounded-2xl p-5" style={{ background: 'rgba(212,175,55,0.03)', border: '1px solid rgba(212,175,55,0.10)' }}>
        <p className="text-[10px] font-bold tracking-[0.25em] uppercase mb-1" style={{ color: 'rgba(212,175,55,0.45)' }}>
          {formatDate(session.date)}
        </p>
        <p className="text-white/90 font-bold text-[18px]">
          {session.churchName || <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.45)' }}>Service</span>}
        </p>
        {session.messageTitle && <p className="text-[13px] mt-0.5 italic" style={{ color: 'rgba(255,255,255,0.45)' }}>"{session.messageTitle}"</p>}
        {session.pastorName && <p className="text-[12px] mt-0.5" style={{ color: 'rgba(255,255,255,0.30)' }}>{session.pastorName}</p>}
        <p className="text-[11px] mt-2" style={{ color: 'rgba(212,175,55,0.40)' }}>
          {verses.length} verse{verses.length !== 1 ? 's' : ''} saved
        </p>
      </div>

      {/* Verses */}
      {verses.length > 0 && (
        <div>
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.25)' }}>
            Saved Verses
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

      {/* Personal notes */}
      {session.notes && (
        <>
          <GoldDivider />
          <div>
            <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.25)' }}>Personal Notes</p>
            <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.60)', fontFamily: 'Georgia, serif' }}>{session.notes}</p>
          </div>
        </>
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
      toast({ title: `Could not start service: ${err.message}`, variant: 'destructive' });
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
      toast({ title: 'Could not end service', variant: 'destructive' });
    }
  };

  const getTitle = () => {
    if (view.type === 'live') return 'LIVE SERVICE';
    if (view.type === 'recap') return 'SERVICE RECAP';
    if (view.type === 'detail') return 'SERVICE RECORD';
    return 'SUNDAY ROOM';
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
                    <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.65)' }}>Active Service</p>
                  </div>
                  <p className="text-white/85 font-bold text-[16px]">
                    {activeSession.churchName || <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.50)' }}>Service in progress</span>}
                  </p>
                  <p className="text-[12px] mt-0.5" style={{ color: 'rgba(255,255,255,0.40)' }}>{formatShortDate(activeSession.date)}</p>
                  <p className="text-[12px] mt-3 font-semibold" style={{ color: 'rgba(212,175,55,0.65)' }}>Continue →</p>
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
                  <p className="font-bold mb-3" style={{ fontSize: 24, letterSpacing: '0.04em', color: 'rgba(255,255,255,0.88)' }}>Sunday Room</p>
                  <p className="text-[13px] leading-relaxed max-w-xs mx-auto" style={{ color: 'rgba(255,255,255,0.50)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
                    Follow the Word. Save what speaks. Carry it with you.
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
                    Past Sundays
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
