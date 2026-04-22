import { useState, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import {
  Church, Plus, ChevronDown, ChevronUp, X, Loader2, Trash2, Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getLoginUrl } from "@/lib/auth-utils";

const LOCALE_MAP: Record<string, string> = { en: 'en-US', es: 'es-ES', it: 'it-IT' };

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
  churchName: string;
  date: string;
  messageTitle: string | null;
  pastorName: string | null;
  notes: string | null;
  category: string | null;
  groupName: string | null;
  theme: string | null;
  createdAt: string;
  updatedAt: string;
};

const CATEGORIES = [
  'Church',
  'Bible Study',
  'Small Group',
  'Prayer',
  'Personal Reflection',
  'Other',
] as const;

type Category = typeof CATEGORIES[number] | 'All';

function categoryLabel(cat: string | null | undefined, t: (k: string, fallback?: string) => string): string {
  if (!cat) return t('gatherings.categoryOther', 'Other');
  const map: Record<string, string> = {
    'Church': t('gatherings.categoryChurch', 'Church'),
    'Bible Study': t('gatherings.categoryBibleStudy', 'Bible Study'),
    'Small Group': t('gatherings.categorySmallGroup', 'Small Group'),
    'Prayer': t('gatherings.categoryPrayer', 'Prayer'),
    'Personal Reflection': t('gatherings.categoryPersonalReflection', 'Personal Reflection'),
    'Other': t('gatherings.categoryOther', 'Other'),
  };
  return map[cat] || cat;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'Church':               { bg: 'rgba(212,175,55,0.10)', text: 'rgba(212,175,55,0.85)', border: 'rgba(212,175,55,0.22)' },
  'Bible Study':          { bg: 'rgba(100,180,255,0.09)', text: 'rgba(120,190,255,0.80)', border: 'rgba(100,180,255,0.18)' },
  'Small Group':          { bg: 'rgba(160,120,255,0.09)', text: 'rgba(170,140,255,0.80)', border: 'rgba(160,120,255,0.18)' },
  'Prayer':               { bg: 'rgba(255,180,100,0.09)', text: 'rgba(255,190,120,0.80)', border: 'rgba(255,180,100,0.18)' },
  'Personal Reflection':  { bg: 'rgba(100,220,180,0.09)', text: 'rgba(120,225,190,0.80)', border: 'rgba(100,220,180,0.18)' },
  'Other':                { bg: 'rgba(255,255,255,0.05)', text: 'rgba(255,255,255,0.45)', border: 'rgba(255,255,255,0.12)' },
};

