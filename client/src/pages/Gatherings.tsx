import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import {
  Church, Plus, ChevronDown, ChevronUp, ChevronLeft, X, Loader2, Trash2, Check, Pencil, ArrowLeft, BookOpen,
  Search, Share2, Bookmark, PenLine, Sparkles, MessageCircleQuestion,
} from "lucide-react";
import { getLoginUrl } from "@/lib/auth-utils";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { ShareCard } from "@/components/ShareCard";
import { suggestBooks, parseReference } from "@/lib/bibleReference";
import { toCanonicalBook } from "@/lib/bookUtils";
import { BIBLE_CURRICULUM } from "@/lib/bibleCurriculum";
import type { BookCurriculum } from "@/lib/bibleCurriculum";

const LOCALE_MAP: Record<string, string> = { en: 'en-US', es: 'es-ES', it: 'it-IT' };

const LANG_TRANSLATION_MAP: Record<string, string> = { es: 'RV1960', it: 'NR06' };

function defaultTranslationForLang(lang: string): string {
  return LANG_TRANSLATION_MAP[lang] || 'KJV';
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

type GatheringSession = {
  id: number;
  userId: string;
  churchName: string | null;
  date: string;
  messageTitle: string | null;
  pastorName: string | null;
  notes: string | null;
  category: string | null;
  groupName: string | null;
  theme: string | null;
  location: string | null;
  tags: string | null;
  status: string | null;
  createdAt: string;
  updatedAt: string;
};

const CATEGORY_SUGGESTIONS = [
  'Church',
  'Bible Study',
  'Small Group',
  'Prayer',
  'Personal Reflection',
];

const CATEGORY_KEY_MAP: Record<string, string> = {
  'Church': 'gatherings.categoryChurch',
  'Bible Study': 'gatherings.categoryBibleStudy',
  'Small Group': 'gatherings.categorySmallGroup',
  'Prayer': 'gatherings.categoryPrayer',
  'Personal Reflection': 'gatherings.categoryPersonalReflection',
};

function localizeCategory(cat: string | null | undefined, t: (key: string, fallback: string) => string): string {
  if (!cat || !cat.trim()) return '';
  const key = CATEGORY_KEY_MAP[cat.trim()];
  return key ? t(key, cat.trim()) : cat.trim();
}

const FALLBACK_CATEGORY_COLOR = { bg: 'rgba(212,175,55,0.10)', text: 'rgba(212,175,55,0.85)', border: 'rgba(212,175,55,0.22)' };

function getCategoryColor(_cat: string | null | undefined) {
  return FALLBACK_CATEGORY_COLOR;
}

// Ambient background
function Ambient() {
  return (
    <div className="pointer-events-none absolute inset-0" style={{
      background: [
        'radial-gradient(ellipse at 20% 10%, rgba(212,175,55,0.04) 0%, transparent 50%)',
        'radial-gradient(ellipse at 80% 85%, rgba(100,130,255,0.025) 0%, transparent 50%)',
      ].join(', '),
    }} />
  );
}

// Shared style constants
const inputStyle: CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.09)',
  borderRadius: 12,
  color: 'rgba(255,255,255,0.80)',
  padding: '10px 14px',
  fontSize: 14,
  outline: 'none',
  width: '100%',
  caretColor: 'rgba(212,175,55,0.80)',
};

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  color: 'rgba(255,255,255,0.28)',
  marginBottom: 6,
};

// localStorage-backed field suggestions hook
const LS_PREFIX = 'gathering_suggestions_';
const MAX_SUGGESTIONS = 20;

function useFieldSuggestions(fieldKey: string) {
  function getAll(): string[] {
    try {
      const raw = localStorage.getItem(LS_PREFIX + fieldKey);
      if (!raw) return [];
      return JSON.parse(raw) as string[];
    } catch { return []; }
  }
  function addValue(val: string) {
    const trimmed = val.trim();
    if (!trimmed) return;
    const existing = getAll().filter(v => v.toLowerCase() !== trimmed.toLowerCase());
    const updated = [trimmed, ...existing].slice(0, MAX_SUGGESTIONS);
    try { localStorage.setItem(LS_PREFIX + fieldKey, JSON.stringify(updated)); } catch { /* ignore */ }
  }
  function removeValue(val: string) {
    const updated = getAll().filter(v => v.toLowerCase() !== val.toLowerCase());
    try { localStorage.setItem(LS_PREFIX + fieldKey, JSON.stringify(updated)); } catch { /* ignore */ }
  }
  function clearAll() {
    try { localStorage.removeItem(LS_PREFIX + fieldKey); } catch { /* ignore */ }
  }
  return { getAll, addValue, removeValue, clearAll };
}

// Generic suggestion input for free-form fields with localStorage history
function FieldSuggestionInput({
  value,
  onChange,
  onBlur,
  placeholder,
  testId,
  fieldKey,
}: {
  value: string;
  onChange: (v: string) => void;
  onBlur?: (v: string) => void;
  placeholder?: string;
  testId?: string;
  fieldKey: string;
}) {
  const { getAll, addValue, removeValue, clearAll } = useFieldSuggestions(fieldKey);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const skipBlurRef = useRef(false);

  function refreshSuggestions(inputVal: string) {
    const all = getAll();
    const filtered = inputVal.trim()
      ? all.filter(s => s.toLowerCase().includes(inputVal.toLowerCase()))
      : all;
    setSuggestions(filtered);
  }

  function handleFocus() {
    refreshSuggestions(value);
    setOpen(true);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    onChange(e.target.value);
    refreshSuggestions(e.target.value);
    setOpen(true);
  }

  function handleSelect(s: string) {
    skipBlurRef.current = true;
    onChange(s);
    setOpen(false);
    addValue(s);
    onBlur?.(s);
  }

  function handleRemove(e: React.MouseEvent, s: string) {
    e.stopPropagation();
    skipBlurRef.current = true;
    removeValue(s);
    const updated = suggestions.filter(v => v !== s);
    setSuggestions(updated);
    if (updated.length === 0) setOpen(false);
  }

  function handleClearAll(e: React.MouseEvent) {
    e.stopPropagation();
    skipBlurRef.current = true;
    clearAll();
    setSuggestions([]);
    setOpen(false);
  }

  function handleBlur() {
    setTimeout(() => {
      if (!containerRef.current?.contains(document.activeElement)) {
        setOpen(false);
        if (!skipBlurRef.current) {
          if (value.trim()) addValue(value.trim());
          onBlur?.(value);
        }
        skipBlurRef.current = false;
      }
    }, 120);
  }

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <input
        value={value}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        placeholder={placeholder}
        style={inputStyle}
        data-testid={testId}
        autoComplete="off"
      />
      {open && suggestions.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 200,
            background: '#0d1424',
            border: '1px solid rgba(255,255,255,0.10)',
            borderRadius: 10,
            marginTop: 4,
            overflow: 'hidden',
          }}
        >
          {suggestions.map(s => (
            <div
              key={s}
              style={{
                display: 'flex',
                alignItems: 'center',
                background: s === value ? 'rgba(212,175,55,0.07)' : 'transparent',
              }}
            >
              <button
                type="button"
                onMouseDown={() => handleSelect(s)}
                style={{
                  flex: 1,
                  textAlign: 'left',
                  padding: '9px 14px',
                  fontSize: 13,
                  color: s === value ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.70)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                }}
                data-testid={`suggestion-${fieldKey}-${s.toLowerCase().replace(/\s/g, '-')}`}
              >
                {s}
              </button>
              <button
                type="button"
                onMouseDown={(e) => handleRemove(e, s)}
                title="Remove suggestion"
                style={{
                  flexShrink: 0,
                  padding: '9px 12px',
                  fontSize: 13,
                  color: 'rgba(255,255,255,0.30)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  lineHeight: 1,
                }}
                data-testid={`remove-suggestion-${fieldKey}-${s.toLowerCase().replace(/\s/g, '-')}`}
              >
                ×
              </button>
            </div>
          ))}
          <div
            style={{
              borderTop: '1px solid rgba(255,255,255,0.07)',
              padding: '6px 14px',
              display: 'flex',
              justifyContent: 'flex-end',
            }}
          >
            <button
              type="button"
              onMouseDown={handleClearAll}
              style={{
                fontSize: 11,
                color: 'rgba(255,255,255,0.35)',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                letterSpacing: '0.05em',
                padding: 0,
              }}
              data-testid={`clear-suggestions-${fieldKey}`}
            >
              Clear suggestions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Free-form category input with suggestion dropdown
