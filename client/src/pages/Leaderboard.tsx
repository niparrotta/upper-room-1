import { useRef, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getLoginUrl } from "@/lib/auth-utils";
import { useAuth } from "@/hooks/use-auth";
import { useLiveStats, userTz } from "@/hooks/use-live-stats";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Trophy, User, Loader2, Crown, Globe, Users, Clock, Radio, UserPlus, Flame, Heart, ChevronRight, Link as LinkIcon } from "lucide-react";
import type { TimedLeaderboardResponse, LeaderboardEntry, GlobalListenerStats } from "@shared/schema";
import { getTitleI18nKey, getTitleStyle } from "@/lib/badges";
import { StageAvatar } from "@/components/StageAvatar";
import { EncourageSheet } from "@/components/EncourageSheet";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { parseApiError } from "@/lib/feedback";
import { Capacitor } from "@capacitor/core";

type LeaderboardRange = 'today' | 'week' | 'month' | 'year';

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
          {(() => {
            const titleName = entry.currentTitle || 'Seeker';
            const tTitle = t(getTitleI18nKey(titleName), titleName);
            return (
              <p className={`text-[10px] mt-0.5 ${
                index === 0 ? 'text-yellow-400/80' : index === 1 ? 'text-slate-400' : 'text-amber-500/80'
              }`} data-testid={`text-leaderboard-title-${index}`}>
                {tTitle} · {t('titles.stage', 'Stage')} {entry.currentStage ?? 1}
              </p>
            );
          })()}
        </div>

        <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
          <p className="font-semibold text-sm text-primary tabular-nums" data-testid={`text-leaderboard-time-${index}`}>
            {formatTime(entry.totalScriptureTime, range)}
          </p>
          {(entry.currentStreak ?? 0) > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-orange-400/80 tabular-nums" title="Current Path" aria-label="Current Path" data-testid={`text-leaderboard-streak-${index}`}>
              <Flame className="w-2.5 h-2.5" />
              {entry.currentStreak}
            </span>
          )}
        </div>
        {isClickable && (
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-muted-foreground/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        )}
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
        {(() => {
          const titleName = entry.currentTitle || 'Seeker';
          const tTitle = t(getTitleI18nKey(titleName), titleName);
          return (
            <p className="text-[10px] mt-0.5 text-muted-foreground/50" data-testid={`text-leaderboard-title-${index}`}>
              {tTitle} · {t('titles.stage', 'Stage')} {entry.currentStage ?? 1}
            </p>
          );
        })()}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <div className="flex flex-col items-end gap-0.5">
          <p className="text-xs text-foreground/65 tabular-nums font-medium" data-testid={`text-leaderboard-time-${index}`}>
            {formatTime(entry.totalScriptureTime, range)}
          </p>
          {(entry.currentStreak ?? 0) > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-orange-400/70 tabular-nums" title="Current Path" aria-label="Current Path" data-testid={`text-leaderboard-streak-${index}`}>
              <Flame className="w-2.5 h-2.5" />
              {entry.currentStreak}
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
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const [range, setRange] = useState<LeaderboardRange>('today');
  const [inviteCopied, setInviteCopied] = useState(false);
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
  const openedSettingsForContacts = useRef(false);
  const handleContactSyncRef = useRef<(opts?: { background?: boolean }) => Promise<void>>(async () => {});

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
    setContactSyncDone(false);
    let Contacts: typeof import('@capacitor-community/contacts').Contacts;
    try {
      const mod = await import('@capacitor-community/contacts');
      Contacts = mod.Contacts;
    } catch {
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
        setIsSyncingContacts(false);
        return;
      }
      if (permResult.contacts !== 'granted') {
        setIsSyncingContacts(false);
        toast({ description: t('friends.contactsPermDenied', 'Contacts access denied. Enable it in Settings to find friends.') });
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
      if (user?.id) localStorage.setItem(`${CONTACT_SYNC_CACHE_PREFIX}${user.id}`, JSON.stringify({ syncedAt: Date.now(), matches: allMatched }));
      setContactSyncDone(true);
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
      toast({ description: t('friends.contactsSynced', 'Contacts synced') });
    } catch {
      toast({ description: t('friends.contactsError', 'Could not load contacts. Please try again.') });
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

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="space-y-3 pb-1">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-foreground" data-testid="text-community-title">
            {t('community.title', 'Community')}
          </h1>
          <p className="text-sm text-muted-foreground/60" data-testid="text-community-subtitle">
            {t('community.subtitle', 'Walk in the Word with others')}
          </p>
        </div>
        {/* Range segmented control */}
        <div
          className="flex rounded-xl p-0.5 gap-0.5"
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
      </div>

      {/* My Circle section */}
      <div data-testid="section-my-circle">
        <p className="text-xs font-semibold text-muted-foreground/55 uppercase tracking-wider mb-2.5 px-0.5">
          {t('community.myCircle', 'My Circle')}
        </p>

        {!isAuthenticated ? (
          /* Guest empty state */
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
          /* Authenticated empty state */
          <div
            className="rounded-xl border px-4 py-5 space-y-3"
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
            <div className="flex gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 gap-1.5 border-primary/30 text-primary/80 hover:border-primary/50 hover:bg-primary/8 text-xs"
                onClick={handleCopyInvite}
                data-testid="button-invite-friends-empty"
              >
                <LinkIcon className="w-3 h-3" />
                {inviteCopied ? t('common.copied', 'Copied!') : t('friends.inviteFriends', 'Invite friends')}
              </Button>
              {isNative() && (
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 gap-1.5 border-border/40 text-muted-foreground hover:border-primary/30 text-xs"
                  onClick={() => handleContactSync()}
                  disabled={isSyncingContacts}
                  data-testid="button-sync-contacts-empty"
                >
                  {isSyncingContacts ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Users className="w-3 h-3" />
                  )}
                  {t('friends.syncContacts', 'Sync contacts')}
                </Button>
              )}
            </div>
          </div>
        ) : (
          /* Friend list */
          <div className="space-y-2">
            {/* Summary line — always shown */}
            <p className="text-xs text-muted-foreground/55 px-0.5 pb-1" data-testid="text-circle-summary">
              {activeToday.length > 0 ? (
                <>
                  <span className="text-primary/70 font-semibold">{activeToday.length}</span>{' '}
                  {t('community.walkingWithYou', 'walking with you today')}
                </>
              ) : (
                t('community.noneActiveToday', 'None of your friends are active today — be the first!')
              )}
            </p>

            {/* Active today */}
            {activeToday.map(friend => (
              <FriendCard key={friend.userId} friend={friend} />
            ))}

            {/* Not active today */}
            {notActiveToday.length > 0 && (
              <>
                {activeToday.length > 0 && (
                  <p className="text-[10px] font-semibold text-muted-foreground/40 uppercase tracking-wider px-1 pt-2">
                    {t('friends.restOfCircle', 'Others')}
                  </p>
                )}
                {notActiveToday.map(friend => (
                  <FriendCard key={friend.userId} friend={friend} />
                ))}
              </>
            )}

            {/* Invite / Sync row */}
            <div className="flex gap-2 pt-1" data-testid="circle-actions">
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
              {isNative() && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex-1 gap-1.5 text-xs text-muted-foreground/60 hover:text-foreground/80"
                  onClick={() => handleContactSync()}
                  disabled={isSyncingContacts}
                  data-testid="button-sync-contacts"
                >
                  {isSyncingContacts ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Users className="w-3 h-3" />
                  )}
                  {t('friends.syncContacts', 'Sync contacts')}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Community scale banner — total members + daily activity */}
      {globalStats && (
        <div
          className="px-4 py-3 rounded-xl space-y-2"
          style={{
            background: 'hsl(45 70% 55% / 0.06)',
            border: '1px solid hsl(45 60% 55% / 0.15)',
          }}
          data-testid="banner-community-scale"
        >
          {/* Total global members */}
          <div className="flex items-baseline gap-2">
            <span
              className="font-display font-bold tabular-nums"
              style={{ fontSize: '1.45rem', color: 'hsl(45 70% 72% / 0.95)', textShadow: '0 0 22px hsl(45 80% 55% / 0.30)', lineHeight: 1 }}
              data-testid="text-total-members-banner"
            >
              {globalStats.totalMembers || 0}
            </span>
            <span className="text-sm font-medium" style={{ color: 'hsl(45 55% 65% / 0.80)' }}>
              {t('community.inWord', 'in the Word')}
            </span>
          </div>

          {/* Daily activity */}
          <div className="flex items-center gap-2" style={{ borderTop: '1px solid hsl(45 40% 40% / 0.12)', paddingTop: '0.45rem' }}>
            <span
              className="font-semibold tabular-nums text-sm"
              style={{ color: 'hsl(45 60% 60% / 0.72)' }}
              data-testid="text-walking-today-header"
            >
              {globalStats.listenersToday || 0}
            </span>
            <span className="text-xs" style={{ color: 'hsl(220 15% 52% / 0.60)' }}>
              {t('community.walkingToday', 'walking today')}
            </span>
            {(globalStats.listeningNow || 0) > 0 && (
              <span className="ml-auto flex items-center gap-1.5 text-xs" style={{ color: 'hsl(45 55% 58% / 0.55)' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-pulse inline-block" />
                {globalStats.listeningNow} {t('community.now', 'now')}
              </span>
            )}
          </div>
        </div>
      )}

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

      {/* Leaderboard */}
      <div>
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
            {/* Top 3 grouped visually */}
            {entries.slice(0, Math.min(3, entries.length)).length > 0 && (
              <div className="space-y-1.5 mb-2">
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

            {/* Remaining rows */}
            {entries.slice(3).length > 0 && (
              <div className="space-y-0.5">
                {entries.slice(3).map((entry, i) => (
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

      {/* Community Stats */}
      {globalStats && (
        <Card
          className="backdrop-blur-sm border-primary/18 shadow-sm"
          style={{ background: 'hsl(var(--card) / 0.72)' }}
          data-testid="card-global-stats"
        >
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider mb-4" data-testid="text-community-stats-label">
              {t('community.communityStats', 'Community Stats')}
            </p>
            <div className="space-y-3">
              {/* Featured: Time in the Word */}
              <div className="flex items-center gap-3" data-testid="stat-total-time">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-foreground leading-tight">{formatHours(globalStats.totalTimeAllTime)}</p>
                  <p className="text-[10px] text-muted-foreground/60 leading-tight mt-0.5">{t('community.totalTime', 'Total time in the Word')}</p>
                </div>
              </div>
              {/* Secondary stats */}
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/10">
                <div className="text-center" data-testid="stat-listening-now">
                  <Radio className={`w-3 h-3 mx-auto mb-1 ${(globalStats.listeningNow || 0) > 0 ? 'text-primary/60 animate-pulse' : 'text-muted-foreground/50'}`} />
                  <p className="text-sm font-display font-semibold text-foreground/70 leading-tight">{globalStats.listeningNow || 0}</p>
                  <p className="text-[10px] text-muted-foreground/50 leading-tight mt-0.5">{t('community.listeningNow', 'Listening now')}</p>
                </div>
                <div className="text-center" data-testid="stat-walking-today">
                  <Users className="w-3 h-3 text-muted-foreground/50 mx-auto mb-1" />
                  <p className="text-sm font-display font-semibold text-foreground/70 leading-tight">{globalStats.listenersToday || 0}</p>
                  <p className="text-[10px] text-muted-foreground/50 leading-tight mt-0.5">{t('community.listenersToday', 'Walking today')}</p>
                </div>
                <div className="text-center" data-testid="stat-countries">
                  <Globe className="w-3 h-3 text-muted-foreground/50 mx-auto mb-1" />
                  <p className="text-sm font-display font-semibold text-foreground/70 leading-tight">{globalStats.countriesCount}</p>
                  <p className="text-[10px] text-muted-foreground/50 leading-tight mt-0.5">{t('community.countries', 'Countries')}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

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
                <p className="text-xs text-foreground/50 tabular-nums flex-shrink-0">{formatTime(myRank.above.totalScriptureTime, range)}</p>
              </div>
            )}

            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-primary/10 border" style={(() => { const s = getTitleStyle(myRank.entry.currentTitle || 'Seeker'); return { borderColor: s.borderColor, boxShadow: s.boxShadow }; })()} data-testid="row-my-rank">
              <span className="w-6 text-center text-sm font-bold text-primary tabular-nums flex-shrink-0">{myRank.rank}</span>
              <StageAvatar
                src={myRank.entry.profileImageUrl}
                name={myRank.entry.displayName}
                title={myRank.entry.currentTitle || 'Seeker'}
                size="sm"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-primary truncate">{myRank.entry.displayName}</p>
                {(() => {
                  const tName = myRank.entry.currentTitle || 'Seeker';
                  const tTitle = t(getTitleI18nKey(tName), tName);
                  return (
                    <p className="text-[10px] text-primary/60">{tTitle} · {t('titles.stage', 'Stage')} {myRank.entry.currentStage ?? 1}</p>
                  );
                })()}
              </div>
              <p className="text-sm font-semibold text-primary tabular-nums flex-shrink-0">{formatTime(myRank.entry.totalScriptureTime, range)}</p>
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
                <p className="text-xs text-foreground/50 tabular-nums flex-shrink-0">{formatTime(myRank.below.totalScriptureTime, range)}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
