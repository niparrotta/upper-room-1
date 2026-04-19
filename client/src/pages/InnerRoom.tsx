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
  ChevronDown, Feather, Sparkles, X, MoreVertical,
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
  createdAt: string;
  answeredAt: string | null;
};

type SavedVerse = {
  id: number;
  verseText: string;
  verseReference: string;
  savedAt: string;
  note?: string | null;
};

type VerseCollection = { id: number; name: string; verseCount: number };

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

function groupVersesByTime(verses: SavedVerse[]): { label: string; verses: SavedVerse[] }[] {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
  const groups = [
    { label: 'Today', verses: [] as SavedVerse[] },
    { label: 'This Week', verses: [] as SavedVerse[] },
    { label: 'Earlier', verses: [] as SavedVerse[] },
  ];
  for (const v of verses) {
    const vDate = new Date(new Date(v.savedAt).setHours(0, 0, 0, 0));
    if (vDate >= todayStart) groups[0].verses.push(v);
    else if (vDate >= weekStart) groups[1].verses.push(v);
    else groups[2].verses.push(v);
  }
  return groups.filter(g => g.verses.length > 0);
}

export default function InnerRoom() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const { currentTrack, suppressMiniPlayer } = useGlobalAudio();
  const hasMiniPlayer = !!currentTrack && !suppressMiniPlayer;

  const [activeTab, setActiveTab] = useState<'ask' | 'received'>('ask');
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [expandedQuestionId, setExpandedQuestionId] = useState<number | null>(null);
  const [expandedVerseId, setExpandedVerseId] = useState<number | null>(null);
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

  const sortedVerses = (savedVerses || [])
    .slice()
    .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());

  const createQuestionMutation = useMutation({
    mutationFn: (questionText: string) =>
      apiRequest('POST', '/api/scripture-questions', { questionText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setShowAddQuestion(false);
      setNewQuestionText('');
    },
    onError: () => {
      toast({ title: 'Could not save question', variant: 'destructive' });
    },
  });

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [optionsOpenId, setOptionsOpenId] = useState<number | null>(null);

  const deleteQuestionMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/scripture-questions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setExpandedQuestionId(null);
      setDeleteConfirmId(null);
      setOptionsOpenId(null);
    },
    onError: () => {
      toast({ title: 'Could not delete question', variant: 'destructive' });
      setDeleteConfirmId(null);
    },
  });

  const deleteAnswerMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest('PATCH', `/api/scripture-questions/${id}`, { answerText: null, status: 'waiting' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setOptionsOpenId(null);
    },
    onError: () => {
      toast({ title: 'Could not remove answer', variant: 'destructive' });
    },
  });

  const deleteVerseMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/saved-verses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses', primaryCollection?.id ?? null] });
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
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
        .reveal-in { animation: revealFade 0.35s ease both; }
        .page-fade-in { animation: pageFadeIn 0.40s ease both; }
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

      {/* Subtle star dots */}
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

          {/* ── Header ─────────────────────────────────────────────────────── */}
          <div className="flex items-center justify-between mb-8" style={{ minHeight: 48 }}>
            <button
              onClick={() => navigate('/profile')}
              className="w-10 h-10 flex items-center justify-center rounded-full transition-all active:scale-90"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
              data-testid="button-inner-room-back"
            >
              <ArrowLeft className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.45)' }} />
            </button>

            <div className="text-center">
              <p
                className="text-[11px] font-bold tracking-[0.28em] uppercase"
                style={{ color: 'rgba(212,175,55,0.55)', letterSpacing: '0.28em' }}
              >
                INNER ROOM
              </p>
            </div>

            {activeTab === 'ask' ? (
              <button
                onClick={() => setShowAddQuestion(true)}
                className="w-10 h-10 flex items-center justify-center rounded-full transition-all active:scale-90"
                style={{ background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.18)' }}
                data-testid="button-inner-room-add-question"
                aria-label="Add question"
              >
                <Plus className="w-4 h-4" style={{ color: 'rgba(212,175,55,0.65)' }} />
              </button>
            ) : (
              <div className="w-10 h-10" />
            )}
          </div>

          {/* ── Segmented control ──────────────────────────────────────────── */}
          <div
            className="flex rounded-2xl p-1 mx-auto"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.07)',
              maxWidth: 280,
            }}
          >
            {(['ask', 'received'] as const).map(tab => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className="flex-1 py-2.5 rounded-xl text-[12px] font-semibold tracking-[0.12em] uppercase transition-all duration-200"
                  style={{
                    background: isActive ? 'rgba(212,175,55,0.12)' : 'transparent',
                    color: isActive ? 'rgba(212,175,55,0.90)' : 'rgba(255,255,255,0.28)',
                    boxShadow: isActive ? '0 0 12px rgba(212,175,55,0.12)' : 'none',
                    border: isActive ? '1px solid rgba(212,175,55,0.22)' : '1px solid transparent',
                  }}
                  data-testid={`tab-inner-room-${tab}`}
                >
                  {tab === 'ask' ? 'ASK' : 'RECEIVED'}
                </button>
              );
            })}
          </div>

          {/* ── Tab subtitle ───────────────────────────────────────────────── */}
          <p
            className="text-center mb-7 mt-2.5"
            style={{
              fontSize: '12px',
              letterSpacing: '0.04em',
              color: 'rgba(255,255,255,0.42)',
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
              lineHeight: 1.5,
            }}
          >
            {activeTab === 'ask'
              ? 'Ask the Holy Spirit anything. Hold a verse to ask through it.'
              : 'What HE has shown you'}
          </p>

          {/* ── Add question sheet ─────────────────────────────────────────── */}
          {showAddQuestion && (
            <div
              className="mb-10 rounded-3xl p-6 reveal-in"
              style={{
                background: 'rgba(212,175,55,0.04)',
                border: '1px solid rgba(212,175,55,0.14)',
              }}
              data-testid="panel-add-question"
            >
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-semibold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.45)' }}>
                  Ask the Holy Spirit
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
              <p
                className="mt-2.5 text-[11px]"
                style={{
                  color: 'rgba(255,255,255,0.22)',
                  fontFamily: 'var(--font-serif)',
                  fontStyle: 'italic',
                  lineHeight: 1.6,
                }}
              >
                You can also hold a verse to ask through it.
              </p>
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

          {/* ── ASK tab ────────────────────────────────────────────────────── */}
          {activeTab === 'ask' && (
            <div data-testid="tab-content-ask">
              {questionsLoading ? (
                <div className="space-y-5">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="h-24 rounded-3xl animate-pulse" style={{ background: 'rgba(255,255,255,0.03)' }} />
                  ))}
                </div>
              ) : (scriptureQuestions || []).length === 0 ? (
                <AskEmptyState />
              ) : (
                <div className="space-y-4">
                  {(() => {
                    const hasAnyAnswer = (scriptureQuestions || []).some(q => q.status === 'answered');
                    return (scriptureQuestions || []).map(q => (
                      <QuestionCard
                        key={q.id}
                        q={q}
                        isExpanded={expandedQuestionId === q.id}
                        onToggle={() => setExpandedQuestionId(expandedQuestionId === q.id ? null : q.id)}
                        onRequestDeleteQuestion={() => { setDeleteConfirmId(q.id); setOptionsOpenId(null); }}
                        onDeleteAnswer={() => deleteAnswerMutation.mutate(q.id)}
                        deleteAnswerPending={deleteAnswerMutation.isPending && deleteAnswerMutation.variables === q.id}
                        isOptionsOpen={optionsOpenId === q.id}
                        onOpenOptions={() => setOptionsOpenId(optionsOpenId === q.id ? null : q.id)}
                        onCloseOptions={() => setOptionsOpenId(null)}
                        showHint={q.status !== 'answered' && !hasAnyAnswer}
                      />
                    ));
                  })()}
                </div>
              )}
            </div>
          )}

          {/* ── RECEIVED tab ───────────────────────────────────────────────── */}
          {activeTab === 'received' && (
            <div data-testid="tab-content-received">
              {versesLoading ? (
                <div className="space-y-4">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="h-24 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.03)' }} />
                  ))}
                </div>
              ) : sortedVerses.length === 0 ? (
                <ReceivedEmptyState />
              ) : (
                <div className="space-y-8">
                  {groupVersesByTime(sortedVerses).map(group => (
                    <div key={group.label}>
                      {/* Timeline section header */}
                      <div className="flex items-center gap-3 mb-4">
                        <p
                          className="text-[9px] font-bold uppercase tracking-[0.24em] flex-shrink-0"
                          style={{ color: 'rgba(212,175,55,0.32)' }}
                        >
                          {group.label}
                        </p>
                        <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
                      </div>
                      {/* Cards in this group */}
                      <div className="space-y-3.5">
                        {group.verses.map(v => (
                          <VerseCard
                            key={v.id}
                            v={v}
                            isExpanded={expandedVerseId === v.id}
                            isEditingNote={editingNoteVerseId === v.id}
                            noteDraft={noteDraft}
                            onToggle={() => {
                              setExpandedVerseId(expandedVerseId === v.id ? null : v.id);
                              if (expandedVerseId !== v.id) { setEditingNoteVerseId(null); setNoteDraft(''); }
                            }}
                            onDelete={() => deleteVerseMutation.mutate(v.id)}
                            deletePending={deleteVerseMutation.isPending}
                            onStartEditNote={() => { setEditingNoteVerseId(v.id); setNoteDraft(v.note ?? ''); }}
                            onCancelNote={() => { setEditingNoteVerseId(null); setNoteDraft(''); }}
                            onSaveNote={() => updateNoteMutation.mutate({ id: v.id, note: noteDraft.trim() || null })}
                            onNoteChange={setNoteDraft}
                            savePending={updateNoteMutation.isPending}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Global options-menu backdrop: tapping outside closes any open menu */}
        {optionsOpenId !== null && (
          <div
            className="fixed inset-0"
            style={{ zIndex: 61 }}
            onClick={() => setOptionsOpenId(null)}
            data-testid="backdrop-options-menu"
          />
        )}
      </div>

      {/* ── Delete Question Confirmation Modal (portaled above mini player) ── */}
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
              <p
                className="text-[13px] font-semibold mb-1.5"
                style={{ color: 'rgba(255,255,255,0.82)', letterSpacing: '0.02em' }}
              >
                Delete this question?
              </p>
              <p className="text-[11.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.34)' }}>
                The question, any attached verse, and the date will be permanently removed.
              </p>
            </div>
            <div
              className="flex"
              style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
            >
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


    </div>
  );
}

function QuestionCard({
  q, isExpanded, onToggle,
  onRequestDeleteQuestion, onDeleteAnswer, deleteAnswerPending,
  isOptionsOpen, onOpenOptions, onCloseOptions,
  showHint,
}: {
  q: Question;
  isExpanded: boolean;
  onToggle: () => void;
  onRequestDeleteQuestion: () => void;
  onDeleteAnswer: () => void;
  deleteAnswerPending: boolean;
  isOptionsOpen: boolean;
  onOpenOptions: () => void;
  onCloseOptions: () => void;
  showHint: boolean;
}) {
  const isAnswered = q.status === 'answered';
  const dateStr = formatDate(q.createdAt);
  const answeredDateStr = q.answeredAt ? formatDate(q.answeredAt) : '';

  const answerParts = q.answerText ? q.answerText.split('\n\n') : [];
  const verseRef  = answerParts.length > 1 ? answerParts[0] : null;
  const verseBody = answerParts.length > 1 ? answerParts.slice(1).join('\n\n') : q.answerText;

  return (
    <div
      className="rounded-3xl overflow-visible relative"
      style={{
        background: isAnswered
          ? 'rgba(120,200,140,0.025)'
          : 'rgba(180,200,255,0.025)',
        border: `1px solid ${isAnswered ? 'rgba(120,200,140,0.14)' : 'rgba(180,200,255,0.10)'}`,
        borderRadius: '1.5rem',
      }}
      data-testid={`card-question-${q.id}`}
    >
      {/* ── Card header: tap to expand, three-dots for options ─────────── */}
      <div className="flex items-start px-5 pt-5 pb-5 gap-2">
        <button
          className="flex-1 text-left min-w-0"
          onClick={onToggle}
          data-testid={`button-expand-question-${q.id}`}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              {/* Status badge */}
              <div className="flex items-center gap-2.5 mb-3">
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                  style={{
                    background: isAnswered ? 'rgba(120,200,140,0.10)' : 'rgba(180,200,255,0.07)',
                    border: `1px solid ${isAnswered ? 'rgba(120,200,140,0.22)' : 'rgba(180,200,255,0.14)'}`,
                  }}
                >
                  <div
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: isAnswered ? 'rgba(120,200,140,0.80)' : 'rgba(180,200,255,0.50)' }}
                  />
                  <span
                    className="text-[9.5px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: isAnswered ? 'rgba(120,200,140,0.75)' : 'rgba(180,200,255,0.55)' }}
                  >
                    {isAnswered ? 'Answered' : 'Waiting'}
                  </span>
                </div>
                {q.scriptureReference && (
                  <span className="text-[9px] tracking-wider" style={{ color: 'rgba(180,200,255,0.30)' }}>
                    {q.scriptureReference}
                  </span>
                )}
              </div>

              {q.verseText && (
                <p
                  className="text-[13px] mb-3 leading-relaxed"
                  style={{ color: 'rgba(255,255,255,0.45)', lineHeight: 1.65, fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}
                >
                  &ldquo;{q.verseText}&rdquo;
                </p>
              )}

              <p
                className="text-[15px] leading-relaxed"
                style={{ color: 'rgba(255,255,255,0.80)', lineHeight: 1.72, fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}
              >
                {q.questionText}
              </p>

              {showHint && (
                <p
                  className="text-[11px] mt-2 italic"
                  style={{
                    color: isExpanded ? 'rgba(180,200,255,0.80)' : 'rgba(180,200,255,0.65)',
                    letterSpacing: '0.02em',
                    animation: 'hintFadeIn 0.5s ease both',
                  }}
                  data-testid={`hint-waiting-${q.id}`}
                >
                  Hold a verse to answer this
                </p>
              )}

              <p className="text-[10px] mt-2" style={{ color: 'rgba(255,255,255,0.18)', letterSpacing: '0.04em' }}>
                {dateStr}
              </p>
            </div>

            <ChevronDown
              className="w-3.5 h-3.5 flex-shrink-0 mt-1 transition-transform duration-300"
              style={{
                color: 'rgba(255,255,255,0.15)',
                transform: isExpanded ? 'rotate(180deg)' : 'none',
              }}
            />
          </div>
        </button>

        {/* Three-dots options button */}
        <div className="relative flex-shrink-0">
          <button
            onClick={e => { e.stopPropagation(); onOpenOptions(); }}
            className="w-7 h-7 flex items-center justify-center rounded-full transition-all active:scale-90"
            style={{ color: 'rgba(255,255,255,0.18)', background: isOptionsOpen ? 'rgba(255,255,255,0.06)' : 'transparent' }}
            data-testid={`button-options-question-${q.id}`}
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>

          {/* Dropdown menu */}
          {isOptionsOpen && (
            <div
              className="absolute right-0 top-8 rounded-2xl overflow-hidden"
              style={{
                zIndex: 62,
                minWidth: 162,
                background: 'rgba(14,22,42,0.98)',
                border: '1px solid rgba(255,255,255,0.09)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.55)',
              }}
              onClick={e => e.stopPropagation()}
            >
              {isAnswered && (
                <button
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-white/5"
                  style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12.5 }}
                  onClick={() => { onCloseOptions(); onDeleteAnswer(); }}
                  disabled={deleteAnswerPending}
                  data-testid={`button-delete-answer-${q.id}`}
                >
                  <Sparkles className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.45)' }} />
                  <span>{deleteAnswerPending ? 'Removing...' : 'Delete Answer'}</span>
                </button>
              )}
              {isAnswered && (
                <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginLeft: 16, marginRight: 16 }} />
              )}
              <button
                className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all active:bg-red-500/10"
                style={{ color: 'rgba(255,80,80,0.75)', fontSize: 12.5 }}
                onClick={() => { onCloseOptions(); onRequestDeleteQuestion(); }}
                data-testid={`button-delete-question-${q.id}`}
              >
                <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Delete Question</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expanded: Answer revelation block */}
      {isExpanded && (
        <div className="px-5 pb-5 reveal-in">
          {q.answerText && (
            <div
              className="rounded-2xl p-5"
              style={{
                background: 'rgba(212,175,55,0.04)',
                border: '1px solid rgba(212,175,55,0.18)',
                boxShadow: '0 0 28px rgba(212,175,55,0.06), inset 0 1px 0 rgba(212,175,55,0.08)',
              }}
            >
              <div className="flex items-center gap-2 mb-3.5">
                <Sparkles className="w-3 h-3" style={{ color: 'rgba(212,175,55,0.55)' }} />
                <p className="text-[9px] font-bold tracking-[0.22em] uppercase" style={{ color: 'rgba(212,175,55,0.50)' }}>
                  HIS Answer
                </p>
                {answeredDateStr && (
                  <span className="text-[9px] ml-auto" style={{ color: 'rgba(255,255,255,0.16)' }}>
                    {answeredDateStr}
                  </span>
                )}
              </div>
              {verseRef && (
                <p className="text-[11px] font-semibold tracking-wider mb-3" style={{ color: 'rgba(212,175,55,0.68)' }}>
                  {verseRef}
                </p>
              )}
              <p
                className="text-[14px] leading-relaxed"
                style={{
                  color: 'rgba(255,255,255,0.72)',
                  fontStyle: 'italic',
                  lineHeight: 1.80,
                  fontFamily: 'var(--font-serif)',
                }}
              >
                {verseBody}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function VerseCard({
  v, isExpanded, isEditingNote, noteDraft,
  onToggle, onDelete, deletePending,
  onStartEditNote, onCancelNote, onSaveNote, onNoteChange, savePending,
}: {
  v: SavedVerse;
  isExpanded: boolean;
  isEditingNote: boolean;
  noteDraft: string;
  onToggle: () => void;
  onDelete: () => void;
  deletePending: boolean;
  onStartEditNote: () => void;
  onCancelNote: () => void;
  onSaveNote: () => void;
  onNoteChange: (val: string) => void;
  savePending: boolean;
}) {
  const shortDate = formatShortDate(v.savedAt);

  return (
    <div
      className="rounded-2xl"
      style={{
        background: 'rgba(212,175,55,0.018)',
        border: '1px solid rgba(212,175,55,0.09)',
        transition: 'border-color 0.25s ease',
      }}
      data-testid={`card-verse-${v.id}`}
    >
      {/* ── Collapsed header (always visible) ──────────────────────────── */}
      <button
        className="w-full text-left px-5 pt-4 pb-4"
        onClick={onToggle}
        data-testid={`button-expand-verse-${v.id}`}
      >
        {/* Row 1: Reference (Level 1) + Date + Chevron */}
        <div className="flex items-center gap-2 mb-2">
          <p
            className="flex-1 min-w-0 text-[13.5px] font-bold tracking-[0.06em] truncate"
            style={{ color: 'rgba(212,175,55,0.88)' }}
          >
            {v.verseReference}
          </p>
          <span
            className="text-[9.5px] flex-shrink-0"
            style={{ color: 'rgba(255,255,255,0.20)', letterSpacing: '0.04em' }}
          >
            {shortDate}
          </span>
          <ChevronDown
            className="w-3 h-3 flex-shrink-0 transition-transform duration-300"
            style={{
              color: 'rgba(212,175,55,0.28)',
              transform: isExpanded ? 'rotate(180deg)' : 'none',
            }}
          />
        </div>

        {/* Row 2: Note preview (Level 3 "Meaning") — collapsed only, 1 line */}
        {v.note && !isExpanded && (
          <p
            className="text-[11.5px] mb-2 truncate"
            style={{
              color: 'rgba(255,255,255,0.36)',
              fontStyle: 'italic',
              letterSpacing: '0.01em',
            }}
          >
            {v.note}
          </p>
        )}

        {/* Row 3: Verse text (Level 2) — 2-line clamp when collapsed */}
        <p
          className="text-[14px]"
          style={{
            color: 'rgba(255,255,255,0.70)',
            fontStyle: 'italic',
            lineHeight: 1.80,
            fontFamily: 'var(--font-serif)',
            display: isExpanded ? 'block' : '-webkit-box',
            WebkitLineClamp: isExpanded ? undefined : 2,
            WebkitBoxOrient: 'vertical' as const,
            overflow: isExpanded ? 'visible' : 'hidden',
          } as React.CSSProperties}
        >
          {v.verseText}
        </p>
      </button>

      {/* ── Expanded content ────────────────────────────────────────────── */}
      {isExpanded && (
        <div className="px-5 pb-5 reveal-in">
          {/* Divider */}
          <div className="mb-4" style={{ height: 1, background: 'rgba(212,175,55,0.08)' }} />

          {/* Full note display */}
          {v.note && !isEditingNote && (
            <div
              className="rounded-xl py-3.5 px-4 mb-4"
              style={{
                background: 'rgba(255,255,255,0.02)',
                borderLeft: '2px solid rgba(212,175,55,0.22)',
              }}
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
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={onStartEditNote}
                className="text-[10.5px] transition-all"
                style={{ color: 'rgba(212,175,55,0.24)' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'rgba(212,175,55,0.55)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'rgba(212,175,55,0.24)')}
                data-testid={`button-edit-note-${v.id}`}
              >
                {v.note ? 'Edit reflection' : '+ Add a reflection'}
              </button>
              <button
                onClick={onDelete}
                disabled={deletePending}
                className="flex items-center gap-1 text-[10px] transition-all disabled:opacity-30 active:scale-95"
                style={{ color: 'rgba(255,80,80,0.18)' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,80,80,0.45)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,80,80,0.18)')}
                data-testid={`button-delete-verse-${v.id}`}
              >
                <Trash2 className="w-3 h-3" />
                <span>Remove</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AskEmptyState() {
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
        className="text-[16px] font-semibold mb-3"
        style={{ color: 'rgba(255,255,255,0.55)', fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}
      >
        What is on your heart?
      </p>
      <p
        className="text-[12.5px] leading-relaxed max-w-xs"
        style={{ color: 'rgba(255,255,255,0.25)', lineHeight: 1.75 }}
      >
        Ask the HOLY SPIRIT. HE listens.
      </p>
      <p
        className="text-[10px] mt-6 tracking-[0.18em] uppercase"
        style={{ color: 'rgba(212,175,55,0.25)' }}
      >
        Tap the + above to begin
      </p>
    </div>
  );
}

function ReceivedEmptyState() {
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
        className="text-[16px] font-semibold mb-3"
        style={{ color: 'rgba(255,255,255,0.50)', fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}
      >
        No revelation yet
      </p>
      <p
        className="text-[12.5px] max-w-[220px]"
        style={{ color: 'rgba(255,255,255,0.28)', lineHeight: 1.75 }}
      >
        Hold a verse when HE speaks through it
      </p>
    </div>
  );
}
