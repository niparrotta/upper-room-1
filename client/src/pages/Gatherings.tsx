import { useState, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import {
  Church, Plus, ChevronDown, ChevronUp, X, Loader2, Trash2, Check, Pencil, ArrowLeft, BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getLoginUrl } from "@/lib/auth-utils";
import { ReadAlongOverlay } from "@/components/ReadAlongOverlay";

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

// Shared style constants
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

  // Edit form state (seeded from session)
  const [title, setTitle] = useState(session.messageTitle || '');
  const [category, setCategory] = useState<string>(session.category || 'Church');
  const [date, setDate] = useState(session.date);
  const [groupName, setGroupName] = useState(session.groupName || session.churchName || '');
  const [pastorName, setPastorName] = useState(session.pastorName || '');
  const [keyVerse, setKeyVerse] = useState(session.theme || '');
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

  const color = getCategoryColor(session.category);

  // Cancel editing — reset form fields to current session values
  function handleCancelEdit() {
    setTitle(session.messageTitle || '');
    setCategory(session.category || 'Church');
    setDate(session.date);
    setGroupName(session.groupName || session.churchName || '');
    setPastorName(session.pastorName || '');
    setKeyVerse(session.theme || '');
    setNotes(session.notes || '');
    setConfirmDelete(false);
    setEditing(false);
  }

  return (
    <div className="fixed inset-0 flex items-end md:items-center justify-center" style={{ zIndex: 80 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.70)' }} onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl md:rounded-3xl overflow-y-auto"
        style={{ background: '#0d1424', border: '1px solid rgba(255,255,255,0.08)', maxHeight: '90vh' }}
        data-testid="sheet-gathering-detail"
      >
        <div className="p-6 pb-10">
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
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full"
                style={{ color: 'rgba(255,255,255,0.30)' }}
                data-testid="button-detail-close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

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
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map(cat => {
                    const isSelected = category === cat;
                    const c = getCategoryColor(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className="px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all"
                        style={isSelected ? {
                          background: c.bg,
                          color: c.text,
                          border: `1px solid ${c.border}`,
                        } : {
                          background: 'rgba(255,255,255,0.04)',
                          color: 'rgba(255,255,255,0.35)',
                          border: '1px solid rgba(255,255,255,0.08)',
                        }}
                        data-testid={`button-edit-category-${cat.toLowerCase().replace(/\s/g, '-')}`}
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
                  data-testid="input-edit-gathering-date"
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
                  data-testid="input-edit-gathering-group-name"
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
                  data-testid="input-edit-gathering-pastor"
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
                  data-testid="input-edit-gathering-key-verse"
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
                className="mt-2 w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-semibold text-[14px] transition-all disabled:opacity-40 active:scale-[0.98]"
                style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
                data-testid="button-save-edit-gathering"
              >
                {updateMutation.isPending
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('gatherings.saving', 'Saving…')}</>
                  : <><Check className="w-4 h-4" /> {t('gatherings.saveEntry', 'Save Entry')}</>
                }
              </button>

              {/* Delete button (edit mode) */}
              <div className="pt-2">
                {!confirmDelete ? (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-semibold text-[13px] transition-all"
                    style={{ background: 'rgba(239,68,68,0.07)', color: 'rgba(239,68,68,0.65)', border: '1px solid rgba(239,68,68,0.14)' }}
                    data-testid="button-detail-delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('gatherings.deleteEntry', 'Delete this entry')}
                  </button>
                ) : (
                  <div
                    className="rounded-2xl p-4 space-y-3"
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
              </div>
            </div>
          ) : (
            /* ── READ-ONLY MODE ── */
            <div className="space-y-5">
              {/* Category + Date */}
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap"
                  style={{ background: color.bg, color: color.text, border: `1px solid ${color.border}` }}
                  data-testid="badge-detail-category"
                >
                  {categoryLabel(session.category, t)}
                </span>
                <span className="text-[10px] font-bold tracking-[0.15em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
                  {formatShortDate(session.date, lang)}
                </span>
              </div>

              {/* Title */}
              {session.messageTitle && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldTitle', 'Title')}</p>
                  <p className="text-white/85 font-semibold text-[17px] leading-snug" data-testid="text-detail-title">
                    {session.messageTitle}
                  </p>
                </div>
              )}

              {/* Church / Group */}
              {(session.groupName || session.churchName) && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldGroupName', 'Church / Group Name')}</p>
                  <p className="text-[14px]" style={{ color: 'rgba(255,255,255,0.65)' }} data-testid="text-detail-group">
                    {session.groupName || session.churchName}
                  </p>
                </div>
              )}

              {/* Pastor */}
              {session.pastorName && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldPastor', 'Pastor / Speaker')}</p>
                  <p className="text-[14px]" style={{ color: 'rgba(255,255,255,0.65)' }} data-testid="text-detail-pastor">
                    {session.pastorName}
                  </p>
                </div>
              )}

              {/* Key Verse / Theme */}
              {session.theme && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldKeyVerse', 'Key Verse / Theme')}</p>
                  <p className="text-[14px] font-medium" style={{ color: 'rgba(212,175,55,0.75)' }} data-testid="text-detail-theme">
                    {session.theme}
                  </p>
                </div>
              )}

              {/* Notes */}
              {session.notes && (
                <div>
                  <p style={labelStyle}>{t('gatherings.fieldNotes', 'Notes')}</p>
                  <p className="text-[14px] leading-relaxed whitespace-pre-wrap" style={{ color: 'rgba(255,255,255,0.55)' }} data-testid="text-detail-notes">
                    {session.notes}
                  </p>
                </div>
              )}

              {/* No content at all */}
              {!session.messageTitle && !session.groupName && !session.churchName && !session.pastorName && !session.theme && !session.notes && (
                <p className="text-[13px] text-center py-6" style={{ color: 'rgba(255,255,255,0.25)', fontStyle: 'italic' }}>
                  {t('gatherings.emptyDetail', 'No details recorded for this entry.')}
                </p>
              )}

              {/* Delete button (read-only mode) */}
              <div className="pt-3 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                {!confirmDelete ? (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-semibold text-[13px] transition-all"
                    style={{ background: 'rgba(239,68,68,0.07)', color: 'rgba(239,68,68,0.65)', border: '1px solid rgba(239,68,68,0.14)' }}
                    data-testid="button-detail-delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('gatherings.deleteEntry', 'Delete this entry')}
                  </button>
                ) : (
                  <div
                    className="rounded-2xl p-4 space-y-3"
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
              </div>
            </div>
          )}
        </div>
      </div>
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

        <div className="flex-shrink-0" onClick={e => e.stopPropagation()}>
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
  );
}

