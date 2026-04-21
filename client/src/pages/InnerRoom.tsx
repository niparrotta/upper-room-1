import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft, Plus, Check, Loader2, Trash2, BookMarked,
  ChevronDown, Feather, Sparkles, X, MoreVertical, Edit2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Question = {
  id: number;
  userId: string;
  scriptureReference: string;
  bookName: string;
  chapter: number;
  verseText: string | null;
  questionText: string;
  status: string;
  answerText: string | null;
  answerVerseReference: string | null;
  answerVerseText: string | null;
  receivedAt: string | null;
  createdAt: string;
  answeredAt: string | null;
};

type SavedVerse = {
  id: number;
  verseText: string;
  verseReference: string;
  savedAt: string;
  note?: string | null;
  title?: string | null;
};

type VerseCollection = { id: number; name: string; verseCount: number };

type ReceivedItem =
  | { type: 'verse'; data: SavedVerse; date: string }
  | { type: 'question'; data: Question; date: string };

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long', day: 'numeric', year: 'numeric',
    }).format(new Date(iso));
  } catch { return ''; }
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    if (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    ) {
      return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(d);
    }
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
  } catch { return ''; }
}

function todayISODate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function groupByTime<T extends { date: string }>(items: T[]): { label: string; items: T[] }[] {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
  const groups = [
    { label: 'Today', items: [] as T[] },
    { label: 'This Week', items: [] as T[] },
    { label: 'Earlier', items: [] as T[] },
  ];
  for (const item of items) {
    const d = new Date(new Date(item.date).setHours(0, 0, 0, 0));
    if (d >= todayStart) groups[0].items.push(item);
    else if (d >= weekStart) groups[1].items.push(item);
    else groups[2].items.push(item);
  }
  return groups.filter(g => g.items.length > 0);
}