function CategorySuggestionInput({
  value,
  onChange,
  onBlur,
  testId,
}: {
  value: string;
  onChange: (v: string) => void;
  onBlur?: (v: string) => void;
  testId?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [inputVal, setInputVal] = useState(() => localizeCategory(value, t) || value);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const skipBlurRef = useRef(false);
  const suggestions = useFieldSuggestions('category');

  useEffect(() => {
    const localized = localizeCategory(value, t) || value;
    setInputVal(localized);
  }, [value, t]);

  function refreshCustom() {
    setCustomCategories(suggestions.getAll());
  }

  const filtered = inputVal.trim()
    ? CATEGORY_SUGGESTIONS.filter(s => {
        const lc = inputVal.toLowerCase();
        const localizedLabel = localizeCategory(s, t).toLowerCase();
        return s.toLowerCase().includes(lc) || localizedLabel.includes(lc);
      })
    : CATEGORY_SUGGESTIONS;

  const filteredCustom = customCategories.filter(c => {
    if (inputVal.trim()) {
      return c.toLowerCase().includes(inputVal.trim().toLowerCase());
    }
    return true;
  });

  function isBuiltIn(val: string): boolean {
    const lower = val.toLowerCase();
    return CATEGORY_SUGGESTIONS.some(
      s => s.toLowerCase() === lower || localizeCategory(s, t).toLowerCase() === lower
    );
  }

  const isNewCustomValue =
    !!inputVal.trim() &&
    !isBuiltIn(inputVal.trim()) &&
    !customCategories.some(c => c.toLowerCase() === inputVal.trim().toLowerCase());

  function commitCustomValue(val: string) {
    const trimmed = val.trim();
    if (trimmed && !isBuiltIn(trimmed)) {
      suggestions.addValue(trimmed);
      setCustomCategories(suggestions.getAll());
    }
  }

  function handleSelect(s: string) {
    skipBlurRef.current = true;
    const display = localizeCategory(s, t) || s;
    setInputVal(display);
    onChange(s);
    setOpen(false);
    onBlur?.(s);
  }

  function handleSelectCustom(c: string) {
    skipBlurRef.current = true;
    setInputVal(c);
    onChange(c);
    setOpen(false);
    onBlur?.(c);
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setInputVal(e.target.value);
    onChange(e.target.value);
    setOpen(true);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitCustomValue(inputVal);
      setOpen(false);
      onBlur?.(inputVal);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  function handleBlur() {
    setTimeout(() => {
      if (!containerRef.current?.contains(document.activeElement)) {
        setOpen(false);
        if (!skipBlurRef.current) {
          commitCustomValue(inputVal);
          onBlur?.(inputVal);
        }
        skipBlurRef.current = false;
      }
    }, 120);
  }

  const showDropdown = open && (filtered.length > 0 || filteredCustom.length > 0 || isNewCustomValue);

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <input
        value={inputVal}
        onChange={handleInputChange}
        onFocus={() => { setOpen(true); refreshCustom(); }}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder={t('gatherings.categoryPlaceholder', 'e.g. Church, Bible Study, Sunday Service, Podcast, Personal Reflection')}
        style={inputStyle}
        data-testid={testId}
        autoComplete="off"
      />
      {showDropdown && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 200,
            background: '#0d1424',
            border: '1px solid rgba(255,255,255,0.10)',
            borderRadius: 10,
            marginTop: 4,
            overflow: 'hidden',
          }}
        >
          {filtered.map(s => (
            <button
              key={s}
              type="button"
              onMouseDown={() => handleSelect(s)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '9px 14px',
                fontSize: 13,
                color: s === value ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.70)',
                background: s === value ? 'rgba(212,175,55,0.07)' : 'transparent',
                border: 'none',
                cursor: 'pointer',
              }}
              data-testid={`suggestion-category-${s.toLowerCase().replace(/\s/g, '-')}`}
            >
              {CATEGORY_KEY_MAP[s] ? t(CATEGORY_KEY_MAP[s], s) : s}
            </button>
          ))}
          {filteredCustom.length > 0 && (
            <>
              <div
                style={{
                  padding: '6px 14px 4px',
                  fontSize: 11,
                  color: 'rgba(255,255,255,0.35)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  borderTop: filtered.length > 0 ? '1px solid rgba(255,255,255,0.07)' : 'none',
                }}
              >
                {t('gatherings.categoryYours', 'Your categories')}
              </div>
              {filteredCustom.map(c => (
                <button
                  key={c}
                  type="button"
                  onMouseDown={() => handleSelectCustom(c)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '9px 14px',
                    fontSize: 13,
                    color: c === value ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.70)',
                    background: c === value ? 'rgba(212,175,55,0.07)' : 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  data-testid={`suggestion-category-custom-${c.toLowerCase().replace(/\s/g, '-')}`}
                >
                  {c}
                </button>
              ))}
            </>
          )}
          {isNewCustomValue && (
            <div
              style={{
                padding: '6px 14px 8px',
                fontSize: 12,
                color: 'rgba(255,255,255,0.40)',
                borderTop: (filtered.length > 0 || filteredCustom.length > 0) ? '1px solid rgba(255,255,255,0.07)' : 'none',
              }}
              data-testid="category-create-own-hint"
            >
              {t('gatherings.categoryCreateOwn', 'Or create your own')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Detail sheet — read-only + edit mode
function GatheringDetailSheet({
  session,
  lang,
  onClose,
  onDeleted,
  onUpdated,
}: {
  session: GatheringSession;
  lang: string;
  onClose: () => void;
  onDeleted: (id: number) => void;
  onUpdated: (updated: GatheringSession) => void;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [upperRoomVerse, setUpperRoomVerse] = useState<SavedGatheringVerse | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const inputFocusedRef = useRef(false);
  const isScrollingRef = useRef(false);
  const scrollIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, []);

  useEffect(() => {
    if (editing && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [editing]);

  useEffect(() => {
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

  // Edit form state (seeded from session)
  const [title, setTitle] = useState(session.messageTitle || '');
  const [category, setCategory] = useState<string>(session.category || '');
  const [date, setDate] = useState(session.date);
  const [groupName, setGroupName] = useState(session.groupName || session.churchName || '');
  const [pastorName, setPastorName] = useState(session.pastorName || '');
  const [keyVerse, setKeyVerse] = useState(session.theme || '');
  const [location, setLocation] = useState(session.location || '');
  const [notes, setNotes] = useState(session.notes || '');

  const updateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('PATCH', `/api/sunday-room/sessions/${session.id}`, {
        churchName: groupName.trim() || '',
        date,
        messageTitle: title.trim() || null,
        pastorName: pastorName.trim() || null,
        category,
        groupName: groupName.trim() || null,
        location: location.trim() || null,
        theme: keyVerse.trim() || null,
        notes: notes.trim() || null,
      });
      return res.json() as Promise<GatheringSession>;
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onUpdated(updated);
      setEditing(false);
    },
    onError: () => toast({ title: t('gatherings.couldNotSave', 'Could not save entry'), variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/sunday-room/sessions/${session.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onDeleted(session.id);
      onClose();
    },
    onError: () => toast({ title: t('gatherings.couldNotDelete', 'Could not delete entry'), variant: 'destructive' }),
  });

  const { data: detailVerses = [], isLoading: versesLoading, isError: versesError } = useQuery<SavedGatheringVerse[]>({
    queryKey: ['/api/sunday-room/sessions', session.id, 'verses'],
    queryFn: async () => {
      const res = await fetch(`/api/sunday-room/sessions/${session.id}/verses`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load verses');
      return res.json();
    },
  });

  const color = getCategoryColor(session.category);

  // Cancel editing — reset form fields to current session values
  function handleCancelEdit() {
    setTitle(session.messageTitle || '');
    setCategory(session.category || '');
    setDate(session.date);
    setGroupName(session.groupName || session.churchName || '');
    setPastorName(session.pastorName || '');
    setLocation(session.location || '');
    setKeyVerse(session.theme || '');
    setNotes(session.notes || '');
    setConfirmDelete(false);
    setEditing(false);
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center px-4"
      style={{ zIndex: 80, paddingTop: 'env(safe-area-inset-top, 16px)', paddingBottom: 'env(safe-area-inset-bottom, 16px)' }}
    >
      <div className="absolute inset-0" style={{ background: 'rgba(8,12,24,0.98)' }} onClick={onClose} />
      <div
        ref={scrollRef}
        className="relative w-full max-w-lg rounded-3xl overflow-y-auto overscroll-contain"
        style={{
          background: '#0d1424',
          border: '1px solid rgba(255,255,255,0.09)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
          maxHeight: 'min(90vh, calc(100dvh - env(safe-area-inset-top, 20px) - env(safe-area-inset-bottom, 20px) - 80px))',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          touchAction: 'pan-y',
          transform: keyboardOffset > 0 ? `translateY(-${Math.min(keyboardOffset, 120)}px)` : undefined,
          transition: 'transform 0.2s ease-out',
        }}
        data-testid="sheet-gathering-detail"
        onFocus={scrollFocusedIntoView}
        onScroll={() => {
          isScrollingRef.current = true;
          if (scrollIdleTimerRef.current) clearTimeout(scrollIdleTimerRef.current);
          scrollIdleTimerRef.current = setTimeout(() => { isScrollingRef.current = false; }, 150);
        }}
      >
        <div className="p-6" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)' }}>
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              {editing ? (
                <button
                  onClick={handleCancelEdit}
                  className="w-8 h-8 flex items-center justify-center rounded-full"
                  style={{ color: 'rgba(255,255,255,0.35)' }}
                  data-testid="button-detail-cancel-edit"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : null}
              <p className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
                {editing
                  ? t('gatherings.editEntry', 'Edit Entry')
                  : t('gatherings.detailTitle', 'Entry Details')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all"
                  style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.80)', border: '1px solid rgba(212,175,55,0.20)' }}
                  data-testid="button-detail-edit"
                >
                  <Pencil className="w-3 h-3" />
                  {t('gatherings.edit', 'Edit')}
                </button>
              )}
              <button
                onClick={() => setConfirmDelete(true)}
                className="w-8 h-8 flex items-center justify-center rounded-full transition-all"
                style={{ color: 'rgba(239,68,68,0.55)' }}
                data-testid="button-detail-delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full"
                style={{ color: 'rgba(255,255,255,0.30)' }}
                data-testid="button-detail-close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Delete confirmation — shown below header, visible without scrolling */}
          {confirmDelete && (
            <div
              className="rounded-2xl p-4 space-y-3 mb-5"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.16)' }}
            >
              <p className="text-center text-[13px] font-semibold" style={{ color: 'rgba(239,68,68,0.80)' }}>
                {t('gatherings.deleteConfirmQuestion', 'Delete this entry? This cannot be undone.')}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 py-2.5 rounded-xl font-semibold text-[13px] transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.08)' }}
                  data-testid="button-detail-cancel-delete"
                >
                  {t('gatherings.cancel', 'Cancel')}
                </button>
                <button
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  className="flex-1 py-2.5 rounded-xl font-semibold text-[13px] transition-all disabled:opacity-40"
                  style={{ background: 'rgba(239,68,68,0.18)', color: 'rgba(239,68,68,0.90)', border: '1px solid rgba(239,68,68,0.24)' }}
                  data-testid="button-detail-confirm-delete"
                >
                  {deleteMutation.isPending
                    ? <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                    : t('gatherings.confirmDelete', 'Yes, Delete')
                  }
                </button>
              </div>
            </div>
          )}

          {editing ? (
            /* ── EDIT MODE ── */
            <div className="space-y-4">
              {/* Title */}
              <div>
                <label style={labelStyle}>{t('gatherings.fieldTitle', 'Title')}</label>
                <input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder={t('gatherings.fieldTitlePlaceholder', 'What was this gathering about?')}
                  style={inputStyle}
                  autoFocus
                  data-testid="input-edit-gathering-title"
                />
              </div>

              {/* Category */}
              <div>
                <label style={labelStyle}>{t('gatherings.fieldCategory', 'Category')}</label>
                <CategorySuggestionInput
                  value={category}
                  onChange={setCategory}
                  testId="input-edit-category"
                />
              </div>

              {/* Group Name */}
              <div>
                <label style={labelStyle}>{t('gatherings.fieldGroupName', 'Group Name')}</label>
                <FieldSuggestionInput
                  value={groupName}
                  onChange={setGroupName}
                  placeholder={t('gatherings.fieldGroupNamePlaceholder', "e.g. Church, Bible Study, Men's Group, Women's Group")}
                  testId="input-edit-group-name"
                  fieldKey="groupName"
                />
              </div>

              {/* Location */}
              <div>
                <label style={labelStyle}>{t('gatherings.fieldLocation', 'Location')}</label>
                <FieldSuggestionInput
                  value={location}
                  onChange={setLocation}
                  placeholder={t('gatherings.fieldLocationPlaceholder', 'e.g. Church name or school')}
                  testId="input-edit-location"
                  fieldKey="location"
                />
              </div>

              {/* Instructor Name */}
              <div>
                <label style={labelStyle}>{t('gatherings.fieldInstructorName', 'Instructor Name')}</label>
                <FieldSuggestionInput
                  value={pastorName}
                  onChange={setPastorName}
                  placeholder={t('gatherings.fieldInstructorNamePlaceholder', 'e.g. John Smith')}
                  testId="input-edit-instructor-name"
                  fieldKey="instructorName"
                />
              </div>

              {/* Date */}
              <div>
                <label style={labelStyle}>{t('gatherings.fieldDate', 'Date')}</label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  style={{ ...inputStyle, colorScheme: 'dark' }}
                  data-testid="input-edit-gathering-date"
                />
              </div>

              {/* Notes */}
              <div>
                <label style={labelStyle}>{t('gatherings.fieldNotes', 'Notes')}</label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder={t('gatherings.fieldNotesPlaceholder', 'What spoke to your heart? What did God show you?')}
                  rows={4}
                  className="w-full resize-none"
                  style={{ ...inputStyle, borderRadius: 14, padding: '12px 14px', lineHeight: 1.6 }}
                  data-testid="textarea-edit-gathering-notes"
                />
              </div>

              {/* Save button */}
              <button
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending || !title.trim()}
                className="mt-1 w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-semibold text-[14px] transition-all disabled:opacity-40 active:scale-[0.98]"
                style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
                data-testid="button-save-edit-gathering"
              >
                {updateMutation.isPending
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('gatherings.saving', 'Saving…')}</>
                  : <><Check className="w-4 h-4" /> {t('gatherings.saveEntry', 'Save Entry')}</>
                }
              </button>

            </div>
          ) : (
            /* ── READ-ONLY MODE ── */
            <div className="space-y-5">
              {/* 1. Date + category badge */}
              <div className="flex items-center gap-2 flex-wrap">
                {session.category && session.category.trim() && (
                  <span
                    className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap"
                    style={{ background: color.bg, color: color.text, border: `1px solid ${color.border}` }}
                    data-testid="badge-detail-category"
                  >
                    {localizeCategory(session.category, t)}
                  </span>
                )}
                <span className="text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: 'rgba(212,175,55,0.50)' }}>
                  {formatShortDate(session.date, lang)}
                </span>
              </div>

              {/* Event Name */}
              {session.messageTitle && (
                <div>
                  <p className="text-white font-semibold text-[18px] leading-snug" data-testid="text-detail-title">
                    {session.messageTitle}
                  </p>
                </div>
              )}

              {/* Location */}
              {(session.groupName || session.churchName) && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldGroupName', 'Location')}</p>
                  <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.65)' }} data-testid="text-detail-group">
                    {session.groupName || session.churchName}
                  </p>
                </div>
              )}

              {/* Teacher Name */}
              {session.pastorName && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldPastor', 'Teacher Name')}</p>
                  <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.65)' }} data-testid="text-detail-pastor">
                    {session.pastorName}
                  </p>
                </div>
              )}

              {/* Notes */}
              {session.notes && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldNotes', 'Notes')}</p>
                  <p className="text-[14px] leading-relaxed whitespace-pre-wrap" style={{ color: 'rgba(255,255,255,0.60)' }} data-testid="text-detail-notes">
                    {session.notes}
                  </p>
                </div>
              )}

              {/* Key Verse */}
              {session.theme && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldKeyVerse', 'Key Verse')}</p>
                  <p className="text-[14px] leading-relaxed font-medium" style={{ color: 'rgba(212,175,55,0.75)' }} data-testid="text-detail-theme">
                    {session.theme}
                  </p>
                </div>
              )}


              {/* No content at all */}
              {!session.messageTitle && !session.groupName && !session.churchName && !session.pastorName && !session.theme && !session.notes && (
                <p className="text-[13px] text-center py-6" style={{ color: 'rgba(255,255,255,0.25)', fontStyle: 'italic' }}>
                  {t('gatherings.emptyDetail', 'No details recorded for this entry.')}
                </p>
              )}

              {/* Verses section */}
              <div data-testid="section-detail-verses">
                <div className="flex items-center gap-2 mb-3">
                  <p className="text-[10px] font-bold tracking-[0.20em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
                    {t('gatherings.versesSection', 'Verses')}
                  </p>
                  {detailVerses.length > 0 && (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.55)', border: '1px solid rgba(212,175,55,0.14)' }}
                    >
                      {detailVerses.length}
                    </span>
                  )}
                </div>
                {versesLoading ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
                  </div>
                ) : versesError ? (
                  <p className="text-[13px] text-center py-3" style={{ color: 'rgba(239,68,68,0.55)', fontStyle: 'italic' }} data-testid="text-detail-verses-error">
                    {t('gatherings.versesLoadError', 'Could not load verses.')}
                  </p>
                ) : detailVerses.length === 0 ? (
                  <p className="text-[13px] text-center py-3" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic' }} data-testid="text-detail-verses-empty">
                    {t('gatherings.noVersesRecorded', 'No verses recorded for this entry.')}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {detailVerses.map(verse => (
                      <div
                        key={verse.id}
                        className="rounded-2xl p-3.5"
                        style={{ background: 'rgba(212,175,55,0.05)', border: '1px solid rgba(212,175,55,0.12)' }}
                        data-testid={`card-detail-verse-${verse.id}`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="text-[12px] font-bold tracking-wide" style={{ color: 'rgba(212,175,55,0.80)' }}>
                            {verse.reference}
                          </p>
                          <button
                            onClick={() => setUpperRoomVerse(verse)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-full flex-shrink-0 text-[10px] font-semibold transition-all active:scale-95"
                            style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.70)', border: '1px solid rgba(212,175,55,0.18)' }}
                            data-testid={`button-add-upper-room-${verse.id}`}
                            title={t('gatherings.addToUpperRoom', 'Add to Upper Room')}
                          >
                            <BookOpen className="w-2.5 h-2.5" />
                            {t('gatherings.upperRoom', 'Upper Room')}
                          </button>
                        </div>
                        <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.60)' }}>
                          {verse.text.length > 180 ? verse.text.slice(0, 180) + '…' : verse.text}
                        </p>
                        {verse.note && (
                          <p className="text-[12px] mt-2 leading-relaxed" style={{ color: 'rgba(255,255,255,0.38)', fontStyle: 'italic' }}>
                            {verse.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}
        </div>
      </div>
      {upperRoomVerse && (
        <AddToUpperRoomSheet
          verse={upperRoomVerse}
          onClose={() => setUpperRoomVerse(null)}
        />
      )}
    </div>
  );
}

// Entry card
function GatheringCard({ session, onOpen, lang }: {
  session: GatheringSession;
  onOpen: (session: GatheringSession) => void;
  lang: string;
}) {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const color = getCategoryColor(session.category);

  return (
    <div
      className="group w-full rounded-2xl p-5 transition-all cursor-pointer"
      style={{
        background: hovered ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.015)',
        border: hovered ? '1px solid rgba(255,255,255,0.09)' : '1px solid rgba(255,255,255,0.06)',
        transition: 'background 0.18s ease, border 0.18s ease',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onOpen(session)}
      data-testid={`card-gathering-${session.id}`}
    >
      {/* Row 1: Type badge left, date + draft badge + edit button right */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {session.category && session.category.trim() && (
            <span
              className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: color.bg, color: color.text, border: `1px solid ${color.border}` }}
              data-testid={`badge-category-${session.id}`}
            >
              {localizeCategory(session.category, t)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {session.status === 'draft' && (
            <span
              className="text-[9px] font-bold tracking-[0.12em] uppercase px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.55)', border: '1px solid rgba(212,175,55,0.14)' }}
              data-testid={`badge-draft-${session.id}`}
            >
              {t('gatherings.draft', 'Draft')}
            </span>
          )}
          <span className="text-[10px] font-bold tracking-[0.15em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
            {formatShortDate(session.date, lang)}
          </span>
          <div onClick={e => e.stopPropagation()}>
            <button
              onClick={() => onOpen(session)}
              className="w-7 h-7 flex items-center justify-center rounded-full transition-all"
              style={{ color: 'rgba(255,255,255,0.25)', opacity: hovered ? 1 : 0.3 }}
              data-testid={`button-open-gathering-${session.id}`}
              aria-label={t('gatherings.openDetails', 'Open details')}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Title */}
      <p className="text-white/90 font-semibold text-[15px] leading-snug mb-1.5">
        {session.messageTitle || session.churchName || (
          <span style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>{t('gatherings.untitled', 'Untitled')}</span>
        )}
      </p>

      {/* Row 3: Location • Leader (only if at least one is present) */}
      {(session.location || session.pastorName) && (
        <p className="text-[12.5px] mb-0.5 truncate" style={{ color: 'rgba(255,255,255,0.45)' }}>
          {[session.location, session.pastorName].filter(Boolean).join(' · ')}
        </p>
      )}

      {/* Row 4: Notes preview (2-line clamp) */}
      {session.notes && (
        <p
          className="text-[12.5px] mt-2 leading-relaxed"
          style={{
            color: 'rgba(255,255,255,0.50)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {session.notes}
        </p>
      )}
    </div>
  );
}

type UserPreferences = {
  defaultChurchName: string | null;
  defaultPastorName: string | null;
  defaultCategory: string | null;
};

type BibleSearchPassage = {
  reference?: string;
  text?: string;
  content?: string;
  bookName?: string;
  chapterNum?: string;
  verseNum?: string;
  chapter?: string;
  verse?: string;
};

type SearchVerse = {
  reference: string;
  text: string;
  bookName: string;
  chapter: number;
  verseStart: number;
};

type SavedGatheringVerse = {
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

// "Add to Upper Room" tab picker sheet
function AddToUpperRoomSheet({
  verse,
  onClose,
}: {
  verse: SavedGatheringVerse;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [done, setDone] = useState<'received' | 'ask' | null>(null);

  const receivedMutation = useMutation({
    mutationFn: () =>
      apiRequest('POST', '/api/saved-verses/insight', {
        verseText: verse.text,
        bookName: verse.book,
        chapter: verse.chapter,
        verseReference: verse.reference,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses'] });
      toast({ title: t('gatherings.addedToReceived', 'Added to RECEIVED') });
      setDone('received');
      setTimeout(onClose, 1600);
    },
    onError: () => toast({ title: t('gatherings.couldNotSave', 'Could not save. Try again.'), variant: 'destructive' }),
  });

  const askMutation = useMutation({
    mutationFn: () =>
      apiRequest('POST', '/api/scripture-questions', {
        scriptureReference: verse.reference,
        bookName: verse.book,
        chapter: verse.chapter,
        verseText: verse.text,
        questionText: verse.reference,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      toast({ title: t('gatherings.addedToAsk', 'Added to ASK') });
      setDone('ask');
      setTimeout(onClose, 1600);
    },
    onError: () => toast({ title: t('gatherings.couldNotSave', 'Could not save. Try again.'), variant: 'destructive' }),
  });

  const isPending = receivedMutation.isPending || askMutation.isPending;

  return createPortal(
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: 200 }}>
      <div
        className="absolute inset-0"
        style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(2px)' }}
        onClick={() => { if (!isPending) onClose(); }}
      />
      <div
        className="relative w-full max-w-lg rounded-t-3xl pb-safe"
        style={{
          background: '#0d1424',
          border: '1px solid rgba(255,255,255,0.09)',
          borderBottom: 'none',
          boxShadow: '0 -12px 48px rgba(0,0,0,0.55)',
          animation: 'sheetSlideUp 0.22s cubic-bezier(0.34,1.56,0.64,1) both',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
        }}
        onClick={e => e.stopPropagation()}
      >
        <style>{`
          @keyframes sheetSlideUp {
            from { transform: translateY(100%); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
        `}</style>

        {/* Handle bar */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.14)' }} />
        </div>

        <div className="px-6 pt-4 pb-2">
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase text-center mb-1" style={{ color: 'rgba(212,175,55,0.50)' }}>
            {t('gatherings.addToUpperRoom', 'Add to Upper Room')}
          </p>
          <p className="text-[12px] text-center font-medium mb-5" style={{ color: 'rgba(212,175,55,0.75)' }}>
            {verse.reference}
          </p>

          {done ? (
            <div className="flex flex-col items-center gap-2 py-4">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center mb-1"
                style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.22)' }}
              >
                <Check className="w-5 h-5" style={{ color: 'rgba(212,175,55,0.90)' }} />
              </div>
              <p className="text-[14px] font-semibold text-center" style={{ color: 'rgba(255,255,255,0.80)' }}>
                {done === 'received'
                  ? t('gatherings.addedToReceived', 'Added to RECEIVED')
                  : t('gatherings.addedToAsk', 'Added to ASK')}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* RECEIVED option */}
              <button
                onClick={() => receivedMutation.mutate()}
                disabled={isPending}
                className="w-full flex items-center gap-4 p-4 rounded-2xl transition-all active:scale-[0.99] disabled:opacity-50"
                style={{ background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.16)' }}
                data-testid="button-add-to-received"
              >
                <div
                  className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-full"
                  style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.20)' }}
                >
                  {receivedMutation.isPending
                    ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(212,175,55,0.80)' }} />
                    : <Sparkles className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.80)' }} />
                  }
                </div>
                <div className="text-left flex-1 min-w-0">
                  <p className="text-[13px] font-semibold" style={{ color: 'rgba(212,175,55,0.90)' }}>
                    {t('innerRoom.tabReceived', 'RECEIVED')}
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.38)' }}>
                    {t('gatherings.addToReceivedSub', 'Save to Words He Gave Me')}
                  </p>
                </div>
              </button>

              {/* ASK option */}
              <button
                onClick={() => askMutation.mutate()}
                disabled={isPending}
                className="w-full flex items-center gap-4 p-4 rounded-2xl transition-all active:scale-[0.99] disabled:opacity-50"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}
                data-testid="button-add-to-ask"
              >
                <div
                  className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-full"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
                >
                  {askMutation.isPending
                    ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(255,255,255,0.55)' }} />
                    : <MessageCircleQuestion className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.55)' }} />
                  }
                </div>
                <div className="text-left flex-1 min-w-0">
                  <p className="text-[13px] font-semibold" style={{ color: 'rgba(255,255,255,0.80)' }}>
                    {t('innerRoom.tabAsk', 'ASK')}
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.38)' }}>
                    {t('gatherings.addToAskSub', 'Bring before the Holy Spirit')}
                  </p>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

// Saved verse row — collapsed shows reference + preview, expanded shows full text + actions
function SavedVerseRow({
  verse,
  sessionId,
  expanded,
  onToggle,
  onInnerRoom,
  onShare,
  onNoteUpdated,
}: {
  verse: SavedGatheringVerse;
  sessionId: number;
  expanded: boolean;
  onToggle: () => void;
  onInnerRoom: () => void;
  onShare: () => void;
  onNoteUpdated: (verseId: number, note: string | null) => void;
}) {
  const { t } = useTranslation();
  const [editingNote, setEditingNote] = useState(false);
  const [noteText, setNoteText] = useState(verse.note || '');
  const [savingNote, setSavingNote] = useState(false);

  async function saveNote() {
    setSavingNote(true);
    try {
      await apiRequest('PATCH', `/api/sunday-room/sessions/${sessionId}/verses/${verse.id}`, {
        note: noteText.trim() || null,
      });
      onNoteUpdated(verse.id, noteText.trim() || null);
      setEditingNote(false);
    } catch {
      // keep editing open
    } finally {
      setSavingNote(false);
    }
  }

  const clampStyle: CSSProperties = expanded ? {
    color: 'rgba(255,255,255,0.60)',
    fontFamily: 'Georgia, serif',
  } : {
    color: 'rgba(255,255,255,0.60)',
    fontFamily: 'Georgia, serif',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    overflow: 'hidden',
  };

  return (
    <div
      className="rounded-2xl transition-all cursor-pointer"
      style={{ background: 'rgba(212,175,55,0.04)', border: expanded ? '1px solid rgba(212,175,55,0.20)' : '1px solid rgba(212,175,55,0.10)' }}
      data-testid={`saved-verse-${verse.id}`}
    >
      <button
        onClick={onToggle}
        className="w-full text-left px-4 py-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold tracking-[0.15em] uppercase mb-1" style={{ color: 'rgba(212,175,55,0.60)' }}>
              {verse.reference}
            </p>
            <p
              className={expanded ? '' : '[&]:[--lc:2]'}
              style={clampStyle}
            >
              {verse.text}
            </p>
            {!expanded && verse.note && (
              <p className="text-[11px] mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>
                {verse.note}
              </p>
            )}
          </div>
          <div className="flex-shrink-0 mt-0.5" style={{ color: 'rgba(255,255,255,0.25)' }}>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </div>
        </div>
      </button>
      {expanded && (
        <div className="px-4 pb-3 border-t" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
          {/* Inline note editor */}
          {editingNote ? (
            <div className="mt-3 space-y-2">
              <textarea
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder={t('gatherings.notePlaceholder', 'Add a personal note about this verse…')}
                rows={3}
                autoFocus
                className="w-full resize-none rounded-xl p-3 text-[13px] leading-relaxed outline-none"
                style={{ ...inputStyle, minHeight: 72 }}
                data-testid={`textarea-verse-note-${verse.id}`}
              />
              <div className="flex gap-2">
                <button
                  onClick={saveNote}
                  disabled={savingNote}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11.5px] font-semibold transition-all disabled:opacity-50"
                  style={{ background: 'rgba(212,175,55,0.12)', color: 'rgba(212,175,55,0.85)', border: '1px solid rgba(212,175,55,0.20)' }}
                  data-testid={`button-save-note-${verse.id}`}
                >
                  {savingNote ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                  {t('gatherings.saveNote', 'Save')}
                </button>
                <button
                  onClick={() => { setNoteText(verse.note || ''); setEditingNote(false); }}
                  className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold"
                  style={{ color: 'rgba(255,255,255,0.35)' }}
                  data-testid={`button-cancel-note-${verse.id}`}
                >
                  {t('common.cancel', 'Cancel')}
                </button>
              </div>
            </div>
          ) : (
            <>
              {verse.note && (
                <p className="text-[12px] mt-2 mb-1 leading-snug" style={{ color: 'rgba(255,255,255,0.45)', fontStyle: 'italic' }}>
                  {verse.note}
                </p>
              )}
              <div className="flex items-center gap-2 flex-wrap mt-2">
                <button
                  onClick={() => { setNoteText(verse.note || ''); setEditingNote(true); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-all"
                  style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.09)' }}
                  data-testid={`button-verse-add-note-${verse.id}`}
                >
                  <Pencil className="w-3 h-3" />
                  {verse.note ? t('gatherings.editNote', 'Edit Note') : t('gatherings.addNote', 'Add Note')}
                </button>
                <button
                  onClick={onInnerRoom}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-all"
                  style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.09)' }}
                  data-testid={`button-verse-inner-room-${verse.id}`}
                >
                  <BookOpen className="w-3 h-3" />
                  {t('gatherings.saveToInnerRoom', 'Inner Room')}
                </button>
                <button
                  onClick={onShare}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-all"
                  style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.09)' }}
                  data-testid={`button-verse-share-${verse.id}`}
                >
                  <Share2 className="w-3 h-3" />
                  {t('gatherings.share', 'Share')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Gathering scripture search — smart book → chapter → verse picker ───────

const ALL_GATHERING_BOOKS: { testament: string; books: BookCurriculum[] }[] = [
  { testament: 'Old Testament', books: BIBLE_CURRICULUM['Old Testament'] },
  { testament: 'New Testament', books: BIBLE_CURRICULUM['New Testament'] },
];

type GatheringSearchStep = 'book-grid' | 'chapter-grid' | 'verse-list' | 'keyword-results';

function parseKeywordResults(data: unknown): SearchVerse[] {
  const passages: BibleSearchPassage[] =
    Array.isArray((data as { data?: unknown })?.data)
      ? (data as { data: BibleSearchPassage[] }).data
      : Array.isArray(data) ? (data as BibleSearchPassage[]) : [];
  return passages.slice(0, 25).map((p) => ({
    reference: p.reference ?? `${p.bookName ?? ''} ${p.chapterNum ?? ''}:${p.verseNum ?? ''}`,
    text: p.text ?? p.content ?? '',
    bookName: p.bookName ?? '',
    chapter: parseInt(p.chapterNum ?? p.chapter ?? '1') || 1,
    verseStart: parseInt(p.verseNum ?? p.verse ?? '1') || 1,
  })).filter((v) => v.text);
}

// Details bottom sheet panel
function DetailsPanel({
  sessionId,
  messageTitle,
  category,
  churchName,
  pastorName,
  theme,
  location,
  tags,
  notes,
  onCategoryChange,
  onDetailsChange,
  onClose,
  savedScrollTop,
  onScrollPositionChange,
}: {
  sessionId: number;
  messageTitle: string;
  category: string;
  churchName: string;
  pastorName: string;
  theme: string;
  location: string;
  tags: string;
  notes: string;
  onCategoryChange: (cat: string) => void;
  onDetailsChange?: (field: string, value: string) => void;
  onClose: () => void;
  savedScrollTop?: number | null;
  onScrollPositionChange?: (pos: number) => void;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [localTitle, setLocalTitle] = useState(messageTitle);
  const [localPastor, setLocalPastor] = useState(pastorName);
  const [localLocation, setLocalLocation] = useState(location);
  const [localTags, setLocalTags] = useState(tags);
  const [localNotes, setLocalNotes] = useState(notes);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentScrollPos = useRef<number>(savedScrollTop ?? 0);

  function clearAllSuggestionHistories() {
    ['groupName', 'location', 'instructorName'].forEach(key => {
      try { localStorage.removeItem(LS_PREFIX + key); } catch { /* ignore */ }
    });
    toast({ title: t('gatherings.allSuggestionHistoryCleared', 'Suggestion history cleared') });
  }

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = savedScrollTop ?? 0;
    }
    return () => {
      if (onScrollPositionChange) {
        onScrollPositionChange(currentScrollPos.current);
      }
    };
  }, []);
  async function saveField(field: string, value: string | null) {
    try {
      await apiRequest('PATCH', `/api/sunday-room/sessions/${sessionId}`, { [field]: value || null });
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      if (onDetailsChange) onDetailsChange(field, value ?? '');
    } catch {
      toast({ title: t('gatherings.couldNotSave', 'Could not save'), variant: 'destructive' });
    }
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center px-4" style={{ zIndex: 95 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose} />
      <div
        ref={scrollRef}
        className="relative w-full max-w-sm rounded-3xl overflow-y-auto overscroll-contain"
        style={{
          background: '#0d1424',
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
          maxHeight: 'calc(90vh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))',
          padding: '1.5rem',
          overscrollBehavior: 'contain',
          touchAction: 'pan-y',
        }}
        data-testid="panel-gathering-details"
        onScroll={e => {
          currentScrollPos.current = (e.currentTarget as HTMLDivElement).scrollTop;
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
            {t('gatherings.detailsPanel', 'Edit Information')}
          </p>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full"
            style={{ color: 'rgba(255,255,255,0.30)' }}
            data-testid="button-close-details-panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex justify-end mb-4">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              clearAllSuggestionHistories();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                clearAllSuggestionHistories();
              }
            }}
            style={{
              fontSize: 11,
              color: 'rgba(255,255,255,0.28)',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              letterSpacing: '0.04em',
              padding: 0,
            }}
            data-testid="button-clear-all-suggestion-history"
          >
            {t('gatherings.clearAllSuggestionHistory', 'Clear all suggestion history')}
          </button>
        </div>

        <div className="space-y-4">
          {/* Group Name */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldGroupName', 'Group Name')}</label>
            <FieldSuggestionInput
              value={localTitle}
              onChange={setLocalTitle}
              onBlur={(v) => saveField('messageTitle', v)}
              placeholder={t('gatherings.fieldGroupNamePlaceholder', "e.g. Church, Bible Study, Men's Group, Women's Group")}
              testId="input-details-title"
              fieldKey="groupName"
            />
            <p className="text-[11px] mt-1" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic' }}>
              {t('gatherings.fieldGroupNamePlaceholder', "e.g. Church, Bible Study, Men's Group, Women's Group")}
            </p>
          </div>

          {/* Location */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldLocation', 'Location')}</label>
            <FieldSuggestionInput
              value={localLocation}
              onChange={setLocalLocation}
              onBlur={(v) => saveField('location', v)}
              placeholder={t('gatherings.fieldLocationPlaceholder', 'e.g. Church name or school')}
              testId="input-details-location"
              fieldKey="location"
            />
            <p className="text-[11px] mt-1" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic' }}>
              {t('gatherings.fieldLocationPlaceholder', 'e.g. Church name or school')}
            </p>
          </div>

          {/* Instructor Name */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldInstructorName', 'Instructor Name')}</label>
            <FieldSuggestionInput
              value={localPastor}
              onChange={setLocalPastor}
              onBlur={(v) => saveField('pastorName', v)}
              placeholder={t('gatherings.fieldInstructorNamePlaceholder', 'e.g. John Smith')}
              testId="input-details-pastor-name"
              fieldKey="instructorName"
            />
            <p className="text-[11px] mt-1" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic' }}>
              {t('gatherings.fieldInstructorNamePlaceholder', 'e.g. John Smith')}
            </p>
          </div>
        </div>

        <p className="text-[11px] mt-5" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic' }}>
          {t('gatherings.autoSaveHint', 'Changes save automatically when you leave each field.')}
        </p>
      </div>
    </div>
  );
}

// Live gathering mode — new layout with inline search
function GatheringModeSheet({
  sessionId,
  initialNotes,
  initialCategory,
  initialTitle,
  initialChurchName,
  initialPastorName,
  initialTheme,
  initialLocation,
  initialTags,
  onClose,
}: {
  sessionId: number;
  initialNotes: string;
  initialCategory: string;
  initialTitle: string;
  initialChurchName: string;
  initialPastorName: string;
  initialTheme: string;
  initialLocation: string;
  initialTags: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0] || 'en';
  const { toast } = useToast();
  const [translation, setTranslation] = useState(() => defaultTranslationForLang(lang));

  useEffect(() => {
    setTranslation(defaultTranslationForLang(lang));
  }, [lang]);

  // Session metadata state
  const [category, setCategory] = useState(initialCategory || '');
  const [detailTitle, setDetailTitle] = useState(initialTitle);
  const [detailChurchName, setDetailChurchName] = useState(initialChurchName);
  const [detailPastorName, setDetailPastorName] = useState(initialPastorName);
  const [detailTheme, setDetailTheme] = useState(initialTheme);
  const [detailLocation, setDetailLocation] = useState(initialLocation);
  const [detailTags, setDetailTags] = useState(initialTags);
  const [detailNotes, setDetailNotes] = useState(initialNotes);
  const [showDetails, setShowDetails] = useState(false);
  const detailsScrollPos = useRef<number | null>(null);

  // Saved verses state
  const [expandedVerseId, setExpandedVerseId] = useState<number | null>(null);
  const [innerRoomVerse, setInnerRoomVerse] = useState<SavedGatheringVerse | null>(null);
  const [shareVerse, setShareVerse] = useState<SavedGatheringVerse | null>(null);
  const versesEndRef = useRef<HTMLDivElement | null>(null);

  // ── Inline scripture search state ──────────────────────────────────────────
  const [searchOpen, setSearchOpen] = useState(true);
  const [step, setStep] = useState<GatheringSearchStep>('book-grid');
  const [chapterGridScrollTop, setChapterGridScrollTop] = useState(0);
  const [isChapterGridScrolling, setIsChapterGridScrolling] = useState(false);
  const chapterGridScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedBook, setSelectedBook] = useState<BookCurriculum | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [targetVerse, setTargetVerse] = useState<number | null>(null);
  const [filter, setFilter] = useState('');
  const [testament, setTestament] = useState<'Old Testament' | 'New Testament'>('New Testament');
  const [chapterVerses, setChapterVerses] = useState<{ verse: number; text: string }[]>([]);
  const [isLoadingVerses, setIsLoadingVerses] = useState(false);
  const [verseError, setVerseError] = useState('');
  const [keywordResults, setKeywordResults] = useState<SearchVerse[]>([]);
  const [isSearchingKeyword, setIsSearchingKeyword] = useState(false);
  const [keywordError, setKeywordError] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());
  const [verseSavedVisible, setVerseSavedVisible] = useState(false);
  const [verseSavedFading, setVerseSavedFading] = useState(false);
  const verseSavedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const targetVerseRef = useRef<HTMLButtonElement | null>(null);
  const scrollIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isScrollIdle, setIsScrollIdle] = useState(false);

  // Visual viewport tracking — keeps the header visible when the iOS keyboard opens
  const [vvOffsetTop, setVvOffsetTop] = useState(0);
  const [vvHeight, setVvHeight] = useState<number | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    function onViewportChange() {
      const active = document.activeElement;
      if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') {
        setVvOffsetTop(vv.offsetTop);
        setVvHeight(vv.height);
      }
    }
    function onFocusIn(e: FocusEvent) {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        setVvOffsetTop(vv.offsetTop);
        setVvHeight(vv.height);
      }
    }
    function onFocusOut() {
      requestAnimationFrame(() => {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          setVvOffsetTop(0);
          setVvHeight(null);
        }
      });
    }
    vv.addEventListener('resize', onViewportChange);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      vv.removeEventListener('resize', onViewportChange);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Fetch saved verses from API
  const { data: savedVerses = [], refetch: refetchVerses } = useQuery<SavedGatheringVerse[]>({
    queryKey: ['/api/sunday-room/sessions', sessionId, 'verses'],
    queryFn: async () => {
      const res = await fetch(`/api/sunday-room/sessions/${sessionId}/verses`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load verses');
      return res.json();
    },
  });

  // Alias-aware book filtering
  const books = useMemo(() => {
    if (!filter.trim()) {
      return ALL_GATHERING_BOOKS.find(g => g.testament === testament)?.books ?? [];
    }
    const allBooks = ALL_GATHERING_BOOKS.flatMap(g => g.books);
    const englishMatches = suggestBooks(filter, allBooks, allBooks.length);
    const seen = new Set(englishMatches.map(b => b.name));
    const q = filter.trim().toLowerCase();
    const localizedPrefix: BookCurriculum[] = [];
    const localizedSubstring: BookCurriculum[] = [];
    for (const book of allBooks) {
      if (seen.has(book.name)) continue;
      const localized = t(`bibleBooks.${book.name}`, book.name).toLowerCase();
      if (localized.startsWith(q)) { localizedPrefix.push(book); seen.add(book.name); }
      else if (localized.includes(q)) { localizedSubstring.push(book); seen.add(book.name); }
    }
    return [...englishMatches, ...localizedPrefix, ...localizedSubstring];
  }, [filter, testament, t]);

  // Detect full reference for direct-jump pill
  const parsedJump = useMemo(() => {
    if (!filter.trim()) return null;
    const p = parseReference(filter);
    if (p && p.chapter > 0) return p;
    const m = filter.trim().match(/^((?:[123]\s+)?[^\d]+?)\s+(\d+(?::\d+)?)$/i);
    if (m) {
      const rawBook = m[1].trim();
      const titleCased = rawBook.replace(/\b\w/g, c => c.toUpperCase());
      const canonical = toCanonicalBook(titleCased) !== titleCased
        ? toCanonicalBook(titleCased) : toCanonicalBook(rawBook);
      if (canonical !== rawBook && canonical !== titleCased) {
        const p2 = parseReference(`${canonical} ${m[2]}`);
        if (p2 && p2.chapter > 0) return p2;
      }
    }
    return null;
  }, [filter]);

  // Load chapter verses when entering verse-list step
  useEffect(() => {
    if (step !== 'verse-list' || !selectedBook || !selectedChapter) return;
    let cancelled = false;
    setIsLoadingVerses(true);
    setVerseError('');
    setChapterVerses([]);
    fetch(`/api/sunday-room/lookup?ref=${encodeURIComponent(`${selectedBook.name} ${selectedChapter}`)}&version=${translation}`)
      .then(r => r.json())
      .then((data: { book?: string; chapter?: number; verses?: { verse: number; text: string }[]; error?: string }) => {
        if (cancelled) return;
        if (data.error || !data.verses) setVerseError(t('gatherings.couldNotLoadChapter', 'Could not load chapter'));
        else setChapterVerses(data.verses);
      })
      .catch(() => { if (!cancelled) setVerseError(t('gatherings.couldNotLoadChapter', 'Could not load chapter')); })
      .finally(() => { if (!cancelled) setIsLoadingVerses(false); });
    return () => { cancelled = true; };
  }, [step, selectedBook, selectedChapter, translation, t]);

  // Scroll target verse into view once verses are loaded
  useEffect(() => {
    if (!targetVerse || chapterVerses.length === 0) return;
    const timer = setTimeout(() => targetVerseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 180);
    return () => clearTimeout(timer);
  }, [targetVerse, chapterVerses]);

  // Record target verse in recent-verses history when navigating directly to a specific verse
  useEffect(() => {
    if (step !== 'verse-list' || !selectedBook || !selectedChapter || !targetVerse) return;
    recordRecentVerse(selectedBook.name, selectedChapter, targetVerse);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, targetVerse, selectedBook?.name, selectedChapter]);

  function doKeywordSearch(query: string) {
    setStep('keyword-results');
    setIsSearchingKeyword(true);
    setKeywordError('');
    setKeywordResults([]);
    fetch(`/api/bible/search?q=${encodeURIComponent(query)}&language=${lang}&version=${translation}`)
      .then(r => r.json())
      .then(parseKeywordResults)
      .then(verses => {
        setKeywordResults(verses);
        if (verses.length === 0) setKeywordError(t('gatherings.noSearchResults', 'No results found'));
      })
      .catch(() => setKeywordError(t('gatherings.searchError', 'Search failed — try again')))
      .finally(() => setIsSearchingKeyword(false));
  }

  async function handleInstantSave(verse: SearchVerse) {
    const key = verse.reference;
    if (savedKeys.has(key) || savingKey === key) return;
    setSavingKey(key);
    try {
      const res = await apiRequest('POST', `/api/sunday-room/sessions/${sessionId}/verses`, {
        reference: verse.reference, book: verse.bookName, chapter: verse.chapter,
        verseStart: verse.verseStart, verseEnd: null, text: verse.text, note: null,
      });
      const saved: SavedGatheringVerse = await res.json();
      setSavedKeys(prev => new Set(prev).add(key));
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      handleVerseAdded(saved);
      if (verseSavedTimerRef.current) clearTimeout(verseSavedTimerRef.current);
      setVerseSavedFading(false);
      setVerseSavedVisible(true);
      verseSavedTimerRef.current = setTimeout(() => {
        setVerseSavedFading(true);
        verseSavedTimerRef.current = setTimeout(() => setVerseSavedVisible(false), 400);
      }, 1600);
    } catch {
      toast({ title: t('gatherings.couldNotSave', 'Could not save verse'), variant: 'destructive' });
    } finally {
      setSavingKey(null);
    }
  }

  function handleJumpRef(book: BookCurriculum, chapter: number, verse: number | null) {
    setSelectedBook(book); setSelectedChapter(chapter); setTargetVerse(verse); setStep('verse-list');
  }

  function handleSelectBook(book: BookCurriculum) {
    setSelectedBook(book); setStep('chapter-grid'); setChapterGridScrollTop(0); setIsChapterGridScrolling(false);
  }

  function handleSelectChapter(chapter: number, verse?: number) {
    setSelectedChapter(chapter); setTargetVerse(verse ?? null); setStep('verse-list');
  }

  function handleSearchBack() {
    if (step === 'verse-list') { setStep('chapter-grid'); setChapterVerses([]); }
    else if (step === 'chapter-grid') { setStep('book-grid'); setSelectedBook(null); setChapterGridScrollTop(0); setIsChapterGridScrolling(false); }
    else if (step === 'keyword-results') { setStep('book-grid'); setKeywordResults([]); }
  }

  function handleRestartSearch() {
    setStep('book-grid');
    setSelectedBook(null);
    setSelectedChapter(null);
    setTargetVerse(null);
    setChapterVerses([]);
    setKeywordResults([]);
    setVerseError('');
    setKeywordError('');
    setFilter('');
    setTimeout(() => searchInputRef.current?.focus(), 50);
  }

  function chapterVerseToSearchVerse(v: { verse: number; text: string }): SearchVerse {
    return {
      reference: `${selectedBook!.name} ${selectedChapter}:${v.verse}`,
      text: v.text, bookName: selectedBook!.name,
      chapter: selectedChapter!, verseStart: v.verse,
    };
  }

  function handleVerseAdded(verse: SavedGatheringVerse) {
    refetchVerses();
    setExpandedVerseId(verse.id);
  }

  const endGatheringMutation = useMutation({
    mutationFn: () => apiRequest('PATCH', `/api/sunday-room/sessions/${sessionId}`, {
      status: 'saved',
      endedAt: new Date().toISOString(),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onClose();
    },
    onError: () => {
      toast({ title: t('gatherings.couldNotEnd', 'Could not end gathering'), variant: 'destructive' });
    },
  });

  async function saveInlineNotes(value: string) {
    try {
      await apiRequest('PATCH', `/api/sunday-room/sessions/${sessionId}`, { notes: value || null });
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
    } catch {
      toast({ title: t('gatherings.couldNotSave', 'Could not save'), variant: 'destructive' });
    }
  }

  const color = getCategoryColor(category);
  const today = new Date().toLocaleDateString(LOCALE_MAP[lang] || 'en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  // Recent chapters — stored in localStorage, shown as quick-pick pills
  const RECENT_KEY = 'gathering_recent_chapters';
  const [recentChapters, setRecentChapters] = useState<{ bookName: string; chapter: number }[]>(() => {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; }
  });
  function recordRecentChapter(bookName: string, chapter: number) {
    setRecentChapters(prev => {
      const filtered = prev.filter(r => !(r.bookName === bookName && r.chapter === chapter));
      const next = [{ bookName, chapter }, ...filtered].slice(0, 8);
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }
  function handleSelectChapterWithRecent(chapter: number, verse?: number) {
    if (selectedBook) recordRecentChapter(selectedBook.name, chapter);
    handleSelectChapter(chapter, verse);
  }
  function handleJumpRefWithRecent(book: BookCurriculum, chapter: number, verse: number | null) {
    recordRecentChapter(book.name, chapter);
    handleJumpRef(book, chapter, verse);
  }

  // Recent verses — last 5 specific verse references, shown as bullets in the search panel
  // Key is scoped by sessionId so history is isolated per gathering session
  const RECENT_VERSES_KEY = `gathering_recent_verses_${sessionId}`;
  const [recentVerses, setRecentVerses] = useState<{ bookName: string; chapter: number; verse: number }[]>(() => {
    try { return JSON.parse(localStorage.getItem(RECENT_VERSES_KEY) || '[]'); } catch { return []; }
  });
  function recordRecentVerse(bookName: string, chapter: number, verse: number) {
    setRecentVerses(prev => {
      const filtered = prev.filter(r => !(r.bookName === bookName && r.chapter === chapter && r.verse === verse));
      const next = [{ bookName, chapter, verse }, ...filtered].slice(0, 5);
      try { localStorage.setItem(RECENT_VERSES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  const srInputStyle: CSSProperties = {
    background: 'rgba(255,255,255,0.04)',
    border: parsedJump ? '1px solid rgba(212,175,55,0.40)' : '1px solid rgba(255,255,255,0.10)',
    borderRadius: 14,
    color: 'rgba(255,255,255,0.82)',
    padding: '11px 36px 11px 38px',
    fontSize: 15,
    outline: 'none',
    width: '100%',
    caretColor: 'rgba(212,175,55,0.80)',
  };

  const isInSubStep = step === 'chapter-grid' || step === 'verse-list' || step === 'keyword-results';

  useEffect(() => {
    setIsScrollIdle(false);
    if (scrollIdleTimerRef.current) clearTimeout(scrollIdleTimerRef.current);
  }, [step]);

  useEffect(() => {
    return () => {
      if (verseSavedTimerRef.current) clearTimeout(verseSavedTimerRef.current);
    };
  }, []);

  function handleSearchScroll() {
    setIsScrollIdle(false);
    if (scrollIdleTimerRef.current) clearTimeout(scrollIdleTimerRef.current);
    scrollIdleTimerRef.current = setTimeout(() => setIsScrollIdle(true), 600);
  }

  return (
    <div
      className="fixed flex flex-col"
      style={{
        zIndex: 80,
        background: '#080c18',
        left: 0,
        right: 0,
        top: vvOffsetTop > 0 ? vvOffsetTop : 0,
        height: vvHeight !== null && vvOffsetTop > 0 ? vvHeight : undefined,
        bottom: vvHeight !== null && vvOffsetTop > 0 ? undefined : 0,
      }}
    >

      {/* Fixed top bar: back | category label centered */}
      <div
        className="flex-shrink-0 flex items-center px-4"
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 14px)',
          paddingBottom: 10,
          background: 'rgba(8,12,24,0.97)',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
        }}
      >
        <button
          onClick={() => {
            queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
            onClose();
          }}
          className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 transition-all active:scale-90"
          style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)' }}
          data-testid="button-exit-gathering"
        >
          <ChevronLeft className="w-4.5 h-4.5" />
        </button>

        {/* Centered category label */}
        <p className="flex-1 text-center text-[11px] font-bold tracking-[0.28em] uppercase" style={{ color: 'rgba(212,175,55,0.75)' }}>
          {localizeCategory(category, t)}
        </p>

        {/* End Gathering button */}
        <button
          onClick={() => endGatheringMutation.mutate()}
          disabled={endGatheringMutation.isPending}
          className="flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold tracking-wide transition-all active:scale-95 flex-shrink-0"
          style={{ background: 'rgba(212,175,55,0.12)', color: 'rgba(212,175,55,0.85)', border: '1px solid rgba(212,175,55,0.25)', opacity: endGatheringMutation.isPending ? 0.5 : 1 }}
          data-testid="button-end-gathering"
        >
          {endGatheringMutation.isPending ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Check className="w-3 h-3" />
          )}
          {t('gatherings.endGathering', 'End Gathering')}
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'none', overscrollBehavior: 'contain', touchAction: 'pan-y' }}>
        <div className="max-w-xl mx-auto px-5 pt-8" style={{ paddingBottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}>

          {/* Hero section */}
          <div className="flex flex-col items-center mb-7">
            {category && category.trim() && (
              <div className="flex items-center gap-2 mb-2">
                <span style={{ color: 'rgba(212,175,55,0.55)', fontSize: 9 }}>●</span>
                <p className="text-[13px] font-bold tracking-[0.28em] uppercase" style={{ color: 'rgba(212,175,55,0.82)' }}>
                  {localizeCategory(category, t)}
                </p>
                <span style={{ color: 'rgba(212,175,55,0.55)', fontSize: 9 }}>●</span>
              </div>
            )}
            <p className="text-[17px] mb-1.5" style={{ color: 'rgba(255,255,255,0.70)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
              {t('sundayRoom.youAreHereWithHim', 'You are here with HIM')}
            </p>
            <p className="text-[11px] mb-4" style={{ color: 'rgba(255,255,255,0.28)', letterSpacing: '0.04em' }}>
              {today}
            </p>
            {detailTitle && (
              <p className="text-[14px] mb-3 text-center px-4" style={{ color: 'rgba(255,255,255,0.60)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
                {detailTitle}
              </p>
            )}
            <button
              onClick={() => setShowDetails(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-all active:scale-95"
              style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.10)' }}
              data-testid="button-session-details"
            >
              <Pencil className="w-3 h-3" />
              {t('gatherings.details', 'Details')}
            </button>
            <p className="text-center text-[12px] mt-4 px-4" style={{ color: 'rgba(255,255,255,0.32)', lineHeight: 1.6 }}>
              {t('gatherings.sessionHelperLine', 'Follow the message. Search the verses being taught, save them, and take notes as you listen.')}
            </p>
          </div>

          {/* Follow Along card */}
          <div
            className="rounded-2xl overflow-hidden mb-8"
            style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.015)' }}
          >
            {/* Card header */}
            <button
              onClick={() => setSearchOpen(o => !o)}
              className="w-full flex items-center justify-between px-4 pt-4 pb-3 transition-all"
              style={{ borderBottom: searchOpen ? '1px solid rgba(255,255,255,0.05)' : 'none' }}
              data-testid="button-follow-along-toggle"
            >
              <div className="flex items-center gap-2">
                <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(255,255,255,0.28)' }}>
                  {t('gatherings.followAlong', 'Follow Along')}
                </p>
                {!searchOpen && (selectedBook ? (
                  <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.40)' }}>
                    {t(`bibleBooks.${selectedBook.name}`, selectedBook.name)}{selectedChapter ? ` ${selectedChapter}` : ''}
                  </span>
                ) : null)}
              </div>
              {searchOpen
                ? <ChevronUp className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(255,255,255,0.28)' }} />
                : <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(255,255,255,0.28)' }} />}
            </button>

            {searchOpen && <div
              className="p-4 overflow-y-auto relative"
              style={{ maxHeight: '60vh', scrollbarWidth: 'none', overscrollBehavior: 'contain' }}
              onScroll={e => {
                const top = (e.currentTarget as HTMLDivElement).scrollTop;
                setChapterGridScrollTop(top);
                setIsChapterGridScrolling(true);
                if (chapterGridScrollTimerRef.current) clearTimeout(chapterGridScrollTimerRef.current);
                chapterGridScrollTimerRef.current = setTimeout(() => setIsChapterGridScrolling(false), 600);
                handleSearchScroll();
              }}
            >
              {/* Search input row with optional inline back */}
              <div className="flex items-center gap-2 mb-3">
                {isInSubStep && (
                  <button
                    onClick={handleSearchBack}
                    className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 transition-all active:scale-90"
                    style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.50)' }}
                    data-testid="button-search-back"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
                    style={{ color: parsedJump ? 'rgba(212,175,55,0.60)' : 'rgba(255,255,255,0.22)' }}
                  />
                  <input
                    ref={searchInputRef}
                    value={filter}
                    onChange={e => {
                      setFilter(e.target.value);
                      if (step !== 'book-grid') { setStep('book-grid'); setChapterVerses([]); setKeywordResults([]); }
                    }}
                    onKeyDown={e => {
                      if (e.key !== 'Enter') return;
                      if (parsedJump) handleJumpRef(parsedJump.book, parsedJump.chapter, parsedJump.verse ?? null);
                      else if (books.length === 0 && filter.trim()) doKeywordSearch(filter.trim());
                      else if (books.length === 1) handleSelectBook(books[0]);
                    }}
                    placeholder={t('gatherings.searchBookOrVerse', 'Book, reference, or topic…')}
                    style={srInputStyle}
                    autoComplete="off"
                    spellCheck={false}
                    data-testid="input-scripture-search"
                  />
                  {filter && (
                    <button
                      onMouseDown={e => { e.preventDefault(); setFilter(''); setStep('book-grid'); setChapterVerses([]); setKeywordResults([]); }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100"
                      data-testid="button-clear-search"
                    >
                      <X className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.60)' }} />
                    </button>
                  )}
                </div>
              </div>

              {/* Search helper text */}
              {step === 'book-grid' && (
                <p className="text-[11px] mb-3" style={{ color: 'rgba(255,255,255,0.28)', lineHeight: 1.5 }}>
                  {t('gatherings.searchHelper', 'Type a verse or keyword, then tap a verse below to save it to this Gathering')}
                </p>
              )}

              {/* Step: book-grid */}
              {step === 'book-grid' && (
                <div>
                  {/* Direct-jump pill */}
                  {parsedJump && (
                    <button
                      onClick={() => handleJumpRefWithRecent(parsedJump.book, parsedJump.chapter, parsedJump.verse ?? null)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl mb-3 transition-all active:scale-[0.98]"
                      style={{ background: 'rgba(212,175,55,0.10)', border: '1px solid rgba(212,175,55,0.25)' }}
                      data-testid="button-jump-ref"
                    >
                      <span className="text-[13px] font-semibold" style={{ color: 'rgba(212,175,55,0.90)' }}>
                        {t(`bibleBooks.${parsedJump.book.name}`, parsedJump.book.name)} {parsedJump.chapter}{parsedJump.verse ? `:${parsedJump.verse}` : ''}
                      </span>
                      <span className="text-[11px]" style={{ color: 'rgba(212,175,55,0.55)' }}>
                        {t('sundayRoom.jumpTo', 'Jump to')} ↵
                      </span>
                    </button>
                  )}

                  {/* Keyword search fallback */}
                  {!parsedJump && filter.trim() && books.length === 0 && (
                    <button
                      onClick={() => doKeywordSearch(filter.trim())}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl mb-3 transition-all active:scale-[0.98]"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.10)' }}
                      data-testid="button-keyword-search"
                    >
                      <span className="text-[13px]" style={{ color: 'rgba(255,255,255,0.55)' }}>
                        {t('sundayRoom.searchFor', 'Search for')} "<span style={{ color: 'rgba(255,255,255,0.80)' }}>{filter.trim()}</span>"
                      </span>
                      <Search className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.28)' }} />
                    </button>
                  )}

                  {/* OT/NT toggle */}
                  {filter.trim() && !parsedJump && (
                    <div className="flex gap-2 mb-3">
                      {(['Old Testament', 'New Testament'] as const).map(tab => (
                        <button
                          key={tab}
                          onClick={() => setTestament(tab)}
                          className="flex-1 py-2 rounded-xl text-[11px] font-bold tracking-widest uppercase transition-all"
                          style={{
                            background: testament === tab ? 'rgba(212,175,55,0.14)' : 'rgba(255,255,255,0.03)',
                            color: testament === tab ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.35)',
                            border: testament === tab ? '1px solid rgba(212,175,55,0.25)' : '1px solid rgba(255,255,255,0.07)',
                          }}
                          data-testid={`button-testament-${tab === 'Old Testament' ? 'ot' : 'nt'}`}
                        >
                          {tab === 'Old Testament' ? t('bible.oldTestament', 'Old Testament') : t('bible.newTestament', 'New Testament')}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Empty state prompt */}
                  {!filter.trim() && !parsedJump && (
                    <p className="text-center text-[13px] py-4" style={{ color: 'rgba(255,255,255,0.28)' }}>
                      {t('sundayRoom.searchHint', 'Type a book, reference, or topic…')}
                    </p>
                  )}

                  {/* Book grid */}
                  {!parsedJump && filter.trim() && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {books.map(book => (
                        <button
                          key={book.name}
                          onClick={() => handleSelectBook(book)}
                          className="text-left px-3 py-2.5 rounded-xl transition-all active:scale-[0.97]"
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.07)',
                            color: 'rgba(255,255,255,0.75)',
                            fontSize: 13,
                          }}
                          data-testid={`button-book-${book.name.replace(/\s+/g, '-')}`}
                        >
                          <span className="font-medium leading-snug block">{t(`bibleBooks.${book.name}`, book.name)}</span>
                          <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.28)' }}>{book.totalChapters} {t('gatherings.chapterAbbrev', 'ch')}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Recent verses — bullet list of last 5 specific verses looked at */}
                  {!filter.trim() && !parsedJump && recentVerses.length > 0 && (
                    <div className="mt-4">
                      <p className="text-[9px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.22)' }}>
                        {t('sundayRoom.recent', 'Recent')}
                      </p>
                      <ul className="space-y-1.5">
                        {recentVerses.map(r => {
                          const label = `${t(`bibleBooks.${r.bookName}`, r.bookName)} ${r.chapter}:${r.verse}`;
                          return (
                            <li
                              key={`${r.bookName}-${r.chapter}-${r.verse}`}
                              className="flex items-center gap-2 text-[13px]"
                            >
                              <span style={{ color: 'rgba(212,175,55,0.40)', flexShrink: 0 }}>•</span>
                              <span
                                style={{ color: 'rgba(212,175,55,0.72)' }}
                                data-testid={`text-recent-verse-${r.bookName.replace(/\s+/g, '-')}-${r.chapter}-${r.verse}`}
                              >
                                {label}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Step: chapter-grid */}
              {step === 'chapter-grid' && selectedBook && (
                <div>
                  <p className="text-[11px] mb-2" style={{ color: 'rgba(255,255,255,0.30)' }}>
                    {t(`bibleBooks.${selectedBook.name}`, selectedBook.name)} — {selectedBook.totalChapters} {t('bible.chapters', 'chapters')}
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {Array.from({ length: selectedBook.totalChapters }, (_, i) => i + 1).map(ch => (
                      <button
                        key={ch}
                        onClick={() => handleSelectChapterWithRecent(ch)}
                        className="py-3.5 rounded-xl text-[13px] font-semibold transition-all active:scale-95"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.75)' }}
                        data-testid={`button-chapter-${ch}`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step: verse-list */}
              {step === 'verse-list' && (
                <div className="space-y-2">
                  {isLoadingVerses && (
                    <div className="flex items-center justify-center py-10">
                      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                    </div>
                  )}
                  {!isLoadingVerses && verseError && (
                    <p className="text-center text-[13px] py-6" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>{verseError}</p>
                  )}
                  {chapterVerses.map(v => {
                    const sv = chapterVerseToSearchVerse(v);
                    const key = sv.reference;
                    const isSaved = savedKeys.has(key);
                    const isSaving = savingKey === key;
                    const isTarget = v.verse === targetVerse;
                    return (
                      <button
                        key={key}
                        ref={isTarget ? targetVerseRef : null}
                        onClick={() => { recordRecentVerse(sv.bookName, sv.chapter, sv.verseStart); handleInstantSave(sv); }}
                        disabled={isSaving}
                        className="w-full text-left rounded-2xl p-4 transition-all active:scale-[0.99]"
                        style={{
                          background: isSaved ? 'rgba(212,175,55,0.06)' : isTarget ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)',
                          border: isSaved ? '1px solid rgba(212,175,55,0.22)' : isTarget ? '1px solid rgba(212,175,55,0.15)' : '1px solid rgba(255,255,255,0.07)',
                        }}
                        data-testid={`button-verse-${key.replace(/[\s:]+/g, '-')}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-bold tracking-[0.15em] uppercase mb-1.5" style={{ color: 'rgba(212,175,55,0.65)' }}>{key}</p>
                            <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.75)', fontFamily: 'Georgia, serif' }}>{v.text}</p>
                          </div>
                          <div className="flex-shrink-0 mt-0.5">
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                              : isSaved ? <Check className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.75)' }} /> : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Step: keyword-results */}
              {step === 'keyword-results' && (
                <div className="space-y-2">
                  {isSearchingKeyword && (
                    <div className="flex items-center justify-center py-10">
                      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                    </div>
                  )}
                  {!isSearchingKeyword && keywordError && (
                    <p className="text-center text-[13px] py-6" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>{keywordError}</p>
                  )}
                  {keywordResults.map(verse => {
                    const isSaved = savedKeys.has(verse.reference);
                    const isSaving = savingKey === verse.reference;
                    const testKey = verse.reference.replace(/[\s:]+/g, '-');
                    return (
                      <button
                        key={verse.reference}
                        onClick={() => handleInstantSave(verse)}
                        disabled={isSaving}
                        className="w-full text-left rounded-2xl p-4 transition-all active:scale-[0.99]"
                        style={{
                          background: isSaved ? 'rgba(212,175,55,0.04)' : 'rgba(255,255,255,0.02)',
                          border: isSaved ? '1px solid rgba(212,175,55,0.18)' : '1px solid rgba(255,255,255,0.07)',
                        }}
                        data-testid={`search-result-${testKey}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-bold tracking-[0.15em] uppercase mb-1.5" style={{ color: 'rgba(212,175,55,0.65)' }}>{verse.reference}</p>
                            <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.75)', fontFamily: 'Georgia, serif' }}>{verse.text}</p>
                          </div>
                          <div className="flex-shrink-0 mt-0.5">
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                              : isSaved ? <Check className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.70)' }} /> : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Sticky "Back to search" button — visible during verse-list or keyword-results */}
              {(step === 'verse-list' || step === 'keyword-results') && (
                <div
                  className="sticky bottom-0 pt-3 pb-0.5"
                  style={{ background: 'linear-gradient(to bottom, transparent, rgba(8,12,24,0.96) 35%)' }}
                >
                  <button
                    onClick={handleRestartSearch}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-semibold transition-all active:scale-[0.98]"
                    style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.10)' }}
                    data-testid="button-sticky-back-to-search"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {t('gatherings.backToSearch', 'Back to search')}
                  </button>
                </div>
              )}

              {/* Floating back button — chapter-grid only, appears after scrolling */}
              {step === 'chapter-grid' && (
                <div
                  className="sticky bottom-0 flex justify-center pt-3 pb-0.5 pointer-events-none"
                  style={{
                    transition: 'opacity 250ms ease',
                    opacity: chapterGridScrollTop > 0 && !isChapterGridScrolling ? 1 : 0,
                  }}
                >
                  <button
                    onClick={handleSearchBack}
                    className="pointer-events-auto flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-semibold transition-all active:scale-95"
                    style={{
                      background: 'rgba(20,24,40,0.92)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: 'rgba(255,255,255,0.70)',
                      boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
                      backdropFilter: 'blur(8px)',
                    }}
                    tabIndex={chapterGridScrollTop > 0 && !isChapterGridScrolling ? 0 : -1}
                    data-testid="button-float-chapter-back"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    {t('bible.books', 'Books')}
                  </button>
                </div>
              )}
            </div>}
          </div>

          {/* Inline Notes card */}
          <div
            className="rounded-2xl overflow-hidden mb-8"
            style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.015)' }}
          >
            <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(255,255,255,0.28)' }}>
                {t('gatherings.inlineNotesLabel', 'Notes')}
              </p>
            </div>
            <div className="p-4">
              <textarea
                value={detailNotes}
                onChange={e => setDetailNotes(e.target.value)}
                onBlur={e => saveInlineNotes(e.target.value)}
                placeholder={t('gatherings.inlineNotesPlaceholder', 'Your notes…')}
                rows={4}
                className="w-full resize-none"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.10)',
                  borderRadius: 12,
                  color: 'rgba(255,255,255,0.78)',
                  padding: '11px 13px',
                  fontSize: 14,
                  outline: 'none',
                  lineHeight: 1.6,
                  caretColor: 'rgba(212,175,55,0.80)',
                }}
                data-testid="textarea-inline-notes"
              />
              <p className="mt-2 text-[11px]" style={{ color: 'rgba(255,255,255,0.28)', lineHeight: 1.5 }}>
                {t('gatherings.notesHelper', 'Write down what is being taught as you listen')}
              </p>
            </div>
          </div>

          {/* Verses from Today section */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <p className="text-[10px] font-bold tracking-[0.20em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
                {t('gatherings.versesFromToday', 'Verses from Today')}
              </p>
              {savedVerses.length > 0 && (
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.55)', border: '1px solid rgba(212,175,55,0.14)' }}
                >
                  {savedVerses.length}
                </span>
              )}
            </div>
            {savedVerses.length === 0 ? (
              <p className="text-center text-[13px] py-4" style={{ color: 'rgba(255,255,255,0.22)', fontStyle: 'italic' }}>
                {t('gatherings.versesFromTodayEmpty', 'Verses you save during service will appear here')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {savedVerses.map(verse => (
                  <SavedVerseRow
                    key={verse.id}
                    verse={verse}
                    sessionId={sessionId}
                    expanded={expandedVerseId === verse.id}
                    onToggle={() => setExpandedVerseId(expandedVerseId === verse.id ? null : verse.id)}
                    onInnerRoom={() => setInnerRoomVerse(verse)}
                    onShare={() => setShareVerse(verse)}
                    onNoteUpdated={() => {
                      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions', sessionId, 'verses'] });
                      refetchVerses();
                    }}
                  />
                ))}
                <div ref={versesEndRef} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Details panel */}
      {showDetails && (
        <DetailsPanel
          sessionId={sessionId}
          messageTitle={detailTitle}
          category={category}
          churchName={detailChurchName}
          pastorName={detailPastorName}
          theme={detailTheme}
          location={detailLocation}
          tags={detailTags}
          notes={detailNotes}
          onCategoryChange={setCategory}
          onDetailsChange={(field, value) => {
            if (field === 'messageTitle') setDetailTitle(value);
            else if (field === 'churchName') setDetailChurchName(value);
            else if (field === 'pastorName') setDetailPastorName(value);
            else if (field === 'theme') setDetailTheme(value);
            else if (field === 'location') setDetailLocation(value);
            else if (field === 'tags') setDetailTags(value);
            else if (field === 'notes') setDetailNotes(value);
          }}
          onClose={() => setShowDetails(false)}
          savedScrollTop={detailsScrollPos.current}
          onScrollPositionChange={(pos) => { detailsScrollPos.current = pos; }}
        />
      )}

      {/* Inner Room for saved verse row */}
      {innerRoomVerse && (
        <SaveVerseSheet
          open={!!innerRoomVerse}
          onClose={() => setInnerRoomVerse(null)}
          verseText={innerRoomVerse.text}
          bookName={innerRoomVerse.book}
          chapter={innerRoomVerse.chapter}
          verseReference={innerRoomVerse.reference}
        />
      )}

      {/* Share for saved verse row */}
      <ShareCard
        open={!!shareVerse}
        onOpenChange={(open) => { if (!open) setShareVerse(null); }}
        cardType="verse"
        verseText={shareVerse?.text ?? ''}
        verseReference={shareVerse?.reference ?? ''}
        bookName={shareVerse?.book ?? ''}
      />

      {/* Verse-saved feedback toast */}
      {verseSavedVisible && (
        <div
          className="pointer-events-none fixed left-0 right-0 flex justify-center"
          style={{ bottom: 'calc(6.5rem + env(safe-area-inset-bottom, 0px))', zIndex: 95, transition: 'opacity 400ms ease', opacity: verseSavedFading ? 0 : 1 }}
        >
          <div
            className="flex items-center gap-2 px-4 py-2 rounded-full text-[12px] font-semibold"
            style={{ background: 'rgba(212,175,55,0.18)', color: 'rgba(212,175,55,0.95)', border: '1px solid rgba(212,175,55,0.30)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
            data-testid="label-verse-saved-feedback"
          >
            <Check className="w-3.5 h-3.5" />
            {t('gatherings.verseSavedToGathering', 'Saved to this Gathering')}
          </div>
        </div>
      )}

      {/* Floating back button — appears after user pauses scrolling in a sub-step */}
      {isInSubStep && isScrollIdle && (
        <div
          className="pointer-events-none fixed left-0 right-0 flex justify-center"
          style={{ bottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))', zIndex: 90 }}
        >
          <button
            onClick={handleSearchBack}
            className="pointer-events-auto flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-semibold active:scale-95"
            style={{
              background: 'rgba(18,22,38,0.82)',
              color: 'rgba(255,255,255,0.75)',
              border: '1px solid rgba(255,255,255,0.13)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.45)',
              animation: 'floatingBackFadeIn 0.25s ease forwards',
            }}
            data-testid="button-floating-back"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('gatherings.back', 'Back')}
          </button>
        </div>
      )}

    </div>
  );
}

// Main Gatherings page
export default function Gatherings() {
  const { t, i18n } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const lang = i18n.language?.split('-')[0] || 'en';

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [activeLocation, setActiveLocation] = useState<string>('All');
  const [activeGroupName, setActiveGroupName] = useState<string>('All');
  const [showMoreFilters, setShowMoreFilters] = useState<boolean>(false);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [selectedSession, setSelectedSession] = useState<GatheringSession | null>(null);
  const [gatheringMode, setGatheringMode] = useState<{
    sessionId: number;
    initialNotes: string;
    initialCategory: string;
    initialTitle: string;
    initialChurchName: string;
    initialPastorName: string;
    initialTheme: string;
    initialLocation: string;
    initialTags: string;
  } | null>(null);

  const { data: prefs } = useQuery<UserPreferences>({
    queryKey: ['/api/sunday-room/preferences'],
    enabled: isAuthenticated,
  });

  function getRecentSuggestion(fieldKey: string): string {
    try {
      const raw = localStorage.getItem(LS_PREFIX + fieldKey);
      if (!raw) return '';
      const arr = JSON.parse(raw) as string[];
      return arr[0] || '';
    } catch { return ''; }
  }

  const startGatheringMutation = useMutation({
    mutationFn: async () => {
      const churchName = prefs?.defaultChurchName || '';
      const pastorName = prefs?.defaultPastorName || '';
      const category = prefs?.defaultCategory || '';
      const res = await apiRequest('POST', '/api/sunday-room/sessions', {
        churchName,
        date: todayString(),
        messageTitle: null,
        pastorName: pastorName || null,
        category,
        groupName: churchName || null,
        theme: null,
        notes: null,
        status: 'draft',
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      const recentGroupName = getRecentSuggestion('groupName');
      const recentLocation = getRecentSuggestion('location');
      const recentInstructor = getRecentSuggestion('instructorName');
      setGatheringMode({
        sessionId: data.id,
        initialNotes: data.notes || '',
        initialCategory: data.category || prefs?.defaultCategory || '',
        initialTitle: data.messageTitle || recentGroupName,
        initialChurchName: data.churchName || prefs?.defaultChurchName || '',
        initialPastorName: data.pastorName || prefs?.defaultPastorName || recentInstructor,
        initialTheme: data.theme || '',
        initialLocation: data.location || recentLocation,
        initialTags: data.tags || '',
      });
    },
    onError: () => toast({ title: t('gatherings.couldNotSave', 'Could not start gathering'), variant: 'destructive' }),
  });

  const queryKey = ['/api/sunday-room/sessions', activeCategory, sort];

  const { data: sessions = [], isLoading } = useQuery<GatheringSession[]>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams({ sort });
      if (activeCategory !== 'All') params.set('category', activeCategory);
      const res = await fetch(`/api/sunday-room/sessions?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch gatherings');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const { data: allSessionsUnfiltered = [] } = useQuery<GatheringSession[]>({
    queryKey: ['/api/sunday-room/sessions', 'unfiltered'],
    queryFn: async () => {
      const params = new URLSearchParams({ sort: 'newest' });
      const res = await fetch(`/api/sunday-room/sessions?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch gatherings');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const distinctCategories = useMemo(() => {
    const cats = allSessionsUnfiltered
      .map(s => s.category?.trim())
      .filter((c): c is string => !!c && c !== '');
    return [...new Set(cats)];
  }, [allSessionsUnfiltered]);

  const distinctLocations = useMemo(() => {
    const locs = allSessionsUnfiltered
      .map(s => s.location?.trim())
      .filter((l): l is string => !!l && l !== '');
    return [...new Set(locs)];
  }, [allSessionsUnfiltered]);

  const distinctGroupNames = useMemo(() => {
    const groups = allSessionsUnfiltered
      .map(s => s.pastorName?.trim())
      .filter((g): g is string => !!g && g !== '');
    return [...new Set(groups)];
  }, [allSessionsUnfiltered]);

  const filteredSessions = useMemo(() => {
    return sessions.filter(s => {
      const locMatch = activeLocation === 'All' || (s.location?.trim() || '') === activeLocation;
      const leaderVal = s.pastorName?.trim() || '';
      const groupMatch = activeGroupName === 'All' || leaderVal === activeGroupName;
      return locMatch && groupMatch;
    });
  }, [sessions, activeLocation, activeGroupName]);

  if (!isAuthenticated) {
    return (
      <div className="relative" style={{ background: '#080c18' }}>
        <div className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, #0a0f1e 0%, #080c18 100%)' }} />
        <Ambient />
        <div className="relative z-10 flex flex-col items-center justify-center min-h-[70vh] px-6 text-center">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-6" style={{ background: 'rgba(212,175,55,0.10)', border: '1px solid rgba(212,175,55,0.18)' }}>
            <Church className="w-7 h-7" style={{ color: 'rgba(212,175,55,0.75)' }} />
          </div>
          <h1 className="text-2xl font-bold text-white/90 mb-2">{t('gatherings.pageTitle', 'Gatherings')}</h1>
          <p className="text-sm text-white/40 mb-8 max-w-xs">{t('gatherings.subtitle', 'Remember what God has shown you')}</p>
          <a
            href={getLoginUrl()}
            className="px-6 py-3 rounded-2xl font-semibold text-sm"
            style={{ background: 'rgba(212,175,55,0.14)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.24)' }}
          >
            {t('nav.signIn', 'Sign In')}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="relative" style={{ background: '#080c18' }}>
      <div className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, #0a0f1e 0%, #080c18 100%)' }} />
      <Ambient />

      <div className="relative z-10 max-w-xl mx-auto px-4 py-8 md:py-10">
        {/* Header */}
        <div className="mb-9">
          <div className="flex items-center gap-3 mb-1.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(212,175,55,0.10)', border: '1px solid rgba(212,175,55,0.18)' }}>
              <Church className="w-4.5 h-4.5" style={{ color: 'rgba(212,175,55,0.75)' }} />
            </div>
            <h1 className="text-[26px] font-bold tracking-tight flex-1" style={{ color: 'rgba(255,255,255,0.92)' }} data-testid="heading-gatherings">
              {t('gatherings.pageTitle', 'Gatherings')}
            </h1>
            {(!isLoading && sessions.length > 0) && (
              <button
                onClick={() => startGatheringMutation.mutate()}
                disabled={startGatheringMutation.isPending}
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all active:scale-[0.95] disabled:opacity-50"
                style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.22)', color: 'rgba(212,175,55,0.90)' }}
                data-testid="button-start-gathering-header"
                aria-label={t('gatherings.startGathering', 'Start Gathering')}
              >
                {startGatheringMutation.isPending
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Plus className="w-4 h-4" />
                }
              </button>
            )}
          </div>
          <p className="text-[13px] ml-12" style={{ color: 'rgba(255,255,255,0.38)' }}>
            {t('gatherings.subtitle', 'Capture what you hear and follow along')}
          </p>
        </div>

        {/* Control row — only shown when there are saved gatherings */}
        {(!isLoading && sessions.length > 0) && (() => {
          const hasSecondaryFilters = (distinctLocations.length > 0) || (distinctGroupNames.length > 0);
          const secondaryActive = activeLocation !== 'All' || activeGroupName !== 'All';
          const secondaryActiveCount = (activeLocation !== 'All' ? 1 : 0) + (activeGroupName !== 'All' ? 1 : 0);
          const expandMore = showMoreFilters || secondaryActive;
          return (
            <div className="mb-6 space-y-4">
              {/* Type filter section */}
              <div>
                <p className="text-[10px] font-semibold tracking-[0.15em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.22)' }}>
                  {t('gatherings.filterTypeLabel', 'Type')}
                </p>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {(['All', ...distinctCategories] as string[]).map((key) => {
                    const isActive = activeCategory === key;
                    const label = key === 'All' ? t('gatherings.filterAll', 'All') : (localizeCategory(key, t) || key);
                    return (
                      <button
                        key={key}
                        onClick={() => setActiveCategory(key)}
                        className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-all flex-shrink-0"
                        style={isActive ? {
                          background: 'rgba(212,175,55,0.12)',
                          color: 'rgba(212,175,55,0.85)',
                          border: '1px solid rgba(212,175,55,0.22)',
                        } : {
                          background: 'rgba(255,255,255,0.04)',
                          color: 'rgba(255,255,255,0.38)',
                          border: '1px solid rgba(255,255,255,0.08)',
                        }}
                        data-testid={`filter-${key.toLowerCase().replace(/\s/g, '-')}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* More Filters + Sort row */}
              <div className="flex items-center justify-between pt-0.5">
                {hasSecondaryFilters ? (
                  <button
                    onClick={() => setShowMoreFilters(v => !v)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-all"
                    style={secondaryActive ? {
                      background: 'rgba(255,255,255,0.07)',
                      color: 'rgba(255,255,255,0.65)',
                      border: '1px solid rgba(255,255,255,0.14)',
                    } : {
                      background: 'rgba(255,255,255,0.04)',
                      color: 'rgba(255,255,255,0.38)',
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                    data-testid="button-more-filters"
                  >
                    {expandMore ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {t('gatherings.moreFilters', 'More Filters')}
                    {secondaryActiveCount > 0 && (
                      <span
                        className="ml-0.5 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                        style={{ background: 'rgba(212,175,55,0.20)', color: 'rgba(212,175,55,0.85)' }}
                      >
                        {secondaryActiveCount}
                      </span>
                    )}
                  </button>
                ) : (
                  <div />
                )}
                <button
                  onClick={() => setSort(s => s === 'newest' ? 'oldest' : 'newest')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.08)' }}
                  data-testid="button-sort-toggle"
                >
                  {sort === 'newest' ? (
                    <><ChevronDown className="w-3.5 h-3.5" /> {t('gatherings.sortLabel', 'Sort')}: {t('gatherings.sortNewest', 'Newest')}</>
                  ) : (
                    <><ChevronUp className="w-3.5 h-3.5" /> {t('gatherings.sortLabel', 'Sort')}: {t('gatherings.sortOldest', 'Oldest')}</>
                  )}
                </button>
              </div>

              {/* Secondary filters — collapsible */}
              {expandMore && (
                <>
                  {/* Location filter section */}
                  {distinctLocations.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.15em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.22)' }}>
                        {t('gatherings.filterLocationLabel', 'Location')}
                      </p>
                      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        {(['All', ...distinctLocations] as string[]).map((loc) => {
                          const isActive = activeLocation === loc;
                          const label = loc === 'All' ? t('gatherings.filterAll', 'All') : loc;
                          return (
                            <button
                              key={loc}
                              onClick={() => setActiveLocation(loc)}
                              className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-all flex-shrink-0"
                              style={isActive ? {
                                background: 'rgba(100,160,255,0.12)',
                                color: 'rgba(130,180,255,0.85)',
                                border: '1px solid rgba(100,160,255,0.22)',
                              } : {
                                background: 'rgba(255,255,255,0.04)',
                                color: 'rgba(255,255,255,0.38)',
                                border: '1px solid rgba(255,255,255,0.08)',
                              }}
                              data-testid={`filter-location-${loc.toLowerCase().replace(/\s/g, '-')}`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Leader filter section */}
                  {distinctGroupNames.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.15em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.22)' }}>
                        {t('gatherings.filterLeaderLabel', 'Leader')}
                      </p>
                      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        {(['All', ...distinctGroupNames] as string[]).map((grp) => {
                          const isActive = activeGroupName === grp;
                          const label = grp === 'All' ? t('gatherings.filterAll', 'All') : grp;
                          return (
                            <button
                              key={grp}
                              onClick={() => setActiveGroupName(grp)}
                              className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-all flex-shrink-0"
                              style={isActive ? {
                                background: 'rgba(160,100,255,0.12)',
                                color: 'rgba(180,130,255,0.85)',
                                border: '1px solid rgba(160,100,255,0.22)',
                              } : {
                                background: 'rgba(255,255,255,0.04)',
                                color: 'rgba(255,255,255,0.38)',
                                border: '1px solid rgba(255,255,255,0.08)',
                              }}
                              data-testid={`filter-leader-${grp.toLowerCase().replace(/\s/g, '-')}`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })()}

        {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
          </div>
        ) : (() => {
          const draftSessions = filteredSessions.filter(s => s.status === 'draft');
          const mostRecentDraft = draftSessions[0] ?? null;
          // Exclude the in-progress draft from the archive list so it only appears in the IN PROGRESS banner
          const archivedSessions = mostRecentDraft
            ? filteredSessions.filter(s => s.id !== mostRecentDraft.id)
            : filteredSessions;

          if (sessions.length === 0) {
            return (
              <div className="flex flex-col items-center text-center px-2 pt-4 pb-12">
                {/* Hero block */}
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5"
                  style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.16)' }}
                >
                  <Church className="w-8 h-8" style={{ color: 'rgba(212,175,55,0.65)' }} />
                </div>
                <h2 className="text-[20px] font-bold mb-2 tracking-tight" style={{ color: 'rgba(255,255,255,0.88)' }} data-testid="empty-state-title">
                  {t('gatherings.heroTitle', 'Start a Gathering')}
                </h2>
                <p className="text-[13.5px] leading-relaxed mb-5 max-w-[260px]" style={{ color: 'rgba(255,255,255,0.40)' }}>
                  {t('gatherings.heroDescription', 'Follow along during church or Bible study, save verses, and take notes.')}
                </p>

                {/* CTA */}
                <button
                  onClick={() => startGatheringMutation.mutate()}
                  disabled={startGatheringMutation.isPending}
                  className="flex items-center gap-2 px-6 py-3 rounded-full font-semibold text-[14px] transition-all active:scale-[0.97] disabled:opacity-50 mb-8"
                  style={{ background: 'rgba(212,175,55,0.14)', color: 'rgba(212,175,55,0.92)', border: '1px solid rgba(212,175,55,0.26)' }}
                  data-testid="button-create-first-entry"
                >
                  {startGatheringMutation.isPending
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('gatherings.starting', 'Starting…')}</>
                    : <><Plus className="w-4 h-4" /> {t('gatherings.startGathering', 'Start Gathering')}</>
                  }
                </button>

                {/* How it works */}
                <div className="w-full max-w-xs text-left">
                  <p className="text-[11px] font-semibold tracking-widest uppercase mb-3" style={{ color: 'rgba(255,255,255,0.25)' }}>
                    {t('gatherings.howItWorks', 'How it works')}
                  </p>
                  <div className="flex flex-col gap-3">
                    {([
                      { icon: BookOpen, key: 'step1', fallback: 'Open a gathering when service begins' },
                      { icon: Bookmark, key: 'step2', fallback: 'Save verses as your pastor references them' },
                      { icon: PenLine, key: 'step3', fallback: 'Take notes as you listen' },
                    ] as const).map(({ icon: Icon, key, fallback }, i) => (
                      <div key={key} className="flex items-start gap-3">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                          style={{ background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.12)' }}
                        >
                          <Icon className="w-3.5 h-3.5" style={{ color: 'rgba(212,175,55,0.55)' }} />
                        </div>
                        <p className="text-[12.5px] leading-snug pt-1" style={{ color: 'rgba(255,255,255,0.38)' }}>
                          {t(`gatherings.${key}`, fallback)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          if (filteredSessions.length === 0) {
            return (
              <div className="flex flex-col items-center text-center px-2 pt-10 pb-12">
                <p className="text-[14px] font-semibold mb-1" style={{ color: 'rgba(255,255,255,0.40)' }} data-testid="empty-filtered-title">
                  {t('gatherings.filterNoResults', 'No gatherings match this filter')}
                </p>
                <p className="text-[12.5px]" style={{ color: 'rgba(255,255,255,0.22)' }}>
                  {t('gatherings.filterNoResultsHint', 'Try selecting All to see all gatherings')}
                </p>
              </div>
            );
          }

          function openDraft(draft: GatheringSession) {
            setGatheringMode({
              sessionId: draft.id,
              initialNotes: draft.notes || '',
              initialCategory: draft.category || '',
              initialTitle: draft.messageTitle || '',
              initialChurchName: draft.churchName || draft.groupName || '',
              initialPastorName: draft.pastorName || '',
              initialTheme: draft.theme || '',
              initialLocation: draft.location || '',
              initialTags: draft.tags || '',
            });
          }

          return (
            <div className="space-y-5">
              {/* Resume banner for the most recent in-progress draft */}
              {mostRecentDraft && (
                <div>
                  <p className="text-[10px] font-bold tracking-[0.20em] uppercase mb-2" style={{ color: 'rgba(212,175,55,0.40)' }}>
                    {t('gatherings.inProgress', 'In Progress')}
                  </p>
                  <button
                    onClick={() => openDraft(mostRecentDraft)}
                    className="w-full text-left rounded-2xl p-5 transition-all active:scale-[0.98]"
                    style={{ background: 'rgba(212,175,55,0.06)', border: '1px solid rgba(212,175,55,0.16)' }}
                    data-testid={`card-resume-draft-${mostRecentDraft.id}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        {/* Row 1: Type badge left, date right */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2 flex-wrap min-w-0">
                            {mostRecentDraft.category && mostRecentDraft.category.trim() && (
                              <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.75)', border: '1px solid rgba(212,175,55,0.18)' }}>
                                {localizeCategory(mostRecentDraft.category, t)}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold tracking-[0.12em] uppercase flex-shrink-0" style={{ color: 'rgba(255,255,255,0.28)' }}>
                            {formatShortDate(mostRecentDraft.date, lang)}
                          </span>
                        </div>
                        {/* Row 2: Title */}
                        <p className="text-white/70 font-semibold text-[14px] mb-1">
                          {mostRecentDraft.messageTitle || mostRecentDraft.churchName || (
                            <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.30)' }}>{t('gatherings.untitledDraft', 'Untitled draft')}</span>
                          )}
                        </p>
                        {/* Row 3: Location • Leader */}
                        {(mostRecentDraft.location || mostRecentDraft.pastorName) && (
                          <p className="text-[12px] mb-0.5 truncate" style={{ color: 'rgba(255,255,255,0.40)' }}>
                            {[mostRecentDraft.location, mostRecentDraft.pastorName].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {/* Row 4: Notes preview */}
                        {mostRecentDraft.notes && (
                          <p
                            className="text-[12px] mt-1 leading-snug"
                            style={{
                              color: 'rgba(255,255,255,0.35)',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {mostRecentDraft.notes}
                          </p>
                        )}
                      </div>
                      <div
                        className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold"
                        style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.75)', border: '1px solid rgba(212,175,55,0.18)' }}
                      >
                        <Pencil className="w-3 h-3" />
                        {t('gatherings.resume', 'Resume')}
                      </div>
                    </div>
                  </button>
                </div>
              )}

              {/* Archive — shows all non-empty sessions (including non-empty drafts) */}
              {archivedSessions.length > 0 && (
                <div>
                  {mostRecentDraft && (
                    <p className="text-[10px] font-bold tracking-[0.20em] uppercase mb-2" style={{ color: 'rgba(255,255,255,0.22)' }}>
                      {t('gatherings.archive', 'Archive')}
                    </p>
                  )}
                  <GatheringList
                    sessions={archivedSessions}
                    onOpen={session => {
                      setSelectedSession(session);
                    }}
                    lang={lang}
                  />
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {selectedSession && (
        <GatheringDetailSheet
          session={selectedSession}
          lang={lang}
          onClose={() => setSelectedSession(null)}
          onDeleted={() => setSelectedSession(null)}
          onUpdated={(updated) => setSelectedSession(updated)}
        />
      )}

      {gatheringMode && (
        <GatheringModeSheet
          sessionId={gatheringMode.sessionId}
          initialNotes={gatheringMode.initialNotes}
          initialCategory={gatheringMode.initialCategory}
          initialTitle={gatheringMode.initialTitle}
          initialChurchName={gatheringMode.initialChurchName}
          initialPastorName={gatheringMode.initialPastorName}
          initialTheme={gatheringMode.initialTheme}
          initialLocation={gatheringMode.initialLocation}
          initialTags={gatheringMode.initialTags}
          onClose={() => {
            setGatheringMode(null);
            queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
          }}
        />
      )}
    </div>
  );
}

function GatheringList({ sessions, onOpen, lang }: {
  sessions: GatheringSession[];
  onOpen: (session: GatheringSession) => void;
  lang: string;
}) {
  const groupedByMonth = sessions.reduce<Record<string, GatheringSession[]>>((acc, session) => {
    const d = new Date(session.date + 'T12:00:00');
    const key = new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'en-US', { month: 'long', year: 'numeric' }).format(d);
    if (!acc[key]) acc[key] = [];
    acc[key].push(session);
    return acc;
  }, {});

  const monthKeys = Object.keys(groupedByMonth);
  const showGrouping = sessions.length >= 5;

  if (!showGrouping) {
    return (
      <div className="space-y-3">
        {sessions.map(session => (
          <GatheringCard key={session.id} session={session} onOpen={onOpen} lang={lang} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {monthKeys.map(month => (
        <div key={month}>
          <p className="text-[10px] font-bold tracking-[0.20em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.22)' }}>
            {month}
          </p>
          <div className="space-y-3">
            {groupedByMonth[month].map(session => (
              <GatheringCard key={session.id} session={session} onOpen={onOpen} lang={lang} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
