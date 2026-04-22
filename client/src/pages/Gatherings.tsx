import { useState, useRef, useEffect, useMemo } from "react";
import type { CSSProperties } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import {
  Church, Plus, ChevronDown, ChevronUp, X, Loader2, Trash2, Check, Pencil, ArrowLeft, BookOpen,
  Search, Bookmark, Share2, MoreHorizontal,
} from "lucide-react";
import { getLoginUrl } from "@/lib/auth-utils";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { ShareCard } from "@/components/ShareCard";
import { suggestBooks, parseReference } from "@/lib/bibleReference";
import { toCanonicalBook } from "@/lib/bookUtils";
import { BIBLE_CURRICULUM } from "@/lib/bibleCurriculum";
import type { BookCurriculum } from "@/lib/bibleCurriculum";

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
            {session.status === 'draft' && (
              <span
                className="text-[9px] font-bold tracking-[0.12em] uppercase px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.55)', border: '1px solid rgba(212,175,55,0.14)' }}
                data-testid={`badge-draft-${session.id}`}
              >
                Draft
              </span>
            )}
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

function ScriptureSearchOverlay({
  sessionId,
  lang,
  onClose,
  onAdded,
}: {
  sessionId: number;
  lang: string;
  onClose: () => void;
  onAdded: (verse: SavedGatheringVerse) => void;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();

  // Step navigation
  const [step, setStep] = useState<GatheringSearchStep>('book-grid');
  const [selectedBook, setSelectedBook] = useState<BookCurriculum | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [targetVerse, setTargetVerse] = useState<number | null>(null);

  // Book grid state
  const [filter, setFilter] = useState('');
  const [testament, setTestament] = useState<'Old Testament' | 'New Testament'>('New Testament');

  // Chapter verse list state
  const [chapterVerses, setChapterVerses] = useState<{ verse: number; text: string }[]>([]);
  const [isLoadingVerses, setIsLoadingVerses] = useState(false);
  const [verseError, setVerseError] = useState('');

  // Keyword search state
  const [keywordResults, setKeywordResults] = useState<SearchVerse[]>([]);
  const [isSearchingKeyword, setIsSearchingKeyword] = useState(false);
  const [keywordError, setKeywordError] = useState('');

  // Save state
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());

  // Secondary action sheet
  const [selectedVerse, setSelectedVerse] = useState<SearchVerse | null>(null);
  const [noteForSelected, setNoteForSelected] = useState('');
  const [showNoteInSheet, setShowNoteInSheet] = useState(false);
  const [innerRoomVerse, setInnerRoomVerse] = useState<SearchVerse | null>(null);
  const [shareVerse, setShareVerse] = useState<SearchVerse | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const targetVerseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 80);
  }, []);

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
        ? toCanonicalBook(titleCased)
        : toCanonicalBook(rawBook);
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
    fetch(`/api/sunday-room/lookup?ref=${encodeURIComponent(`${selectedBook.name} ${selectedChapter}`)}`)
      .then(r => r.json())
      .then((data: { book?: string; chapter?: number; verses?: { verse: number; text: string }[]; error?: string }) => {
        if (cancelled) return;
        if (data.error || !data.verses) {
          setVerseError(t('gatherings.couldNotLoadChapter', 'Could not load chapter'));
        } else {
          setChapterVerses(data.verses);
        }
      })
      .catch(() => { if (!cancelled) setVerseError(t('gatherings.couldNotLoadChapter', 'Could not load chapter')); })
      .finally(() => { if (!cancelled) setIsLoadingVerses(false); });
    return () => { cancelled = true; };
  }, [step, selectedBook, selectedChapter, t]);

  // Scroll target verse into view once verses are loaded
  useEffect(() => {
    if (!targetVerse || chapterVerses.length === 0) return;
    const timer = setTimeout(() => {
      targetVerseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
    return () => clearTimeout(timer);
  }, [targetVerse, chapterVerses]);

  function doKeywordSearch(query: string) {
    setStep('keyword-results');
    setIsSearchingKeyword(true);
    setKeywordError('');
    setKeywordResults([]);
    fetch(`/api/bible/search?q=${encodeURIComponent(query)}&language=${lang}`)
      .then(r => r.json())
      .then(parseKeywordResults)
      .then(verses => {
        setKeywordResults(verses);
        if (verses.length === 0) setKeywordError(t('gatherings.noSearchResults', 'No results found'));
      })
      .catch(() => setKeywordError(t('gatherings.searchError', 'Search failed — try again')))
      .finally(() => setIsSearchingKeyword(false));
  }

  // Instant-save on verse tap (primary action, no sheet)
  async function handleInstantSave(verse: SearchVerse) {
    const key = verse.reference;
    if (savedKeys.has(key) || savingKey === key) return;
    setSavingKey(key);
    try {
      const res = await apiRequest('POST', `/api/sunday-room/sessions/${sessionId}/verses`, {
        reference: verse.reference,
        book: verse.bookName,
        chapter: verse.chapter,
        verseStart: verse.verseStart,
        verseEnd: null,
        text: verse.text,
        note: null,
      });
      const saved: SavedGatheringVerse = await res.json();
      setSavedKeys(prev => new Set(prev).add(key));
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onAdded(saved);
    } catch {
      toast({ title: t('gatherings.couldNotSave', 'Could not save verse'), variant: 'destructive' });
    } finally {
      setSavingKey(null);
    }
  }

  // Save with note (from action sheet)
  async function handleAddToGathering(verse: SearchVerse, note?: string) {
    const key = verse.reference;
    if (savedKeys.has(key) || savingKey === key) return;
    setSavingKey(key);
    try {
      const res = await apiRequest('POST', `/api/sunday-room/sessions/${sessionId}/verses`, {
        reference: verse.reference,
        book: verse.bookName,
        chapter: verse.chapter,
        verseStart: verse.verseStart,
        verseEnd: null,
        text: verse.text,
        note: note?.trim() || null,
      });
      const saved: SavedGatheringVerse = await res.json();
      setSavedKeys(prev => new Set(prev).add(key));
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      onAdded(saved);
      setSelectedVerse(null);
    } catch {
      toast({ title: t('gatherings.couldNotSave', 'Could not save verse'), variant: 'destructive' });
    } finally {
      setSavingKey(null);
    }
  }

  function handleJumpRef(book: BookCurriculum, chapter: number, verse: number | null) {
    setSelectedBook(book);
    setSelectedChapter(chapter);
    setTargetVerse(verse);
    setStep('verse-list');
  }

  function handleSelectBook(book: BookCurriculum) {
    setSelectedBook(book);
    setStep('chapter-grid');
  }

  function handleSelectChapter(chapter: number, verse?: number) {
    setSelectedChapter(chapter);
    setTargetVerse(verse ?? null);
    setStep('verse-list');
  }

  function handleBack() {
    if (step === 'verse-list') { setStep('chapter-grid'); setChapterVerses([]); }
    else if (step === 'chapter-grid') { setStep('book-grid'); setSelectedBook(null); }
    else if (step === 'keyword-results') { setStep('book-grid'); setKeywordResults([]); }
    else onClose();
  }

  function openActionSheet(verse: SearchVerse) {
    setSelectedVerse(verse);
    setNoteForSelected('');
    setShowNoteInSheet(false);
  }

  function chapterVerseToSearchVerse(v: { verse: number; text: string }): SearchVerse {
    return {
      reference: `${selectedBook!.name} ${selectedChapter}:${v.verse}`,
      text: v.text,
      bookName: selectedBook!.name,
      chapter: selectedChapter!,
      verseStart: v.verse,
    };
  }

  // Render step title
  const stepTitle = step === 'chapter-grid' && selectedBook
    ? t(`bibleBooks.${selectedBook.name}`, selectedBook.name)
    : step === 'verse-list' && selectedBook && selectedChapter
      ? `${t(`bibleBooks.${selectedBook.name}`, selectedBook.name)} ${selectedChapter}`
      : step === 'keyword-results'
        ? t('gatherings.keywordResults', 'Search Results')
        : null;

  const srInputStyle: CSSProperties = {
    background: 'rgba(255,255,255,0.04)',
    border: parsedJump ? '1px solid rgba(212,175,55,0.40)' : '1px solid rgba(255,255,255,0.10)',
    borderRadius: 14,
    color: 'rgba(255,255,255,0.82)',
    padding: '10px 36px 10px 36px',
    fontSize: 15,
    outline: 'none',
    width: '100%',
    caretColor: 'rgba(212,175,55,0.80)',
  };

  return (
    <div className="fixed inset-0 flex flex-col" style={{ zIndex: 90, background: '#080c18' }}>
      {/* Header */}
      <div
        className="flex-shrink-0 flex items-center gap-3 px-4 pb-3"
        style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 16px)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}
      >
        <button
          onClick={handleBack}
          className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 transition-all active:scale-90"
          style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.55)' }}
          data-testid="button-close-search-overlay"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        {/* Book-grid: inline search input in header */}
        {step === 'book-grid' && (
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: parsedJump ? 'rgba(212,175,55,0.60)' : 'rgba(255,255,255,0.22)' }}
            />
            <input
              ref={inputRef}
              value={filter}
              onChange={e => setFilter(e.target.value)}
              onKeyDown={e => {
                if (e.key !== 'Enter') return;
                if (parsedJump) {
                  handleJumpRef(parsedJump.book, parsedJump.chapter, parsedJump.verse ?? null);
                } else if (books.length === 0 && filter.trim()) {
                  doKeywordSearch(filter.trim());
                } else if (books.length === 1) {
                  handleSelectBook(books[0]);
                }
              }}
              placeholder={t('gatherings.searchBookOrVerse', 'Book, reference, or topic…')}
              style={srInputStyle}
              autoComplete="off"
              spellCheck={false}
              data-testid="input-scripture-search"
            />
            {filter && (
              <button
                onMouseDown={e => { e.preventDefault(); setFilter(''); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100"
                data-testid="button-clear-search"
              >
                <X className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.60)' }} />
              </button>
            )}
          </div>
        )}

        {/* Other steps: show title */}
        {step !== 'book-grid' && stepTitle && (
          <p className="flex-1 font-bold text-[16px]" style={{ color: 'rgba(255,255,255,0.88)' }}>
            {stepTitle}
          </p>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
        <div className="max-w-xl mx-auto px-4 py-4">

          {/* ── BOOK GRID ── */}
          {step === 'book-grid' && (
            <div>
              {/* Direct-jump pill */}
              {parsedJump && (
                <button
                  onClick={() => handleJumpRef(parsedJump.book, parsedJump.chapter, parsedJump.verse ?? null)}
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

              {/* Keyword search fallback when no books match */}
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

              {/* OT / NT toggle (only when not filtering) */}
              {!filter.trim() && (
                <div className="flex gap-2 mb-3">
                  {(['Old Testament', 'New Testament'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setTestament(tab)}
                      className="flex-1 py-1.5 rounded-xl text-[11px] font-bold tracking-widest uppercase transition-all"
                      style={{
                        background: testament === tab ? 'rgba(212,175,55,0.14)' : 'rgba(255,255,255,0.03)',
                        color: testament === tab ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.35)',
                        border: testament === tab ? '1px solid rgba(212,175,55,0.25)' : '1px solid rgba(255,255,255,0.07)',
                      }}
                      data-testid={`button-testament-${tab === 'Old Testament' ? 'ot' : 'nt'}`}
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
                      <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.28)' }}>{book.totalChapters} ch</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Empty state when no filter */}
              {!filter.trim() && books.length === 0 && (
                <div className="text-center py-16">
                  <Search className="w-10 h-10 mx-auto mb-4" style={{ color: 'rgba(255,255,255,0.08)' }} />
                  <p className="text-[14px]" style={{ color: 'rgba(255,255,255,0.28)' }}>
                    {t('gatherings.searchBookOrVerseHint', 'Type a book name, reference (John 3:16), or keyword')}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── CHAPTER GRID ── */}
          {step === 'chapter-grid' && selectedBook && (
            <div>
              <div className="flex items-end justify-between mb-3">
                <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.30)' }}>
                  {selectedBook.totalChapters} {t('bible.chapters', 'chapters')}
                </p>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: selectedBook.totalChapters }, (_, i) => i + 1).map(ch => (
                  <button
                    key={ch}
                    onClick={() => handleSelectChapter(ch)}
                    className="py-3.5 rounded-xl text-[13px] font-semibold transition-all active:scale-95"
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      color: 'rgba(255,255,255,0.75)',
                    }}
                    data-testid={`button-chapter-${ch}`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── VERSE LIST ── */}
          {step === 'verse-list' && (
            <div className="space-y-2 pb-10">
              {isLoadingVerses && (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                </div>
              )}
              {!isLoadingVerses && verseError && (
                <p className="text-center text-[13px] py-8" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>
                  {verseError}
                </p>
              )}
              {chapterVerses.map(v => {
                const sv = chapterVerseToSearchVerse(v);
                const key = sv.reference;
                const isSaved = savedKeys.has(key);
                const isSaving = savingKey === key;
                const isTarget = v.verse === targetVerse;
                return (
                  <div
                    key={key}
                    ref={isTarget ? targetVerseRef : null}
                    className="flex items-stretch gap-2"
                  >
                    {/* Primary tap: instant save */}
                    <button
                      onClick={() => handleInstantSave(sv)}
                      disabled={isSaving}
                      className="flex-1 text-left rounded-2xl p-4 transition-all active:scale-[0.99]"
                      style={{
                        background: isSaved ? 'rgba(212,175,55,0.06)' : isTarget ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)',
                        border: isSaved ? '1px solid rgba(212,175,55,0.22)' : isTarget ? '1px solid rgba(212,175,55,0.15)' : '1px solid rgba(255,255,255,0.07)',
                      }}
                      data-testid={`button-verse-${key.replace(/[\s:]+/g, '-')}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.15em] uppercase mb-1.5" style={{ color: 'rgba(212,175,55,0.65)' }}>
                            {key}
                          </p>
                          <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.75)', fontFamily: 'Georgia, serif' }}>
                            {v.text}
                          </p>
                        </div>
                        <div className="flex-shrink-0 mt-0.5">
                          {isSaving
                            ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                            : isSaved
                              ? <Check className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.75)' }} />
                              : null
                          }
                        </div>
                      </div>
                    </button>
                    {/* Secondary: open action sheet for note/share/inner room */}
                    <button
                      onClick={() => openActionSheet(sv)}
                      className="w-8 flex-shrink-0 flex items-center justify-center rounded-xl transition-all active:scale-90"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                      data-testid={`button-verse-more-${key.replace(/[\s:]+/g, '-')}`}
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.30)' }} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── KEYWORD RESULTS ── */}
          {step === 'keyword-results' && (
            <div className="space-y-2 pb-10">
              {isSearchingKeyword && (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                </div>
              )}
              {!isSearchingKeyword && keywordError && (
                <p className="text-center text-[13px] py-8" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic' }}>
                  {keywordError}
                </p>
              )}
              {keywordResults.map(verse => {
                const isSaved = savedKeys.has(verse.reference);
                const isSaving = savingKey === verse.reference;
                const testKey = verse.reference.replace(/[\s:]+/g, '-');
                return (
                  <div key={verse.reference} className="flex items-stretch gap-2">
                    <button
                      onClick={() => handleInstantSave(verse)}
                      disabled={isSaving}
                      className="flex-1 text-left rounded-2xl p-4 transition-all active:scale-[0.99]"
                      style={{
                        background: isSaved ? 'rgba(212,175,55,0.04)' : 'rgba(255,255,255,0.02)',
                        border: isSaved ? '1px solid rgba(212,175,55,0.18)' : '1px solid rgba(255,255,255,0.07)',
                      }}
                      data-testid={`search-result-${testKey}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.15em] uppercase mb-1.5" style={{ color: 'rgba(212,175,55,0.65)' }}>
                            {verse.reference}
                          </p>
                          <p className="text-[14px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.75)', fontFamily: 'Georgia, serif' }}>
                            {verse.text}
                          </p>
                        </div>
                        <div className="flex-shrink-0 mt-0.5">
                          {isSaving
                            ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(212,175,55,0.50)' }} />
                            : isSaved
                              ? <Check className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.70)' }} />
                              : null
                          }
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => openActionSheet(verse)}
                      className="w-8 flex-shrink-0 flex items-center justify-center rounded-xl transition-all active:scale-90"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                      data-testid={`button-more-${testKey}`}
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.30)' }} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </div>

      {/* Secondary action sheet */}
      {selectedVerse && (
        <div className="fixed inset-0" style={{ zIndex: 100 }}>
          <div
            className="absolute inset-0"
            style={{ background: 'rgba(0,0,0,0.65)' }}
            onClick={() => setSelectedVerse(null)}
          />
          <div
            className="absolute bottom-0 left-0 right-0 rounded-t-3xl px-5 pt-5"
            style={{
              paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 24px)',
              background: '#0e1526',
              borderTop: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <div className="mb-4">
              <p className="text-[10px] font-bold tracking-[0.15em] uppercase mb-1" style={{ color: 'rgba(212,175,55,0.65)' }}>
                {selectedVerse.reference}
              </p>
              <p className="text-[13px] leading-relaxed line-clamp-3" style={{ color: 'rgba(255,255,255,0.60)', fontFamily: 'Georgia, serif' }}>
                {selectedVerse.text}
              </p>
            </div>

            {showNoteInSheet && (
              <textarea
                value={noteForSelected}
                onChange={e => setNoteForSelected(e.target.value)}
                placeholder={t('gatherings.notePlaceholder', 'Add a personal note about this verse…')}
                rows={2}
                autoFocus
                className="w-full resize-none rounded-xl p-3 text-[13px] leading-relaxed outline-none mb-3"
                style={{ ...inputStyle, minHeight: 60 }}
                data-testid="textarea-sheet-note"
              />
            )}

            <button
              onClick={() => handleAddToGathering(selectedVerse, noteForSelected)}
              disabled={savingKey === selectedVerse.reference || savedKeys.has(selectedVerse.reference)}
              className="w-full py-3.5 rounded-2xl font-semibold text-[15px] transition-all active:scale-[0.98] disabled:opacity-60 mb-2"
              style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
              data-testid="button-sheet-add-to-gathering"
            >
              {savingKey === selectedVerse.reference
                ? <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                : savedKeys.has(selectedVerse.reference)
                  ? <><Check className="w-4 h-4 inline mr-2" />{t('gatherings.savedToGathering', 'Added to Gathering')}</>
                  : <><Bookmark className="w-4 h-4 inline mr-2" />{t('gatherings.addToGathering', 'Add to this Gathering')}</>
              }
            </button>

            <div className="flex gap-2">
              <button
                onClick={() => setShowNoteInSheet(v => !v)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={showNoteInSheet
                  ? { background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.75)', border: '1px solid rgba(212,175,55,0.15)' }
                  : { background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.08)' }
                }
                data-testid="button-sheet-add-note"
              >
                <Pencil className="w-3.5 h-3.5" />
                {t('gatherings.addNote', 'Add Note')}
              </button>
              <button
                onClick={() => { setShareVerse(selectedVerse); setSelectedVerse(null); }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.08)' }}
                data-testid="button-sheet-share"
              >
                <Share2 className="w-3.5 h-3.5" />
                {t('gatherings.share', 'Share')}
              </button>
              <button
                onClick={() => { setInnerRoomVerse(selectedVerse); setSelectedVerse(null); }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.08)' }}
                data-testid="button-sheet-inner-room"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {t('gatherings.innerRoom', 'Inner Room')}
              </button>
            </div>
          </div>
        </div>
      )}

      {innerRoomVerse && (
        <SaveVerseSheet
          open={!!innerRoomVerse}
          onClose={() => setInnerRoomVerse(null)}
          verseText={innerRoomVerse.text}
          bookName={innerRoomVerse.bookName}
          chapter={innerRoomVerse.chapter}
          verseReference={innerRoomVerse.reference}
        />
      )}
      <ShareCard
        open={!!shareVerse}
        onOpenChange={(open) => { if (!open) setShareVerse(null); }}
        cardType="verse"
        verseText={shareVerse?.text ?? ''}
        verseReference={shareVerse?.reference ?? ''}
        bookName={shareVerse?.bookName ?? ''}
      />
    </div>
  );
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
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [localTitle, setLocalTitle] = useState(messageTitle);
  const [localCategory, setLocalCategory] = useState(category);
  const [localChurch, setLocalChurch] = useState(churchName);
  const [localPastor, setLocalPastor] = useState(pastorName);
  const [localTheme, setLocalTheme] = useState(theme);
  const [localLocation, setLocalLocation] = useState(location);
  const [localTags, setLocalTags] = useState(tags);
  const [localNotes, setLocalNotes] = useState(notes);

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
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: 95 }}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-t-3xl p-5 pb-10 overflow-y-auto"
        style={{ background: '#0d1424', border: '1px solid rgba(255,255,255,0.08)', maxHeight: '88vh' }}
        data-testid="panel-gathering-details"
      >
        <div className="flex items-center justify-between mb-5">
          <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.55)' }}>
            {t('gatherings.detailsPanel', 'Session Details')}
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

        <div className="space-y-4">
          {/* Title */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldTitle', 'Title')}</label>
            <input
              value={localTitle}
              onChange={e => setLocalTitle(e.target.value)}
              onBlur={() => saveField('messageTitle', localTitle)}
              placeholder={t('gatherings.sessionTitlePlaceholder', 'Session title (optional)…')}
              style={inputStyle}
              data-testid="input-details-title"
            />
          </div>

          {/* Category */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldCategory', 'Category')}</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(cat => {
                const isSelected = localCategory === cat;
                const c = getCategoryColor(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setLocalCategory(cat);
                      onCategoryChange(cat);
                      saveField('category', cat);
                    }}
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
                    data-testid={`button-details-category-${cat.toLowerCase().replace(/\s/g, '-')}`}
                  >
                    {categoryLabel(cat, t)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Church Name */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldGroupName', 'Church / Group Name')}</label>
            <input
              value={localChurch}
              onChange={e => setLocalChurch(e.target.value)}
              onBlur={() => saveField('churchName', localChurch)}
              placeholder={t('gatherings.fieldGroupNamePlaceholder', 'Optional')}
              style={inputStyle}
              data-testid="input-details-church-name"
            />
          </div>

          {/* Pastor Name */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldPastor', 'Pastor / Speaker')}</label>
            <input
              value={localPastor}
              onChange={e => setLocalPastor(e.target.value)}
              onBlur={() => saveField('pastorName', localPastor)}
              placeholder={t('gatherings.fieldPastorPlaceholder', 'Optional')}
              style={inputStyle}
              data-testid="input-details-pastor-name"
            />
          </div>

          {/* Theme */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldKeyVerse', 'Key Verse / Theme')}</label>
            <input
              value={localTheme}
              onChange={e => setLocalTheme(e.target.value)}
              onBlur={() => saveField('theme', localTheme)}
              placeholder={t('gatherings.fieldKeyVersePlaceholder', 'e.g. John 3:16, grace, hope')}
              style={inputStyle}
              data-testid="input-details-theme"
            />
          </div>

          {/* Location */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldLocation', 'Location')}</label>
            <input
              value={localLocation}
              onChange={e => setLocalLocation(e.target.value)}
              onBlur={() => saveField('location', localLocation)}
              placeholder={t('gatherings.fieldLocationPlaceholder', 'e.g. Main Sanctuary, Room 204')}
              style={inputStyle}
              data-testid="input-details-location"
            />
          </div>

          {/* Tags */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldTags', 'Tags')}</label>
            <input
              value={localTags}
              onChange={e => setLocalTags(e.target.value)}
              onBlur={() => saveField('tags', localTags)}
              placeholder={t('gatherings.fieldTagsPlaceholder', 'e.g. faith, healing, sermon-notes')}
              style={inputStyle}
              data-testid="input-details-tags"
            />
          </div>

          {/* Notes */}
          <div>
            <label style={labelStyle}>{t('gatherings.fieldNotes', 'Notes')}</label>
            <textarea
              value={localNotes}
              onChange={e => setLocalNotes(e.target.value)}
              onBlur={() => saveField('notes', localNotes)}
              placeholder={t('gatherings.fieldNotesPlaceholder', 'What spoke to your heart? What did God show you?')}
              rows={5}
              className="w-full resize-none"
              style={{ ...inputStyle, borderRadius: 14, padding: '12px 14px', lineHeight: 1.6 }}
              data-testid="textarea-details-notes"
            />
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

  // Session metadata state
  const [category, setCategory] = useState(initialCategory || 'Church');
  const [detailTitle, setDetailTitle] = useState(initialTitle);
  const [detailChurchName, setDetailChurchName] = useState(initialChurchName);
  const [detailPastorName, setDetailPastorName] = useState(initialPastorName);
  const [detailTheme, setDetailTheme] = useState(initialTheme);
  const [detailLocation, setDetailLocation] = useState(initialLocation);
  const [detailTags, setDetailTags] = useState(initialTags);
  const [detailNotes, setDetailNotes] = useState(initialNotes);
  const [showDetails, setShowDetails] = useState(false);

  // Saved verses state
  const [expandedVerseId, setExpandedVerseId] = useState<number | null>(null);
  const [innerRoomVerse, setInnerRoomVerse] = useState<SavedGatheringVerse | null>(null);
  const [shareVerse, setShareVerse] = useState<SavedGatheringVerse | null>(null);
  const versesEndRef = useRef<HTMLDivElement | null>(null);

  // ── Inline scripture search state ──────────────────────────────────────────
  const [step, setStep] = useState<GatheringSearchStep>('book-grid');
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
  const [selectedVerse, setSelectedVerse] = useState<SearchVerse | null>(null);
  const [noteForSelected, setNoteForSelected] = useState('');
  const [showNoteInSheet, setShowNoteInSheet] = useState(false);
  const [innerRoomSearchVerse, setInnerRoomSearchVerse] = useState<SearchVerse | null>(null);
  const [shareSearchVerse, setShareSearchVerse] = useState<SearchVerse | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const targetVerseRef = useRef<HTMLDivElement | null>(null);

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
    fetch(`/api/sunday-room/lookup?ref=${encodeURIComponent(`${selectedBook.name} ${selectedChapter}`)}`)
      .then(r => r.json())
      .then((data: { book?: string; chapter?: number; verses?: { verse: number; text: string }[]; error?: string }) => {
        if (cancelled) return;
        if (data.error || !data.verses) setVerseError(t('gatherings.couldNotLoadChapter', 'Could not load chapter'));
        else setChapterVerses(data.verses);
      })
      .catch(() => { if (!cancelled) setVerseError(t('gatherings.couldNotLoadChapter', 'Could not load chapter')); })
      .finally(() => { if (!cancelled) setIsLoadingVerses(false); });
    return () => { cancelled = true; };
  }, [step, selectedBook, selectedChapter, t]);

  // Scroll target verse into view once verses are loaded
  useEffect(() => {
    if (!targetVerse || chapterVerses.length === 0) return;
    const timer = setTimeout(() => targetVerseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 180);
    return () => clearTimeout(timer);
  }, [targetVerse, chapterVerses]);

  function doKeywordSearch(query: string) {
    setStep('keyword-results');
    setIsSearchingKeyword(true);
    setKeywordError('');
    setKeywordResults([]);
    fetch(`/api/bible/search?q=${encodeURIComponent(query)}&language=${lang}`)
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
    } catch {
      toast({ title: t('gatherings.couldNotSave', 'Could not save verse'), variant: 'destructive' });
    } finally {
      setSavingKey(null);
    }
  }

  async function handleAddToGathering(verse: SearchVerse, note?: string) {
    const key = verse.reference;
    if (savedKeys.has(key) || savingKey === key) return;
    setSavingKey(key);
    try {
      const res = await apiRequest('POST', `/api/sunday-room/sessions/${sessionId}/verses`, {
        reference: verse.reference, book: verse.bookName, chapter: verse.chapter,
        verseStart: verse.verseStart, verseEnd: null, text: verse.text, note: note?.trim() || null,
      });
      const saved: SavedGatheringVerse = await res.json();
      setSavedKeys(prev => new Set(prev).add(key));
      queryClient.invalidateQueries({ queryKey: ['/api/sunday-room/sessions'] });
      handleVerseAdded(saved);
      setSelectedVerse(null);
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
    setSelectedBook(book); setStep('chapter-grid');
  }

  function handleSelectChapter(chapter: number, verse?: number) {
    setSelectedChapter(chapter); setTargetVerse(verse ?? null); setStep('verse-list');
  }

  function handleSearchBack() {
    if (step === 'verse-list') { setStep('chapter-grid'); setChapterVerses([]); }
    else if (step === 'chapter-grid') { setStep('book-grid'); setSelectedBook(null); }
    else if (step === 'keyword-results') { setStep('book-grid'); setKeywordResults([]); }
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
    setTimeout(() => versesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 150);
  }

  const color = getCategoryColor(category);
  const today = new Date().toLocaleDateString(LOCALE_MAP[lang] || 'en-US', { month: 'short', day: 'numeric', year: 'numeric' });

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

  return (
    <div className="fixed inset-0 flex flex-col" style={{ zIndex: 80, background: '#080c18' }}>

      {/* Fixed top bar: back | category label | date + Details */}
      <div
        className="flex-shrink-0 flex items-center gap-3 px-4"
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
          <ArrowLeft className="w-4 h-4" />
        </button>

        {/* Center: category label */}
        <div className="flex-1 flex flex-col items-center min-w-0">
          <p className="text-[11px] font-bold tracking-[0.22em] uppercase leading-tight" style={{ color: 'rgba(212,175,55,0.70)' }}>
            {categoryLabel(category, t)}
          </p>
          <p className="text-[10px] font-bold tracking-[0.10em] uppercase" style={{ color: 'rgba(255,255,255,0.28)' }}>
            {today}
          </p>
        </div>

        {/* Right: Details button */}
        <button
          onClick={() => setShowDetails(true)}
          className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all active:scale-95"
          style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.09)' }}
          data-testid="button-session-details"
        >
          <Pencil className="w-3 h-3" />
          {t('gatherings.details', 'Details')}
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
        <div className="max-w-xl mx-auto px-5 pt-6 pb-16">

          {/* Title (shown when set) */}
          {detailTitle ? (
            <p className="text-center text-[17px] font-medium mb-6" style={{ color: 'rgba(255,255,255,0.75)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
              {detailTitle}
            </p>
          ) : null}

          {/* Follow Along card */}
          <div
            className="rounded-2xl overflow-hidden mb-8"
            style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.015)' }}
          >
            {/* Card header */}
            <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <p className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(255,255,255,0.28)' }}>
                {t('gatherings.followAlong', 'Follow Along')}
              </p>
            </div>

            <div className="p-4">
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

              {/* Step: book-grid */}
              {step === 'book-grid' && (
                <div>
                  {/* Direct-jump pill */}
                  {parsedJump && (
                    <button
                      onClick={() => handleJumpRef(parsedJump.book, parsedJump.chapter, parsedJump.verse ?? null)}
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
                  {!filter.trim() && (
                    <div className="flex gap-2 mb-3">
                      {(['Old Testament', 'New Testament'] as const).map(tab => (
                        <button
                          key={tab}
                          onClick={() => setTestament(tab)}
                          className="flex-1 py-1.5 rounded-xl text-[11px] font-bold tracking-widest uppercase transition-all"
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

                  {/* Book grid */}
                  {!parsedJump && (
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
                          <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.28)' }}>{book.totalChapters} ch</span>
                        </button>
                      ))}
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
                        onClick={() => handleSelectChapter(ch)}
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
                      <div key={key} ref={isTarget ? targetVerseRef : null} className="flex items-stretch gap-2">
                        <button
                          onClick={() => handleInstantSave(sv)}
                          disabled={isSaving}
                          className="flex-1 text-left rounded-2xl p-4 transition-all active:scale-[0.99]"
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
                        <button
                          onClick={() => { setSelectedVerse(sv); setNoteForSelected(''); setShowNoteInSheet(false); }}
                          className="w-8 flex-shrink-0 flex items-center justify-center rounded-xl transition-all active:scale-90"
                          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                          data-testid={`button-verse-more-${key.replace(/[\s:]+/g, '-')}`}
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.30)' }} />
                        </button>
                      </div>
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
                      <div key={verse.reference} className="flex items-stretch gap-2">
                        <button
                          onClick={() => handleInstantSave(verse)}
                          disabled={isSaving}
                          className="flex-1 text-left rounded-2xl p-4 transition-all active:scale-[0.99]"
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
                        <button
                          onClick={() => { setSelectedVerse(verse); setNoteForSelected(''); setShowNoteInSheet(false); }}
                          className="w-8 flex-shrink-0 flex items-center justify-center rounded-xl transition-all active:scale-90"
                          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                          data-testid={`button-more-${testKey}`}
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.30)' }} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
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

      {/* Secondary action sheet for search results */}
      {selectedVerse && (
        <div className="fixed inset-0" style={{ zIndex: 100 }}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.65)' }} onClick={() => setSelectedVerse(null)} />
          <div
            className="absolute bottom-0 left-0 right-0 rounded-t-3xl px-5 pt-5"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 24px)', background: '#0e1526', borderTop: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="mb-4">
              <p className="text-[10px] font-bold tracking-[0.15em] uppercase mb-1" style={{ color: 'rgba(212,175,55,0.65)' }}>{selectedVerse.reference}</p>
              <p className="text-[13px] leading-relaxed line-clamp-3" style={{ color: 'rgba(255,255,255,0.60)', fontFamily: 'Georgia, serif' }}>{selectedVerse.text}</p>
            </div>
            {showNoteInSheet && (
              <textarea
                value={noteForSelected}
                onChange={e => setNoteForSelected(e.target.value)}
                placeholder={t('gatherings.notePlaceholder', 'Add a personal note about this verse…')}
                rows={2}
                autoFocus
                className="w-full resize-none rounded-xl p-3 text-[13px] leading-relaxed outline-none mb-3"
                style={{ ...inputStyle, minHeight: 60 }}
                data-testid="textarea-sheet-note"
              />
            )}
            <button
              onClick={() => handleAddToGathering(selectedVerse, noteForSelected)}
              disabled={savingKey === selectedVerse.reference || savedKeys.has(selectedVerse.reference)}
              className="w-full py-3.5 rounded-2xl font-semibold text-[15px] transition-all active:scale-[0.98] disabled:opacity-60 mb-2"
              style={{ background: 'rgba(212,175,55,0.15)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.25)' }}
              data-testid="button-sheet-add-to-gathering"
            >
              {savingKey === selectedVerse.reference
                ? <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                : savedKeys.has(selectedVerse.reference)
                  ? <><Check className="w-4 h-4 inline mr-2" />{t('gatherings.savedToGathering', 'Added to Gathering')}</>
                  : <><Bookmark className="w-4 h-4 inline mr-2" />{t('gatherings.addToGathering', 'Add to this Gathering')}</>
              }
            </button>
            <div className="flex gap-2">
              <button
                onClick={() => setShowNoteInSheet(v => !v)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={showNoteInSheet
                  ? { background: 'rgba(212,175,55,0.08)', color: 'rgba(212,175,55,0.75)', border: '1px solid rgba(212,175,55,0.15)' }
                  : { background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.08)' }
                }
                data-testid="button-sheet-add-note"
              >
                <Pencil className="w-3.5 h-3.5" />
                {t('gatherings.addNote', 'Add Note')}
              </button>
              <button
                onClick={() => { setShareSearchVerse(selectedVerse); setSelectedVerse(null); }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.08)' }}
                data-testid="button-sheet-share"
              >
                <Share2 className="w-3.5 h-3.5" />
                {t('gatherings.share', 'Share')}
              </button>
              <button
                onClick={() => { setInnerRoomSearchVerse(selectedVerse); setSelectedVerse(null); }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.08)' }}
                data-testid="button-sheet-inner-room"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {t('gatherings.innerRoom', 'Inner Room')}
              </button>
            </div>
          </div>
        </div>
      )}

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

      {/* Inner Room for search result */}
      {innerRoomSearchVerse && (
        <SaveVerseSheet
          open={!!innerRoomSearchVerse}
          onClose={() => setInnerRoomSearchVerse(null)}
          verseText={innerRoomSearchVerse.text}
          bookName={innerRoomSearchVerse.bookName}
          chapter={innerRoomSearchVerse.chapter}
          verseReference={innerRoomSearchVerse.reference}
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

      {/* Share for search result */}
      <ShareCard
        open={!!shareSearchVerse}
        onOpenChange={(open) => { if (!open) setShareSearchVerse(null); }}
        cardType="verse"
        verseText={shareSearchVerse?.text ?? ''}
        verseReference={shareSearchVerse?.reference ?? ''}
        bookName={shareSearchVerse?.bookName ?? ''}
      />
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

  const startGatheringMutation = useMutation({
    mutationFn: async () => {
      const churchName = prefs?.defaultChurchName || '';
      const pastorName = prefs?.defaultPastorName || '';
      const category = prefs?.defaultCategory || 'Church';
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
      setGatheringMode({
        sessionId: data.id,
        initialNotes: data.notes || '',
        initialCategory: data.category || prefs?.defaultCategory || 'Church',
        initialTitle: data.messageTitle || '',
        initialChurchName: data.churchName || prefs?.defaultChurchName || '',
        initialPastorName: data.pastorName || prefs?.defaultPastorName || '',
        initialTheme: data.theme || '',
        initialLocation: data.location || '',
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

          {/* Sort + Start Gathering row */}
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
              onClick={() => startGatheringMutation.mutate()}
              disabled={startGatheringMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 rounded-full font-semibold text-[13px] transition-all active:scale-[0.97] disabled:opacity-50"
              style={{ background: 'rgba(212,175,55,0.14)', color: 'rgba(212,175,55,0.90)', border: '1px solid rgba(212,175,55,0.24)' }}
              data-testid="button-start-gathering"
            >
              {startGatheringMutation.isPending
                ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('gatherings.starting', 'Starting…')}</>
                : <><Plus className="w-4 h-4" /> {t('gatherings.startGathering', 'Start Gathering')}</>
              }
            </button>
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'rgba(212,175,55,0.45)' }} />
          </div>
        ) : (() => {
          const draftSessions = sessions.filter(s => s.status === 'draft');
          const mostRecentDraft = draftSessions[0] ?? null;
          // Backend already excludes empty drafts; show ALL returned sessions in archive
          const archivedSessions = sessions;

          if (sessions.length === 0) {
            return (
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
                  onClick={() => startGatheringMutation.mutate()}
                  disabled={startGatheringMutation.isPending}
                  className="px-5 py-2.5 rounded-2xl font-semibold text-[13px] transition-all active:scale-[0.97] disabled:opacity-50"
                  style={{ background: 'rgba(212,175,55,0.12)', color: 'rgba(212,175,55,0.85)', border: '1px solid rgba(212,175,55,0.20)' }}
                  data-testid="button-create-first-entry"
                >
                  {startGatheringMutation.isPending
                    ? <><Loader2 className="w-4 h-4 animate-spin inline mr-1" /> {t('gatherings.starting', 'Starting…')}</>
                    : t('gatherings.startGathering', 'Start Gathering')
                  }
                </button>
              </div>
            );
          }

          function openDraft(draft: GatheringSession) {
            setGatheringMode({
              sessionId: draft.id,
              initialNotes: draft.notes || '',
              initialCategory: draft.category || 'Church',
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
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.75)', border: '1px solid rgba(212,175,55,0.18)' }}>
                            {categoryLabel(mostRecentDraft.category, t)}
                          </span>
                          <span className="text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: 'rgba(255,255,255,0.28)' }}>
                            {formatShortDate(mostRecentDraft.date, lang)}
                          </span>
                        </div>
                        <p className="text-white/70 font-semibold text-[14px]">
                          {mostRecentDraft.messageTitle || mostRecentDraft.churchName || (
                            <span style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.30)' }}>{t('gatherings.untitledDraft', 'Untitled draft')}</span>
                          )}
                        </p>
                        {mostRecentDraft.notes && (
                          <p className="text-[12px] mt-1 leading-snug line-clamp-2" style={{ color: 'rgba(255,255,255,0.35)' }}>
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
