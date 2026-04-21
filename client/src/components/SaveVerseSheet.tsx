import { useState, useEffect, useRef, RefObject } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { X, Check, Loader2, ChevronLeft, Sparkles, MessageCircleQuestion, Reply, Share2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";

interface Friend {
  userId: string;
  displayName: string | null;
  username: string;
  profileImage: string | null;
}

interface SaveVerseSheetProps {
  open: boolean;
  onClose: () => void;
  verseText: string;
  bookName: string;
  chapter: number;
  verseReference: string;
  initialView?: View;
  preselectedFriendId?: string;
}

interface ScriptureQuestion {
  id: number;
  questionText: string;
  scriptureReference: string | null;
  status: string;
}

type View = 'main' | 'insight-note' | 'question' | 'send' | 'answer';
type DoneState = 'saved-insight' | 'saved-question' | 'sent' | 'received-question' | null;

const GOLD = 'hsl(44 65% 55%)';
const GOLD_SOFT = 'hsl(44 65% 55% / 0.45)';
const GOLD_DIM = 'hsl(44 65% 55% / 0.22)';

export function SaveVerseSheet({ open, onClose, verseText, bookName, chapter, verseReference, initialView, preselectedFriendId }: SaveVerseSheetProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const [view, setView] = useState<View>(initialView || 'main');
  const [done, setDone] = useState<DoneState>(null);
  const [questionText, setQuestionText] = useState('');
  const [insightNote, setInsightNote] = useState('');
  const [selectedFriendIds, setSelectedFriendIds] = useState<Set<string>>(
    preselectedFriendId ? new Set([preselectedFriendId]) : new Set()
  );
  const [isSending, setIsSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const insightNoteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      setView(initialView || 'main');
      setDone(null);
      setQuestionText('');
      setInsightNote('');
      setSelectedFriendIds(preselectedFriendId ? new Set([preselectedFriendId]) : new Set());
      setIsSending(false);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (view === 'question' && textareaRef.current) {
      setTimeout(() => textareaRef.current?.focus(), 180);
    }
    if (view === 'insight-note' && insightNoteRef.current) {
      setTimeout(() => insightNoteRef.current?.focus(), 180);
    }
  }, [view]);

  const { data: friends, isLoading: friendsLoading, isError: friendsError } = useQuery<Friend[]>({
    queryKey: ['/api/social/friends'],
    enabled: open && view === 'send' && isAuthenticated,
  });

  const { data: questions, isLoading: questionsLoading } = useQuery<ScriptureQuestion[]>({
    queryKey: ['/api/scripture-questions'],
    enabled: open && view === 'answer',
  });

  const answerMutation = useMutation({
    mutationFn: (questionId: number) =>
      apiRequest('PATCH', `/api/scripture-questions/${questionId}`, {
        answerVerseReference: verseReference,
        answerVerseText: verseText,
        answerText: null,
        status: 'received',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setDone('received-question');
      setTimeout(onClose, 1500);
    },
    onError: () => toast({ description: t('treasures.saveError', 'Could not save. Try again.') }),
  });

  const insightMutation = useMutation({
    mutationFn: (note?: string | null) =>
      apiRequest('POST', '/api/saved-verses/insight', { verseText, bookName, chapter, verseReference, note: note || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses'] });
      setDone('saved-insight');
      setTimeout(onClose, 1500);
    },
    onError: () => toast({ description: t('treasures.saveError', 'Could not save. Try again.') }),
  });

  const questionMutation = useMutation({
    mutationFn: () =>
      apiRequest('POST', '/api/scripture-questions', {
        scriptureReference: verseReference,
        bookName,
        chapter,
        verseText,
        questionText: questionText.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setDone('saved-question');
      setTimeout(onClose, 1500);
    },
    onError: () => toast({ description: t('treasures.saveError', 'Could not save. Try again.') }),
  });

  const toggleFriend = (userId: string) => {
    setSelectedFriendIds(prev => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleSendToSelected = async () => {
    if (selectedFriendIds.size === 0 || isSending) return;
    setIsSending(true);
    try {
      await Promise.all(
        Array.from(selectedFriendIds).map(toUserId =>
          apiRequest('POST', '/api/verse-messages', { toUserId, verseText, bookName, chapter, verseReference })
        )
      );
      setDone('sent');
      setTimeout(onClose, 1500);
    } catch {
      toast({ description: t('treasures.sendError', 'Could not send. Try again.') });
      setIsSending(false);
    }
  };


  if (!open) return null;

  const selectedCount = selectedFriendIds.size;

  const cardBg = 'hsl(220 35% 9% / 0.97)';
  const cardBorder = 'hsl(44 65% 55% / 0.10)';

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center px-5"
      style={{ animation: 'encourage-fade-in 0.18s ease-out forwards' }}
    >
      <div
        className="absolute inset-0"
        style={{ background: 'hsl(220 40% 5% / 0.72)', backdropFilter: 'blur(2px)' }}
        onClick={onClose}
        aria-hidden
      />

      <div
        className="relative z-10 w-full max-w-[360px] rounded-2xl overflow-y-auto"
        style={{
          background: cardBg,
          border: `1px solid ${cardBorder}`,
          backdropFilter: 'blur(24px)',
          animation: 'verse-modal-in 0.22s ease-out forwards',
          boxShadow: '0 24px 60px hsl(220 50% 3% / 0.6), 0 0 0 0.5px hsl(44 65% 55% / 0.07)',
          maxHeight: '85vh',
          WebkitOverflowScrolling: 'touch',
        }}
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-10 w-7 h-7 flex items-center justify-center rounded-full transition-all"
          style={{ color: 'hsl(var(--muted-foreground) / 0.35)' }}
          data-testid="button-close-verse-modal"
          aria-label="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {done ? (
          <DoneView done={done} />
        ) : (
          <>
            <div className="px-6 pt-7 pb-5">
              <p
                className="text-[10px] font-semibold uppercase tracking-[0.18em] mb-3 text-center"
                style={{ color: GOLD_SOFT }}
              >
                {verseReference}
              </p>
              <p
                className="text-[15px] leading-[1.75] italic text-center"
                style={{ color: 'hsl(var(--foreground) / 0.82)' }}
              >
                &ldquo;{verseText}&rdquo;
              </p>
            </div>

            <div className="mx-6 h-px" style={{ background: `linear-gradient(to right, transparent, ${GOLD_DIM}, transparent)` }} />

            {view === 'main' && (
              <MainActions
                onShowedMe={() => setView('insight-note')}
                onDontUnderstand={() => setView('question')}
                onThisIsAnswer={() => setView('answer')}
                onShare={() => setView('send')}
              />
            )}

            {view === 'insight-note' && (
              <InsightNoteView
                insightNote={insightNote}
                setInsightNote={setInsightNote}
                insightNoteRef={insightNoteRef}
                isPending={insightMutation.isPending}
                onBack={() => setView('main')}
                onSave={(note) => insightMutation.mutate(note)}
              />
            )}

            {view === 'question' && (
              <QuestionView
                questionText={questionText}
                setQuestionText={setQuestionText}
                textareaRef={textareaRef}
                isPending={questionMutation.isPending}
                onBack={() => setView('main')}
                onSave={() => { if (questionText.trim()) questionMutation.mutate(); }}
              />
            )}

            {view === 'answer' && (
              <AnswerView
                questions={questions}
                questionsLoading={questionsLoading}
                isPending={answerMutation.isPending}
                onBack={() => setView('main')}
                onPick={(id) => { if (!answerMutation.isPending) answerMutation.mutate(id); }}
              />
            )}

            {view === 'send' && (
              <SendView
                friends={friends}
                friendsLoading={friendsLoading}
                friendsError={friendsError}
                isAuthenticated={isAuthenticated}
                selectedFriendIds={selectedFriendIds}
                isSending={isSending}
                selectedCount={selectedCount}
                onBack={() => setView('main')}
                onToggleFriend={toggleFriend}
                onSend={handleSendToSelected}
              />
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

function DoneView({ done }: { done: DoneState }) {
  const messages: Record<NonNullable<DoneState>, { line1: string; line2?: string }> = {
    'saved-insight': { line1: 'Saved to Words He Gave Me' },
    'saved-question': { line1: 'Your question was received', line2: 'Return when He answers.' },
    'sent': { line1: 'Verse sent' },
    'received-question': { line1: 'Marked as received', line2: 'Find it in your Received tab.' },
  };
  const msg = done ? messages[done] : null;
  return (
    <div className="flex flex-col items-center gap-2.5 px-6 py-10">
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center mb-1"
        style={{ background: 'hsl(44 65% 55% / 0.12)', border: '1px solid hsl(44 65% 55% / 0.20)' }}
      >
        <Check className="w-4 h-4" style={{ color: 'hsl(44 65% 62%)' }} />
      </div>
      <p className="text-[13.5px] font-medium text-center" style={{ color: 'hsl(var(--foreground) / 0.80)' }}>{msg?.line1}</p>
      {msg?.line2 && <p className="text-[11px] text-center" style={{ color: 'hsl(var(--muted-foreground) / 0.40)' }}>{msg.line2}</p>}
    </div>
  );
}

function MainActions({
  onShowedMe,
  onDontUnderstand,
  onThisIsAnswer,
  onShare,
}: {
  onShowedMe: () => void;
  onDontUnderstand: () => void;
  onThisIsAnswer: () => void;
  onShare: () => void;
}) {
  const { t } = useTranslation();

  const actions = [
    {
      icon: <Sparkles className="w-[17px] h-[17px]" />,
      label: t('treasures.heShowedMe', 'HE SHOWED ME SOMETHING'),
      sub: t('treasures.heShowedMeSub', 'Save to Words He Gave Me'),
      onClick: onShowedMe,
      testId: 'button-save-insight',
      iconColor: 'hsl(44 65% 55% / 0.50)',
    },
    {
      icon: <MessageCircleQuestion className="w-[17px] h-[17px]" />,
      label: t('treasures.dontUnderstand', "I DON'T UNDERSTAND THIS"),
      sub: t('treasures.dontUnderstandSub', 'Ask the Holy Spirit'),
      onClick: onDontUnderstand,
      testId: 'button-ask-question',
      iconColor: 'hsl(var(--muted-foreground) / 0.38)',
    },
    {
      icon: <Reply className="w-[17px] h-[17px]" />,
      label: t('treasures.thisIsAnswer', 'THIS IS THE ANSWER'),
      sub: t('treasures.thisIsAnswerSub', 'Attach to an open question'),
      onClick: onThisIsAnswer,
      testId: 'button-answer-question',
      iconColor: 'hsl(220 70% 65% / 0.48)',
    },
    {
      icon: <Share2 className="w-[17px] h-[17px]" />,
      label: t('treasures.shareThis', 'SHARE THIS'),
      sub: t('treasures.shareThisSub', 'Send this verse'),
      onClick: onShare,
      testId: 'button-share-verse',
      iconColor: 'hsl(var(--muted-foreground) / 0.32)',
    },
  ];

  return (
    <div className="pb-2">
      <p
        className="text-[9.5px] font-semibold uppercase tracking-[0.20em] px-6 pt-5 pb-3"
        style={{ color: 'hsl(var(--muted-foreground) / 0.25)' }}
      >
        {t('treasures.respond', 'Respond')}
      </p>
      {actions.map((action, i) => (
        <button
          key={action.testId}
          onClick={action.onClick}
          className="w-full flex items-center gap-4 px-6 transition-colors"
          style={{
            paddingTop: 13,
            paddingBottom: 13,
            borderTop: i > 0 ? '1px solid hsl(var(--border) / 0.07)' : 'none',
          }}
          data-testid={action.testId}
        >
          <span style={{ color: action.iconColor, flexShrink: 0 }}>{action.icon}</span>
          <div className="text-left min-w-0">
            <p className="text-[12.5px] font-semibold tracking-wide" style={{ color: 'hsl(var(--foreground) / 0.82)' }}>
              {action.label}
            </p>
            <p className="text-[10.5px] mt-[2px]" style={{ color: 'hsl(var(--muted-foreground) / 0.35)' }}>
              {action.sub}
            </p>
          </div>
        </button>
      ))}
      <div className="h-5" />
    </div>
  );
}

function SubViewHeader({ onBack, label }: { onBack: () => void; label: string }) {
  return (
    <div className="flex items-center gap-2 px-6 pt-5 pb-1">
      <button
        onClick={onBack}
        className="flex items-center gap-1 transition-colors"
        style={{ color: 'hsl(var(--muted-foreground) / 0.40)' }}
        data-testid="button-verse-modal-back"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.20em]" style={{ color: 'hsl(var(--muted-foreground) / 0.30)' }}>
        {label}
      </p>
    </div>
  );
}

function InsightNoteView({
  insightNote,
  setInsightNote,
  insightNoteRef,
  isPending,
  onBack,
  onSave,
}: {
  insightNote: string;
  setInsightNote: (v: string) => void;
  insightNoteRef: RefObject<HTMLTextAreaElement>;
  isPending: boolean;
  onBack: () => void;
  onSave: (note: string | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="px-6 pb-6">
      <SubViewHeader onBack={onBack} label="He Showed Me Something" />
      <p className="text-[11px] mt-3 mb-4 leading-relaxed" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
        {t('treasures.insightNoteHint', 'Write what FATHER showed you. This is between you and Him.')}
      </p>
      <textarea
        ref={insightNoteRef}
        value={insightNote}
        onChange={e => setInsightNote(e.target.value)}
        placeholder={t('treasures.insightNotePlaceholder', 'What did HE reveal through this verse?...')}
        rows={4}
        className="w-full rounded-xl px-4 py-3 text-[13.5px] text-foreground resize-none outline-none transition-colors mb-4"
        style={{
          background: 'hsl(44 30% 45% / 0.05)',
          border: '1px solid hsl(44 65% 55% / 0.16)',
          lineHeight: '1.7',
          caretColor: 'hsl(44 65% 55%)',
        }}
        data-testid="textarea-insight-note"
      />
      <button
        onClick={() => onSave(insightNote.trim() || null)}
        disabled={isPending}
        className="w-full py-3.5 rounded-xl text-[13px] font-semibold tracking-wide transition-all active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-2"
        style={{ background: 'hsl(44 55% 45% / 0.80)', color: 'hsl(30 20% 10%)' }}
        data-testid="button-save-insight-with-note"
      >
        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        {isPending ? t('common.saving', 'Saving...') : t('treasures.saveInsight', 'Save to Words He Gave Me')}
      </button>
      {!isPending && (
        <button
          onClick={() => onSave(null)}
          className="w-full text-center py-2.5 text-[11px] transition-colors mt-1"
          style={{ color: 'hsl(var(--muted-foreground) / 0.32)' }}
          data-testid="button-save-insight-skip-note"
        >
          {t('treasures.saveWithoutNote', 'Save without a note')}
        </button>
      )}
    </div>
  );
}

function QuestionView({
  questionText,
  setQuestionText,
  textareaRef,
  isPending,
  onBack,
  onSave,
}: {
  questionText: string;
  setQuestionText: (v: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement>;
  isPending: boolean;
  onBack: () => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="px-6 pb-6">
      <SubViewHeader onBack={onBack} label={t('treasures.questionViewHeading', 'What are you bringing before God?')} />
      <p className="text-[11px] mt-3 mb-4 leading-relaxed" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
        {t('treasures.questionHint', "What don't you understand? Ask the Holy Spirit and return when He answers.")}
      </p>
      <textarea
        ref={textareaRef}
        value={questionText}
        onChange={e => setQuestionText(e.target.value)}
        placeholder={t('treasures.questionPlaceholder', 'What does this mean? Why did this happen?...')}
        rows={4}
        className="w-full rounded-xl px-4 py-3 text-[13.5px] text-foreground resize-none outline-none transition-colors mb-4"
        style={{
          background: 'hsl(var(--muted) / 0.12)',
          border: '1px solid hsl(var(--border) / 0.20)',
          lineHeight: '1.7',
          caretColor: 'hsl(var(--primary))',
        }}
        data-testid="textarea-question"
      />
      <button
        onClick={onSave}
        disabled={!questionText.trim() || isPending}
        className="w-full py-3.5 rounded-xl text-[13px] font-semibold tracking-wide transition-all active:scale-[0.99] disabled:opacity-40 flex items-center justify-center gap-2"
        style={{
          background: questionText.trim() ? 'hsl(var(--primary) / 0.85)' : 'hsl(var(--muted) / 0.30)',
          color: questionText.trim() ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))',
        }}
        data-testid="button-submit-question"
      >
        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircleQuestion className="w-4 h-4" />}
        {isPending ? t('common.saving', 'Saving...') : t('treasures.saveQuestion', 'Save My Question')}
      </button>
    </div>
  );
}

function AnswerView({
  questions,
  questionsLoading,
  isPending,
  onBack,
  onPick,
}: {
  questions: ScriptureQuestion[] | undefined;
  questionsLoading: boolean;
  isPending: boolean;
  onBack: () => void;
  onPick: (id: number) => void;
}) {
  const { t } = useTranslation();
  const seekingQuestions = (questions || []).filter(q => q.status === 'seeking');
  return (
    <div className="px-6 pb-6">
      <SubViewHeader onBack={onBack} label="Mark as Received" />
      <p className="text-[11px] mt-3 mb-4 leading-relaxed" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
        {t('treasures.pickQuestion', 'Which question does this verse answer?')}
      </p>
      {questionsLoading && (
        <div className="flex justify-center py-6">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'hsl(44 65% 55% / 0.40)' }} />
        </div>
      )}
      {!questionsLoading && seekingQuestions.length === 0 && (
        <p className="text-[12px] text-center py-5" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
          {t('treasures.noWaitingQuestions', 'No open questions. Ask one by holding any verse.')}
        </p>
      )}
      <div className="space-y-2">
        {seekingQuestions.map(question => (
          <button
            key={question.id}
            onClick={() => onPick(question.id)}
            disabled={isPending}
            className="w-full text-left px-4 py-3.5 rounded-xl transition-all active:scale-[0.99] disabled:opacity-50"
            style={{
              background: 'hsl(220 70% 55% / 0.04)',
              border: '1px solid hsl(220 70% 55% / 0.14)',
            }}
            data-testid={`button-pick-question-${question.id}`}
          >
            {question.scriptureReference && (
              <p className="text-[9.5px] font-semibold uppercase tracking-widest mb-1" style={{ color: 'hsl(220 70% 65% / 0.55)' }}>
                {question.scriptureReference}
              </p>
            )}
            <p className="text-[13px] leading-snug" style={{ color: 'hsl(var(--foreground) / 0.80)' }}>
              {question.questionText}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

function SendView({
  friends,
  friendsLoading,
  friendsError,
  isAuthenticated,
  selectedFriendIds,
  isSending,
  selectedCount,
  onBack,
  onToggleFriend,
  onSend,
}: {
  friends: Friend[] | undefined;
  friendsLoading: boolean;
  friendsError: boolean;
  isAuthenticated: boolean;
  selectedFriendIds: Set<string>;
  isSending: boolean;
  selectedCount: number;
  onBack: () => void;
  onToggleFriend: (id: string) => void;
  onSend: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="px-6 pb-6">
      <SubViewHeader onBack={onBack} label="Send to a Friend" />
      <p className="text-[11px] mt-3 mb-4 leading-relaxed" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
        {t('treasures.selectFriends', 'Choose who to send this verse to')}
      </p>
      {!isAuthenticated && (
        <p className="text-[12px] text-center py-5" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
          {t('treasures.signInToShare', 'Sign in to share verses with friends.')}
        </p>
      )}
      {isAuthenticated && friendsLoading && (
        <div className="flex justify-center py-6">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'hsl(44 65% 55% / 0.40)' }} />
        </div>
      )}
      {isAuthenticated && !friendsLoading && !friendsError && (friends || []).length === 0 && (
        <p className="text-[12px] text-center py-5" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
          {t('treasures.noFriends', 'No friends yet. Add friends from the Friends page.')}
        </p>
      )}
      {isAuthenticated && !friendsLoading && friendsError && (
        <p className="text-[12px] text-center py-5" style={{ color: 'hsl(var(--muted-foreground) / 0.38)' }}>
          {t('treasures.couldNotLoadFriends', 'Could not load friends. Try again.')}
        </p>
      )}
      <div className="space-y-2 mb-4 overflow-y-auto" style={{ maxHeight: '40vh', WebkitOverflowScrolling: 'touch' }}>
        {(friends || []).map(friend => {
          const isSelected = selectedFriendIds.has(friend.userId);
          return (
            <button
              key={friend.userId}
              onClick={() => onToggleFriend(friend.userId)}
              disabled={isSending}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all active:scale-[0.99] disabled:opacity-50"
              style={{
                border: isSelected ? '1px solid hsl(44 65% 55% / 0.35)' : '1px solid hsl(var(--border) / 0.16)',
                background: isSelected ? 'hsl(44 65% 55% / 0.07)' : 'transparent',
              }}
              data-testid={`button-send-friend-${friend.userId}`}
            >
              {friend.profileImage ? (
                <img src={friend.profileImage} alt="" className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(var(--primary) / 0.12)' }}>
                  <span className="text-xs font-bold" style={{ color: 'hsl(var(--primary) / 0.70)' }}>
                    {(friend.displayName || friend.username || '?')[0].toUpperCase()}
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-foreground truncate">{friend.displayName || friend.username}</p>
                {friend.displayName && <p className="text-[10.5px]" style={{ color: 'hsl(var(--muted-foreground) / 0.40)' }}>@{friend.username}</p>}
              </div>
              <div
                className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center transition-all"
                style={{
                  border: isSelected ? 'none' : '1.5px solid hsl(var(--border) / 0.30)',
                  background: isSelected ? 'hsl(44 55% 45% / 0.80)' : 'transparent',
                }}
              >
                {isSelected && <Check className="w-3 h-3" style={{ color: 'hsl(30 20% 10%)' }} strokeWidth={3} />}
              </div>
            </button>
          );
        })}
      </div>
      {(friends || []).length > 0 && (
        <button
          onClick={onSend}
          disabled={selectedCount === 0 || isSending}
          className="w-full py-3.5 rounded-xl text-[13px] font-semibold tracking-wide transition-all active:scale-[0.99] disabled:opacity-40 flex items-center justify-center gap-2"
          style={{
            background: selectedCount > 0 ? 'hsl(44 55% 45% / 0.80)' : 'hsl(var(--muted) / 0.30)',
            color: selectedCount > 0 ? 'hsl(30 20% 10%)' : 'hsl(var(--muted-foreground))',
          }}
          data-testid="button-send-verse-confirm"
        >
          {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
          {isSending
            ? t('common.sending', 'Sending...')
            : selectedCount === 0
            ? t('treasures.selectFriendsAbove', 'Select friends above')
            : selectedCount === 1
            ? t('treasures.sendTo1', 'Send to 1 friend')
            : t('treasures.sendToN', { count: selectedCount })
          }
        </button>
      )}
    </div>
  );
}
