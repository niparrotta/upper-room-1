import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { EncourageSheet } from "@/components/EncourageSheet";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, UserPlus, Search, Users, Bell, Heart, CheckCircle, X, Flame, ChevronLeft, ChevronRight, BookMarked, Trash2, Radio, Share2, BookmarkPlus, Sparkles, MessageCircleQuestion, Check, Copy, Mail, Phone, Link, UserRound } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { getTitleInfo, getTitleI18nKey, getTitleStyle } from "@/lib/badges";
import { getLoginUrl } from "@/lib/auth-utils";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { parseApiError } from "@/lib/feedback";
import { StageAvatar } from "@/components/StageAvatar";
import { translateVerseReference } from "@/lib/bookUtils";


const ENCOURAGE_MESSAGES = [
  "Keep going",
  "Stay faithful",
  "Return to the Word",
  "You are doing well",
  "Today's reading is waiting for you",
];

const MSG_I18N_KEYS: Record<string, string> = {
  "Keep going": "notifications.encouragementMessages.keepGoing",
  "Stay faithful": "notifications.encouragementMessages.stayFaithful",
  "Return to the Word": "notifications.encouragementMessages.returnToWord",
  "You are doing well": "notifications.encouragementMessages.doingWell",
  "Today's reading is waiting for you": "notifications.encouragementMessages.readingWaiting",
  "Jump back in today": "notifications.encouragementMessages.keepGoing",
  "You are doing great": "notifications.encouragementMessages.doingWell",
};

interface FriendProgress {
  userId: string;
  username: string;
  displayName: string | null;
  profileImage: string | null;
  bio: string | null;
  currentStreak: number;
  journeyScore: number;
  activeToday: boolean;
  lastListenedAt: string | null;
  bibleCompletions: number;
  currentTitle: string;
  currentStage: number;
  badges: { id: string; unlockedAt: string }[];
}

interface PendingRequest {
  id: number;
  userId: string;
  friendId: string;
  status: string;
  createdAt: string;
  senderName: string;
}

interface AppNotification {
  id: number;
  type: string;
  fromUserId: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
  senderName: string | null;
  senderImage: string | null;
  pendingFriendId: number | null;
}