function getCategoryColor(cat: string | null | undefined) {
  return CATEGORY_COLORS[cat || 'Other'] || CATEGORY_COLORS['Other'];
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

// Entry card
function GatheringCard({ session, onDelete, lang }: {
  session: GatheringSession;
  onDelete: (id: number) => void;
  lang: string;
}) {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const color = getCategoryColor(session.category);

  return (
    <div
      className="group w-full rounded-2xl p-5 transition-all"
      style={{
        background: hovered ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.015)',
        border: hovered ? '1px solid rgba(255,255,255,0.09)' : '1px solid rgba(255,255,255,0.06)',
        transition: 'background 0.18s ease, border 0.18s ease',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      data-testid={`card-gathering-${session.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span
              className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: color.bg, color: color.text, border: `1px solid ${color.border}` }}
              data-testid={`badge-category-${session.id}`}
            >
              {categoryLabel(session.category, t)}
            </span>
            <span className="text-[10px] font-bold tracking-[0.15em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
              {formatShortDate(session.date, lang)}
            </span>
          </div>

          <p className="text-white/85 font-semibold text-[15px] leading-snug mb-1">
            {session.messageTitle || session.churchName || (
              <span style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>Untitled</span>
            )}
          </p>

          {(session.groupName || session.churchName) && (
            <p className="text-[12.5px] mb-0.5 truncate" style={{ color: 'rgba(255,255,255,0.40)' }}>
              {session.groupName || session.churchName}
            </p>
          )}

          {session.pastorName && (
            <p className="text-[11.5px] truncate" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>
              {session.pastorName}
            </p>
          )}

          {session.theme && (
            <p className="text-[11.5px] mt-1 truncate font-medium" style={{ color: 'rgba(212,175,55,0.55)' }}>
              {session.theme}
            </p>
          )}

          {session.notes && (
            <p
              className="text-[12.5px] mt-2.5 leading-relaxed"
              style={{
                color: 'rgba(255,255,255,0.38)',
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

        <div className="flex-shrink-0">
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="w-7 h-7 flex items-center justify-center rounded-full transition-all"
              style={{ color: 'rgba(255,255,255,0.20)', opacity: hovered ? 1 : 0.2 }}
              data-testid={`button-delete-gathering-${session.id}`}
              aria-label={t('gatherings.deleteEntry', 'Delete this entry')}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                onClick={() => onDelete(session.id)}
                className="w-7 h-7 flex items-center justify-center rounded-full"
                style={{ background: 'rgba(239,68,68,0.15)', color: 'rgba(239,68,68,0.80)', border: '1px solid rgba(239,68,68,0.20)' }}
                data-testid={`button-confirm-delete-gathering-${session.id}`}
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="w-7 h-7 flex items-center justify-center rounded-full"
                style={{ color: 'rgba(255,255,255,0.30)' }}
                data-testid={`button-cancel-delete-gathering-${session.id}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// New entry form (bottom sheet modal)
function NewEntryForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Church');
  const [date, setDate] = useState(todayString());
  const [groupName, setGroupName] = useState('');
  const [pastorName, setPastorName] = useState('');
  const [keyVerse, setKeyVerse] = useState('');
  const [notes, setNotes] = useState('');

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/sunday-room/sessions', {
        churchName: groupName.trim() || '',
        date,
        messageTitle: title.trim() || null,
        pastorName: pastorName.trim() || null,
        category,
        groupName: groupName.trim() || null,
        theme: keyVerse.trim() || null,
        notes: notes.trim() || null,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onSaved();
      onClose();
    },
    onError: () => toast({ title: t('gatherings.couldNotSave', 'Could not save entry'), variant: 'destructive' }),
  });

  const inputStyle: React.CSSProperties = {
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

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.28)',
    marginBottom: 6,
  };

  return (
    <div className="fixed inset-0 flex items-end md:items-center justify-center" style={{ zIndex: 80 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.70)' }} onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl md:rounded-3xl overflow-y-auto"
        style={{ background: '#0d1424', border: '1px solid rgba(255,255,255,0.08)', maxHeight: '90vh' }}
      >
        <div className="p-6 pb-10">
          <div className="flex items-center justify-between mb-5">
            <p className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
              {t('gatherings.formTitle', 'New Entry')}
            </p>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full"
              style={{ color: 'rgba(255,255,255,0.30)' }}
              data-testid="button-close-new-entry-form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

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
                data-testid="input-gathering-title"
              />
            </div>

            {/* Category */}
            <div>
              <label style={labelStyle}>{t('gatherings.fieldCategory', 'Category')}</label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map(cat => {
                  const isSelected = category === cat;
                  const color = getCategoryColor(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className="px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all"
                      style={isSelected ? {
                        background: color.bg,
                        color: color.text,
                        border: `1px solid ${color.border}`,
                      } : {
                        background: 'rgba(255,255,255,0.04)',
                        color: 'rgba(255,255,255,0.35)',
                        border: '1px solid rgba(255,255,255,0.08)',
                      }}
                      data-testid={`button-category-${cat.toLowerCase().replace(/\s/g, '-')}`}
                    >
                      {categoryLabel(cat, t)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date */}
            <div>
              <label style={labelStyle}>{t('gatherings.fieldDate', 'Date')}</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                style={{ ...inputStyle, colorScheme: 'dark' }}
                data-testid="input-gathering-date"
              />
            </div>

            {/* Group/Church Name */}
            <div>
              <label style={labelStyle}>{t('gatherings.fieldGroupName', 'Church / Group Name')}</label>
              <input
                value={groupName}
                onChange={e => setGroupName(e.target.value)}
                placeholder={t('gatherings.fieldGroupNamePlaceholder', 'Optional')}
                style={inputStyle}
                data-testid="input-gathering-group-name"
              />
            </div>

            {/* Pastor / Speaker */}
            <div>
              <label style={labelStyle}>{t('gatherings.fieldPastor', 'Pastor / Speaker')}</label>
              <input
                value={pastorName}
                onChange={e => setPastorName(e.target.value)}
                placeholder={t('gatherings.fieldPastorPlaceholder', 'Optional')}
                style={inputStyle}
                data-testid="input-gathering-pastor"
              />
            </div>

            {/* Key Verse */}
            <div>
              <label style={labelStyle}>{t('gatherings.fieldKeyVerse', 'Key Verse (Optional)')}</label>
              <input
                value={keyVerse}
                onChange={e => setKeyVerse(e.target.value)}
                placeholder={t('gatherings.fieldKeyVersePlaceholder', 'e.g. John 3:16')}
                style={inputStyle}
                data-testid="input-gathering-key-verse"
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
                data-testid="textarea-gathering-notes"
              />
            </div>
          </div>

          <button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending || !title.trim()}
            className="mt-6 w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-semibold text-[14px] transition-all disabled:opacity-40 active:scale-[0.98]"
            style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
            data-testid="button-save-gathering-entry"
          >
            {createMutation.isPending
              ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('gatherings.saving', 'Saving…')}</>
              : <><Check className="w-4 h-4" /> {t('gatherings.saveEntry', 'Save Entry')}</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// Main Gatherings page
export default function Gatherings() {
  const { t, i18n } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const lang = i18n.language?.split('-')[0] || 'en';

  const [activeCategory, setActiveCategory] = useState<Category>('All');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [showForm, setShowForm] = useState(false);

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

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/sunday-room/sessions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
    },
    onError: () => toast({ title: t('gatherings.couldNotDelete', 'Could not delete entry'), variant: 'destructive' }),
  });

  const allFilterLabels: { key: Category; label: string }[] = [
    { key: 'All', label: t('gatherings.filterAll', 'All') },
    { key: 'Church', label: t('gatherings.categoryChurch', 'Church') },
    { key: 'Bible Study', label: t('gatherings.categoryBibleStudy', 'Bible Study') },
    { key: 'Small Group', label: t('gatherings.categorySmallGroup', 'Small Group') },
    { key: 'Prayer', label: t('gatherings.categoryPrayer', 'Prayer') },
    { key: 'Personal Reflection', label: t('gatherings.categoryPersonalReflection', 'Personal Reflection') },
    { key: 'Other', label: t('gatherings.categoryOther', 'Other') },
  ];

  if (!isAuthenticated) {
    return (
      <div className="relative min-h-screen overflow-hidden" style={{ background: 'linear-gradient(180deg, #0a0f1e 0%, #080c18 100%)' }}>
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
    <div className="relative min-h-screen" style={{ background: 'linear-gradient(180deg, #0a0f1e 0%, #080c18 100%)' }}>
      <Ambient />

      <div className="relative z-10 max-w-xl mx-auto px-4 py-8 md:py-10">
        {/* Header */}
        <div className="mb-7">
          <div className="flex items-center gap-3 mb-1.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(212,175,55,0.10)', border: '1px solid rgba(212,175,55,0.18)' }}>
              <Church className="w-4.5 h-4.5" style={{ color: 'rgba(212,175,55,0.75)' }} />
            </div>
            <h1 className="text-[26px] font-bold tracking-tight" style={{ color: 'rgba(255,255,255,0.92)' }} data-testid="heading-gatherings">
              {t('gatherings.pageTitle', 'Gatherings')}
            </h1>
          </div>
          <p className="text-[13px] ml-12" style={{ color: 'rgba(255,255,255,0.38)' }}>
            {t('gatherings.subtitle', 'Remember what God has shown you')}
          </p>
        </div>

        {/* Control row */}
        <div className="mb-5 space-y-3">
          {/* Category filter pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {allFilterLabels.map(({ key, label }) => {
              const isActive = activeCategory === key;
              const color = key === 'All' ? null : getCategoryColor(key);
              return (
                <button
                  key={key}
                  onClick={() => setActiveCategory(key)}
                  className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-all flex-shrink-0"
                  style={isActive && color ? {
                    background: color.bg,
                    color: color.text,
                    border: `1px solid ${color.border}`,
                  } : isActive ? {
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

          {/* Sort + New Entry row */}
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => setSort(s => s === 'newest' ? 'oldest' : 'newest')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-all"
              style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.08)' }}
              data-testid="button-sort-toggle"
            >
              {sort === 'newest' ? (
                <><ChevronDown className="w-3.5 h-3.5" /> {t('gatherings.sortNewest', 'Newest')}</>
              ) : (
                <><ChevronUp className="w-3.5 h-3.5" /> {t('gatherings.sortOldest', 'Oldest')}</>
              )}
            </button>

            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-full font-semibold text-[13px] transition-all active:scale-[0.97]"
              style={{ background: 'rgba(212,175,55,0.14)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.24)' }}
              data-testid="button-new-entry"
            >
              <Plus className="w-4 h-4" />
              {t('gatherings.newEntry', 'New Entry')}
            </button>
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
          </div>
        ) : sessions.length === 0 ? (
          // Empty state
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6"
              style={{ background: 'rgba(212,175,55,0.06)', border: '1px solid rgba(212,175,55,0.12)' }}
            >
              <Church className="w-8 h-8" style={{ color: 'rgba(212,175,55,0.35)' }} />
            </div>
            <h3 className="text-[17px] font-semibold mb-2" style={{ color: 'rgba(255,255,255,0.65)' }} data-testid="empty-state-title">
              {t('gatherings.emptyTitle', 'Your gatherings will appear here')}
            </h3>
            <p className="text-[13px] mb-8 max-w-xs leading-relaxed" style={{ color: 'rgba(255,255,255,0.30)' }}>
              {t('gatherings.emptyBody', 'Save church messages, Bible studies, and moments from your walk.')}
            </p>
            <button
              onClick={() => setShowForm(true)}
              className="px-5 py-2.5 rounded-2xl font-semibold text-[13px] transition-all active:scale-[0.97]"
              style={{ background: 'rgba(212,175,55,0.12)', color: 'rgba(212,175,55,0.85)', border: '1px solid rgba(212,175,55,0.20)' }}
              data-testid="button-create-first-entry"
            >
              {t('gatherings.createFirstEntry', 'Create your first entry')}
            </button>
          </div>
        ) : (
          // Session list grouped by month
          <GatheringList sessions={sessions} onDelete={id => deleteMutation.mutate(id)} lang={lang} />
        )}
      </div>

      {showForm && (
        <NewEntryForm
          onClose={() => setShowForm(false)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
          }}
        />
      )}
    </div>
  );
}

function GatheringList({ sessions, onDelete, lang }: {
  sessions: GatheringSession[];
  onDelete: (id: number) => void;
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
          <GatheringCard key={session.id} session={session} onDelete={onDelete} lang={lang} />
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
              <GatheringCard key={session.id} session={session} onDelete={onDelete} lang={lang} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
