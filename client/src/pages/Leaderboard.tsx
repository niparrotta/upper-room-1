import { useRef, useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getLoginUrl } from "@/lib/auth-utils";
import { useAuth } from "@/hooks/use-auth";
import { useLiveStats, userTz } from "@/hooks/use-live-stats";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerClose } from "@/components/ui/drawer";
import {
  Trophy, User, Loader2, Crown, Globe, Users, Clock, Radio, UserPlus, Flame, Heart,
  ChevronRight, Link as LinkIcon, Bell, BookMarked, BookmarkPlus, Sparkles,
  MessageCircleQuestion, Share2, Check, ChevronLeft, CheckCircle, X, Search,
} from "lucide-react";
import type { TimedLeaderboardResponse, LeaderboardEntry, GlobalListenerStats } from "@shared/schema";
import { getTitleI18nKey, getTitleStyle } from "@/lib/badges";
import { StageAvatar } from "@/components/StageAvatar";
import { EncourageSheet } from "@/components/EncourageSheet";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { parseApiError } from "@/lib/feedback";
import { Capacitor } from "@capacitor/core";
import { translateVerseReference } from "@/lib/bookUtils";

type LeaderboardRange = 'today' | 'week' | 'month' | 'year';
type CommunityTab = 'circle' | 'global';
type CircleSubView = 'friends' | 'notifications' | 'messages';

const RANGE_LABELS: Record<LeaderboardRange, string> = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  year: 'This Year',
};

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

type ContactMatch = { userId: string; displayName: string; profileImage: string | null };
interface ContactSyncCache { syncedAt: number; matches: ContactMatch[] }

const CONTACT_SYNC_CACHE_PREFIX = 'contactSync_v2_';
const CONTACT_SYNC_TTL_MS = 24 * 60 * 60 * 1000;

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

function isCacheValid(cache: ContactSyncCache | null): boolean {
  if (!cache) return false;
  return Date.now() - cache.syncedAt < CONTACT_SYNC_TTL_MS;
}