function FriendCard({ friend }: { friend: FriendProgress }) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const [showMessages, setShowMessages] = useState(false);
  const [encouraged, setEncouraged] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);

  const isActive = friend.activeToday;
  const titleName = friend.currentTitle || 'Seeker';
  const titleInfo = getTitleInfo(titleName);
  const tTitle = t(getTitleI18nKey(titleName), titleName);
  const ts = getTitleStyle(titleName);

  const encourageMutation = useMutation({
    mutationFn: (message: string) =>
      apiRequest("POST", "/api/social/encourage", { toUserId: friend.userId, message }),
    onSuccess: () => {
      setShowMessages(false);
      setEncouraged(true);
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 600);
      setTimeout(() => setEncouraged(false), 3000);
      toast({ description: t('friends.encouragedConfirmation', 'Encouragement sent') });
    },
    onError: (err: any) => {
      toast({ description: parseApiError(err, t('friends.couldNotSendEncouragement', 'Could not send encouragement')) });
    },
  });

  const goToProfile = () => navigate(`/user/${friend.userId}?from=/friends`);

  const identityLine = (() => {
    const raw = friend.bio?.trim();
    if (raw) return raw.length > 40 ? raw.slice(0, 40).trimEnd() + '\u2026' : raw;
    return t('userProfile.showingUpInWord', 'Showing up in the Word');
  })();

  return (
    <div
      className={`relative rounded-xl border backdrop-blur-sm transition-all duration-150 cursor-pointer active:scale-[0.985] hover:bg-card ${
        isActive ? 'bg-card/90' : 'bg-card/70'
      }`}
      style={
        isActive
          ? { borderColor: 'hsl(142 70% 45% / 0.22)', boxShadow: ts.boxShadow ?? undefined }
          : { borderColor: ts.borderColor || 'hsl(var(--border) / 0.5)', boxShadow: ts.boxShadow ?? undefined }
      }
      onClick={goToProfile}
      data-testid={`card-friend-${friend.userId}`}
    >
      {isActive && (
        <div className="absolute left-0 top-3 bottom-3 w-[2px] bg-green-500/30 rounded-full" />
      )}

      <div className="flex items-center gap-3 px-4 py-3.5">
        <div className={`flex-shrink-0 ${isActive ? '' : 'opacity-75'}`} data-testid={`avatar-friend-${friend.userId}`}>
          <StageAvatar
            src={friend.profileImage}
            name={friend.displayName || friend.username}
            title={friend.currentTitle || 'Seeker'}
            size="lg"
          />
        </div>

        <div className="flex-1 min-w-0">
          <span
            className="font-semibold text-sm truncate block text-foreground"
            data-testid={`text-friend-name-${friend.userId}`}
          >
            {friend.displayName || friend.username}
          </span>

          <p
            className={`text-[11px] truncate leading-snug mt-0.5 ${isActive ? 'text-muted-foreground/70' : 'text-muted-foreground/60'}`}
            data-testid={`text-friend-identity-${friend.userId}`}
          >
            {identityLine}
          </p>

          <div className="flex items-center gap-2 mt-1.5">
            <span
              className={`text-[10px] ${isActive ? 'text-primary/60' : 'text-muted-foreground/45'}`}
              data-testid={`text-friend-title-${friend.userId}`}
            >
              {tTitle} · {t('titles.stage', 'Stage')} {friend.currentStage ?? 1}
            </span>
            {friend.currentStreak > 0 && (
              <span className="flex items-center gap-0.5 text-xs font-medium text-orange-400/75" data-testid={`text-streak-${friend.userId}`}>
                <Flame className="w-3 h-3" />
                {friend.currentStreak}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); if (!encouraged) setShowMessages(v => !v); }}
            disabled={encourageMutation.isPending || encouraged}
            className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border transition-all duration-200 ${
              encouraged
                ? 'bg-transparent border-border/20 text-muted-foreground/40'
                : encourageMutation.isPending
                ? 'border-primary/10 text-muted-foreground opacity-50'
                : 'border-primary/40 text-primary/80 hover:bg-primary/10 hover:border-primary/60 active:scale-95'
            }`}
            data-testid={`button-encourage-${friend.userId}`}
          >
            <Heart className={`w-3 h-3 transition-all duration-200 ${
              heartBurst ? 'scale-150 fill-primary text-primary' : ''
            } ${encourageMutation.isPending ? 'animate-pulse' : ''}`} />
            <span>{encouraged ? t('friends.encouraged') : t('friends.encourage')}</span>
          </button>

          {showMessages && !encouraged && (() => {
            const translatedMessages = ENCOURAGE_MESSAGES.map(m => rawT(MSG_I18N_KEYS[m] || m, m));
            const translatedToCanonical: Record<string, string> = {};
            ENCOURAGE_MESSAGES.forEach(m => {
              translatedToCanonical[rawT(MSG_I18N_KEYS[m] || m, m)] = m;
            });
            return (
              <EncourageSheet
                messages={translatedMessages}
                onSelect={(translatedMsg) => encourageMutation.mutate(translatedToCanonical[translatedMsg] || translatedMsg)}
                onClose={() => setShowMessages(false)}
                isPending={encourageMutation.isPending}
                recipientName={friend.displayName || friend.username}
              />
            );
          })()}

          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/25" data-testid={`icon-friend-chevron-${friend.userId}`} />
        </div>
      </div>
    </div>
  );
}

function relativeTime(dateStr: string, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const ms = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(ms / 60_000);
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(ms / 86_400_000);
  if (mins < 1) return t('friends.justNow');
  if (mins < 60) return t('friends.minutesAgo', { count: mins });
  if (hours < 24) return t('friends.hoursAgo', { count: hours });
  if (days === 1) return t('friends.yesterdayRelative');
  return t('friends.daysAgo', { count: days });
}

function dayGroup(dateStr: string): 'todayGroup' | 'yesterdayGroup' | 'earlierGroup' {
  const now = new Date();
  const d = new Date(dateStr);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yestStart = new Date(todayStart.getTime() - 86_400_000);
  if (d >= todayStart) return 'todayGroup';
  if (d >= yestStart) return 'yesterdayGroup';
  return 'earlierGroup';
}

function NotifAvatar({ name, src }: { name: string | null; src: string | null }) {
  if (src) {
    return <img src={src} alt={name || ''} className="w-9 h-9 rounded-full object-cover border border-primary/20 flex-shrink-0" />;
  }
  const initials = name ? name.split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() : '?';
  return (
    <div className="w-9 h-9 rounded-full bg-primary/15 border border-primary/20 flex items-center justify-center flex-shrink-0">
      <span className="text-xs font-bold text-primary">{initials}</span>
    </div>
  );
}

function NotificationItem({ n, onRespond }: { n: AppNotification; onRespond: (pendingId: number, status: 'accepted' | 'declined') => void }) {
  const [, navigate] = useLocation();
  const { t: rawT } = useTranslation();
  const t = (key: string, opts?: Record<string, unknown> | string): string => {
    if (typeof opts === 'string') return rawT(key, { defaultValue: opts }) as string;
    return rawT(key, (opts ?? {}) as Record<string, unknown>) as string;
  };
  const isEncourage = n.type === 'encouragement';
  const isRequest = n.type === 'friend_request';
  const isAccepted = n.type === 'friend_accepted';
  const isVerseReaction = n.type === 'verse_reaction';

  const name = n.senderName || t('friends.sentRequest');
  const firstName = name.split(' ')[0];

  let borderClass = 'border-primary/10';
  if (isEncourage) borderClass = 'border-primary/30';
  if (isAccepted) borderClass = 'border-green-500/20';
  if (isVerseReaction) borderClass = 'border-primary/20';

  const isTappable = (isEncourage || isAccepted || isVerseReaction) && !!n.fromUserId;

  const handleTap = () => {
    if (isTappable) navigate(`/user/${n.fromUserId}?from=/friends`);
  };

  return (
    <div
      className={`flex gap-3 p-3.5 rounded-2xl border bg-card/60 backdrop-blur-sm transition-colors active:scale-[0.99] ${borderClass} ${isTappable ? 'cursor-pointer hover:bg-primary/5' : ''} ${!n.isRead ? 'ring-1 ring-primary/15' : ''}`}
      onClick={handleTap}
      data-testid={`notification-${n.id}`}
    >
      <div className="relative flex-shrink-0">
        <NotifAvatar name={n.senderName} src={n.senderImage} />
        {isEncourage && (
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-primary rounded-full flex items-center justify-center">
            <Heart className="w-2.5 h-2.5 text-primary-foreground fill-primary-foreground" />
          </span>
        )}
        {isRequest && (
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-muted rounded-full flex items-center justify-center border border-border">
            <UserPlus className="w-2.5 h-2.5 text-muted-foreground" />
          </span>
        )}
        {isAccepted && (
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-green-500/80 rounded-full flex items-center justify-center">
            <CheckCircle className="w-2.5 h-2.5 text-white" />
          </span>
        )}
        {isVerseReaction && (
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-card rounded-full flex items-center justify-center border border-border text-[10px] leading-none">
            {n.message || '❤️'}
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            {isEncourage ? (
              <>
                <p className="text-sm text-foreground leading-snug">
                  {t('notifications.encouraged', { name })}
                </p>
                {n.message && (
                  <p className="text-xs text-muted-foreground/65 mt-1 leading-snug pl-0.5 italic">
                    &ldquo;{MSG_I18N_KEYS[n.message] ? t(MSG_I18N_KEYS[n.message], n.message) : n.message}&rdquo;
                  </p>
                )}
              </>
            ) : isRequest ? (
              <p className="text-sm text-foreground leading-snug">
                {t('notifications.friendRequest', { name })}
              </p>
            ) : isAccepted ? (
              <p className="text-sm text-foreground leading-snug">
                {t('notifications.friendAccepted', { name })}
              </p>
            ) : isVerseReaction ? (
              <p className="text-sm text-foreground leading-snug">
                {t('notifications.verseReaction', { name, reaction: n.message || '❤️', defaultValue: `${name} reacted ${n.message || '❤️'} to your verse` })}
              </p>
            ) : (
              <p className="text-sm text-foreground leading-snug">{n.message}</p>
            )}
          </div>
          <span className="text-[10px] text-muted-foreground/35 whitespace-nowrap flex-shrink-0 mt-0.5">
            {relativeTime(n.createdAt, t)}
          </span>
        </div>

        {isRequest && n.pendingFriendId && (
          <div className="flex gap-2 mt-2.5">
            <button
              onClick={(e) => { e.stopPropagation(); onRespond(n.pendingFriendId!, 'accepted'); }}
              className="flex-1 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity"
              data-testid={`button-accept-notif-${n.id}`}
            >
              {t('friends.accept')}
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onRespond(n.pendingFriendId!, 'declined'); }}
              className="flex-1 py-1.5 rounded-xl bg-muted text-muted-foreground text-xs font-medium hover:text-foreground transition-colors"
              data-testid={`button-ignore-notif-${n.id}`}
            >
              {t('friends.ignore')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function NotificationsSection() {
  const { data, isLoading } = useQuery<{ notifications: AppNotification[]; unreadCount: number }>({
    queryKey: ['/api/social/notifications'],
  });
  const { toast } = useToast();
  const { t } = useTranslation();

  const markReadMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/social/notifications/read", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/social/notifications'] }),
  });

  const respondMutation = useMutation({
    mutationFn: ({ friendId, status }: { friendId: number; status: string }) =>
      apiRequest("POST", "/api/social/friends/respond", { friendId, status }),
    onSuccess: (_, vars) => {
      toast({ description: vars.status === 'accepted' ? t('friends.friendRequestAccepted') : t('friends.friendRequestIgnored') });
      queryClient.invalidateQueries({ queryKey: ['/api/social/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends/pending'] });
    },
    onError: () => toast({ description: t('friends.somethingWentWrong') }),
  });

  useEffect(() => {
    if (data && data.unreadCount > 0) markReadMutation.mutate();
  }, [data?.unreadCount]);

  if (isLoading) return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;

  if (!data?.notifications?.length) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">{t('friends.noNotificationsYet')}</p>
      </div>
    );
  }

  const notifs = data.notifications;
  const groupKeys = ['todayGroup', 'yesterdayGroup', 'earlierGroup'] as const;
  const groups: Array<{ key: typeof groupKeys[number]; items: AppNotification[] }> = [];
  for (const key of groupKeys) {
    const items = notifs.filter(n => dayGroup(n.createdAt) === key);
    if (items.length) groups.push({ key, items });
  }

  return (
    <div className="space-y-5">
      {groups.map(({ key, items }) => (
        <div key={key}>
          <p className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-2 px-1">{t(`friends.${key}`)}</p>
          <div className="space-y-2">
            {items.map(n => (
              <NotificationItem
                key={n.id}
                n={n}
                onRespond={(pendingId, status) => respondMutation.mutate({ friendId: pendingId, status })}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const CONTACT_SYNC_CACHE_PREFIX = 'contactSync_v2_';
/** How long a successful contact sync is considered fresh. Adjust to change re-sync frequency. */
const CONTACT_SYNC_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

type ContactMatch = { userId: string; displayName: string; profileImage: string | null };
interface ContactSyncCache { syncedAt: number; matches: ContactMatch[] }

function contactSyncCacheKey(userId: string): string {
  return `${CONTACT_SYNC_CACHE_PREFIX}${userId}`;
}

function readContactSyncCache(userId: string | undefined | null): ContactSyncCache | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(contactSyncCacheKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as ContactSyncCache;
  } catch {
    return null;
  }
}

function writeContactSyncCache(userId: string, matches: ContactMatch[]): void {
  try {
    localStorage.setItem(contactSyncCacheKey(userId), JSON.stringify({ syncedAt: Date.now(), matches }));
  } catch {}
}

function isCacheValid(cache: ContactSyncCache | null): boolean {
  if (!cache) return false;
  return Date.now() - cache.syncedAt < CONTACT_SYNC_TTL_MS;
}

export default function Friends() {
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const { t: rawT } = useTranslation();
  const t = (key: string, fallbackOrOpts?: string | Record<string, unknown>, opts?: Record<string, unknown>): string => {
    if (opts !== undefined) return rawT(key, { defaultValue: fallbackOrOpts as string, ...opts }) as string;
    if (typeof fallbackOrOpts === 'string') return rawT(key, { defaultValue: fallbackOrOpts }) as string;
    return rawT(key, (fallbackOrOpts ?? {}) as Record<string, unknown>) as string;
  };
  const [, navigateTo] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<'friends' | 'notifications' | 'messages'>('friends');

  const { data: friends, isLoading: friendsLoading } = useQuery<FriendProgress[]>({
    queryKey: ['/api/social/friends'],
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const { data: pending } = useQuery<PendingRequest[]>({
    queryKey: ['/api/social/friends/pending'],
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const { data: notifData } = useQuery<{ unreadCount: number }>({
    queryKey: ['/api/social/notifications'],
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  const { data: verseMessages } = useQuery<Array<{
    id: number;
    fromUserId: string;
    senderName: string | null;
    senderImage: string | null;
    verseText: string;
    verseReference: string;
    bookName: string;
    chapter: number;
    sentAt: string;
    isRead: boolean;
    reaction: string | null;
  }>>({
    queryKey: ['/api/verse-messages/received'],
    enabled: isAuthenticated,
  });

  const unreadVerseCount = (verseMessages || []).filter(m => !m.isRead).length;

  const { data: sentMessages = [] } = useQuery<Array<{
    id: number;
    fromUserId: string;
    toUserId: string;
    verseText: string;
    verseReference: string;
    bookName: string;
    chapter: number;
    sentAt: string;
    isRead: boolean;
    reaction: string | null;
  }>>({
    queryKey: ['/api/verse-messages/sent'],
    enabled: isAuthenticated,
    staleTime: 60_000,
  });

  const [threadFriendId, setThreadFriendId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevThreadFriendIdRef = useRef<string | null>(null);
  const prevMessageCountRef = useRef<number>(0);

  const { data: threadMessages = [], isLoading: threadLoading } = useQuery<Array<{
    id: number;
    fromUserId: string;
    toUserId: string;
    verseText: string;
    verseReference: string;
    bookName: string;
    chapter: number;
    sentAt: string;
    isRead: boolean;
    reaction: string | null;
    senderName: string | null;
    senderImage: string | null;
  }>>({
    queryKey: ['/api/verse-messages/thread', threadFriendId],
    enabled: !!threadFriendId && isAuthenticated,
    queryFn: async () => {
      const res = await fetch(`/api/verse-messages/thread/${threadFriendId}`);
      if (!res.ok) return [];
      const data = await res.json();
      queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] });
      return data;
    },
    staleTime: 30_000,
  });

  useEffect(() => {
    if (threadLoading) return;

    const conversationChanged = threadFriendId !== prevThreadFriendIdRef.current;
    const messageCountIncreased = threadMessages.length > prevMessageCountRef.current;

    let outerRafId: number | undefined;
    let innerRafId: number | undefined;

    if (conversationChanged) {
      prevThreadFriendIdRef.current = threadFriendId;
      outerRafId = requestAnimationFrame(() => {
        innerRafId = requestAnimationFrame(() => {
          if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'instant' });
            const scrollEl = document.scrollingElement || document.documentElement;
            scrollEl.scrollTop = scrollEl.scrollHeight;
          }
        });
      });
    } else if (messageCountIncreased) {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }

    prevMessageCountRef.current = threadMessages.length;

    return () => {
      if (outerRafId !== undefined) cancelAnimationFrame(outerRafId);
      if (innerRafId !== undefined) cancelAnimationFrame(innerRafId);
    };
  }, [threadFriendId, threadLoading, threadMessages]);

  const deleteVerseMsgMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/verse-messages/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] }),
  });

  const markVerseReadMutation = useMutation({
    mutationFn: (id: number) => apiRequest('PATCH', `/api/verse-messages/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] }),
  });

  const markAllVerseReadMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/verse-messages/read', {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] }),
  });

  const reactVerseMutation = useMutation({
    mutationFn: ({ id, reaction }: { id: number; reaction: string }) =>
      apiRequest('POST', `/api/verse-messages/${id}/react`, { reaction }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/thread', threadFriendId] });
      queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] });
    },
  });

  const [savingMsgId, setSavingMsgId] = useState<number | null>(null);
  const [saveMsgTarget, setSaveMsgTarget] = useState<'insight' | 'question' | null>(null);
  const [questionDraftMap, setQuestionDraftMap] = useState<Record<number, string>>({});

  const saveInsightMutation = useMutation({
    mutationFn: ({ verseText, verseReference, bookName, chapter }: { verseText: string; verseReference: string; bookName: string; chapter: number }) =>
      apiRequest('POST', '/api/saved-verses/insight', { verseText, verseReference, bookName, chapter, note: '' }),
    onSuccess: () => {
      toast({ description: t('friends.savedToFathersWords', 'Saved to FATHER\'s Words') });
      setSavingMsgId(null);
      setSaveMsgTarget(null);
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
    },
  });

  const saveQuestionFromMsgMutation = useMutation({
    mutationFn: ({ verseText, verseReference, bookName, chapter, questionText }: { verseText: string; verseReference: string; bookName: string; chapter: number; questionText: string }) =>
      apiRequest('POST', '/api/scripture-questions', { scriptureReference: verseReference, bookName, chapter, questionText }),
    onSuccess: () => {
      toast({ description: t('friends.savedToHolySpirit', 'Saved to Questions for the Holy Spirit') });
      setQuestionDraftMap(m => { const n = { ...m }; delete n[savingMsgId!]; return n; });
      setSavingMsgId(null);
      setSaveMsgTarget(null);
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
    },
  });

  const [forwardVerse, setForwardVerse] = useState<{
    verseText: string;
    verseReference: string;
    bookName: string;
    chapter: number;
  } | null>(null);

  const currentUserId = (user as any)?.id as string | undefined;

  const conversations = useMemo(() => {
    type Conv = {
      partnerId: string;
      partnerName: string | null;
      partnerImage: string | null;
      lastVerseRef: string;
      lastVerseText: string;
      lastSentAt: string;
      unreadCount: number;
      isSentByMe: boolean;
    };
    const map = new Map<string, Conv>();
    for (const msg of (verseMessages || [])) {
      const unread = (verseMessages || []).filter(m => m.fromUserId === msg.fromUserId && !m.isRead).length;
      const existing = map.get(msg.fromUserId);
      if (!existing || new Date(msg.sentAt) > new Date(existing.lastSentAt)) {
        map.set(msg.fromUserId, {
          partnerId: msg.fromUserId,
          partnerName: msg.senderName,
          partnerImage: msg.senderImage,
          lastVerseRef: msg.verseReference,
          lastVerseText: msg.verseText,
          lastSentAt: msg.sentAt,
          unreadCount: unread,
          isSentByMe: false,
        });
      } else {
        existing.unreadCount = unread;
      }
    }
    for (const msg of sentMessages) {
      const existing = map.get(msg.toUserId);
      if (!existing || new Date(msg.sentAt || '') > new Date(existing.lastSentAt)) {
        const friend = (friends || []).find(f => f.userId === msg.toUserId);
        map.set(msg.toUserId, {
          partnerId: msg.toUserId,
          partnerName: friend?.displayName ?? null,
          partnerImage: friend?.profileImage ?? null,
          lastVerseRef: msg.verseReference,
          lastVerseText: msg.verseText,
          lastSentAt: msg.sentAt || '',
          unreadCount: existing?.unreadCount ?? 0,
          isSentByMe: true,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => new Date(b.lastSentAt).getTime() - new Date(a.lastSentAt).getTime());
  }, [verseMessages, sentMessages, friends]);

  const [searchResult, setSearchResult] = useState<{ userId: string; username: string; displayName: string | null; profileImage: string | null } | null | 'not-found'>(null);
  const [isSearching, setIsSearching] = useState(false);

  const [contactMatches, setContactMatches] = useState<ContactMatch[]>(() => {
    const cached = readContactSyncCache(user?.id);
    return cached?.matches ?? [];
  });
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);
  const [contactSyncError, setContactSyncError] = useState<'perm_denied' | 'plugin_error' | 'general' | null>(null);
  const [contactSyncDone, setContactSyncDone] = useState(() => isCacheValid(readContactSyncCache(user?.id)));
  const [contactRequestsSent, setContactRequestsSent] = useState<Set<string>>(new Set());
  const openedSettingsForContacts = useRef(false);
  const handleContactSyncRef = useRef<(opts?: { background?: boolean }) => Promise<void>>(async () => {});

  const [inviteCopied, setInviteCopied] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const inviteLink = `${window.location.origin}/start`;
  const inviteMessage = `Come join me in The Upper Room - a beautiful way to read through the Bible together. ${inviteLink}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2200);
    } catch {
      toast({ description: 'Could not copy to clipboard' });
    }
  };

  const isNative = (): boolean => Capacitor.isNativePlatform();

  const hashStrings = async (values: string[]): Promise<string[]> => {
    const encoder = new TextEncoder();
    const results: string[] = [];
    for (const v of values) {
      const data = encoder.encode(v);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      results.push(hashArray.map(b => b.toString(16).padStart(2, '0')).join(''));
    }
    return results;
  };

  const normalizePhone = (raw: string): string => {
    const stripped = raw.replace(/[\s\-().]/g, '');
    return stripped.startsWith('+') ? stripped : '+' + stripped;
  };

  const handleContactSync = async ({ background = false }: { background?: boolean } = {}) => {
    if (!isAuthenticated || !isNative()) return;

    if (!background && user?.id) {
      localStorage.removeItem(contactSyncCacheKey(user.id));
    }

    setIsSyncingContacts(true);
    setContactSyncError(null);
    setContactSyncDone(false);
    if (!background) setContactMatches([]);
    let Contacts: typeof import('@capacitor-community/contacts').Contacts;
    try {
      const mod = await import('@capacitor-community/contacts');
      Contacts = mod.Contacts;
    } catch {
      setContactSyncError('plugin_error');
      setIsSyncingContacts(false);
      return;
    }
    try {
      let permResult;
      try {
        const currentPerm = await Contacts.checkPermissions();
        if (currentPerm.contacts === 'granted') {
          permResult = currentPerm;
        } else {
          permResult = await Contacts.requestPermissions();
        }
      } catch {
        setContactSyncError('plugin_error');
        setIsSyncingContacts(false);
        return;
      }
      if (permResult.contacts !== 'granted') {
        setContactSyncError('perm_denied');
        setIsSyncingContacts(false);
        return;
      }
      const { contacts } = await Contacts.getContacts({
        projection: { name: true, emails: true, phones: true },
      });
      const allEmails: string[] = [];
      const allPhones: string[] = [];
      for (const c of contacts) {
        for (const e of (c.emails ?? [])) {
          if (e.address) allEmails.push(e.address.trim().toLowerCase());
        }
        for (const p of (c.phones ?? [])) {
          const raw = p.number ?? '';
          if (raw.trim()) allPhones.push(normalizePhone(raw));
        }
      }
      if (allEmails.length === 0 && allPhones.length === 0) {
        if (user?.id) writeContactSyncCache(user.id, []);
        setContactMatches([]);
        setContactSyncDone(true);
        setIsSyncingContacts(false);
        return;
      }
      const hashedEmails = await hashStrings(allEmails);
      const hashedPhones = await hashStrings(allPhones);
      const chunkSize = 500;
      const allMatched: { userId: string; displayName: string; profileImage: string | null }[] = [];
      const totalChunks = Math.max(
        Math.ceil(hashedEmails.length / chunkSize),
        Math.ceil(hashedPhones.length / chunkSize),
        1,
      );
      for (let i = 0; i < totalChunks; i++) {
        const emailChunk = hashedEmails.slice(i * chunkSize, (i + 1) * chunkSize);
        const phoneChunk = hashedPhones.slice(i * chunkSize, (i + 1) * chunkSize);
        const res = await fetch('/api/social/contacts-match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ emailHashes: emailChunk, phoneHashes: phoneChunk }),
        });
        if (!res.ok) throw new Error('server error');
        const data = await res.json();
        allMatched.push(...(data.matched ?? []));
      }
      const seenIds = new Set<string>();
      const deduped = allMatched.filter(m => {
        if (seenIds.has(m.userId)) return false;
        seenIds.add(m.userId);
        return true;
      });
      setContactMatches(deduped);
      if (user?.id) writeContactSyncCache(user.id, deduped);
      setContactRequestsSent(new Set());
      setContactSyncDone(true);
    } catch {
      setContactSyncError('general');
    } finally {
      setIsSyncingContacts(false);
    }
  };

  useEffect(() => {
    handleContactSyncRef.current = handleContactSync;
  });

  const handleOpenSettings = async () => {
    try {
      const { App } = await import('@capacitor/app');
      openedSettingsForContacts.current = true;
      await App.openUrl({ url: 'app-settings:' });
    } catch {
      openedSettingsForContacts.current = false;
      toast({ description: t('friends.contactsPermDeniedRetry', 'Open your device Settings and enable Contacts for Upper Room.') });
    }
  };

  useEffect(() => {
    if (!isNative()) return;
    let removeListener: (() => void) | undefined;
    import('@capacitor/app').then(({ App }) => {
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive && openedSettingsForContacts.current) {
          openedSettingsForContacts.current = false;
          handleContactSyncRef.current();
        }
      }).then((handle) => {
        removeListener = () => handle.remove();
      });
    });
    return () => {
      removeListener?.();
    };
  }, []);

  const syncUserId = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!user?.id) return;
    if (syncUserId.current !== user.id) {
      const freshCache = readContactSyncCache(user.id);
      setContactMatches(freshCache?.matches ?? []);
      setContactSyncDone(isCacheValid(freshCache));
      autoSyncAttempted.current = false;
    }
    syncUserId.current = user.id;
  }, [user?.id]);

  const autoSyncAttempted = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !isNative() || contactSyncDone || isSyncingContacts || autoSyncAttempted.current) return;
    autoSyncAttempted.current = true;
    (async () => {
      try {
        const { Contacts } = await import('@capacitor-community/contacts');
        const perm = await Contacts.checkPermissions();
        if (perm.contacts === 'granted') {
          handleContactSyncRef.current({ background: true });
        }
      } catch {
      }
    })();
  }, [isAuthenticated, user?.id]);

  const handleSearch = async () => {
    if (!isAuthenticated) {
      toast({ description: t('friends.signInToSearch', 'Sign in to search for friends') });
      return;
    }
    if (!searchQuery.trim() || searchQuery.length < 2) return;
    setIsSearching(true);
    try {
      const res = await fetch(`/api/social/search?q=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      setSearchResult(data || 'not-found');
    } catch {
      setSearchResult('not-found');
    } finally {
      setIsSearching(false);
    }
  };

  const sendRequestMutation = useMutation({
    mutationFn: (toUserId: string) => apiRequest("POST", "/api/social/friends/request", { toUserId }),
    onSuccess: () => {
      toast({ description: t('friends.friendRequestSent', 'Friend request sent') });
      setSearchResult(null);
      setSearchQuery("");
    },
    onError: (err: any) => {
      toast({ description: parseApiError(err, t('friends.couldNotSendRequest', 'Could not send request')) });
    },
  });

  const respondMutation = useMutation({
    mutationFn: ({ friendId, status }: { friendId: number; status: 'accepted' | 'declined' }) =>
      apiRequest("POST", "/api/social/friends/respond", { friendId, status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends/pending'] });
      toast({ description: t('friends.responseSent', 'Response sent') });
    },
  });

  const activeToday = (friends || [])
    .filter(f => f.activeToday)
    .sort((a, b) => {
      const aTime = a.lastListenedAt ? new Date(a.lastListenedAt).getTime() : 0;
      const bTime = b.lastListenedAt ? new Date(b.lastListenedAt).getTime() : 0;
      if (bTime !== aTime) return bTime - aTime;
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      return (a.displayName || a.username || '').localeCompare(b.displayName || b.username || '');
    });
  const notActiveToday = (friends || [])
    .filter(f => !f.activeToday)
    .sort((a, b) => {
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      return (a.displayName || a.username || '').localeCompare(b.displayName || b.username || '');
    });

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto space-y-8 pb-8">
        <div className="pt-4">
          <h1 className="text-2xl font-display font-semibold text-foreground" data-testid="text-friends-title">
            {t('friends.guestHeadline', 'Connect with friends on your walk')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t('friends.guestSubtitle', 'Walk through the Bible alongside people you know. Encourage each other, share verses, and stay consistent together.')}
          </p>
        </div>

        {/* Preview cards */}
        <div className="space-y-3">
          {/* Find Friends */}
          <div
            className="rounded-xl border p-4 backdrop-blur-sm"
            style={{ background: 'hsl(var(--card) / 0.55)', borderColor: 'hsl(var(--border) / 0.4)' }}
            data-testid="guest-preview-find-friends"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(var(--primary) / 0.12)' }}>
                <Search className="w-4 h-4" style={{ color: 'hsl(var(--primary) / 0.75)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground/90">{t('friends.guestFindTitle', 'Find Friends')}</p>
                <p className="text-xs text-muted-foreground/70 mt-0.5 leading-relaxed">
                  {t('friends.guestFindDesc', 'Search by username or email to connect with people you know and walk together.')}
                </p>
                <div className="mt-3 flex gap-2">
                  <div className="h-8 flex-1 rounded-lg bg-muted/30 border border-border/25 animate-pulse" />
                  <div className="h-8 w-8 rounded-lg bg-muted/20 border border-border/20 animate-pulse" />
                </div>
              </div>
            </div>
          </div>

          {/* Encourage One Another */}
          <div
            className="rounded-xl border p-4 backdrop-blur-sm"
            style={{ background: 'hsl(var(--card) / 0.55)', borderColor: 'hsl(var(--border) / 0.4)' }}
            data-testid="guest-preview-encourage"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(var(--primary) / 0.12)' }}>
                <Heart className="w-4 h-4" style={{ color: 'hsl(var(--primary) / 0.75)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground/90">{t('friends.guestEncourageTitle', 'Encourage One Another')}</p>
                <p className="text-xs text-muted-foreground/70 mt-0.5 leading-relaxed">
                  {t('friends.guestEncourageDesc', 'Send a word of encouragement to a friend when they need it most.')}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-muted/25 animate-pulse flex-shrink-0" />
                  <div className="flex-1">
                    <div className="h-2.5 w-24 rounded bg-muted/30 animate-pulse mb-1.5" />
                    <div className="h-2 w-16 rounded bg-muted/20 animate-pulse" />
                  </div>
                  <div className="h-7 w-20 rounded-lg bg-muted/20 border border-border/20 animate-pulse" />
                </div>
              </div>
            </div>
          </div>

          {/* Walk Together */}
          <div
            className="rounded-xl border p-4 backdrop-blur-sm"
            style={{ background: 'hsl(var(--card) / 0.55)', borderColor: 'hsl(var(--border) / 0.4)' }}
            data-testid="guest-preview-walk-together"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(var(--primary) / 0.12)' }}>
                <Users className="w-4 h-4" style={{ color: 'hsl(var(--primary) / 0.75)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground/90">{t('friends.guestWalkTitle', 'Walk Together')}</p>
                <p className="text-xs text-muted-foreground/70 mt-0.5 leading-relaxed">
                  {t('friends.guestWalkDesc', 'See who among your friends is active today and cheer each other on.')}
                </p>
                <div className="mt-3 space-y-1.5">
                  {[1, 2].map(i => (
                    <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/15 border border-border/15">
                      <div className="w-7 h-7 rounded-full bg-muted/25 animate-pulse flex-shrink-0" />
                      <div className="flex-1">
                        <div className="h-2.5 w-20 rounded bg-muted/30 animate-pulse mb-1" />
                        <div className="h-2 w-14 rounded bg-muted/20 animate-pulse" />
                      </div>
                      <div className="h-6 w-16 rounded-lg bg-muted/20 animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div
          className="flex flex-col items-center gap-3 rounded-xl px-5 py-5 text-center"
          style={{ background: 'hsl(var(--primary) / 0.07)', border: '1px solid hsl(var(--primary) / 0.18)' }}
          data-testid="banner-guest-friends"
        >
          <p className="text-sm text-foreground/80 leading-relaxed">
            {t('friends.guestCta', 'Sign in to connect with friends and walk through the Bible together.')}
          </p>
          <a href={getLoginUrl()}>
            <Button className="gap-2" data-testid="button-sign-in-friends">
              <UserPlus className="w-4 h-4" />
              {t('friends.signInToConnect', 'Sign In to Connect')}
            </Button>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-8">
      <div className="pt-4">
        <h1 className="text-2xl font-display font-semibold text-foreground" data-testid="text-friends-title">
          {t('friends.title', 'Friends')}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {t('friends.subtitle', 'Stay consistent together')}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border/60 pb-1">
        {[
          { key: 'friends', label: t('friends.tabFriends', 'Friends'), badge: pending?.length || 0 },
          { key: 'notifications', label: t('friends.tabNotifications', 'Notifications'), badge: notifData?.unreadCount || 0 },
          { key: 'messages', label: t('friends.tabMessages', 'Messages'), badge: unreadVerseCount },
        ].map(({ key, label, badge }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as typeof activeTab)}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors relative ${activeTab === key ? 'text-primary bg-primary/10' : 'text-muted-foreground hover:text-foreground'}`}
            data-testid={`tab-${key}`}
          >
            {label}
            {badge > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-xs bg-primary text-primary-foreground rounded-full">{badge}</span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'friends' && (
        <div className="space-y-5">
          {/* Add / Invite */}
          <div className="bg-card/40 border border-border/30 rounded-xl p-3 backdrop-blur-sm space-y-2">
            <div className="flex gap-2">
              <Input
                placeholder={t('friends.searchPlaceholder', 'Search by username or email')}
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setSearchResult(null); }}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="flex-1 h-9 text-sm bg-transparent border-border/40 placeholder:text-muted-foreground/50 focus:border-primary/40"
                data-testid="input-friend-search"
              />
              <Button
                onClick={handleSearch}
                disabled={isSearching || searchQuery.length < 2}
                size="icon"
                variant="outline"
                className="h-9 w-9 flex-shrink-0 border-border/40 hover:border-primary/40"
                data-testid="button-friend-search"
              >
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              </Button>
            </div>

            {searchResult && searchResult !== 'not-found' && (
              <div className="flex items-center justify-between gap-3 bg-muted/30 rounded-lg p-2.5" data-testid="card-search-result">
                <div className="flex items-center gap-2">
                  {searchResult.profileImage ? (
                    <img src={searchResult.profileImage} className="w-7 h-7 rounded-full object-cover" alt="" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                      {(searchResult.displayName || searchResult.username || "?").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm text-foreground">{searchResult.displayName || searchResult.username}</span>
                </div>
                <Button
                  size="sm"
                  onClick={() => sendRequestMutation.mutate(searchResult.userId)}
                  disabled={sendRequestMutation.isPending}
                  className="gap-1 text-xs h-7"
                  data-testid="button-send-request"
                >
                  {sendRequestMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
                  {t('friends.addFriend', 'Add')}
                </Button>
              </div>
            )}
            {searchResult === 'not-found' && !isSearching && (
              <p className="text-xs text-muted-foreground text-center">
                {t('friends.notFound', 'No user found. Try a different username or email.')}
              </p>
            )}

            {isNative() && (
              <div className="pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleContactSync()}
                  disabled={isSyncingContacts}
                  className="w-full h-8 text-xs gap-1.5 border-border/40 hover:border-primary/40"
                  data-testid="button-sync-contacts"
                >
                  {isSyncingContacts ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {t('friends.checkingContacts', 'Checking contacts...')}
                    </>
                  ) : (
                    <>
                      <Users className="w-3 h-3" />
                      {t('friends.syncContacts', 'Sync')}
                    </>
                  )}
                </Button>

                {contactSyncError === 'perm_denied' && (
                  <div className="mt-2 rounded-lg bg-muted/30 p-2.5 space-y-1.5" data-testid="contact-sync-perm-denied">
                    <p className="text-xs text-muted-foreground">{t('friends.contactsPermDenied', 'Contacts access denied. Enable it in Settings to find friends.')}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleOpenSettings}
                      className="h-7 text-xs gap-1 border-border/40"
                      data-testid="button-open-settings"
                    >
                      {t('friends.contactsOpenSettings', 'Open Settings')}
                    </Button>
                  </div>
                )}

                {contactSyncError === 'plugin_error' && (
                  <p className="mt-2 text-xs text-muted-foreground text-center" data-testid="contact-sync-plugin-error">
                    {t('friends.contactsPluginError', 'Contacts are not available on this device.')}
                  </p>
                )}

                {contactSyncError === 'general' && (
                  <p className="mt-2 text-xs text-muted-foreground text-center" data-testid="contact-sync-error">
                    {t('friends.contactsError', 'Could not load contacts. Please try again.')}
                  </p>
                )}
              </div>
            )}

          </div>

          {/* Matched contacts from sync */}
          {contactSyncDone && contactMatches.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-1" data-testid="contact-sync-no-results">
              {t('friends.noContacts', 'No contacts found on Upper Room yet.')}
            </p>
          )}

          {contactMatches.length > 0 && (
            <div className="space-y-2" data-testid="contact-matches-list">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {t('friends.onUpperRoom', 'On Upper Room')}
              </p>
              {contactMatches.map((match) => (
                <div
                  key={match.userId}
                  className="flex items-center justify-between gap-3 bg-muted/30 rounded-lg p-2.5 card-search-result"
                  data-testid={`card-contact-match-${match.userId}`}
                >
                  <div className="flex items-center gap-2">
                    {match.profileImage ? (
                      <img src={match.profileImage} className="w-7 h-7 rounded-full object-cover" alt="" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                        {(match.displayName || '?').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="text-sm text-foreground">{match.displayName}</span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setContactRequestsSent(prev => new Set(prev).add(match.userId));
                      sendRequestMutation.mutate(match.userId, {
                        onError: () => {
                          setContactRequestsSent(prev => {
                            const next = new Set(prev);
                            next.delete(match.userId);
                            return next;
                          });
                        },
                      });
                    }}
                    disabled={contactRequestsSent.has(match.userId)}
                    className="gap-1 text-xs h-7"
                    data-testid={`button-add-contact-${match.userId}`}
                  >
                    {contactRequestsSent.has(match.userId) ? (
                      <><Check className="w-3 h-3" />{t('friends.pending', 'Pending')}</>
                    ) : (
                      <><UserPlus className="w-3 h-3" />{t('friends.addFriend', 'Add')}</>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Invite someone */}
          <div className="rounded-xl border backdrop-blur-sm overflow-hidden" style={{ borderColor: 'hsl(var(--border) / 0.25)', background: 'hsl(var(--card) / 0.30)' }}>
            <button
              className="w-full flex items-center justify-between px-3.5 py-3 transition-colors hover:bg-white/5"
              onClick={() => setShowInvite(v => !v)}
              data-testid="button-toggle-invite"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: 'hsl(var(--primary) / 0.12)' }}>
                  <UserPlus className="w-3 h-3" style={{ color: 'hsl(var(--primary) / 0.75)' }} />
                </div>
                <span className="text-[13px] font-medium text-foreground/75">{t('friends.inviteTitle', 'Invite someone to join')}</span>
              </div>
              <ChevronRight
                className="w-3.5 h-3.5 transition-transform"
                style={{
                  color: 'hsl(var(--muted-foreground) / 0.40)',
                  transform: showInvite ? 'rotate(90deg)' : 'none',
                }}
              />
            </button>

            {showInvite && (
              <div className="px-3.5 pb-4 pt-1 space-y-3.5" style={{ borderTop: '1px solid hsl(var(--border) / 0.15)' }}>

                {/* Invite link row */}
                <div className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: 'hsl(var(--muted) / 0.18)' }}>
                  <Link className="w-3 h-3 flex-shrink-0" style={{ color: 'hsl(var(--muted-foreground) / 0.45)' }} />
                  <span className="text-[11.5px] flex-1 truncate" style={{ color: 'hsl(var(--muted-foreground) / 0.65)' }}>upperroomlearning.com/start</span>
                  <button
                    onClick={handleCopyInvite}
                    className="flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md transition-all"
                    style={{ color: inviteCopied ? 'hsl(142 60% 55%)' : 'hsl(var(--primary) / 0.65)' }}
                    data-testid="button-copy-invite-link"
                  >
                    {inviteCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {inviteCopied ? t('friends.copied', 'Copied') : t('friends.copy', 'Copy')}
                  </button>
                </div>

                {/* Primary action buttons */}
                <a
                  href={`sms:?body=${encodeURIComponent(inviteMessage)}`}
                  className="flex items-center justify-center gap-2 w-full rounded-lg px-4 py-2.5 text-[13px] font-medium transition-opacity"
                  style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
                  data-testid="button-invite-sms"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {t('friends.sendText', 'Send a Text')}
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent('Join me in The Upper Room')}&body=${encodeURIComponent(inviteMessage)}`}
                  className="flex items-center justify-center gap-2 w-full rounded-lg px-4 py-2.5 text-[13px] font-medium transition-opacity"
                  style={{ background: 'hsl(var(--primary) / 0.12)', color: 'hsl(var(--primary) / 0.90)', border: '1px solid hsl(var(--primary) / 0.20)' }}
                  data-testid="button-invite-email"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {t('friends.sendEmail', 'Send an Email')}
                </a>

              </div>
            )}
          </div>

          {/* Pending Requests */}
          {pending && pending.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {t('friends.pendingRequests', 'Pending Requests')}
              </p>
              {pending.map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-3 bg-card/60 border border-primary/10 rounded-xl p-3" data-testid={`pending-request-${req.id}`}>
                  <p className="text-sm text-foreground">{req.senderName} {t('friends.wantsToConnect', 'wants to connect')}</p>
                  <div className="flex gap-1.5">
                    <Button size="sm" className="text-xs gap-1 h-7" onClick={() => respondMutation.mutate({ friendId: req.id, status: 'accepted' })} data-testid={`button-accept-${req.id}`}>
                      <CheckCircle className="w-3 h-3" />
                      {t('friends.accept', 'Accept')}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-xs h-7 text-muted-foreground" onClick={() => respondMutation.mutate({ friendId: req.id, status: 'declined' })} data-testid={`button-decline-${req.id}`}>
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Friends list */}
          {friendsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : friends && friends.length > 0 ? (
            <div className="space-y-5">
              {/* Relational header */}
              {activeToday.length > 0 ? (
                <div className="flex items-center gap-2 pb-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500/70 inline-block animate-pulse flex-shrink-0" />
                  <p className="text-sm font-semibold text-foreground/80" data-testid="text-active-summary">
                    {activeToday.length === 1
                      ? t('friends.walkingWithYouSingular', '1 walking with you today')
                      : t('friends.walkingWithYouPlural', '{{count}} walking with you today', { count: activeToday.length })}
                  </p>
                </div>
              ) : (
                <div className="pb-0.5" data-testid="text-active-summary">
                  <p className="text-sm font-medium text-muted-foreground/60">
                    {t('friends.noneActiveToday', 'No one has started yet today')}
                  </p>
                  <p className="text-xs text-muted-foreground/38 mt-0.5 italic">
                    {t('friends.beTheFirst', 'Be the first to walk')}
                  </p>
                </div>
              )}

              {/* Active Today */}
              {activeToday.length > 0 && (
                <div className="space-y-1.5">
                  {activeToday.map((f) => (
                    <FriendCard key={f.userId} friend={f} />
                  ))}
                </div>
              )}

              {/* Not active - secondary section */}
              {notActiveToday.length > 0 && (
                <div className="space-y-1.5">
                  {activeToday.length > 0 && (
                    <p className="text-xs font-medium text-muted-foreground/35 uppercase tracking-wide">
                      {t('friends.continueYourPath', 'Continue your path')}
                    </p>
                  )}
                  <div className="space-y-1.5">
                    {notActiveToday.map((f) => (
                      <FriendCard key={f.userId} friend={f} />
                    ))}
                  </div>
                  {activeToday.length === 0 && (
                    <p className="text-[11px] text-muted-foreground/35 text-center pt-1 italic">
                      {t('friends.evenOneEnough', 'Even one is enough. Stay consistent.')}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-10">
              <Users className="w-10 h-10 text-muted-foreground/25 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground font-medium">{t('friends.noFriends', 'No friends yet')}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {t('friends.noFriendsHint', 'Search above or share your invite link.')}
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsSection />
      )}

      {activeTab === 'messages' && (
        threadFriendId ? (
          <div className="space-y-3" data-testid="section-thread-view">
            <div className="flex items-center gap-2 pb-2 border-b border-border/20">
              <button
                onClick={() => {
                  setThreadFriendId(null);
                  setSavingMsgId(null);
                  setSaveMsgTarget(null);
                  queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] });
                }}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
                data-testid="button-thread-back"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              {(() => {
                const conv = conversations.find(c => c.partnerId === threadFriendId);
                return (
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {conv?.partnerImage ? (
                      <img src={conv.partnerImage} className="w-8 h-8 rounded-full object-cover flex-shrink-0" alt="" />
                    ) : conv?.partnerName ? (
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                        {conv.partnerName.charAt(0).toUpperCase()}
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <UserRound className="w-4 h-4 text-primary" />
                      </div>
                    )}
                    <span className="text-sm font-semibold text-foreground truncate">
                      {conv?.partnerName || t('friends.aFriend', 'A friend')}
                    </span>
                  </div>
                );
              })()}
            </div>

            {threadLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground/40" />
              </div>
            ) : threadMessages.length === 0 ? (
              <div className="text-center py-10">
                <BookMarked className="w-10 h-10 text-muted-foreground/25 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground font-medium">{t('friends.noThreadMessages', 'No verse exchanges yet')}</p>
                <p className="text-xs text-muted-foreground mt-1">{t('friends.noThreadHint', 'Hold any verse while reading to share it')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {threadMessages.map(msg => {
                  const isMe = msg.fromUserId === currentUserId;
                  const isSaving = savingMsgId === msg.id;
                  const qDraft = questionDraftMap[msg.id] ?? '';
                  return (
                    <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[85%] rounded-xl overflow-hidden ${isMe ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}
                        style={{
                          background: isMe ? 'rgba(212,175,55,0.07)' : 'rgba(100,130,255,0.06)',
                          border: isMe ? '1px solid rgba(212,175,55,0.22)' : '1px solid rgba(100,130,255,0.18)',
                        }}
                      >
                        <div className="px-3 pt-2.5 pb-2 space-y-1.5">
                          <p
                            className={`text-[10.5px] font-semibold ${isMe ? 'text-right' : 'text-left'}`}
                            style={{ color: isMe ? 'rgba(212,175,55,0.65)' : 'rgba(255,255,255,0.35)' }}
                          >
                            {translateVerseReference(msg.verseReference, t)}
                          </p>
                          <blockquote
                            className="text-sm text-foreground/85 leading-relaxed italic pl-2 border-l-2"
                            style={{ borderColor: isMe ? 'rgba(212,175,55,0.35)' : 'rgba(255,255,255,0.15)' }}
                          >
                            {msg.verseText}
                          </blockquote>
                          {msg.reaction && (
                            <div className={`flex ${isMe ? 'justify-end' : 'justify-start'} mt-1`}>
                              <span
                                className="text-base px-1.5 py-0.5 rounded-full"
                                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
                                data-testid={`reaction-badge-${msg.id}`}
                              >
                                {msg.reaction}
                              </span>
                            </div>
                          )}
                          <div className={`flex items-center gap-2 ${isMe ? 'justify-end' : 'justify-between'}`}>
                            <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.22)' }}>
                              {msg.sentAt ? new Date(msg.sentAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}
                            </span>
                            <div className="flex items-center gap-0.5">
                              {!isMe && (['❤️', '🙏', '✨', '🔥'] as const).map(emoji => (
                                <button
                                  key={emoji}
                                  onClick={() => reactVerseMutation.mutate({ id: msg.id, reaction: emoji })}
                                  disabled={reactVerseMutation.isPending}
                                  className={`text-xs px-1 py-0.5 rounded transition-all ${msg.reaction === emoji ? 'opacity-100 scale-110' : 'opacity-30 hover:opacity-80'}`}
                                  title={t('friends.reactToVerse', 'React to this verse')}
                                  data-testid={`button-react-${emoji.codePointAt(0)}-${msg.id}`}
                                >
                                  {emoji}
                                </button>
                              ))}
                              <button
                                onClick={() => { setSavingMsgId(isSaving ? null : msg.id); setSaveMsgTarget(null); }}
                                className={`p-1 rounded-md transition-colors ${isSaving ? 'text-primary/80 bg-primary/10' : 'text-muted-foreground/30 hover:text-primary/60 hover:bg-primary/8'}`}
                                title={t('friends.saveVerse', 'Save this verse')}
                                data-testid={`button-save-verse-thread-${msg.id}`}
                              >
                                <BookmarkPlus className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setForwardVerse({ verseText: msg.verseText, verseReference: msg.verseReference, bookName: msg.bookName || '', chapter: msg.chapter || 0 })}
                                className="p-1 rounded-md text-muted-foreground/30 hover:text-primary/60 hover:bg-primary/8 transition-colors"
                                title={t('friends.forwardVerse', 'Forward to friends')}
                                data-testid={`button-forward-thread-${msg.id}`}
                              >
                                <Share2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {isSaving && (
                          <div className="px-3 pb-3 pt-0 border-t border-border/10 space-y-1.5">
                            {saveMsgTarget === null && (
                              <div className="flex flex-col gap-1.5 pt-2">
                                <button
                                  onClick={() => saveInsightMutation.mutate({ verseText: msg.verseText, verseReference: msg.verseReference, bookName: msg.bookName || '', chapter: msg.chapter || 0 })}
                                  disabled={saveInsightMutation.isPending}
                                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-all text-xs"
                                  style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.18)', color: 'rgba(212,175,55,0.85)' }}
                                  data-testid={`button-thread-save-insight-${msg.id}`}
                                >
                                  {saveInsightMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" /> : <Sparkles className="w-3 h-3 flex-shrink-0" />}
                                  {t('friends.fathersWords', "FATHER's Words")}
                                </button>
                                <button
                                  onClick={() => setSaveMsgTarget('question')}
                                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-all text-xs"
                                  style={{ background: 'rgba(120,160,255,0.08)', border: '1px solid rgba(120,160,255,0.18)', color: 'rgba(120,160,255,0.85)' }}
                                  data-testid={`button-thread-save-question-${msg.id}`}
                                >
                                  <MessageCircleQuestion className="w-3 h-3 flex-shrink-0" />
                                  {t('friends.holySpirit', 'Holy Spirit Question')}
                                </button>
                              </div>
                            )}
                            {saveMsgTarget === 'question' && (
                              <div className="space-y-2 pt-2">
                                <textarea
                                  value={qDraft}
                                  onChange={e => setQuestionDraftMap(m => ({ ...m, [msg.id]: e.target.value }))}
                                  placeholder={t('friends.questionPlaceholder', 'What do you want to ask the Holy Spirit...')}
                                  rows={2}
                                  className="w-full rounded-lg px-2.5 py-2 text-xs text-foreground resize-none outline-none"
                                  style={{ background: 'rgba(120,160,255,0.06)', border: '1px solid rgba(120,160,255,0.18)' }}
                                  autoFocus
                                  data-testid={`textarea-thread-question-${msg.id}`}
                                />
                                <div className="flex gap-1.5">
                                  <button
                                    onClick={() => { if (qDraft.trim()) saveQuestionFromMsgMutation.mutate({ verseText: msg.verseText, verseReference: msg.verseReference, bookName: msg.bookName || '', chapter: msg.chapter || 0, questionText: qDraft.trim() }); }}
                                    disabled={!qDraft.trim() || saveQuestionFromMsgMutation.isPending}
                                    className="flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-1.5 rounded-md disabled:opacity-40"
                                    style={{ background: 'rgba(120,160,255,0.18)', color: 'rgba(120,160,255,0.85)' }}
                                    data-testid={`button-thread-submit-question-${msg.id}`}
                                  >
                                    {saveQuestionFromMsgMutation.isPending ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Check className="w-2.5 h-2.5" />}
                                    {t('friends.saveQuestion', 'Save')}
                                  </button>
                                  <button
                                    onClick={() => setSaveMsgTarget(null)}
                                    className="text-[10.5px] px-2 py-1.5 rounded-md"
                                    style={{ color: 'rgba(255,255,255,0.35)' }}
                                    data-testid={`button-thread-back-save-${msg.id}`}
                                  >
                                    {t('common.back', 'Back')}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}

          </div>
        ) : (
          <div className="space-y-2" data-testid="section-conversation-inbox">
            {conversations.length === 0 ? (
              <div className="text-center py-10">
                <BookMarked className="w-10 h-10 text-muted-foreground/25 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground font-medium">{t('friends.noVerseMessages', 'No verse messages yet')}</p>
                <p className="text-xs text-muted-foreground mt-1">{t('friends.noVerseMessagesHint', 'When a friend shares scripture with you, it will appear here.')}</p>
              </div>
            ) : (
              conversations.map(conv => (
                <button
                  key={conv.partnerId}
                  onClick={() => setThreadFriendId(conv.partnerId)}
                  className="w-full flex items-center gap-3 p-3 rounded-xl transition-colors text-left hover:bg-white/3"
                  style={{
                    background: 'rgba(255,255,255,0.025)',
                    border: conv.unreadCount > 0 ? '1px solid rgba(212,175,55,0.20)' : '1px solid rgba(255,255,255,0.06)',
                  }}
                  data-testid={`button-conversation-${conv.partnerId}`}
                >
                  {conv.partnerImage ? (
                    <img src={conv.partnerImage} className="w-10 h-10 rounded-full object-cover flex-shrink-0" alt="" />
                  ) : conv.partnerName ? (
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                      {conv.partnerName.charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <UserRound className="w-5 h-5 text-primary" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-sm font-semibold text-foreground/90 truncate">
                        {conv.partnerName || t('friends.aFriend', 'A friend')}
                      </span>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {conv.unreadCount > 0 && (
                          <span
                            className="px-1.5 py-0.5 text-[10px] font-bold bg-primary/20 text-primary rounded-full min-w-[18px] text-center"
                            data-testid={`badge-unread-${conv.partnerId}`}
                          >
                            {conv.unreadCount}
                          </span>
                        )}
                        <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.22)' }}>
                          {conv.lastSentAt ? relativeTime(conv.lastSentAt, t as any) : ''}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/30" />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground/55 truncate">
                      {conv.isSentByMe ? `${t('friends.you', 'You')}: ` : ''}{translateVerseReference(conv.lastVerseRef, t)}
                    </p>
                    {conv.lastVerseText && (
                      <p className="text-[10.5px] italic truncate mt-0.5" style={{ color: 'rgba(255,255,255,0.28)' }}>
                        {conv.lastVerseText.length > 70 ? conv.lastVerseText.slice(0, 70) + '...' : conv.lastVerseText}
                      </p>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        )
      )}

      {forwardVerse && (
        <SaveVerseSheet
          open={!!forwardVerse}
          onClose={() => setForwardVerse(null)}
          verseText={forwardVerse.verseText}
          verseReference={forwardVerse.verseReference}
          bookName={forwardVerse.bookName}
          chapter={forwardVerse.chapter}
          initialView="send"
          preselectedFriendId={threadFriendId ?? undefined}
        />
      )}

    </div>
  );
}