// New entry form (bottom sheet modal) — Quick Capture design
function NewEntryForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [notes, setNotes] = useState('');
  const [showVerseInput, setShowVerseInput] = useState(false);
  const [showCategoryInput, setShowCategoryInput] = useState(false);
  const [keyVerse, setKeyVerse] = useState('');
  const [category, setCategory] = useState<string>('');

  // Post-save state
  const [savedId, setSavedId] = useState<number | null>(null);
  const [showPostSave, setShowPostSave] = useState(false);
  const [postSaveMode, setPostSaveMode] = useState<'church' | 'speaker' | 'verse' | null>(null);
  const [postChurch, setPostChurch] = useState('');
  const [postSpeaker, setPostSpeaker] = useState('');
  const [postVerse, setPostVerse] = useState('');

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/sunday-room/sessions', {
        churchName: '',
        date: todayString(),
        messageTitle: null,
        pastorName: null,
        category: category || null,
        groupName: null,
        theme: keyVerse.trim() || null,
        notes: notes.trim() || null,
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onSaved();
      setSavedId(data.id);
      setShowPostSave(true);
    },
    onError: () => toast({ title: t('gatherings.couldNotSave', 'Could not save entry'), variant: 'destructive' }),
  });

  const patchMutation = useMutation({
    mutationFn: async (fields: Record<string, unknown>) => {
      if (!savedId) return;
      const res = await apiRequest('PATCH', `/api/sunday-room/sessions/${savedId}`, fields);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      setPostSaveMode(null);
    },
    onError: () => toast({ title: t('gatherings.couldNotSave', 'Could not save'), variant: 'destructive' }),
  });

  function handlePostSaveSave() {
    if (postSaveMode === 'church') {
      patchMutation.mutate({ churchName: postChurch.trim(), groupName: postChurch.trim() });
    } else if (postSaveMode === 'speaker') {
      patchMutation.mutate({ pastorName: postSpeaker.trim() });
    } else if (postSaveMode === 'verse') {
      patchMutation.mutate({ theme: postVerse.trim() });
    }
  }

  if (showPostSave) {
    return (
      <div className="fixed inset-0 flex items-end md:items-center justify-center" style={{ zIndex: 80 }}>
        <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.70)' }} onClick={onClose} />
        <div
          className="relative w-full max-w-lg rounded-t-3xl md:rounded-3xl overflow-y-auto"
          style={{
            background: '#0d1424',
            border: '1px solid rgba(255,255,255,0.08)',
            maxHeight: '90vh',
            paddingBottom: 'calc(120px + env(safe-area-inset-bottom))',
          }}
        >
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <p className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
                {t('gatherings.entrySaved', 'Entry Saved')}
              </p>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full"
                style={{ color: 'rgba(255,255,255,0.30)' }}
                data-testid="button-close-post-save"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[15px] font-semibold mb-1" style={{ color: 'rgba(255,255,255,0.80)' }}>
              {t('gatherings.addMoreDetails', 'Add more details?')}
            </p>
            <p className="text-[12px] mb-5" style={{ color: 'rgba(255,255,255,0.35)' }}>
              {t('gatherings.addMoreDetailsHint', 'Optional — dismiss anytime')}
            </p>

            {postSaveMode === null && (
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => setPostSaveMode('church')}
                  className="w-full text-left px-4 py-3 rounded-xl text-[13px] font-medium transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.60)', border: '1px solid rgba(255,255,255,0.08)' }}
                  data-testid="button-post-save-add-church"
                >
                  + {t('gatherings.addChurch', 'Add Church')}
                </button>
                <button
                  onClick={() => setPostSaveMode('speaker')}
                  className="w-full text-left px-4 py-3 rounded-xl text-[13px] font-medium transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.60)', border: '1px solid rgba(255,255,255,0.08)' }}
                  data-testid="button-post-save-add-speaker"
                >
                  + {t('gatherings.addSpeaker', 'Add Speaker')}
                </button>
                <button
                  onClick={() => setPostSaveMode('verse')}
                  className="w-full text-left px-4 py-3 rounded-xl text-[13px] font-medium transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.60)', border: '1px solid rgba(255,255,255,0.08)' }}
                  data-testid="button-post-save-add-verse"
                >
                  + {t('gatherings.addVerse', 'Add Verse')}
                </button>
              </div>
            )}

            {postSaveMode === 'church' && (
              <div className="space-y-3">
                <input
                  autoFocus
                  value={postChurch}
                  onChange={e => setPostChurch(e.target.value)}
                  placeholder={t('gatherings.fieldGroupNamePlaceholder', 'Church or group name')}
                  style={inputStyle}
                  data-testid="input-post-save-church"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => setPostSaveMode(null)}
                    className="flex-1 py-3 rounded-xl text-[13px] font-medium"
                    style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.40)', border: '1px solid rgba(255,255,255,0.08)' }}
                    data-testid="button-post-save-church-cancel"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    onClick={handlePostSaveSave}
                    disabled={patchMutation.isPending || !postChurch.trim()}
                    className="flex-1 py-3 rounded-xl text-[13px] font-semibold disabled:opacity-40"
                    style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
                    data-testid="button-post-save-church-save"
                  >
                    {patchMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : t('common.save', 'Save')}
                  </button>
                </div>
              </div>
            )}

            {postSaveMode === 'speaker' && (
              <div className="space-y-3">
                <input
                  autoFocus
                  value={postSpeaker}
                  onChange={e => setPostSpeaker(e.target.value)}
                  placeholder={t('gatherings.fieldPastorPlaceholder', 'Pastor or speaker name')}
                  style={inputStyle}
                  data-testid="input-post-save-speaker"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => setPostSaveMode(null)}
                    className="flex-1 py-3 rounded-xl text-[13px] font-medium"
                    style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.40)', border: '1px solid rgba(255,255,255,0.08)' }}
                    data-testid="button-post-save-speaker-cancel"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    onClick={handlePostSaveSave}
                    disabled={patchMutation.isPending || !postSpeaker.trim()}
                    className="flex-1 py-3 rounded-xl text-[13px] font-semibold disabled:opacity-40"
                    style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
                    data-testid="button-post-save-speaker-save"
                  >
                    {patchMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : t('common.save', 'Save')}
                  </button>
                </div>
              </div>
            )}

            {postSaveMode === 'verse' && (
              <div className="space-y-3">
                <input
                  autoFocus
                  value={postVerse}
                  onChange={e => setPostVerse(e.target.value)}
                  placeholder={t('gatherings.fieldKeyVersePlaceholder', 'e.g. John 3:16')}
                  style={inputStyle}
                  data-testid="input-post-save-verse"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => setPostSaveMode(null)}
                    className="flex-1 py-3 rounded-xl text-[13px] font-medium"
                    style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.40)', border: '1px solid rgba(255,255,255,0.08)' }}
                    data-testid="button-post-save-verse-cancel"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    onClick={handlePostSaveSave}
                    disabled={patchMutation.isPending || !postVerse.trim()}
                    className="flex-1 py-3 rounded-xl text-[13px] font-semibold disabled:opacity-40"
                    style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
                    data-testid="button-post-save-verse-save"
                  >
                    {patchMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : t('common.save', 'Save')}
                  </button>
                </div>
              </div>
            )}

            {postSaveMode === null && (
              <button
                onClick={onClose}
                className="mt-4 w-full py-3 rounded-xl text-[13px] font-medium"
                style={{ color: 'rgba(255,255,255,0.30)' }}
                data-testid="button-post-save-dismiss"
              >
                {t('gatherings.dismiss', 'Dismiss')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex items-end md:items-center justify-center" style={{ zIndex: 80 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.70)' }} onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl md:rounded-3xl overflow-y-auto"
        style={{
          background: '#0d1424',
          border: '1px solid rgba(255,255,255,0.08)',
          maxHeight: '90vh',
          paddingBottom: 'calc(120px + env(safe-area-inset-bottom))',
        }}
      >
        <div className="p-6">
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

          {/* Primary textarea */}
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder={t('gatherings.quickCapturePlaceholder', 'What did God show you?')}
            rows={7}
            autoFocus
            className="w-full resize-none"
            style={{
              ...inputStyle,
              borderRadius: 16,
              padding: '16px',
              lineHeight: 1.7,
              fontSize: 16,
              minHeight: 160,
            }}
            data-testid="textarea-gathering-notes"
          />

          {/* Inline optional actions */}
          <div className="flex gap-4 mt-3 mb-1">
            <button
              type="button"
              onClick={() => setShowVerseInput(v => !v)}
              className="text-[12px] font-medium transition-opacity"
              style={{ color: showVerseInput ? 'rgba(212,175,55,0.80)' : 'rgba(255,255,255,0.35)' }}
              data-testid="button-toggle-verse-input"
            >
              {showVerseInput ? '− ' : '+ '}{t('gatherings.addVerse', 'Add Verse')}
            </button>
            <button
              type="button"
              onClick={() => setShowCategoryInput(v => !v)}
              className="text-[12px] font-medium transition-opacity"
              style={{ color: showCategoryInput ? 'rgba(212,175,55,0.80)' : 'rgba(255,255,255,0.35)' }}
              data-testid="button-toggle-category-input"
            >
              {showCategoryInput ? '− ' : '+ '}{t('gatherings.addCategory', 'Add Category')}
            </button>
          </div>

          {/* Inline verse input */}
          {showVerseInput && (
            <div className="mt-2">
              <input
                value={keyVerse}
                onChange={e => setKeyVerse(e.target.value)}
                placeholder={t('gatherings.fieldKeyVersePlaceholder', 'e.g. John 3:16')}
                style={inputStyle}
                data-testid="input-gathering-key-verse"
              />
            </div>
          )}

          {/* Inline category selector */}
          {showCategoryInput && (
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map(cat => {
                const isSelected = category === cat;
                const color = getCategoryColor(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(isSelected ? '' : cat)}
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
          )}

          <button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending || !notes.trim()}
            className="mt-5 w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-semibold text-[14px] transition-all disabled:opacity-40 active:scale-[0.98]"
            style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
            data-testid="button-save-gathering-entry"
          >
            {createMutation.isPending
              ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('gatherings.saving', 'Saving…')}</>
              : <><Check className="w-4 h-4" /> {t('gatherings.saveEntry', 'Save')}</>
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
  const [selectedSession, setSelectedSession] = useState<GatheringSession | null>(null);
  const [showReadAlong, setShowReadAlong] = useState(false);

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

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowReadAlong(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full font-semibold text-[13px] transition-all active:scale-[0.97]"
                style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.10)' }}
                data-testid="button-follow-along"
              >
                <BookOpen className="w-4 h-4" />
                {t('sundayRoom.followAlong', 'Follow Along')}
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
          <GatheringList
            sessions={sessions}
            onOpen={session => setSelectedSession(session)}
            lang={lang}
          />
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

      {selectedSession && (
        <GatheringDetailSheet
          session={selectedSession}
          lang={lang}
          onClose={() => setSelectedSession(null)}
          onDeleted={() => setSelectedSession(null)}
          onUpdated={(updated) => setSelectedSession(updated)}
        />
      )}

      {showReadAlong && (
        <ReadAlongOverlay onClose={() => setShowReadAlong(false)} />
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