function formatHours(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 3600))}h`;
}

function formatTime(seconds: number, _range?: LeaderboardRange): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`;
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

  let borderClass = 'border-primary/10';
  if (isEncourage) borderClass = 'border-primary/30';
  if (isAccepted) borderClass = 'border-green-500/20';
  if (isVerseReaction) borderClass = 'border-primary/20';

  const isTappable = (isEncourage || isAccepted || isVerseReaction) && !!n.fromUserId;

  const handleTap = () => {
    if (isTappable) navigate(`/user/${n.fromUserId}?from=/leaderboard`);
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

function RankBadge({ index }: { index: number }) {
  if (index === 0) return <Crown className="w-4 h-4 text-yellow-400 drop-shadow-[0_0_6px_rgba(250,204,21,0.6)]" />;
  if (index === 1) return <span className="text-slate-300 font-bold text-sm">2</span>;
  if (index === 2) return <span className="text-amber-500 font-bold text-sm">3</span>;
  return <span className="text-muted-foreground/50 font-semibold text-xs tabular-nums">{index + 1}</span>;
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

  const goToProfile = () => navigate(`/user/${friend.userId}?from=/leaderboard`);

  return (
    <div
      className={`relative rounded-xl border backdrop-blur-sm transition-all duration-150 cursor-pointer active:scale-[0.985] hover:bg-card/80 ${
        isActive ? 'bg-card/85' : 'bg-card/60'
      }`}
      style={
        isActive
          ? { borderColor: 'hsl(142 70% 45% / 0.18)' }
          : { borderColor: 'hsl(var(--border) / 0.35)' }
      }
      onClick={goToProfile}
      data-testid={`card-friend-${friend.userId}`}
    >
      {isActive && (
        <div className="absolute left-0 top-2.5 bottom-2.5 w-[2px] bg-green-500/30 rounded-full" />
      )}

      <div className="flex items-center gap-3 px-3.5 py-2.5">
        <div className={`flex-shrink-0 ${isActive ? '' : 'opacity-70'}`} data-testid={`avatar-friend-${friend.userId}`}>
          <StageAvatar
            src={friend.profileImage}
            name={friend.displayName || friend.username}
            title={friend.currentTitle || 'Seeker'}
            size="md"
          />
        </div>

        <div className="flex-1 min-w-0">
          <span
            className="font-semibold text-sm truncate block text-foreground/90 leading-tight"
            data-testid={`text-friend-name-${friend.userId}`}
          >
            {friend.displayName || friend.username}
          </span>
          <div className="flex items-center gap-2 mt-0.5">
            {friend.currentStreak > 0 ? (
              <span className="flex items-center gap-0.5 text-[11px] font-medium text-orange-400/75" data-testid={`text-streak-${friend.userId}`}>
                <Flame className="w-3 h-3" />
                {friend.currentStreak}d
              </span>
            ) : isActive ? (
              <span className="text-[11px] text-green-400/60" data-testid={`text-friend-active-${friend.userId}`}>
                {t('friends.activeToday', 'Active today')}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0" data-vaul-no-drag>
          <button
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (!encouraged) setShowMessages(v => !v); }}
            onPointerDown={(e) => { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); }}
            disabled={encourageMutation.isPending || encouraged}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-all duration-200 ${
              encouraged
                ? 'bg-transparent border-border/20 text-muted-foreground/40'
                : encourageMutation.isPending
                ? 'border-primary/10 text-muted-foreground opacity-50'
                : 'border-primary/40 text-primary/80 hover:bg-primary/10 hover:border-primary/60 active:scale-95'
            }`}
            data-vaul-no-drag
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
        </div>
      </div>
    </div>
  );
}

function LeaderRow({
  entry,
  index,
  onClick,
  range = 'today',
}: {
  entry: LeaderboardEntry;
  index: number;
  rank?: number;
  onClick?: () => void;
  highlight?: boolean;
  range?: LeaderboardRange;
}) {
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const isTop3 = index < 3;
  const isClickable = !entry.isAnonymous && !!onClick;
  const entryTitleStyle = getTitleStyle(entry.currentTitle || 'Seeker');

  const top3Config = [
    {
      bg: 'hsl(48, 96%, 50%, 0.11)',
      border: 'hsl(48, 96%, 58%, 0.32)',
      shadow: '0 2px 18px hsl(48, 96%, 50%, 0.16), 0 1px 6px hsl(48, 96%, 50%, 0.08)',
      hoverShadow: '0 4px 26px hsl(48, 96%, 50%, 0.24), 0 1px 8px hsl(48, 96%, 50%, 0.12)',
    },
    {
      bg: 'hsl(220, 15%, 62%, 0.09)',
      border: 'hsl(220, 15%, 65%, 0.22)',
      shadow: '0 2px 12px rgba(0,0,0,0.16)',
      hoverShadow: '0 4px 18px hsl(220, 15%, 65%, 0.20)',
    },
    {
      bg: 'hsl(30, 80%, 40%, 0.08)',
      border: 'hsl(30, 80%, 48%, 0.20)',
      shadow: '0 1px 8px rgba(0,0,0,0.10)',
      hoverShadow: '0 3px 14px hsl(30, 80%, 48%, 0.18)',
    },
  ];

  if (isTop3) {
    const cfg = top3Config[index];
    const combinedShadow = entryTitleStyle.boxShadow ? `${cfg.shadow}, ${entryTitleStyle.boxShadow}` : cfg.shadow;
    const combinedHoverShadow = entryTitleStyle.boxShadow ? `${cfg.hoverShadow}, ${entryTitleStyle.boxShadow}` : cfg.hoverShadow;
    return (
      <div
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 ${isClickable ? 'cursor-pointer active:scale-[0.975]' : ''}`}
        style={{
          background: cfg.bg,
          border: `1px solid ${cfg.border}`,
          boxShadow: combinedShadow,
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = combinedHoverShadow; }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = combinedShadow; }}
        onClick={() => { if (isClickable) onClick!(); }}
        data-testid={`row-leaderboard-${index}`}
      >
        <div className="w-6 flex items-center justify-center flex-shrink-0">
          <RankBadge index={index} />
        </div>

        <StageAvatar
          src={entry.isAnonymous ? null : entry.profileImageUrl}
          name={entry.isAnonymous ? '?' : entry.displayName}
          title={entry.currentTitle || 'Seeker'}
          size="md"
        />

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground truncate leading-tight" data-testid={`text-leaderboard-name-${index}`}>
            {entry.displayName}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <div className="flex flex-col items-end gap-0.5">
            <p className="font-semibold text-sm text-primary tabular-nums" data-testid={`text-leaderboard-time-${index}`}>
              {formatTime(entry.totalScriptureTime, range)}
            </p>
            {(entry.currentStreak ?? 0) > 0 && (
              <span className="flex items-center gap-0.5 text-[10px] font-medium text-orange-400/75 tabular-nums" data-testid={`text-streak-${entry.userId}`}>
                <Flame className="w-2.5 h-2.5" />
                {entry.currentStreak}d
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-3 px-3 py-1.5 rounded-xl transition-all duration-150 border active:scale-[0.975]
        hover:bg-card/50
        ${isClickable ? 'cursor-pointer' : ''}
      `}
      style={{ borderColor: entryTitleStyle.borderColor, boxShadow: entryTitleStyle.boxShadow }}
      onClick={() => { if (isClickable) onClick!(); }}
      data-testid={`row-leaderboard-${index}`}
    >
      <div className="w-6 flex items-center justify-center flex-shrink-0">
        <RankBadge index={index} />
      </div>

      <StageAvatar
        src={entry.isAnonymous ? null : entry.profileImageUrl}
        name={entry.isAnonymous ? '?' : entry.displayName}
        title={entry.currentTitle || 'Seeker'}
        size="sm"
      />

      <div className="flex-1 min-w-0">
        <p className="font-medium text-xs text-foreground/85 truncate leading-tight" data-testid={`text-leaderboard-name-${index}`}>
          {entry.displayName}
        </p>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <div className="flex flex-col items-end gap-0.5">
          <p className="text-xs text-foreground/65 tabular-nums font-medium" data-testid={`text-leaderboard-time-${index}`}>
            {formatTime(entry.totalScriptureTime, range)}
          </p>
          {(entry.currentStreak ?? 0) > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] font-medium text-orange-400/75 tabular-nums" data-testid={`text-streak-${entry.userId}`}>
              <Flame className="w-2.5 h-2.5" />
              {entry.currentStreak}d
            </span>
          )}
        </div>
        {isClickable && (
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-muted-foreground/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        )}
      </div>
    </div>
  );
}

export default function Leaderboard() {
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const tOpts = (key: string, opts?: Record<string, unknown>): string => rawT(key, opts ?? {}) as string;
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const navigateTo = navigate;
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const [range, setRange] = useState<LeaderboardRange>('today');
  const [inviteCopied, setInviteCopied] = useState(false);
  const [friendsSheetOpen, setFriendsSheetOpen] = useState(false);
  const [communityTab, setCommunityTab] = useState<CommunityTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view') ?? params.get('tab');
    if (view === 'global') return 'global';
    return 'circle';
  });
  const [circleSubView, setCircleSubView] = useState<CircleSubView>(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view') ?? params.get('tab');
    if (view === 'messages') return 'messages';
    if (view === 'notifications') return 'notifications';
    return 'friends';
  });
  const inviteLink = `${window.location.origin}/start`;

  const { data: leaderboard, isLoading } = useQuery<TimedLeaderboardResponse>({
    queryKey: ["/api/leaderboard", range, userTz],
    queryFn: () => fetch(`/api/leaderboard?range=${range}&tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
    refetchInterval: 120000,
  });

  const { data: globalStats } = useQuery<GlobalListenerStats>({
    queryKey: ["/api/stats/global"],
    queryFn: () => fetch(`/api/stats/global?tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
    refetchInterval: 120000,
  });

  const { data: friends, isLoading: friendsLoading } = useQuery<FriendProgress[]>({
    queryKey: ['/api/social/friends'],
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const { data: notifData } = useQuery<{ notifications: AppNotification[]; unreadCount: number }>({
    queryKey: ['/api/social/notifications'],
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  const { data: pending } = useQuery<PendingRequest[]>({
    queryKey: ['/api/social/friends/pending'],
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const { data: verseMessages = [] } = useQuery<Array<{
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

  const unreadVerseCount = verseMessages.filter(m => !m.isRead).length;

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

  const deleteVerseMsgMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/verse-messages/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] });
      queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/thread', threadFriendId] });
    },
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
      toast({ description: t('friends.savedToFathersWords', "Saved to FATHER's Words") });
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

  const currentUserId = user?.id;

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
    for (const msg of verseMessages) {
      const unread = verseMessages.filter(m => m.fromUserId === msg.fromUserId && !m.isRead).length;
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

  useEffect(() => {
    if (circleSubView === 'messages' && unreadVerseCount > 0 && !threadFriendId) {
      markAllVerseReadMutation.mutate();
    }
  }, [circleSubView]);

  useEffect(() => {
    if ((circleSubView === 'notifications' || circleSubView === 'messages') && circleSubContentRef.current) {
      circleSubContentRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [circleSubView]);

  useEffect(() => {
    if (!threadFriendId) return;
    const timer = setTimeout(() => {
      threadBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 120);
    return () => clearTimeout(timer);
  }, [threadFriendId, threadMessages]);

  useLiveStats();

  useEffect(() => {
    if (leaderboard?.entries?.length) {
      leaderboard.entries.forEach(e => {
        const idx = ['Seeker','Listener','Disciple','Builder','Shepherd','Overcomer'].indexOf(e.currentTitle ?? '');
        console.log(`[Community] userId=${e.userId} currentTitle=${e.currentTitle ?? 'n/a'} titleIndex=${idx}`);
      });
    }
  }, [leaderboard]);

  const rawEntries = leaderboard?.entries ?? [];
  const entries = rawEntries.filter(e => e.totalScriptureTime >= 60);
  const myRank = leaderboard?.myRank ?? null;
  const showYourPosition = isAuthenticated && myRank !== null && myRank.rank > 10;

  const friendList = friends ?? [];
  const activeToday = friendList
    .filter(f => f.activeToday)
    .sort((a, b) => {
      const aTime = a.lastListenedAt ? new Date(a.lastListenedAt).getTime() : 0;
      const bTime = b.lastListenedAt ? new Date(b.lastListenedAt).getTime() : 0;
      if (bTime !== aTime) return bTime - aTime;
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      return (a.displayName || a.username || '').localeCompare(b.displayName || b.username || '');
    });
  const notActiveToday = friendList
    .filter(f => !f.activeToday)
    .sort((a, b) => {
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      return (a.displayName || a.username || '').localeCompare(b.displayName || b.username || '');
    });

  const isNative = () => Capacitor.isNativePlatform();

  const [isSyncingContacts, setIsSyncingContacts] = useState(false);
  const [contactSyncDone, setContactSyncDone] = useState(() => isCacheValid(readContactSyncCache(user?.id)));
  const [contactMatches, setContactMatches] = useState<ContactMatch[]>(() => {
    const cached = readContactSyncCache(user?.id);
    return cached?.matches ?? [];
  });
  const [contactSyncError, setContactSyncError] = useState<'perm_denied' | 'plugin_error' | 'general' | null>(null);
  const [contactRequestsSent, setContactRequestsSent] = useState<Set<string>>(new Set());
  const [findFriendsOpen, setFindFriendsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState<{ userId: string; username: string; displayName: string | null; profileImage: string | null } | null | 'not-found'>(null);
  const [isSearching, setIsSearching] = useState(false);
  const openedSettingsForContacts = useRef(false);
  const handleContactSyncRef = useRef<(opts?: { background?: boolean }) => Promise<void>>(async () => {});
  const circleSubContentRef = useRef<HTMLDivElement>(null);
  const threadBottomRef = useRef<HTMLDivElement>(null);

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
      localStorage.removeItem(`${CONTACT_SYNC_CACHE_PREFIX}${user.id}`);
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
        if (user?.id) localStorage.setItem(`${CONTACT_SYNC_CACHE_PREFIX}${user.id}`, JSON.stringify({ syncedAt: Date.now(), matches: [] }));
        setContactMatches([]);
        setContactSyncDone(true);
        setIsSyncingContacts(false);
        return;
      }
      const hashedEmails = await hashStrings(allEmails);
      const hashedPhones = await hashStrings(allPhones);
      const chunkSize = 500;
      const allMatched: ContactMatch[] = [];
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
      if (user?.id) localStorage.setItem(`${CONTACT_SYNC_CACHE_PREFIX}${user.id}`, JSON.stringify({ syncedAt: Date.now(), matches: deduped }));
      setContactMatches(deduped);
      setContactRequestsSent(new Set());
      setContactSyncDone(true);
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
    } catch {
      setContactSyncError('general');
    } finally {
      setIsSyncingContacts(false);
    }
  };

  useEffect(() => {
    handleContactSyncRef.current = handleContactSync;
  });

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
    return () => { removeListener?.(); };
  }, []);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2200);
      toast({ description: t('friends.inviteLinkCopied', 'Invite link copied!') });
    } catch {
      toast({ description: t('common.couldNotCopy', 'Could not copy to clipboard') });
    }
  };

  const handleSearch = async () => {
    if (!isAuthenticated) return;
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

  const respondPendingMutation = useMutation({
    mutationFn: ({ friendId, status }: { friendId: number; status: 'accepted' | 'declined' }) =>
      apiRequest("POST", "/api/social/friends/respond", { friendId, status }),
    onSuccess: (_, vars) => {
      toast({ description: vars.status === 'accepted' ? t('friends.friendRequestAccepted') : t('friends.friendRequestIgnored') });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/notifications'] });
    },
    onError: () => toast({ description: t('friends.somethingWentWrong') }),
  });

  const notifUnreadCount = notifData?.unreadCount ?? 0;

  const tabs: Array<{ key: CommunityTab; label: string; badge: number }> = [
    { key: 'circle', label: t('community.tabCircle', 'My Circle'), badge: 0 },
    { key: 'global', label: t('community.tabGlobal', 'Global'), badge: 0 },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in" style={{ paddingBottom: 'calc(110px + env(safe-area-inset-bottom))' }}>
      {/* Header */}
      <div className="space-y-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-foreground" data-testid="text-community-title">
            {t('community.title', 'Community')}
          </h1>
          <p className="text-sm text-muted-foreground/60" data-testid="text-community-subtitle">
            {t('community.subtitle', 'Walk in the Word with others')}
          </p>
        </div>

        {/* Top-level tab switcher — My Circle / Global */}
        <div className="flex gap-1 border-b border-border/30 pb-0" data-testid="community-tabs">
          {tabs.map(({ key, label, badge }) => (
            <button
              key={key}
              onClick={() => setCommunityTab(key)}
              className={`relative px-3 py-2 text-[13px] font-medium transition-colors border-b-2 -mb-px ${
                communityTab === key
                  ? 'text-primary border-primary'
                  : 'text-muted-foreground/60 border-transparent hover:text-foreground/70'
              }`}
              data-testid={`tab-community-${key}`}
            >
              {label}
              {badge > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 text-[10px] font-bold bg-primary text-primary-foreground rounded-full leading-none">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>

      </div>

      {/* My Circle Tab */}
      {communityTab === 'circle' && (
        <>
          {/* Friends section */}
          <div data-testid="section-my-circle">
            {isAuthenticated && !friendsLoading && (
              <p className="text-xs text-muted-foreground/55 px-0.5 pb-1" data-testid="text-circle-summary">
                {activeToday.length > 0 ? (
                  <>
                    <span className="text-primary/70 font-semibold">{activeToday.length}</span>{' '}
                    {t('community.walkingWithYou', 'walking with you today')}
                  </>
                ) : friendList.length === 0 ? (
                  t('community.circleEmptyCount', 'No friends added yet — invite someone to walk with you')
                ) : (
                  t('community.noneActiveToday', 'None of your friends are active today — be the first!')
                )}
              </p>
            )}
            {!isAuthenticated ? (
              <div
                className="rounded-xl border px-4 py-5 space-y-3"
                style={{ background: 'hsl(var(--card) / 0.55)', borderColor: 'hsl(var(--border) / 0.4)' }}
                data-testid="my-circle-guest"
              >
                <div className="text-center space-y-1">
                  <Users className="w-8 h-8 mx-auto text-muted-foreground/30" />
                  <p className="text-sm font-medium text-foreground/80">
                    {t('community.circleGuestTitle', 'Your circle will appear here')}
                  </p>
                  <p className="text-xs text-muted-foreground/55 leading-relaxed">
                    {t('community.circleGuestDesc', 'Sign in to walk with friends and encourage each other.')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <a href={getLoginUrl()} className="flex-1">
                    <Button size="sm" className="w-full gap-1.5 text-xs" data-testid="button-signin-circle">
                      <UserPlus className="w-3.5 h-3.5" />
                      {t('friends.inviteFriends', 'Invite friends')}
                    </Button>
                  </a>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5 border-border/40 text-muted-foreground hover:border-primary/30 text-xs"
                    onClick={handleCopyInvite}
                    data-testid="button-copy-invite-guest"
                  >
                    <LinkIcon className="w-3 h-3" />
                    {inviteCopied ? t('common.copied', 'Copied!') : t('community.shareLink', 'Share link')}
                  </Button>
                </div>
                <p className="text-center text-[10px] text-muted-foreground/40">
                  <a href={getLoginUrl()} className="underline underline-offset-2 hover:text-primary/60">
                    {t('nav.signIn', 'Sign in')}
                  </a>{' '}
                  {t('community.circleGuestSignInSuffix', 'to see your friends here')}
                </p>
              </div>
            ) : friendsLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-primary/40" />
              </div>
            ) : friendList.length === 0 ? (
              <div className="space-y-2">
                <div
                  className="rounded-xl border px-4 py-5"
                  style={{ background: 'hsl(var(--card) / 0.55)', borderColor: 'hsl(var(--border) / 0.35)' }}
                  data-testid="my-circle-empty"
                >
                  <div className="text-center space-y-1">
                    <Users className="w-8 h-8 mx-auto text-muted-foreground/30" />
                    <p className="text-sm font-medium text-foreground/80">
                      {t('community.circleEmptyTitle', 'Your circle will appear here')}
                    </p>
                    <p className="text-xs text-muted-foreground/55 leading-relaxed">
                      {t('community.circleEmptyDesc', 'Invite friends and walk through the Word together.')}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 pt-1" data-testid="circle-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-1 gap-1.5 text-xs text-muted-foreground/60 hover:text-primary/80 hover:bg-primary/8"
                    onClick={() => setFindFriendsOpen(true)}
                    data-testid="button-find-friends-empty"
                  >
                    <UserPlus className="w-3 h-3" />
                    {t('friends.findFriends', 'Find friends')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-1 gap-1.5 text-xs text-muted-foreground/60 hover:text-primary/80 hover:bg-primary/8"
                    onClick={handleCopyInvite}
                    data-testid="button-invite-friends-empty"
                  >
                    <LinkIcon className="w-3 h-3" />
                    {inviteCopied ? t('common.copied', 'Copied!') : t('friends.inviteFriends', 'Invite friends')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {(() => {
                  const allFriends = [...activeToday, ...notActiveToday];
                  const visibleFriends = allFriends.slice(0, 6);
                  return (
                    <>
                      {visibleFriends.map(friend => (
                        <FriendCard key={friend.userId} friend={friend} />
                      ))}
                      {allFriends.length > 6 && (
                        <button
                          onClick={() => setFriendsSheetOpen(true)}
                          className="w-full text-[12px] text-muted-foreground/50 hover:text-primary/70 py-1.5 transition-colors"
                          data-testid="button-view-all-friends"
                        >
                          {t('friends.viewAll', `View all ${allFriends.length}`)}
                        </button>
                      )}
                      <Drawer open={friendsSheetOpen} onOpenChange={setFriendsSheetOpen}>
                        <DrawerContent
                          className="max-h-[80vh] flex flex-col"
                          data-testid="sheet-all-friends"
                        >
                          <DrawerHeader className="flex flex-row items-center justify-between px-4 py-3 flex-shrink-0 border-b border-border/40">
                            <DrawerTitle className="text-sm font-semibold text-left">
                              {t('friends.allFriends', `Friends (${allFriends.length})`)}
                            </DrawerTitle>
                            <DrawerClose
                              className="rounded-sm opacity-70 hover:opacity-100 transition-opacity"
                              data-testid="button-close-friends-sheet"
                            >
                              <X className="h-4 w-4" />
                              <span className="sr-only">Close</span>
                            </DrawerClose>
                          </DrawerHeader>
                          <div className="overflow-y-auto overscroll-contain flex-1 px-4 py-3 space-y-2">
                            {allFriends.map(friend => (
                              <FriendCard key={friend.userId} friend={friend} />
                            ))}
                          </div>
                        </DrawerContent>
                      </Drawer>
                    </>
                  );
                })()}

                <div className="flex gap-2 pt-1" data-testid="circle-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-1 gap-1.5 text-xs text-muted-foreground/60 hover:text-primary/80 hover:bg-primary/8"
                    onClick={() => setFindFriendsOpen(true)}
                    data-testid="button-find-friends"
                  >
                    <UserPlus className="w-3 h-3" />
                    {t('friends.findFriends', 'Find friends')}
                    {(pending?.length ?? 0) > 0 && (
                      <span className="ml-0.5 inline-flex items-center justify-center min-w-[14px] h-3.5 px-0.5 text-[9px] font-bold bg-primary text-primary-foreground rounded-full leading-none">
                        {pending!.length}
                      </span>
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-1 gap-1.5 text-xs text-muted-foreground/60 hover:text-primary/80 hover:bg-primary/8"
                    onClick={handleCopyInvite}
                    data-testid="button-invite-friends"
                  >
                    <LinkIcon className="w-3 h-3" />
                    {inviteCopied ? t('common.copied', 'Copied!') : t('friends.inviteFriends', 'Invite friends')}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Secondary nav — subordinate row for Activity / Messages */}
          {isAuthenticated && (
            <div className="flex gap-2 pt-2" data-testid="circle-sub-nav">
              <button
                onClick={() => setCircleSubView(v => v === 'notifications' ? 'friends' : 'notifications')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors border ${
                  circleSubView === 'notifications'
                    ? 'border-primary/40 text-primary/80 bg-primary/8'
                    : 'border-border/30 text-muted-foreground/50 hover:text-foreground/70'
                }`}
                data-testid="button-circle-sub-activity"
              >
                <Bell className="w-3 h-3" />
                {t('community.activity', 'Activity')}
                {notifUnreadCount > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center min-w-[14px] h-3.5 px-0.5 text-[9px] font-bold bg-primary text-primary-foreground rounded-full leading-none">
                    {notifUnreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setCircleSubView(v => v === 'messages' ? 'friends' : 'messages')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors border ${
                  circleSubView === 'messages'
                    ? 'border-primary/40 text-primary/80 bg-primary/8'
                    : 'border-border/30 text-muted-foreground/50 hover:text-foreground/70'
                }`}
                data-testid="button-circle-sub-messages"
              >
                <BookMarked className="w-3 h-3" />
                {t('community.verseMessages', 'Messages')}
                {unreadVerseCount > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center min-w-[14px] h-3.5 px-0.5 text-[9px] font-bold bg-primary text-primary-foreground rounded-full leading-none">
                    {unreadVerseCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Sub-view: Activity (Notifications) */}
          {circleSubView === 'notifications' && isAuthenticated && (
            <div ref={circleSubContentRef} data-testid="circle-sub-notifications">
              <NotificationsSection />
            </div>
          )}

          {/* Sub-view: Verse Messages */}
          {circleSubView === 'messages' && isAuthenticated && (
            <div ref={circleSubContentRef}>
            {threadFriendId ? (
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
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                            {(conv?.partnerName || '?').charAt(0).toUpperCase()}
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
                                {!isMe && (
                                  <div className="flex items-center gap-0.5">
                                    {(['❤️', '🙏', '✨', '🔥'] as const).map(emoji => (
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
                                    <button
                                      onClick={() => deleteVerseMsgMutation.mutate(msg.id)}
                                      disabled={deleteVerseMsgMutation.isPending}
                                      className="p-1 rounded-md text-muted-foreground/20 hover:text-red-400/60 hover:bg-red-400/8 transition-colors"
                                      title={t('friends.deleteMessage', 'Delete message')}
                                      data-testid={`button-delete-thread-${msg.id}`}
                                    >
                                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            {isSaving && !isMe && (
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
                  </div>
                )}

                <div className="flex flex-col items-center gap-2 pt-2 pb-1">
                  <button
                    onClick={() => {
                      const conv = conversations.find(c => c.partnerId === threadFriendId);
                      if (threadFriendId) {
                        sessionStorage.setItem('pendingShareFriend', JSON.stringify({ friendId: threadFriendId, friendName: conv?.partnerName || null }));
                      }
                      toast({ description: t('friends.selectVerseToShare', `Hold a verse while reading to share it with ${conversations.find(c => c.partnerId === threadFriendId)?.partnerName || 'your friend'}`) });
                      navigateTo('/library');
                    }}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all"
                    style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.20)', color: 'rgba(212,175,55,0.80)' }}
                    data-testid="button-thread-share-verse"
                  >
                    <Share2 className="w-4 h-4" />
                    {t('friends.shareAVerse', 'Share a verse')}
                  </button>
                  <p className="text-[10px]" style={{ color: 'rgba(255,255,255,0.18)' }}>
                    {t('friends.shareVerseHint', 'Hold any verse while reading to share it')}
                  </p>
                  <button
                    onClick={() => {
                      setThreadFriendId(null);
                      setSavingMsgId(null);
                      setSaveMsgTarget(null);
                      queryClient.invalidateQueries({ queryKey: ['/api/verse-messages/received'] });
                      circleSubContentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-all mt-1"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.40)' }}
                    data-testid="button-thread-back-bottom"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    {t('friends.backToMessages', 'Back to messages')}
                  </button>
                </div>
                <div ref={threadBottomRef} />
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
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                          {(conv.partnerName || '?').charAt(0).toUpperCase()}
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
                              {conv.lastSentAt ? relativeTime(conv.lastSentAt, tOpts) : ''}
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
            }
            </div>
          )}
        </>
      )}

      {/* Global Tab */}
      {communityTab === 'global' && (
        <>
          {/* Stats strip */}
          {globalStats && (
            <div className="rounded-xl px-4 py-3" style={{ background: 'hsl(var(--card) / 0.55)', border: '1px solid hsl(var(--border) / 0.25)' }} data-testid="banner-community-scale">
              <p className="text-xs" style={{ color: 'hsl(45 55% 62% / 0.85)' }}>
                {(globalStats.totalMembers || 0) > 0 && (
                  <>
                    <span className="font-semibold tabular-nums" data-testid="text-total-members">{globalStats.totalMembers}</span>
                    {' '}{t('community.inWord', 'in the Word')}
                    {' · '}
                  </>
                )}
                <span className="font-semibold tabular-nums" data-testid="text-walking-today-header">{globalStats.listenersToday || 0}</span>
                {' '}{t('community.walkingToday', 'walking today')}
                {(globalStats.listeningNow || 0) > 0 && (
                  <>
                    {' · '}
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-pulse inline-block" />
                      <span className="tabular-nums">{globalStats.listeningNow}</span>
                      {' '}{t('community.now', 'now')}
                    </span>
                  </>
                )}
              </p>
            </div>
          )}

          {/* Range filter + Leaderboard */}
          <div>
            <div
              className="flex rounded-xl p-0.5 gap-0.5 mb-3"
              style={{ background: 'hsl(220 25% 12% / 0.7)', border: '1px solid hsl(220 20% 22% / 0.5)' }}
              data-testid="segmented-range"
            >
              {(Object.keys(RANGE_LABELS) as LeaderboardRange[]).map(r => (
                <button
                  key={r}
                  data-testid={`btn-range-${r}`}
                  onClick={() => setRange(r)}
                  className="flex-1 text-[11px] font-semibold py-1.5 rounded-lg transition-all duration-150"
                  style={range === r ? {
                    background: 'hsl(var(--primary) / 0.18)',
                    color: 'hsl(var(--primary))',
                    boxShadow: '0 0 8px hsl(var(--primary) / 0.18)',
                    border: '1px solid hsl(var(--primary) / 0.28)',
                  } : {
                    color: 'hsl(var(--muted-foreground) / 0.6)',
                    border: '1px solid transparent',
                  }}
                >
                  {t(`community.range${r.charAt(0).toUpperCase() + r.slice(1)}`, RANGE_LABELS[r])}
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold text-muted-foreground/55 uppercase tracking-wider mb-2.5 px-0.5">
              {t('community.leaderboard', 'Leaderboard')}
            </p>
            {isLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
              </div>
            ) : entries.length === 0 ? (
              <Card className="bg-card/70 backdrop-blur-sm border-primary/15">
                <CardContent className="p-8 text-center">
                  <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-foreground font-medium mb-2">
                    {t('community.empty', 'No activity yet')}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t('community.emptyDesc', 'Start listening to Scripture and be the first to join!')}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-1">
                {entries.slice(0, Math.min(3, entries.length)).length > 0 && (
                  <div className="space-y-1.5 mb-1.5">
                    {entries.slice(0, Math.min(3, entries.length)).map((entry, index) => (
                      <LeaderRow
                        key={entry.userId}
                        entry={entry}
                        index={index}
                        range={range}
                        onClick={() => {
                          if (!isAuthenticated) { setShowSignupPrompt(true); return; }
                          navigate(`/user/${entry.userId}?from=/leaderboard`);
                        }}
                      />
                    ))}
                  </div>
                )}

                {entries.slice(3, 10).length > 0 && (
                  <div className="space-y-0.5">
                    {entries.slice(3, 10).map((entry, i) => (
                      <LeaderRow
                        key={entry.userId}
                        entry={entry}
                        index={i + 3}
                        range={range}
                        onClick={() => {
                          if (!isAuthenticated) { setShowSignupPrompt(true); return; }
                          navigate(`/user/${entry.userId}?from=/leaderboard`);
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Join Prompt for non-authenticated */}
          {!isAuthenticated && (
            <Card className="bg-card/60 backdrop-blur-sm border-primary/15">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-primary" />
                </div>
                <p className="flex-1 text-sm text-foreground">
                  {t('community.joinPrompt', 'Sign in to track your time and appear in the community!')}
                </p>
                <a href={getLoginUrl()}>
                  <Button size="sm" data-testid="button-signin-leaderboard">
                    {t('nav.signIn', 'Sign In')}
                  </Button>
                </a>
              </CardContent>
            </Card>
          )}

          {/* Your Position */}
          {showYourPosition && (
            <div className="space-y-1" data-testid="section-your-position">
              <p className="text-xs font-medium text-muted-foreground/60 uppercase tracking-wider px-1">
                {t('community.yourPosition', 'Your Position')}
              </p>
              <div className="space-y-0.5">
                {myRank.above && (
                  <div className="flex items-center gap-3 px-3 py-2 rounded-xl opacity-45">
                    <span className="w-6 text-center text-xs text-muted-foreground tabular-nums flex-shrink-0">{myRank.rank - 1}</span>
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">{myRank.above.displayName.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground/70 truncate">{myRank.above.displayName}</p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                      <p className="text-xs text-foreground/50 tabular-nums">{formatTime(myRank.above.totalScriptureTime, range)}</p>
                      {(myRank.above.currentStreak ?? 0) > 0 && (
                        <span className="flex items-center gap-0.5 text-[10px] font-medium text-orange-400/75 tabular-nums">
                          <Flame className="w-2.5 h-2.5" />
                          {myRank.above.currentStreak}d
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-primary/10 border" style={(() => { const s = getTitleStyle(myRank.entry.currentTitle || 'Seeker'); return { borderColor: s.borderColor, boxShadow: s.boxShadow }; })()} data-testid="row-my-rank">
                  <span className="w-6 text-center text-xs font-bold text-primary tabular-nums flex-shrink-0">{myRank.rank}</span>
                  <StageAvatar
                    src={myRank.entry.profileImageUrl ?? null}
                    name={myRank.entry.displayName}
                    title={myRank.entry.currentTitle || 'Seeker'}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{myRank.entry.displayName}</p>
                    <p className="text-[10px] text-muted-foreground/50">{t('community.you', 'You')}</p>
                  </div>
                  <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                    <p className="text-xs font-semibold text-primary tabular-nums">{formatTime(myRank.entry.totalScriptureTime, range)}</p>
                    {(myRank.entry.currentStreak ?? 0) > 0 && (
                      <span className="flex items-center gap-0.5 text-[10px] font-medium text-orange-400/75 tabular-nums" data-testid="text-streak-my-rank">
                        <Flame className="w-2.5 h-2.5" />
                        {myRank.entry.currentStreak}d
                      </span>
                    )}
                  </div>
                </div>

                {myRank.below && (
                  <div className="flex items-center gap-3 px-3 py-2 rounded-xl opacity-45">
                    <span className="w-6 text-center text-xs text-muted-foreground tabular-nums flex-shrink-0">{myRank.rank + 1}</span>
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">{myRank.below.displayName.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground/70 truncate">{myRank.below.displayName}</p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                      <p className="text-xs text-foreground/50 tabular-nums">{formatTime(myRank.below.totalScriptureTime, range)}</p>
                      {(myRank.below.currentStreak ?? 0) > 0 && (
                        <span className="flex items-center gap-0.5 text-[10px] font-medium text-orange-400/75 tabular-nums">
                          <Flame className="w-2.5 h-2.5" />
                          {myRank.below.currentStreak}d
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Find Friends Drawer */}
      <Drawer open={findFriendsOpen} onOpenChange={(open) => {
        setFindFriendsOpen(open);
        if (!open) { setSearchQuery(""); setSearchResult(null); }
      }}>
        <DrawerContent className="max-h-[85vh] flex flex-col" data-testid="sheet-find-friends">
          <DrawerHeader className="flex flex-row items-center justify-between px-4 py-3 flex-shrink-0 border-b border-border/40">
            <DrawerTitle className="text-sm font-semibold text-left flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-primary/70" />
              {t('friends.findFriends', 'Find friends')}
            </DrawerTitle>
            <DrawerClose className="rounded-sm opacity-70 hover:opacity-100 transition-opacity" data-testid="button-close-find-friends">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </DrawerClose>
          </DrawerHeader>
          <div className="overflow-y-auto overscroll-contain flex-1 px-4 py-4 space-y-5">

            {/* Search */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                {t('friends.searchByUsername', 'Search by username or email')}
              </p>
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
                <p className="text-xs text-muted-foreground text-center" data-testid="text-search-not-found">
                  {t('friends.notFound', 'No user found. Try a different username or email.')}
                </p>
              )}
            </div>

            {/* Pending Requests */}
            {pending && pending.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                  {t('friends.pendingRequests', 'Pending Requests')}
                </p>
                {pending.map((req) => (
                  <div key={req.id} className="flex items-center justify-between gap-3 bg-card/60 border border-primary/10 rounded-xl p-3" data-testid={`pending-request-${req.id}`}>
                    <p className="text-sm text-foreground">{req.senderName} {t('friends.wantsToConnect', 'wants to connect')}</p>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        className="text-xs gap-1 h-7"
                        onClick={() => respondPendingMutation.mutate({ friendId: req.id, status: 'accepted' })}
                        disabled={respondPendingMutation.isPending}
                        data-testid={`button-accept-pending-${req.id}`}
                      >
                        <CheckCircle className="w-3 h-3" />
                        {t('friends.accept', 'Accept')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs h-7 text-muted-foreground"
                        onClick={() => respondPendingMutation.mutate({ friendId: req.id, status: 'declined' })}
                        disabled={respondPendingMutation.isPending}
                        data-testid={`button-decline-pending-${req.id}`}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Contact Sync (native only) */}
            {isNative() && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                  {t('friends.fromContacts', 'From your contacts')}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleContactSync()}
                  disabled={isSyncingContacts}
                  className="w-full h-8 text-xs gap-1.5 border-border/40 hover:border-primary/40"
                  data-testid="button-sync-contacts-drawer"
                >
                  {isSyncingContacts ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {t('friends.checkingContacts', 'Checking contacts...')}
                    </>
                  ) : (
                    <>
                      <Users className="w-3 h-3" />
                      {t('friends.syncContacts', 'Sync contacts')}
                    </>
                  )}
                </Button>

                {contactSyncError === 'perm_denied' && (
                  <div className="rounded-lg bg-muted/30 p-2.5 space-y-1.5" data-testid="contact-sync-perm-denied">
                    <p className="text-xs text-muted-foreground">{t('friends.contactsPermDenied', 'Contacts access denied. Enable it in Settings to find friends.')}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          const { App } = await import('@capacitor/app');
                          openedSettingsForContacts.current = true;
                          await App.openUrl({ url: 'app-settings:' });
                        } catch {}
                      }}
                      className="h-7 text-xs gap-1 border-border/40"
                      data-testid="button-open-settings-contacts"
                    >
                      {t('friends.contactsOpenSettings', 'Open Settings')}
                    </Button>
                  </div>
                )}
                {contactSyncError === 'plugin_error' && (
                  <p className="text-xs text-muted-foreground text-center" data-testid="contact-sync-plugin-error">
                    {t('friends.contactsPluginError', 'Contacts are not available on this device.')}
                  </p>
                )}
                {contactSyncError === 'general' && (
                  <p className="text-xs text-muted-foreground text-center" data-testid="contact-sync-error">
                    {t('friends.contactsError', 'Could not load contacts. Please try again.')}
                  </p>
                )}

                {contactSyncDone && contactMatches.length === 0 && !contactSyncError && (
                  <p className="text-xs text-muted-foreground text-center py-1" data-testid="contact-sync-no-results">
                    {t('friends.noContacts', 'No contacts found on Upper Room yet.')}
                  </p>
                )}

                {contactMatches.length > 0 && (
                  <div className="space-y-2" data-testid="contact-matches-list">
                    {contactMatches.map((match) => (
                      <div
                        key={match.userId}
                        className="flex items-center justify-between gap-3 bg-muted/30 rounded-lg p-2.5"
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
              </div>
            )}

          </div>
        </DrawerContent>
      </Drawer>

      {/* Signup Prompt Dialog */}
      <Dialog open={showSignupPrompt} onOpenChange={setShowSignupPrompt}>
        <DialogContent className="max-w-sm text-center space-y-4 py-8">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
            <UserPlus className="w-6 h-6 text-primary" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-display font-bold text-foreground">
              {t('community.signupTitle', 'Connect with Others')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('community.signupPrompt', 'Create an account to connect with others in the Word')}
            </p>
          </div>
          <a href={getLoginUrl()} className="block">
            <Button className="w-full" data-testid="button-signup-prompt">
              {t('nav.signIn', 'Sign In')}
            </Button>
          </a>
        </DialogContent>
      </Dialog>

      {/* Forward Verse Sheet */}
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
