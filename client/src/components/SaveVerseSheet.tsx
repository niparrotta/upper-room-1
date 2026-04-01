import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { BookMarked, Send, X, Check, Loader2, MessageCircleQuestion, Sparkles, Reply } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";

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
type DoneState = 'saved-insight' | 'saved-question' | 'sent' | 'answered-question' | null;

export function SaveVerseSheet({ open, onClose, verseText, bookName, chapter, verseReference, initialView, preselectedFriendId }: SaveVerseSheetProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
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
      setTimeout(() => textareaRef.current?.focus(), 150);
    }
    if (view === 'insight-note' && insightNoteRef.current) {
      setTimeout(() => insightNoteRef.current?.focus(), 150);
    }
  }, [view]);

  const { data: friends, isLoading: friendsLoading } = useQuery<Friend[]>({
    queryKey: ['/api/social/friends'],
    enabled: open && view === 'send',
  });

  const { data: questions, isLoading: questionsLoading } = useQuery<ScriptureQuestion[]>({
    queryKey: ['/api/scripture-questions'],
    enabled: open && view === 'answer',
  });

  const answerMutation = useMutation({
    mutationFn: (questionId: number) =>
      apiRequest('PATCH', `/api/scripture-questions/${questionId}`, {
        answerText: `${verseReference}\n\n${verseText}`,
        status: 'answered',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setDone('answered-question');
      setTimeout(onClose, 1300);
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
      setTimeout(onClose, 1300);
    },
    onError: () => toast({ description: t('treasures.saveError', 'Could not save. Try again.') }),
  });

  const questionMutation = useMutation({
    mutationFn: () =>
      apiRequest('POST', '/api/scripture-questions', {
        scriptureReference: verseReference,
        bookName,
        chapter,
        questionText: questionText.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setDone('saved-question');
      setTimeout(onClose, 1300);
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
      setTimeout(onClose, 1300);
    } catch {
      toast({ description: t('treasures.sendError', 'Could not send to one or more friends. Try again.') });
      setIsSending(false);
    }
  };

  if (!open) return null;

  const selectedCount = selectedFriendIds.size;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[9998] bg-black/60"
        style={{ animation: 'encourage-fade-in 0.2s ease-out forwards' }}
        onClick={onClose}
        aria-hidden
      />
      <div
        className="fixed bottom-0 left-0 right-0 z-[9999]"
        style={{
          background: 'hsl(var(--card) / 0.98)',
          borderTop: '1px solid hsl(var(--border) / 0.18)',
          borderRadius: '1.25rem 1.25rem 0 0',
          backdropFilter: 'blur(16px)',
          animation: 'encourage-sheet-up 0.26s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 1.25rem)',
          maxHeight: '85vh',
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="w-8 h-[3px] rounded-full bg-border/30" />
        </div>

        <div className="px-5 pt-2 pb-3 flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-semibold text-primary/60 uppercase tracking-widest mb-1">
              {verseReference}
            </p>
            <p className="text-sm text-foreground/80 leading-relaxed line-clamp-3 italic">
              "{verseText}"
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-muted-foreground/50 hover:text-foreground transition-colors flex-shrink-0 mt-0.5">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full h-px bg-border/15 mx-0 mb-3" />

        {done === 'saved-insight' && (
          <div className="px-5 py-5 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
              <Check className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm font-medium text-foreground">{t('treasures.insightSaved', 'Saved to HIS MESSAGE TO ME')}</p>
          </div>
        )}

        {done === 'saved-question' && (
          <div className="px-5 py-5 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
              <Check className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm font-medium text-foreground">{t('treasures.questionSaved', 'Question saved')}</p>
            <p className="text-xs text-muted-foreground/50 text-center">{t('treasures.questionSavedDesc', 'You can return anytime to add an answer.')}</p>
          </div>
        )}

        {done === 'sent' && (
          <div className="px-5 py-5 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
              <Check className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm font-medium text-foreground">
              {selectedCount > 1 ? `Verse sent to ${selectedCount} friends` : t('treasures.verseSent', 'Verse sent')}
            </p>
          </div>
        )}

        {done === 'answered-question' && (
          <div className="px-5 py-5 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'hsl(220 70% 55% / 0.15)' }}>
              <Check className="w-5 h-5" style={{ color: 'hsl(220 70% 65%)' }} />
            </div>
            <p className="text-sm font-medium text-foreground">{t('treasures.questionAnsweredWithVerse', 'Question answered with scripture')}</p>
          </div>
        )}

        {!done && view === 'main' && (
          <div className="px-4 pb-2 space-y-2">
            <button
              onClick={() => setView('insight-note')}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-all active:scale-[0.98]"
              style={{ border: '1px solid hsl(45 55% 45% / 0.25)', background: 'hsl(45 55% 45% / 0.05)' }}
              data-testid="button-save-insight"
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(45 55% 45% / 0.15)' }}>
                <Sparkles className="w-4 h-4" style={{ color: 'hsl(45 65% 62%)' }} />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{t('treasures.godShowedMe', 'God showed me something')}</p>
                <p className="text-xs text-muted-foreground/55 mt-0.5">{t('treasures.godShowedMeDesc', 'Save this verse as a message received')}</p>
              </div>
            </button>

            <button
              onClick={() => setView('question')}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-all active:scale-[0.98]"
              style={{ border: '1px solid hsl(var(--border) / 0.25)', background: 'hsl(var(--primary) / 0.04)' }}
              data-testid="button-ask-question"
            >
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <MessageCircleQuestion className="w-4 h-4 text-primary/70" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{t('treasures.askQuestion', 'Ask a Question')}</p>
                <p className="text-xs text-muted-foreground/55 mt-0.5">{t('treasures.askQuestionDesc', 'Something you don\'t understand — ask the Holy Spirit')}</p>
              </div>
            </button>

            <button
              onClick={() => setView('send')}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-all active:scale-[0.98]"
              style={{ border: '1px solid hsl(var(--border) / 0.20)', background: 'transparent' }}
              data-testid="button-send-to-friend"
            >
              <div className="w-9 h-9 rounded-xl bg-muted/20 flex items-center justify-center flex-shrink-0">
                <Send className="w-4 h-4 text-muted-foreground/60" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground/80">{t('treasures.sendToFriend', 'Send to a Friend')}</p>
                <p className="text-xs text-muted-foreground/45 mt-0.5">{t('treasures.sendToFriendDesc', 'Share this verse in Messages')}</p>
              </div>
            </button>

            <button
              onClick={() => setView('answer')}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-all active:scale-[0.98]"
              style={{ border: '1px solid hsl(220 70% 55% / 0.22)', background: 'hsl(220 70% 55% / 0.05)' }}
              data-testid="button-answer-question"
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(220 70% 55% / 0.12)' }}>
                <Reply className="w-4 h-4" style={{ color: 'hsl(220 70% 65%)' }} />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{t('treasures.answerWithScripture', 'Answer a question with this verse')}</p>
                <p className="text-xs text-muted-foreground/55 mt-0.5">{t('treasures.answerWithScriptureDesc', "Use this scripture as the Holy Spirit's answer")}</p>
              </div>
            </button>
          </div>
        )}

        {!done && view === 'question' && (
          <div className="px-4 pb-2">
            <button
              onClick={() => setView('main')}
              className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-foreground mb-4 px-1 transition-colors"
            >
              <X className="w-3 h-3" /> {t('common.back', 'Back')}
            </button>

            <div className="mb-3">
              <p className="text-xs font-semibold text-muted-foreground/50 uppercase tracking-widest mb-1 px-1">
                {t('treasures.yourQuestion', 'Your Question')}
              </p>
              <p className="text-[11px] px-1 mb-3" style={{ color: 'hsl(var(--muted-foreground) / 0.40)' }}>
                {t('treasures.questionHint', 'What don\'t you understand? Ask the Holy Spirit and return when He answers.')}
              </p>
              <textarea
                ref={textareaRef}
                value={questionText}
                onChange={e => setQuestionText(e.target.value)}
                placeholder={t('treasures.questionPlaceholder', 'What does this mean? Why did this happen?...')}
                rows={4}
                className="w-full rounded-xl px-4 py-3 text-sm text-foreground resize-none outline-none transition-colors"
                style={{
                  background: 'hsl(var(--muted) / 0.15)',
                  border: '1px solid hsl(var(--border) / 0.30)',
                  lineHeight: '1.6',
                  caretColor: 'hsl(var(--primary))',
                }}
                data-testid="textarea-question"
              />
            </div>

            <button
              onClick={() => { if (questionText.trim()) questionMutation.mutate(); }}
              disabled={!questionText.trim() || questionMutation.isPending}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all active:scale-[0.98] disabled:opacity-40"
              style={{
                background: questionText.trim() ? 'hsl(var(--primary))' : 'hsl(var(--muted) / 0.3)',
                color: questionText.trim() ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))',
              }}
              data-testid="button-submit-question"
            >
              {questionMutation.isPending
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <MessageCircleQuestion className="w-4 h-4" />
              }
              {questionMutation.isPending
                ? t('common.saving', 'Saving...')
                : t('treasures.saveQuestion', 'Save My Question')
              }
            </button>
          </div>
        )}

        {!done && view === 'insight-note' && (
          <div className="px-4 pb-2">
            <button
              onClick={() => setView('main')}
              className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-foreground mb-4 px-1 transition-colors"
            >
              <X className="w-3 h-3" /> {t('common.back', 'Back')}
            </button>

            <div className="mb-3">
              <p className="text-xs font-semibold uppercase tracking-widest mb-1 px-1" style={{ color: 'hsl(45 65% 62% / 0.70)' }}>
                {t('treasures.whatFatherShowedYou', 'What did FATHER show you?')}
              </p>
              <p className="text-[11px] px-1 mb-3" style={{ color: 'hsl(var(--muted-foreground) / 0.40)' }}>
                {t('treasures.insightNoteHint', 'Write a personal reflection before saving. This is optional.')}
              </p>
              <textarea
                ref={insightNoteRef}
                value={insightNote}
                onChange={e => setInsightNote(e.target.value)}
                placeholder={t('treasures.insightNotePlaceholder', 'What did HE reveal to you through this verse?...')}
                rows={4}
                className="w-full rounded-xl px-4 py-3 text-sm text-foreground resize-none outline-none transition-colors"
                style={{
                  background: 'hsl(45 30% 45% / 0.06)',
                  border: '1px solid hsl(45 55% 45% / 0.28)',
                  lineHeight: '1.6',
                  caretColor: 'hsl(45 65% 62%)',
                }}
                data-testid="textarea-insight-note"
              />
            </div>

            <button
              onClick={() => insightMutation.mutate(insightNote.trim() || null)}
              disabled={insightMutation.isPending}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all active:scale-[0.98] disabled:opacity-50 mb-2"
              style={{ background: 'hsl(45 55% 45% / 0.85)', color: 'hsl(30 20% 10%)' }}
              data-testid="button-save-insight-with-note"
            >
              {insightMutation.isPending
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Sparkles className="w-4 h-4" />
              }
              {insightMutation.isPending
                ? t('common.saving', 'Saving...')
                : t('treasures.saveInsight', 'Save to HIS MESSAGE TO ME')
              }
            </button>

            {!insightMutation.isPending && (
              <button
                onClick={() => insightMutation.mutate(null)}
                className="w-full text-center py-2 text-xs transition-colors"
                style={{ color: 'hsl(var(--muted-foreground) / 0.40)' }}
                data-testid="button-save-insight-skip-note"
              >
                {t('treasures.saveWithoutNote', 'Save without a note')}
              </button>
            )}
          </div>
        )}

        {!done && view === 'answer' && (
          <div className="px-4 pb-2">
            <button
              onClick={() => setView('main')}
              className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-foreground mb-4 px-1 transition-colors"
            >
              <X className="w-3 h-3" /> {t('common.back', 'Back')}
            </button>

            <p className="text-xs font-semibold text-muted-foreground/50 uppercase tracking-widest mb-3 px-1">
              {t('treasures.pickQuestion', 'Which question does this answer?')}
            </p>

            {questionsLoading && (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary/50" /></div>
            )}

            {!questionsLoading && (questions || []).filter(q => q.status === 'waiting').length === 0 && (
              <p className="text-sm text-muted-foreground/50 text-center py-4">
                {t('treasures.noWaitingQuestions', 'No open questions. Ask one by holding any verse.')}
              </p>
            )}

            <div className="space-y-2">
              {(questions || []).filter(q => q.status === 'waiting').map((question) => (
                <button
                  key={question.id}
                  onClick={() => { if (!answerMutation.isPending) answerMutation.mutate(question.id); }}
                  disabled={answerMutation.isPending}
                  className="w-full flex items-start gap-3 px-4 py-3.5 rounded-xl text-left transition-all active:scale-[0.98] disabled:opacity-50"
                  style={{ border: '1px solid hsl(220 70% 55% / 0.20)', background: 'hsl(220 70% 55% / 0.04)' }}
                  data-testid={`button-pick-question-${question.id}`}
                >
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'hsl(220 70% 55% / 0.12)' }}>
                    {answerMutation.isPending
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'hsl(220 70% 65%)' }} />
                      : <MessageCircleQuestion className="w-3.5 h-3.5" style={{ color: 'hsl(220 70% 65%)' }} />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    {question.scriptureReference && (
                      <p className="text-[10px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: 'hsl(220 70% 65% / 0.7)' }}>
                        {question.scriptureReference}
                      </p>
                    )}
                    <p className="text-sm text-foreground/85 leading-snug line-clamp-3">{question.questionText}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {!done && view === 'send' && (
          <div className="px-4 pb-2">
            <button
              onClick={() => setView('main')}
              className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-foreground mb-3 px-1 transition-colors"
            >
              <X className="w-3 h-3" /> {t('common.back', 'Back')}
            </button>

            <p className="text-xs font-semibold text-muted-foreground/50 uppercase tracking-widest mb-3 px-1">
              {t('treasures.selectFriends', 'Select friends to send to')}
            </p>

            {friendsLoading && (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary/50" /></div>
            )}

            {(friends || []).length === 0 && !friendsLoading && (
              <p className="text-sm text-muted-foreground/50 text-center py-4">
                {t('treasures.noFriends', 'No friends yet. Add friends from the Friends page.')}
              </p>
            )}

            <div className="space-y-2 mb-4">
              {(friends || []).map((friend) => {
                const isSelected = selectedFriendIds.has(friend.userId);
                return (
                  <button
                    key={friend.userId}
                    onClick={() => toggleFriend(friend.userId)}
                    disabled={isSending}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all active:scale-[0.98] disabled:opacity-50"
                    style={{
                      border: isSelected
                        ? '1px solid hsl(var(--primary) / 0.50)'
                        : '1px solid hsl(var(--border) / 0.25)',
                      background: isSelected
                        ? 'hsl(var(--primary) / 0.08)'
                        : 'hsl(var(--primary) / 0.02)',
                    }}
                    data-testid={`button-send-friend-${friend.userId}`}
                  >
                    {friend.profileImage ? (
                      <img src={friend.profileImage} alt="" className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-primary/70">
                          {(friend.displayName || friend.username || '?')[0].toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{friend.displayName || friend.username}</p>
                      {friend.displayName && <p className="text-xs text-muted-foreground/50">@{friend.username}</p>}
                    </div>
                    <div
                      className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center transition-all"
                      style={{
                        border: isSelected ? 'none' : '1.5px solid hsl(var(--border) / 0.35)',
                        background: isSelected ? 'hsl(var(--primary))' : 'transparent',
                      }}
                    >
                      {isSelected && <Check className="w-3 h-3 text-primary-foreground" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>

            {(friends || []).length > 0 && (
              <button
                onClick={handleSendToSelected}
                disabled={selectedCount === 0 || isSending}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all active:scale-[0.98] disabled:opacity-40"
                style={{
                  background: selectedCount > 0 ? 'hsl(var(--primary))' : 'hsl(var(--muted) / 0.3)',
                  color: selectedCount > 0 ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))',
                }}
                data-testid="button-send-verse-confirm"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {isSending
                  ? t('common.sending', 'Sending...')
                  : selectedCount === 0
                  ? t('treasures.selectFriendsAbove', 'Select friends above')
                  : selectedCount === 1
                  ? t('treasures.sendTo1', 'Send to 1 friend')
                  : t('treasures.sendToN', `Send to ${selectedCount} friends`)
                }
              </button>
            )}
          </div>
        )}
      </div>
    </>,
    document.body
  );
}