export default function InnerRoom() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const { currentTrack, suppressMiniPlayer } = useGlobalAudio();
  const hasMiniPlayer = !!currentTrack && !suppressMiniPlayer;

  const [activeTab, setActiveTab] = useState<'ask' | 'received'>('ask');

  // Action sheet (plus button)
  const [showActionSheet, setShowActionSheet] = useState(false);

  // Add question flow
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState('');

  // Revelation modal (direct or linked to question)
  const [showRevelationModal, setShowRevelationModal] = useState(false);
  const [revelationLinkedQuestionId, setRevelationLinkedQuestionId] = useState<number | null>(null);
  const [revVerseRef, setRevVerseRef] = useState('');
  const [revVerseText, setRevVerseText] = useState('');
  const [revNote, setRevNote] = useState('');
  const [revDate, setRevDate] = useState(todayISODate());

  // Edit question
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [editQuestionDraft, setEditQuestionDraft] = useState('');

  // Card expansion
  const [expandedQuestionId, setExpandedQuestionId] = useState<number | null>(null);
  const [expandedVerseId, setExpandedVerseId] = useState<number | null>(null);

  // Options menus
  const [optionsOpenId, setOptionsOpenId] = useState<number | null>(null);
  const [verseOptionsOpenId, setVerseOptionsOpenId] = useState<number | null>(null);

  // Delete confirms
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [deleteVerseConfirmId, setDeleteVerseConfirmId] = useState<number | null>(null);

  // Note editing for verse cards
  const [editingNoteVerseId, setEditingNoteVerseId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const { data: scriptureQuestions, isLoading: questionsLoading } = useQuery<Question[]>({
    queryKey: ['/api/scripture-questions'],
    enabled: isAuthenticated,
  });

  const { data: verseCollections } = useQuery<VerseCollection[]>({
    queryKey: ['/api/verse-collections'],
    enabled: isAuthenticated,
  });

  const primaryCollection = (verseCollections || []).find(c => c.verseCount > 0) || null;

  const { data: savedVerses, isLoading: versesLoading } = useQuery<SavedVerse[]>({
    queryKey: ['/api/saved-verses', primaryCollection?.id ?? null],
    enabled: isAuthenticated && primaryCollection !== null,
  });

  // Build received items: union of saved verses + received questions
  const receivedQuestions = (scriptureQuestions || []).filter(q => q.status === 'received');
  const receivedItems: ReceivedItem[] = [
    ...(savedVerses || []).map(v => ({
      type: 'verse' as const,
      data: v,
      date: v.savedAt,
    })),
    ...receivedQuestions.map(q => ({
      type: 'question' as const,
      data: q,
      date: q.receivedAt ?? q.answeredAt ?? q.createdAt,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const askQuestions = scriptureQuestions || [];

  // ── Mutations ────────────────────────────────────────────────────────────

  const createQuestionMutation = useMutation({
    mutationFn: (questionText: string) =>
      apiRequest('POST', '/api/scripture-questions', { questionText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setShowAddQuestion(false);
      setNewQuestionText('');
    },
    onError: () => toast({ title: 'Could not save question', variant: 'destructive' }),
  });

  const updateQuestionMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) =>
      apiRequest('PATCH', `/api/scripture-questions/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setEditingQuestionId(null);
      setEditQuestionDraft('');
      setOptionsOpenId(null);
    },
    onError: () => toast({ title: 'Could not update', variant: 'destructive' }),
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/scripture-questions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setExpandedQuestionId(null);
      setDeleteConfirmId(null);
      setOptionsOpenId(null);
    },
    onError: () => { setDeleteConfirmId(null); toast({ title: 'Could not delete question', variant: 'destructive' }); },
  });

  const saveRevelationMutation = useMutation({
    mutationFn: async ({ linkedQuestionId }: { linkedQuestionId: number | null }) => {
      if (linkedQuestionId !== null) {
        return apiRequest('PATCH', `/api/scripture-questions/${linkedQuestionId}`, {
          answerVerseReference: revVerseRef.trim() || null,
          answerVerseText: revVerseText.trim() || null,
          answerText: revNote.trim() || null,
          status: 'received',
          receivedAt: revDate ? new Date(revDate).toISOString() : new Date().toISOString(),
        });
      } else {
        return apiRequest('POST', '/api/saved-verses/insight', {
          verseReference: revVerseRef.trim(),
          verseText: revVerseText.trim(),
          note: revNote.trim() || null,
          savedAt: revDate ? new Date(revDate).toISOString() : new Date().toISOString(),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses', primaryCollection?.id ?? null] });
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
      closeRevelationModal();
      toast({ title: 'Saved', description: 'What HE showed you has been kept.' });
    },
    onError: () => toast({ title: 'Could not save', variant: 'destructive' }),
  });

  const deleteVerseMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/saved-verses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses', primaryCollection?.id ?? null] });
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
      setDeleteVerseConfirmId(null);
      setVerseOptionsOpenId(null);
    },
  });

  const updateNoteMutation = useMutation({
    mutationFn: ({ id, note }: { id: number; note: string | null }) =>
      apiRequest('PATCH', `/api/saved-verses/${id}/note`, { note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses', primaryCollection?.id ?? null] });
      setEditingNoteVerseId(null);
      setNoteDraft('');
    },
  });

  // ── Helpers ──────────────────────────────────────────────────────────────

  function openRevelationModal(linkedQuestionId: number | null) {
    setRevelationLinkedQuestionId(linkedQuestionId);
    setRevVerseRef('');
    setRevVerseText('');
    setRevNote('');
    setRevDate(todayISODate());
    setShowActionSheet(false);
    setShowRevelationModal(true);
  }

  function closeRevelationModal() {
    setShowRevelationModal(false);
    setRevelationLinkedQuestionId(null);
    setRevVerseRef('');
    setRevVerseText('');
    setRevNote('');
    setRevDate(todayISODate());
  }

  function submitRevelation() {
    if (!revVerseRef.trim() || !revVerseText.trim()) return;
    saveRevelationMutation.mutate({ linkedQuestionId: revelationLinkedQuestionId });
  }

  useEffect(() => {
    if (!isAuthenticated) navigate('/profile');
  }, [isAuthenticated, navigate]);

  return (
    <div
      className="fixed inset-0 overflow-hidden page-fade-in"
      style={{ background: '#060c18', zIndex: 60 }}
      data-testid="page-inner-room"
    >
      <style>{`
        @keyframes roomGlow {
          0%   { opacity: 0.30; transform: scale(1); }
          100% { opacity: 0.70; transform: scale(1.12); }
        }
        @keyframes revealFade {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes pageFadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes sheetIn {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .reveal-in { animation: revealFade 0.35s ease both; }
        .page-fade-in { animation: pageFadeIn 0.40s ease both; }
        .sheet-in { animation: sheetIn 0.28s cubic-bezier(0.34,1.56,0.64,1) both; }
      `}</style>

      {/* Ambient glow layers */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse at 15% 8%, rgba(212,175,55,0.055) 0%, transparent 48%)',
            'radial-gradient(ellipse at 85% 92%, rgba(100,140,255,0.035) 0%, transparent 48%)',
            'radial-gradient(ellipse at 50% 50%, rgba(6,12,24,0.0) 0%, rgba(0,0,0,0.55) 100%)',
          ].join(', '),
          animation: 'roomGlow 18s ease-in-out infinite alternate',
        }}
      />

      {/* Star dots */}
      <div className="pointer-events-none absolute inset-0" style={{
        backgroundImage: [
          'radial-gradient(1px 1px at 12% 18%, rgba(255,255,255,0.12) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 34% 55%, rgba(255,255,255,0.08) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 67% 23%, rgba(255,255,255,0.10) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 83% 71%, rgba(255,255,255,0.07) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 22% 85%, rgba(255,255,255,0.09) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 90% 38%, rgba(255,255,255,0.06) 0%, transparent 100%)',
          'radial-gradient(1px 1px at 47% 90%, rgba(212,175,55,0.08) 0%, transparent 100%)',
          'radial-gradient(1.5px 1.5px at 75% 12%, rgba(212,175,55,0.10) 0%, transparent 100%)',
        ].join(', '),
      }} />

      {/* Scrollable content */}
      <div
        className="absolute inset-0 overflow-y-auto"
        style={{ WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
      >
        <div
          className="max-w-xl mx-auto px-5"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)',
            paddingBottom: hasMiniPlayer
              ? 'calc(env(safe-area-inset-bottom, 0px) + 124px)'
              : 'calc(env(safe-area-inset-bottom, 0px) + 48px)',
          }}
        >

          {/* ── Header ── */}
          <div className="flex items-center justify-between mb-7" style={{ minHeight: 48 }}>
            <button
              onClick={() => navigate('/profile')}
              className="w-10 h-10 flex items-center justify-center rounded-full transition-all active:scale-90"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
              data-testid="button-inner-room-back"
            >
              <ArrowLeft className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.45)' }} />
            </button>

            <p
              className="text-[11px] font-bold tracking-[0.28em] uppercase"
              style={{ color: 'rgba(212,175,55,0.55)' }}
            >
              INNER ROOM
            </p>

            <button
              onClick={() => setShowActionSheet(true)}
              className="w-10 h-10 flex items-center justify-center rounded-full transition-all active:scale-90"
              style={{ background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.18)' }}
              data-testid="button-inner-room-add"
              aria-label="Add"
            >
              <Plus className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.65)' }} />
            </button>
          </div>

          {/* ── Segmented tabs ── */}
          <div
            className="flex rounded-2xl p-1 mx-auto mb-0"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.07)',
              maxWidth: 300,
            }}
          >
            {(['ask', 'received'] as const).map(tab => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className="flex-1 py-2 rounded-xl transition-all duration-200 flex flex-col items-center"
                  style={{
                    background: isActive ? 'rgba(212,175,55,0.12)' : 'transparent',
                    boxShadow: isActive ? '0 0 12px rgba(212,175,55,0.12)' : 'none',
                    border: isActive ? '1px solid rgba(212,175,55,0.22)' : '1px solid transparent',
                  }}
                  data-testid={`tab-inner-room-${tab}`}
                >
                  <span
                    className="text-[12px] font-semibold tracking-[0.14em] uppercase leading-none"
                    style={{ color: isActive ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.28)' }}
                  >
                    {tab === 'ask' ? 'ASK' : 'RECEIVED'}
                  </span>
                  <span
                    className="text-[8.5px] mt-0.5 leading-none font-medium tracking-[0.04em]"
                    style={{ color: isActive ? 'rgba(212,175,55,0.45)' : 'rgba(255,255,255,0.15)' }}
                  >
                    {tab === 'ask' ? "What I'm bringing before God" : "What HE has shown me"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Helper line */}
          <p
            className="text-center mb-6 mt-2.5"
            style={{
              fontSize: '11px',
              letterSpacing: '0.10em',
              color: 'rgba(255,255,255,0.28)',
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
            }}
          >
            {activeTab === 'ask' ? 'Ask. Seek. Return.' : 'A record of what HE has shown you.'}
          </p>

          {/* ── Add question inline panel ── */}
          {showAddQuestion && activeTab === 'ask' && (
            <div
              className="mb-8 rounded-3xl p-6 reveal-in"
              style={{
                background: 'rgba(212,175,55,0.04)',
                border: '1px solid rgba(212,175,55,0.14)',
              }}
              data-testid="panel-add-question"
            >
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-semibold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
                  Bring something before God
                </p>
                <button
                  onClick={() => { setShowAddQuestion(false); setNewQuestionText(''); }}
                  className="w-6 h-6 flex items-center justify-center rounded-full"
                  style={{ color: 'rgba(255,255,255,0.25)' }}
                  data-testid="button-cancel-add-question"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                value={newQuestionText}
                onChange={e => setNewQuestionText(e.target.value)}
                placeholder="Write your question…"
                rows={4}
                className="w-full rounded-2xl px-4 py-3.5 text-[14.5px] resize-none outline-none"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  lineHeight: 1.75,
                  color: 'rgba(255,255,255,0.72)',
                  caretColor: 'rgba(212,175,55,0.80)',
                }}
                autoFocus
                data-testid="textarea-new-question"
              />
              <div className="flex items-center gap-3 mt-4">
                <button
                  onClick={() => {
                    if (newQuestionText.trim()) createQuestionMutation.mutate(newQuestionText.trim());
                  }}
                  disabled={!newQuestionText.trim() || createQuestionMutation.isPending}
                  className="flex items-center gap-2 text-[12px] font-semibold px-6 py-2.5 rounded-full transition-all disabled:opacity-30 active:scale-95"
                  style={{ background: 'rgba(212,175,55,0.14)', color: 'rgba(212,175,55,0.85)', border: '1px solid rgba(212,175,55,0.22)' }}
                  data-testid="button-submit-new-question"
                >
                  {createQuestionMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Feather className="w-3 h-3" />}
                  Place it before HIM
                </button>
              </div>
            </div>
          )}

          {/* ── ASK tab ── */}
          {activeTab === 'ask' && (
            <div data-testid="tab-content-ask">
              {questionsLoading ? (
                <div className="space-y-5">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="h-24 rounded-3xl animate-pulse" style={{ background: 'rgba(255,255,255,0.03)' }} />
                  ))}
                </div>
              ) : askQuestions.length === 0 ? (
                <AskEmptyState onAsk={() => { setShowAddQuestion(true); }} />
              ) : (
                <div className="space-y-4">
                  {askQuestions.map(q => (
                    <QuestionCard
                      key={q.id}
                      q={q}
                      isExpanded={expandedQuestionId === q.id}
                      isEditingQuestion={editingQuestionId === q.id}
                      editQuestionDraft={editQuestionDraft}
                      onToggle={() => setExpandedQuestionId(expandedQuestionId === q.id ? null : q.id)}
                      onRequestDeleteQuestion={() => { setDeleteConfirmId(q.id); setOptionsOpenId(null); }}
                      onMarkReceived={() => { setOptionsOpenId(null); openRevelationModal(q.id); }}
                      onStartEditQuestion={() => { setEditingQuestionId(q.id); setEditQuestionDraft(q.questionText); setOptionsOpenId(null); }}
                      onCancelEditQuestion={() => { setEditingQuestionId(null); setEditQuestionDraft(''); }}
                      onSaveEditQuestion={() => {
                        if (editQuestionDraft.trim()) {
                          updateQuestionMutation.mutate({ id: q.id, data: { questionText: editQuestionDraft.trim() } });
                        }
                      }}
                      onEditQuestionChange={setEditQuestionDraft}
                      onAddRevealation={() => openRevelationModal(q.id)}
                      isOptionsOpen={optionsOpenId === q.id}
                      onOpenOptions={() => setOptionsOpenId(optionsOpenId === q.id ? null : q.id)}
                      onCloseOptions={() => setOptionsOpenId(null)}
                      savePending={updateQuestionMutation.isPending}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── RECEIVED tab ── */}
          {activeTab === 'received' && (
            <div data-testid="tab-content-received">
              {(questionsLoading || (versesLoading && primaryCollection !== null)) ? (
                <div className="space-y-4">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="h-24 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.03)' }} />
                  ))}
                </div>
              ) : receivedItems.length === 0 ? (
                <ReceivedEmptyState onSave={() => openRevelationModal(null)} />
              ) : (
                <div className="space-y-8">
                  {groupByTime(receivedItems).map(group => (
                    <div key={group.label}>
                      <div className="flex items-center gap-3 mb-4">
                        <p
                          className="text-[9px] font-bold uppercase tracking-[0.24em] flex-shrink-0"
                          style={{ color: 'rgba(212,175,55,0.32)' }}
                        >
                          {group.label}
                        </p>
                        <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
                      </div>
                      <div className="space-y-3.5">
                        {group.items.map(item => {
                          if (item.type === 'verse') {
                            return (
                              <VerseCard
                                key={`verse-${item.data.id}`}
                                v={item.data}
                                isExpanded={expandedVerseId === item.data.id}
                                isEditingNote={editingNoteVerseId === item.data.id}
                                noteDraft={noteDraft}
                                onToggle={() => {
                                  setExpandedVerseId(expandedVerseId === item.data.id ? null : item.data.id);
                                  if (expandedVerseId !== item.data.id) { setEditingNoteVerseId(null); setNoteDraft(''); }
                                }}
                                isOptionsOpen={verseOptionsOpenId === item.data.id}
                                onOpenOptions={() => setVerseOptionsOpenId(verseOptionsOpenId === item.data.id ? null : item.data.id)}
                                onCloseOptions={() => setVerseOptionsOpenId(null)}
                                onRequestDelete={() => { setDeleteVerseConfirmId(item.data.id); setVerseOptionsOpenId(null); }}
                                onStartEditNote={() => { setEditingNoteVerseId(item.data.id); setNoteDraft(item.data.note ?? ''); setExpandedVerseId(item.data.id); setVerseOptionsOpenId(null); }}
                                onCancelNote={() => { setEditingNoteVerseId(null); setNoteDraft(''); }}
                                onSaveNote={() => updateNoteMutation.mutate({ id: item.data.id, note: noteDraft.trim() || null })}
                                onNoteChange={setNoteDraft}
                                savePending={updateNoteMutation.isPending}
                              />
                            );
                          } else {
                            return (
                              <ReceivedQuestionCard
                                key={`rq-${item.data.id}`}
                                q={item.data}
                                isExpanded={expandedQuestionId === item.data.id}
                                onToggle={() => { setExpandedQuestionId(expandedQuestionId === item.data.id ? null : item.data.id); if (editingQuestionId === item.data.id) { setEditingQuestionId(null); setEditQuestionDraft(''); } }}
                                isOptionsOpen={optionsOpenId === item.data.id}
                                onOpenOptions={() => setOptionsOpenId(optionsOpenId === item.data.id ? null : item.data.id)}
                                onCloseOptions={() => setOptionsOpenId(null)}
                                onRequestDelete={() => { setDeleteConfirmId(item.data.id); setOptionsOpenId(null); }}
                                onStartEditNote={() => {
                                  setEditingQuestionId(item.data.id);
                                  setEditQuestionDraft(item.data.answerText ?? '');
                                  setOptionsOpenId(null);
                                  setExpandedQuestionId(item.data.id);
                                }}
                                isEditingNote={editingQuestionId === item.data.id}
                                editNoteDraft={editingQuestionId === item.data.id ? editQuestionDraft : ''}
                                onEditNoteChange={setEditQuestionDraft}
                                onSaveNote={() => {
                                  updateQuestionMutation.mutate({ id: item.data.id, data: { answerText: editQuestionDraft.trim() || null } });
                                }}
                                onCancelNote={() => { setEditingQuestionId(null); setEditQuestionDraft(''); }}
                                savePending={updateQuestionMutation.isPending && editingQuestionId === item.data.id}
                              />
                            );
                          }
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

      </div>

      {/* Backdrop: close any open dropdown */}
      {(optionsOpenId !== null || verseOptionsOpenId !== null) && (
        <div
          className="fixed inset-0"
          style={{ zIndex: 9998, background: 'rgba(0,0,0,0.001)' }}
          onClick={() => { setOptionsOpenId(null); setVerseOptionsOpenId(null); }}
          data-testid="backdrop-options-menu"
        />
      )}

      {/* ── Action Sheet (plus button) ── */}
      {showActionSheet && createPortal(
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 200, background: 'rgba(0,0,0,0.60)', backdropFilter: 'blur(4px)' }}
          onClick={() => setShowActionSheet(false)}
        >
          <div
            className="w-full max-w-sm mx-4 mb-8 rounded-3xl overflow-hidden sheet-in"
            style={{
              background: 'rgba(10,16,34,0.98)',
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: '0 -8px 48px rgba(0,0,0,0.65)',
            }}
            onClick={e => e.stopPropagation()}
            data-testid="panel-action-sheet"
          >
            <div className="px-6 pt-6 pb-2">
              <p className="text-[9px] font-bold tracking-[0.26em] uppercase text-center" style={{ color: 'rgba(212,175,55,0.40)' }}>
                INNER ROOM
              </p>
            </div>
            <button
              onClick={() => { setShowActionSheet(false); setShowAddQuestion(true); setActiveTab('ask'); }}
              className="w-full flex items-start gap-4 px-6 py-4 transition-all active:bg-white/5 text-left"
              style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
              data-testid="button-action-ask-question"
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{ background: 'rgba(180,200,255,0.08)', border: '1px solid rgba(180,200,255,0.14)' }}
              >
                <Feather className="w-4 h-4" style={{ color: 'rgba(180,200,255,0.65)' }} />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold mb-1" style={{ color: 'rgba(255,255,255,0.82)' }}>
                  Ask a question
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.32)' }}>
                  Bring something before God
                </p>
              </div>
            </button>
            <button
              onClick={() => openRevelationModal(null)}
              className="w-full flex items-start gap-4 px-6 py-4 transition-all active:bg-white/5 text-left"
              style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
              data-testid="button-action-save-revelation"
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.18)' }}
              >
                <Sparkles className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.65)' }} />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold mb-1" style={{ color: 'rgba(255,255,255,0.82)' }}>
                  Save what HE showed me
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.32)' }}>
                  Record a verse and what it meant to you
                </p>
              </div>
            </button>
            <div className="px-6 py-4" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              <button
                onClick={() => setShowActionSheet(false)}
                className="w-full py-3 rounded-2xl text-[13px] font-medium transition-all active:scale-98"
                style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.38)' }}
                data-testid="button-action-cancel"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Revelation Modal ── */}
      {showRevelationModal && createPortal(
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 200, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
          onClick={closeRevelationModal}
        >
          <div
            className="w-full max-w-sm mx-4 mb-8 rounded-3xl overflow-hidden sheet-in"
            style={{
              background: 'rgba(10,16,34,0.99)',
              border: '1px solid rgba(212,175,55,0.14)',
              boxShadow: '0 -8px 48px rgba(0,0,0,0.65), 0 0 0 0.5px rgba(212,175,55,0.07)',
              maxHeight: '85vh',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
            }}
            onClick={e => e.stopPropagation()}
            data-testid="panel-revelation-modal"
          >
            <div className="px-6 pt-6 pb-4 flex items-center justify-between">
              <div>
                <p className="text-[9px] font-bold tracking-[0.26em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
                  {revelationLinkedQuestionId !== null ? 'What HE Showed Me' : 'Save What HE Showed Me'}
                </p>
                {revelationLinkedQuestionId !== null && (
                  <p className="text-[11px] mt-1" style={{ color: 'rgba(255,255,255,0.30)', fontStyle: 'italic', fontFamily: 'var(--font-serif)' }}>
                    Recording the answer to your question
                  </p>
                )}
              </div>
              <button
                onClick={closeRevelationModal}
                className="w-7 h-7 flex items-center justify-center rounded-full"
                style={{ color: 'rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.04)' }}
                data-testid="button-close-revelation-modal"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="px-6 space-y-4 pb-6">
              <div>
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase mb-1.5" style={{ color: 'rgba(212,175,55,0.45)' }}>
                  Verse Reference
                </label>
                <input
                  type="text"
                  value={revVerseRef}
                  onChange={e => setRevVerseRef(e.target.value)}
                  placeholder="e.g. John 3:16"
                  className="w-full rounded-xl px-4 py-3 text-[13.5px] outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(212,175,55,0.12)',
                    color: 'rgba(212,175,55,0.85)',
                    caretColor: 'rgba(212,175,55,0.80)',
                  }}
                  data-testid="input-rev-verse-ref"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
                  Verse Text
                </label>
                <textarea
                  value={revVerseText}
                  onChange={e => setRevVerseText(e.target.value)}
                  placeholder="Paste or write the verse…"
                  rows={3}
                  className="w-full rounded-xl px-4 py-3 text-[13.5px] resize-none outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    lineHeight: 1.75,
                    color: 'rgba(255,255,255,0.72)',
                    caretColor: 'rgba(212,175,55,0.80)',
                    fontStyle: 'italic',
                    fontFamily: 'var(--font-serif)',
                  }}
                  data-testid="textarea-rev-verse-text"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
                  What was shown to you? <span style={{ color: 'rgba(255,255,255,0.18)' }}>(optional)</span>
                </label>
                <textarea
                  value={revNote}
                  onChange={e => setRevNote(e.target.value)}
                  placeholder="Write what HE showed you through this…"
                  rows={3}
                  className="w-full rounded-xl px-4 py-3 text-[13.5px] resize-none outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    lineHeight: 1.75,
                    color: 'rgba(255,255,255,0.65)',
                    caretColor: 'rgba(212,175,55,0.80)',
                  }}
                  data-testid="textarea-rev-note"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase mb-1.5" style={{ color: 'rgba(255,255,255,0.30)' }}>
                  Date
                </label>
                <input
                  type="date"
                  value={revDate}
                  onChange={e => setRevDate(e.target.value)}
                  className="w-full rounded-xl px-4 py-3 text-[13px] outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    color: 'rgba(255,255,255,0.50)',
                    caretColor: 'rgba(212,175,55,0.80)',
                  }}
                  data-testid="input-rev-date"
                />
              </div>
              <button
                onClick={submitRevelation}
                disabled={!revVerseRef.trim() || !revVerseText.trim() || saveRevelationMutation.isPending}
                className="w-full py-4 rounded-2xl text-[13px] font-semibold tracking-wide transition-all disabled:opacity-30 active:scale-[0.99] flex items-center justify-center gap-2"
                style={{
                  background: 'rgba(212,175,55,0.15)',
                  color: 'rgba(212,175,55,0.90)',
                  border: '1px solid rgba(212,175,55,0.25)',
                }}
                data-testid="button-submit-revelation"
              >
                {saveRevelationMutation.isPending
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Sparkles className="w-4 h-4" />}
                {saveRevelationMutation.isPending ? 'Saving…' : 'Keep this'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Delete Question Confirmation ── */}
      {deleteConfirmId !== null && createPortal(
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 500, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
          onClick={() => setDeleteConfirmId(null)}
        >
          <div
            className="w-full max-w-sm mx-4 mb-10 rounded-3xl overflow-hidden"
            style={{
              background: 'rgba(14,22,42,0.98)',
              border: '1px solid rgba(255,255,255,0.07)',
              boxShadow: '0 -8px 48px rgba(0,0,0,0.60)',
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="px-7 pt-7 pb-6 text-center">
              <p className="text-[13px] font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.82)' }}>
                Delete this?
              </p>
              <p className="text-[11.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.34)' }}>
                This question and any attached answer will be permanently removed.
              </p>
            </div>
            <div className="flex" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <button
                className="flex-1 py-4 text-[13px] font-medium transition-all active:bg-white/5"
                style={{ color: 'rgba(255,255,255,0.40)', borderRight: '1px solid rgba(255,255,255,0.06)' }}
                onClick={() => setDeleteConfirmId(null)}
                data-testid="button-delete-question-cancel"
              >
                Cancel
              </button>
              <button
                className="flex-1 py-4 text-[13px] font-semibold transition-all active:bg-red-500/10 disabled:opacity-40"
                style={{ color: 'rgba(255,80,80,0.85)' }}
                onClick={() => deleteConfirmId !== null && deleteQuestionMutation.mutate(deleteConfirmId)}
                disabled={deleteQuestionMutation.isPending}
                data-testid="button-delete-question-confirm"
              >
                {deleteQuestionMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Delete Verse Confirmation ── */}
      {deleteVerseConfirmId !== null && createPortal(
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 500, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
          onClick={() => setDeleteVerseConfirmId(null)}
        >
          <div
            className="w-full max-w-sm mx-4 mb-10 rounded-3xl overflow-hidden"
            style={{
              background: 'rgba(14,22,42,0.98)',
              border: '1px solid rgba(255,255,255,0.07)',
              boxShadow: '0 -8px 48px rgba(0,0,0,0.60)',
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="px-7 pt-7 pb-6 text-center">
              <p className="text-[13px] font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.82)' }}>
                Remove this verse?
              </p>
              <p className="text-[11.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.34)' }}>
                This verse and any notes will be permanently removed.
              </p>
            </div>
            <div className="flex" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <button
                className="flex-1 py-4 text-[13px] font-medium transition-all active:bg-white/5"
                style={{ color: 'rgba(255,255,255,0.40)', borderRight: '1px solid rgba(255,255,255,0.06)' }}
                onClick={() => setDeleteVerseConfirmId(null)}
                data-testid="button-delete-verse-cancel"
              >
                Cancel
              </button>
              <button
                className="flex-1 py-4 text-[13px] font-semibold transition-all active:bg-red-500/10 disabled:opacity-40"
                style={{ color: 'rgba(255,80,80,0.85)' }}
                onClick={() => deleteVerseConfirmId !== null && deleteVerseMutation.mutate(deleteVerseConfirmId)}
                disabled={deleteVerseMutation.isPending}
                data-testid="button-delete-verse-confirm"
              >
                {deleteVerseMutation.isPending ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// ─── Question Card (ASK tab) ──────────────────────────────────────────────────

function QuestionCard({
  q, isExpanded, isEditingQuestion, editQuestionDraft,
  onToggle, onRequestDeleteQuestion, onMarkReceived,
  onStartEditQuestion, onCancelEditQuestion, onSaveEditQuestion,
  onEditQuestionChange, onAddRevealation,
  isOptionsOpen, onOpenOptions, onCloseOptions, savePending,
}: {
  q: Question;
  isExpanded: boolean;
  isEditingQuestion: boolean;
  editQuestionDraft: string;
  onToggle: () => void;
  onRequestDeleteQuestion: () => void;
  onMarkReceived: () => void;
  onStartEditQuestion: () => void;
  onCancelEditQuestion: () => void;
  onSaveEditQuestion: () => void;
  onEditQuestionChange: (v: string) => void;
  onAddRevealation: () => void;
  isOptionsOpen: boolean;
  onOpenOptions: () => void;
  onCloseOptions: () => void;
  savePending: boolean;
}) {
  const isSeeking = q.status !== 'received';
  const dateStr = formatShortDate(q.createdAt);

  return (
    <div
      className="rounded-3xl overflow-visible relative"
      style={{
        background: 'rgba(180,200,255,0.022)',
        border: '1px solid rgba(180,200,255,0.09)',
        borderRadius: '1.5rem',
      }}
      data-testid={`card-question-${q.id}`}
    >
      {/* Card body */}
      <div className="px-5 pt-5 pb-0">
        {/* Row 1: Status pill + scripture ref */}
        <div className="flex items-center justify-between mb-3">
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full"
            style={q.status === 'received' ? {
              background: 'rgba(212,175,55,0.08)',
              border: '1px solid rgba(212,175,55,0.20)',
            } : {
              background: 'rgba(180,200,255,0.07)',
              border: '1px solid rgba(180,200,255,0.14)',
            }}
          >
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: q.status === 'received' ? 'rgba(212,175,55,0.60)' : 'rgba(180,200,255,0.55)' }} />
            <span className="text-[9.5px] font-bold uppercase tracking-[0.18em]" style={{ color: q.status === 'received' ? 'rgba(212,175,55,0.75)' : 'rgba(180,200,255,0.65)' }}>
              {q.status === 'received' ? 'RECEIVED' : 'SEEKING'}
            </span>
          </div>
          {q.scriptureReference && (
            <span className="text-[9.5px] font-semibold tracking-wider" style={{ color: 'rgba(212,175,55,0.55)' }}>
              {q.scriptureReference}
            </span>
          )}
        </div>

        {/* Row 2: Question text (hero) — tappable to expand */}
        <button
          className="w-full text-left"
          onClick={onToggle}
          data-testid={`button-expand-question-${q.id}`}
        >
          {isEditingQuestion ? null : (
            <p
              className="text-[15.5px] font-semibold leading-relaxed mb-3"
              style={{
                color: 'rgba(255,255,255,0.85)',
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                lineHeight: 1.68,
              }}
            >
              {q.questionText}
            </p>
          )}

          {/* Row 3: Verse preview */}
          {q.verseText && !isExpanded && (
            <p
              className="text-[12.5px] mb-3 leading-relaxed"
              style={{
                color: 'rgba(255,255,255,0.32)',
                lineHeight: 1.65,
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical' as const,
                overflow: 'hidden',
              } as React.CSSProperties}
            >
              &ldquo;{q.verseText}&rdquo;
            </p>
          )}
        </button>
      </div>

      {/* Row 4: Date + overflow + chevron */}
      <div className="flex items-center justify-between px-5 pb-4 mt-1">
        <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.20)', letterSpacing: '0.04em' }}>
          {dateStr}
        </span>
        <div className="flex items-center gap-1">
          {/* Three-dots menu */}
          <div className="relative">
            <button
              onClick={e => { e.stopPropagation(); onOpenOptions(); }}
              className="w-7 h-7 flex items-center justify-center rounded-full transition-all active:scale-90"
              style={{ color: 'rgba(255,255,255,0.20)', background: isOptionsOpen ? 'rgba(255,255,255,0.06)' : 'transparent' }}
              data-testid={`button-options-question-${q.id}`}
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {isOptionsOpen && (
              <div
                className="absolute right-0 top-8 rounded-2xl overflow-hidden"
                style={{
                  zIndex: 10000,
                  minWidth: 170,
                  background: 'rgba(12,20,40,0.99)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.60)',
                }}
                onClick={e => e.stopPropagation()}
              >
                <button
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-white/5"
                  style={{ color: 'rgba(255,255,255,0.60)', fontSize: 12.5 }}
                  onClick={() => { onCloseOptions(); onStartEditQuestion(); }}
                  data-testid={`button-edit-question-${q.id}`}
                >
                  <Edit2 className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(180,200,255,0.45)' }} />
                  <span>Edit question</span>
                </button>
                <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginLeft: 16, marginRight: 16 }} />
                {q.status !== 'received' && (
                  <>
                    <button
                      className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-white/5"
                      style={{ color: 'rgba(255,255,255,0.60)', fontSize: 12.5 }}
                      onClick={() => { onCloseOptions(); onMarkReceived(); }}
                      data-testid={`button-mark-received-${q.id}`}
                    >
                      <Sparkles className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.45)' }} />
                      <span>Mark as received</span>
                    </button>
                    <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginLeft: 16, marginRight: 16 }} />
                  </>
                )}
                <button
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-red-500/10"
                  style={{ color: 'rgba(255,80,80,0.75)', fontSize: 12.5 }}
                  onClick={() => { onCloseOptions(); onRequestDeleteQuestion(); }}
                  data-testid={`button-delete-question-${q.id}`}
                >
                  <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>

          {/* Chevron */}
          <button onClick={onToggle} className="w-7 h-7 flex items-center justify-center" data-testid={`button-chevron-question-${q.id}`}>
            <ChevronDown
              className="w-3.5 h-3.5 transition-transform duration-300"
              style={{
                color: 'rgba(255,255,255,0.18)',
                transform: isExpanded ? 'rotate(180deg)' : 'none',
              }}
            />
          </button>
        </div>
      </div>

      {/* Expanded detail */}
      {isExpanded && (
        <div className="px-5 pb-5 reveal-in" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          {isEditingQuestion ? (
            <div className="pt-4 space-y-3">
              <textarea
                value={editQuestionDraft}
                onChange={e => onEditQuestionChange(e.target.value)}
                rows={4}
                className="w-full rounded-2xl px-4 py-3.5 text-[14px] resize-none outline-none"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(180,200,255,0.14)',
                  lineHeight: 1.75,
                  color: 'rgba(255,255,255,0.75)',
                  caretColor: 'rgba(212,175,55,0.80)',
                  fontStyle: 'italic',
                  fontFamily: 'var(--font-serif)',
                }}
                autoFocus
                data-testid={`textarea-edit-question-${q.id}`}
              />
              <div className="flex items-center gap-3">
                <button
                  onClick={onSaveEditQuestion}
                  disabled={savePending || !editQuestionDraft.trim()}
                  className="flex items-center gap-1.5 text-[11px] font-semibold px-5 py-2 rounded-full transition-all disabled:opacity-30 active:scale-95"
                  style={{ background: 'rgba(180,200,255,0.10)', color: 'rgba(180,200,255,0.80)', border: '1px solid rgba(180,200,255,0.20)' }}
                  data-testid={`button-save-edit-question-${q.id}`}
                >
                  {savePending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                  Save
                </button>
                <button
                  onClick={onCancelEditQuestion}
                  className="text-[11px]"
                  style={{ color: 'rgba(255,255,255,0.22)' }}
                  data-testid={`button-cancel-edit-question-${q.id}`}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-4">
              {/* Full verse if any */}
              {q.verseText && (
                <div
                  className="rounded-2xl px-4 py-3.5 mb-4"
                  style={{
                    background: 'rgba(180,200,255,0.03)',
                    borderLeft: '2px solid rgba(212,175,55,0.18)',
                  }}
                >
                  {q.scriptureReference && (
                    <p className="text-[10px] font-semibold tracking-wider mb-2" style={{ color: 'rgba(212,175,55,0.55)' }}>
                      {q.scriptureReference}
                    </p>
                  )}
                  <p
                    className="text-[13.5px] leading-relaxed"
                    style={{
                      color: 'rgba(255,255,255,0.55)',
                      fontFamily: 'var(--font-serif)',
                      fontStyle: 'italic',
                      lineHeight: 1.78,
                    }}
                  >
                    &ldquo;{q.verseText}&rdquo;
                  </p>
                </div>
              )}

              {/* Revelation section: "HIS ANSWER" block or "Has anything been revealed?" */}
              {q.status === 'received' ? (
                <div
                  className="rounded-2xl p-4"
                  style={{
                    background: 'rgba(212,175,55,0.04)',
                    border: '1px solid rgba(212,175,55,0.18)',
                    boxShadow: '0 0 28px rgba(212,175,55,0.06), inset 0 1px 0 rgba(212,175,55,0.08)',
                  }}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-3 h-3" style={{ color: 'rgba(212,175,55,0.55)' }} />
                    <p className="text-[9px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.50)' }}>
                      HIS ANSWER
                    </p>
                  </div>
                  {q.answerVerseReference && (
                    <p className="text-[11px] font-semibold tracking-wider mb-2" style={{ color: 'rgba(212,175,55,0.70)' }}>
                      {q.answerVerseReference}
                    </p>
                  )}
                  {q.answerVerseText && (
                    <p
                      className="text-[13.5px] leading-relaxed mb-2"
                      style={{
                        color: 'rgba(255,255,255,0.72)',
                        fontStyle: 'italic',
                        lineHeight: 1.80,
                        fontFamily: 'var(--font-serif)',
                      }}
                    >
                      {q.answerVerseText}
                    </p>
                  )}
                  {q.answerText && (
                    <p className="text-[12px] leading-relaxed pt-2" style={{ color: 'rgba(255,255,255,0.42)', borderTop: '1px solid rgba(212,175,55,0.08)' }}>
                      {q.answerText}
                    </p>
                  )}
                  <p className="text-[9px] mt-2" style={{ color: 'rgba(212,175,55,0.30)' }}>
                    Received {q.receivedAt ? formatShortDate(q.receivedAt) : ''}
                  </p>
                </div>
              ) : (
                <div
                  className="rounded-2xl p-4"
                  style={{
                    background: 'rgba(212,175,55,0.025)',
                    border: '1px solid rgba(212,175,55,0.10)',
                  }}
                >
                  <p className="text-[9.5px] font-bold tracking-[0.20em] uppercase mb-3" style={{ color: 'rgba(212,175,55,0.40)' }}>
                    Has anything been revealed?
                  </p>
                  <button
                    onClick={onAddRevealation}
                    className="flex items-center gap-2 text-[12px] font-semibold px-4 py-2.5 rounded-full transition-all active:scale-95"
                    style={{
                      background: 'rgba(212,175,55,0.10)',
                      color: 'rgba(212,175,55,0.80)',
                      border: '1px solid rgba(212,175,55,0.20)',
                    }}
                    data-testid={`button-add-revelation-${q.id}`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Add what HE showed me
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Received Question Card (RECEIVED tab, from an answered question) ────────

function ReceivedQuestionCard({
  q, isExpanded, onToggle,
  isOptionsOpen, onOpenOptions, onCloseOptions,
  onRequestDelete, onStartEditNote,
  isEditingNote, editNoteDraft, onEditNoteChange, onSaveNote, onCancelNote, savePending,
}: {
  q: Question;
  isExpanded: boolean;
  onToggle: () => void;
  isOptionsOpen: boolean;
  onOpenOptions: () => void;
  onCloseOptions: () => void;
  onRequestDelete: () => void;
  onStartEditNote: () => void;
  isEditingNote: boolean;
  editNoteDraft: string;
  onEditNoteChange: (val: string) => void;
  onSaveNote: () => void;
  onCancelNote: () => void;
  savePending: boolean;
}) {
  const dateStr = formatShortDate(q.receivedAt ?? q.answeredAt ?? q.createdAt);
  const verseRef = q.answerVerseReference || (q.answerText ? q.answerText.split('\n\n')[0] : null);
  const verseBody = q.answerVerseText || (q.answerText ? (q.answerText.includes('\n\n') ? q.answerText.split('\n\n').slice(1).join('\n\n') : q.answerText) : null);

  return (
    <div
      className="rounded-2xl overflow-visible relative"
      style={{
        background: 'rgba(212,175,55,0.022)',
        border: '1px solid rgba(212,175,55,0.10)',
      }}
      data-testid={`card-received-question-${q.id}`}
    >
      <button
        className="w-full text-left px-5 pt-4 pb-4"
        onClick={onToggle}
        data-testid={`button-expand-received-question-${q.id}`}
      >
        {/* Row 1: verse ref (gold) + date */}
        <div className="flex items-center justify-between mb-2">
          <p
            className="text-[13px] font-bold tracking-[0.06em] truncate flex-1 min-w-0"
            style={{ color: 'rgba(212,175,55,0.85)' }}
          >
            {verseRef || 'Received'}
          </p>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-[9.5px]" style={{ color: 'rgba(255,255,255,0.20)' }}>
              {dateStr}
            </span>
            <ChevronDown
              className="w-3 h-3 transition-transform duration-300"
              style={{ color: 'rgba(212,175,55,0.28)', transform: isExpanded ? 'rotate(180deg)' : 'none' }}
            />
          </div>
        </div>

        {/* Row 2: verse preview (2-3 lines) */}
        {verseBody && (
          <p
            className="text-[13.5px] leading-relaxed mb-2"
            style={{
              color: 'rgba(255,255,255,0.60)',
              fontStyle: 'italic',
              lineHeight: 1.80,
              fontFamily: 'var(--font-serif)',
              display: isExpanded ? 'block' : '-webkit-box',
              WebkitLineClamp: isExpanded ? undefined : 3,
              WebkitBoxOrient: 'vertical' as const,
              overflow: isExpanded ? 'visible' : 'hidden',
            } as React.CSSProperties}
          >
            {verseBody}
          </p>
        )}

        <div className="flex items-center gap-1.5 mt-1">
          <div className="w-1 h-1 rounded-full" style={{ background: 'rgba(212,175,55,0.35)' }} />
          <span className="text-[9px] uppercase tracking-[0.18em]" style={{ color: 'rgba(212,175,55,0.30)' }}>
            Received
          </span>
        </div>
      </button>

      {/* Expanded */}
      {isExpanded && (
        <div className="px-5 pb-5 reveal-in" style={{ borderTop: '1px solid rgba(212,175,55,0.07)' }}>
          <div className="pt-4 space-y-4">
            {/* What I asked */}
            <div>
              <p className="text-[9px] font-bold tracking-[0.22em] uppercase mb-2" style={{ color: 'rgba(180,200,255,0.40)' }}>
                What I asked
              </p>
              <p
                className="text-[13px] leading-relaxed"
                style={{
                  color: 'rgba(255,255,255,0.48)',
                  fontFamily: 'var(--font-serif)',
                  fontStyle: 'italic',
                  lineHeight: 1.72,
                }}
              >
                {q.questionText}
              </p>
            </div>

            {/* HIS ANSWER gold block */}
            <div
              className="rounded-2xl p-4"
              style={{
                background: 'rgba(212,175,55,0.04)',
                border: '1px solid rgba(212,175,55,0.18)',
                boxShadow: '0 0 28px rgba(212,175,55,0.06), inset 0 1px 0 rgba(212,175,55,0.08)',
              }}
            >
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-3 h-3" style={{ color: 'rgba(212,175,55,0.55)' }} />
                <p className="text-[9px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.50)' }}>
                  HIS ANSWER
                </p>
              </div>
              {verseRef && (
                <p className="text-[11px] font-semibold tracking-wider mb-2" style={{ color: 'rgba(212,175,55,0.70)' }}>
                  {verseRef}
                </p>
              )}
              {verseBody && (
                <p
                  className="text-[13.5px] leading-relaxed mb-2"
                  style={{
                    color: 'rgba(255,255,255,0.72)',
                    fontStyle: 'italic',
                    lineHeight: 1.80,
                    fontFamily: 'var(--font-serif)',
                  }}
                >
                  {verseBody}
                </p>
              )}
              {q.answerText && q.answerVerseText && q.answerText !== q.answerVerseText && (
                <p className="text-[12px] leading-relaxed pt-2" style={{ color: 'rgba(255,255,255,0.42)', borderTop: '1px solid rgba(212,175,55,0.08)' }}>
                  {q.answerText}
                </p>
              )}
            </div>

            {/* Edit note form */}
            {isEditingNote && (
              <div className="space-y-3">
                <textarea
                  value={editNoteDraft}
                  onChange={e => onEditNoteChange(e.target.value)}
                  rows={4}
                  className="w-full rounded-2xl px-4 py-3.5 text-[14px] resize-none outline-none"
                  style={{
                    background: 'rgba(212,175,55,0.03)',
                    border: '1px solid rgba(212,175,55,0.20)',
                    lineHeight: 1.75,
                    color: 'rgba(255,255,255,0.75)',
                    caretColor: 'rgba(212,175,55,0.80)',
                    fontStyle: 'italic',
                    fontFamily: 'var(--font-serif)',
                  }}
                  autoFocus
                  data-testid={`textarea-edit-note-rq-${q.id}`}
                />
                <div className="flex items-center gap-3">
                  <button
                    onClick={onSaveNote}
                    disabled={savePending}
                    className="flex items-center gap-1.5 text-[11px] font-semibold px-5 py-2 rounded-full transition-all disabled:opacity-30 active:scale-95"
                    style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.80)', border: '1px solid rgba(212,175,55,0.22)' }}
                    data-testid={`button-save-note-rq-${q.id}`}
                  >
                    {savePending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                    Save
                  </button>
                  <button
                    onClick={onCancelNote}
                    className="text-[11px]"
                    style={{ color: 'rgba(255,255,255,0.22)' }}
                    data-testid={`button-cancel-note-rq-${q.id}`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Actions */}
            {!isEditingNote && (
              <div className="flex items-center justify-between">
                <div className="relative">
                  <button
                    onClick={e => { e.stopPropagation(); onOpenOptions(); }}
                    className="flex items-center gap-1.5 text-[10.5px] transition-all"
                    style={{ color: 'rgba(212,175,55,0.30)' }}
                    data-testid={`button-options-received-${q.id}`}
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                    <span>Options</span>
                  </button>
                  {isOptionsOpen && (
                    <div
                      className="absolute left-0 bottom-8 rounded-2xl overflow-hidden"
                      style={{
                        zIndex: 10000,
                        minWidth: 150,
                        background: 'rgba(12,20,40,0.99)',
                        border: '1px solid rgba(255,255,255,0.09)',
                        boxShadow: '0 -8px 32px rgba(0,0,0,0.60)',
                      }}
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-white/5"
                        style={{ color: 'rgba(255,255,255,0.60)', fontSize: 12.5 }}
                        onClick={() => { onCloseOptions(); onStartEditNote(); }}
                        data-testid={`button-edit-note-rq-${q.id}`}
                      >
                        <Edit2 className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.45)' }} />
                        <span>Edit note</span>
                      </button>
                      <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginLeft: 16, marginRight: 16 }} />
                      <button
                        className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-red-500/10"
                        style={{ color: 'rgba(255,80,80,0.75)', fontSize: 12.5 }}
                        onClick={() => { onCloseOptions(); onRequestDelete(); }}
                        data-testid={`button-delete-rq-${q.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Verse Card (RECEIVED tab, saved verse) ───────────────────────────────────

function VerseCard({
  v, isExpanded, isEditingNote, noteDraft,
  onToggle, isOptionsOpen, onOpenOptions, onCloseOptions,
  onRequestDelete, onStartEditNote, onCancelNote, onSaveNote,
  onNoteChange, savePending,
}: {
  v: SavedVerse;
  isExpanded: boolean;
  isEditingNote: boolean;
  noteDraft: string;
  onToggle: () => void;
  isOptionsOpen: boolean;
  onOpenOptions: () => void;
  onCloseOptions: () => void;
  onRequestDelete: () => void;
  onStartEditNote: () => void;
  onCancelNote: () => void;
  onSaveNote: () => void;
  onNoteChange: (val: string) => void;
  savePending: boolean;
}) {
  const shortDate = formatShortDate(v.savedAt);

  return (
    <div
      className="rounded-2xl overflow-visible relative"
      style={{
        background: 'rgba(212,175,55,0.018)',
        border: '1px solid rgba(212,175,55,0.09)',
        transition: 'border-color 0.25s ease',
      }}
      data-testid={`card-verse-${v.id}`}
    >
      <button
        className="w-full text-left px-5 pt-4 pb-4"
        onClick={onToggle}
        data-testid={`button-expand-verse-${v.id}`}
      >
        {/* Row 1: Reference (gold) + Date + Chevron */}
        <div className="flex items-center gap-2 mb-2">
          <p
            className="flex-1 min-w-0 text-[13.5px] font-bold tracking-[0.06em] truncate"
            style={{ color: 'rgba(212,175,55,0.88)' }}
          >
            {v.verseReference}
          </p>
          <span className="text-[9.5px] flex-shrink-0" style={{ color: 'rgba(255,255,255,0.20)', letterSpacing: '0.04em' }}>
            {shortDate}
          </span>
          <ChevronDown
            className="w-3 h-3 flex-shrink-0 transition-transform duration-300"
            style={{ color: 'rgba(212,175,55,0.28)', transform: isExpanded ? 'rotate(180deg)' : 'none' }}
          />
        </div>

        {/* Row 2: Note title (if any) */}
        {v.title && (
          <p className="text-[10.5px] mb-1.5 font-medium" style={{ color: 'rgba(255,255,255,0.30)', letterSpacing: '0.02em' }}>
            {v.title}
          </p>
        )}

        {/* Row 3: Note preview */}
        {v.note && !isExpanded && (
          <p
            className="text-[11.5px] mb-2 truncate"
            style={{ color: 'rgba(255,255,255,0.36)', fontStyle: 'italic', letterSpacing: '0.01em' }}
          >
            {v.note}
          </p>
        )}

        {/* Row 4: Verse text */}
        <p
          className="text-[13.5px]"
          style={{
            color: 'rgba(255,255,255,0.65)',
            fontStyle: 'italic',
            lineHeight: 1.80,
            fontFamily: 'var(--font-serif)',
            display: isExpanded ? 'block' : '-webkit-box',
            WebkitLineClamp: isExpanded ? undefined : 3,
            WebkitBoxOrient: 'vertical' as const,
            overflow: isExpanded ? 'visible' : 'hidden',
          } as React.CSSProperties}
        >
          {v.verseText}
        </p>
      </button>

      {/* Expanded content */}
      {isExpanded && (
        <div className="px-5 pb-5 reveal-in" style={{ borderTop: '1px solid rgba(212,175,55,0.07)' }}>
          <div className="pt-4">
            {/* Full note display */}
            {v.note && !isEditingNote && (
              <div
                className="rounded-xl py-3.5 px-4 mb-4"
                style={{ background: 'rgba(255,255,255,0.02)', borderLeft: '2px solid rgba(212,175,55,0.22)' }}
              >
                <p
                  className="text-[12.5px] leading-relaxed"
                  style={{ color: 'rgba(255,255,255,0.48)', lineHeight: 1.74, fontStyle: 'italic' }}
                >
                  {v.note}
                </p>
              </div>
            )}

            {/* Note editor */}
            {isEditingNote ? (
              <div className="space-y-3 mb-4">
                <textarea
                  value={noteDraft}
                  onChange={e => onNoteChange(e.target.value)}
                  placeholder="What did HE show you through this verse..."
                  rows={3}
                  className="w-full rounded-xl px-4 py-3.5 text-[13px] resize-none outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(212,175,55,0.14)',
                    lineHeight: 1.72,
                    color: 'rgba(255,255,255,0.70)',
                    caretColor: 'rgba(212,175,55,0.80)',
                  }}
                  autoFocus
                  data-testid={`textarea-verse-note-${v.id}`}
                />
                <div className="flex items-center gap-4">
                  <button
                    onClick={onSaveNote}
                    disabled={savePending}
                    className="flex items-center gap-1.5 text-[11px] font-semibold px-5 py-2 rounded-full transition-all disabled:opacity-30 active:scale-95"
                    style={{ background: 'rgba(212,175,55,0.10)', color: 'rgba(212,175,55,0.75)', border: '1px solid rgba(212,175,55,0.20)' }}
                    data-testid={`button-save-note-${v.id}`}
                  >
                    {savePending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                    Save
                  </button>
                  <button
                    onClick={onCancelNote}
                    className="text-[11px]"
                    style={{ color: 'rgba(255,255,255,0.22)' }}
                    data-testid={`button-cancel-note-${v.id}`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              /* Options row */
              <div className="flex items-center justify-between">
                <div className="relative">
                  <button
                    onClick={e => { e.stopPropagation(); onOpenOptions(); }}
                    className="flex items-center gap-1.5 text-[10.5px] transition-all"
                    style={{ color: 'rgba(212,175,55,0.28)' }}
                    data-testid={`button-options-verse-${v.id}`}
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                    <span>Options</span>
                  </button>
                  {isOptionsOpen && (
                    <div
                      className="absolute left-0 bottom-8 rounded-2xl overflow-hidden"
                      style={{
                        zIndex: 10000,
                        minWidth: 150,
                        background: 'rgba(12,20,40,0.99)',
                        border: '1px solid rgba(255,255,255,0.09)',
                        boxShadow: '0 -8px 32px rgba(0,0,0,0.60)',
                      }}
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-white/5"
                        style={{ color: 'rgba(255,255,255,0.60)', fontSize: 12.5 }}
                        onClick={() => { onCloseOptions(); onStartEditNote(); }}
                        data-testid={`button-edit-note-${v.id}`}
                      >
                        <Edit2 className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.45)' }} />
                        <span>Edit note</span>
                      </button>
                      <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginLeft: 16, marginRight: 16 }} />
                      <button
                        className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-red-500/10"
                        style={{ color: 'rgba(255,80,80,0.75)', fontSize: 12.5 }}
                        onClick={() => { onCloseOptions(); onRequestDelete(); }}
                        data-testid={`button-delete-verse-${v.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Empty states ─────────────────────────────────────────────────────────────

function AskEmptyState({ onAsk }: { onAsk: () => void }) {
  return (
    <div
      className="flex flex-col items-center text-center py-16 px-6 reveal-in"
      data-testid="empty-state-ask"
    >
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center mb-6"
        style={{
          background: 'rgba(180,200,255,0.06)',
          border: '1px solid rgba(180,200,255,0.14)',
          boxShadow: '0 0 32px rgba(180,200,255,0.06)',
        }}
      >
        <Feather className="w-6 h-6" style={{ color: 'rgba(180,200,255,0.45)' }} />
      </div>
      <p
        className="text-[17px] font-semibold mb-3"
        style={{ color: 'rgba(255,255,255,0.60)', fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}
      >
        Bring something before God
      </p>
      <p
        className="text-[12.5px] leading-relaxed max-w-[230px] mb-8"
        style={{ color: 'rgba(255,255,255,0.28)', lineHeight: 1.78 }}
      >
        Save a question you want to return to later
      </p>
      <button
        onClick={onAsk}
        className="flex items-center gap-2 text-[12px] font-semibold px-7 py-3 rounded-full transition-all active:scale-95"
        style={{
          background: 'rgba(180,200,255,0.08)',
          color: 'rgba(180,200,255,0.75)',
          border: '1px solid rgba(180,200,255,0.18)',
        }}
        data-testid="button-empty-ask-question"
      >
        <Feather className="w-3.5 h-3.5" />
        Ask a question
      </button>
    </div>
  );
}

function ReceivedEmptyState({ onSave }: { onSave: () => void }) {
  return (
    <div
      className="flex flex-col items-center text-center py-16 px-6 reveal-in"
      data-testid="empty-state-received"
    >
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center mb-6"
        style={{
          background: 'rgba(212,175,55,0.06)',
          border: '1px solid rgba(212,175,55,0.16)',
          boxShadow: '0 0 32px rgba(212,175,55,0.07)',
        }}
      >
        <BookMarked className="w-6 h-6" style={{ color: 'rgba(212,175,55,0.45)' }} />
      </div>
      <p
        className="text-[17px] font-semibold mb-3"
        style={{ color: 'rgba(255,255,255,0.55)', fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}
      >
        What HE shows you can be kept here
      </p>
      <p
        className="text-[12.5px] max-w-[240px] mb-8"
        style={{ color: 'rgba(255,255,255,0.28)', lineHeight: 1.78 }}
      >
        Save verses, insights, and answers you want to remember
      </p>
      <button
        onClick={onSave}
        className="flex items-center gap-2 text-[12px] font-semibold px-7 py-3 rounded-full transition-all active:scale-95"
        style={{
          background: 'rgba(212,175,55,0.08)',
          color: 'rgba(212,175,55,0.75)',
          border: '1px solid rgba(212,175,55,0.18)',
        }}
        data-testid="button-empty-save-revelation"
      >
        <Sparkles className="w-3.5 h-3.5" />
        Save what HE showed me
      </button>
    </div>
  );
}
