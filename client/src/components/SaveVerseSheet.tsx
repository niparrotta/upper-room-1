import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { BookMarked, Send, X, Check, Loader2, BookOpen, MessageSquare } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";

interface VerseCollection {
  id: number;
  name: string;
  verseCount: number;
}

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
  initialView?: 'main' | 'save' | 'send';
}

type View = 'main' | 'save' | 'send';

export function SaveVerseSheet({ open, onClose, verseText, bookName, chapter, verseReference, initialView = 'main' }: SaveVerseSheetProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [view, setView] = useState<View>(initialView);
  const [done, setDone] = useState<'saved' | 'sent' | null>(null);
  const [selectedFriendIds, setSelectedFriendIds] = useState<Set<string>>(new Set());
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (open) {
      setView(initialView);
      setDone(null);
      setSelectedFriendIds(new Set());
      setIsSending(false);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open, initialView]);

  const { data: collections, isLoading: collectionsLoading } = useQuery<VerseCollection[]>({
    queryKey: ['/api/verse-collections'],
    enabled: open && view === 'save',
  });

  const { data: friends, isLoading: friendsLoading } = useQuery<Friend[]>({
    queryKey: ['/api/social/friends'],
    enabled: open && view === 'send',
  });

  const saveMutation = useMutation({
    mutationFn: (collectionId: number) =>
      apiRequest('POST', '/api/saved-verses', { collectionId, verseText, bookName, chapter, verseReference }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
      setDone('saved');
      setTimeout(onClose, 1200);
    },
    onError: () => toast({ description: 'Could not save verse. Try again.' }),
  });

  const toggleFriend = (userId: string) => {
    setSelectedFriendIds(prev => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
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
      setTimeout(onClose, 1200);
    } catch {
      toast({ description: 'Could not send verse to one or more friends. Try again.' });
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

        {done === 'saved' && (
          <div className="px-5 py-4 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
              <Check className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm font-medium text-foreground">Verse saved</p>
          </div>
        )}

        {done === 'sent' && (
          <div className="px-5 py-4 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
              <Check className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm font-medium text-foreground">
              {selectedCount > 1 ? `Verse sent to ${selectedCount} friends` : 'Verse sent'}
            </p>
          </div>
        )}

        {!done && view === 'main' && (
          <div className="px-4 pb-1 space-y-2">
            <button
              onClick={() => setView('save')}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-colors active:bg-primary/10"
              style={{ border: '1px solid hsl(var(--border) / 0.25)', background: 'hsl(var(--primary) / 0.04)' }}
              data-testid="button-save-to-folder"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <BookMarked className="w-4 h-4 text-primary/70" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Save to Folder</p>
                <p className="text-xs text-muted-foreground/55 mt-0.5">Questions or Messages from FATHER</p>
              </div>
            </button>

            <button
              onClick={() => setView('send')}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-colors active:bg-primary/10"
              style={{ border: '1px solid hsl(var(--border) / 0.25)', background: 'hsl(var(--primary) / 0.04)' }}
              data-testid="button-send-to-friend"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Send className="w-4 h-4 text-primary/70" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Send to Friends</p>
                <p className="text-xs text-muted-foreground/55 mt-0.5">Share this verse in Messages</p>
              </div>
            </button>
          </div>
        )}

        {!done && view === 'save' && (
          <div className="px-4 pb-1">
            <button
              onClick={() => setView('main')}
              className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-foreground mb-3 px-1 transition-colors"
            >
              <X className="w-3 h-3" /> Back
            </button>
            <p className="text-xs font-semibold text-muted-foreground/50 uppercase tracking-widest mb-3 px-1">Choose a folder</p>
            {collectionsLoading && (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary/50" /></div>
            )}
            {(collections || []).map((col) => (
              <button
                key={col.id}
                onClick={() => { if (!saveMutation.isPending) saveMutation.mutate(col.id); }}
                disabled={saveMutation.isPending}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left mb-2 transition-colors active:bg-primary/10 disabled:opacity-50"
                style={{ border: '1px solid hsl(var(--border) / 0.25)', background: 'hsl(var(--primary) / 0.04)' }}
                data-testid={`button-collection-${col.id}`}
              >
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin text-primary/60" /> : <BookOpen className="w-4 h-4 text-primary/70" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{col.name}</p>
                  <p className="text-xs text-muted-foreground/50 mt-0.5">{col.verseCount} {col.verseCount === 1 ? 'verse' : 'verses'}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {!done && view === 'send' && (
          <div className="px-4 pb-2">
            <button
              onClick={() => setView('main')}
              className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-foreground mb-3 px-1 transition-colors"
            >
              <X className="w-3 h-3" /> Back
            </button>

            <p className="text-xs font-semibold text-muted-foreground/50 uppercase tracking-widest mb-3 px-1">
              Select friends to send to
            </p>

            {friendsLoading && (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary/50" /></div>
            )}

            {(friends || []).length === 0 && !friendsLoading && (
              <p className="text-sm text-muted-foreground/50 text-center py-4">No friends yet. Add friends from the Friends page.</p>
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
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {isSending
                  ? 'Sending...'
                  : selectedCount === 0
                  ? 'Select friends above'
                  : selectedCount === 1
                  ? 'Send to 1 friend'
                  : `Send to ${selectedCount} friends`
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
