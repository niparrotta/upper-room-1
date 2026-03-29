import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { EncourageSheet } from "@/components/EncourageSheet";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, UserPlus, Search, Users, Bell, Heart, CheckCircle, X, Flame, ChevronRight, Contact, Send } from "lucide-react";
import { getTitleInfo, getTitleI18nKey, getTitleStyle } from "@/lib/badges";
import { getLoginUrl } from "@/lib/auth-utils";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { parseApiError } from "@/lib/feedback";
import { StageAvatar } from "@/components/StageAvatar";

const isNative = (): boolean => (window as any).Capacitor?.isNativePlatform?.() === true;

async function sha256hex(str: string): Promise<string> {
  const data = new TextEncoder().encode(str.trim().toLowerCase());
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

interface MatchedContact { userId: string; displayName: string; profileImage: string | null; }
interface UnmatchedContact { name: string; phone?: string; }

interface ContactsCache {
  matched: MatchedContact[];
  unmatched: UnmatchedContact[];
  ts: number;
}
const CONTACTS_CACHE_KEY = 'ur_contacts_cache';
const CONTACTS_CACHE_TTL = 4 * 60 * 60 * 1000;

function loadContactsCache(): ContactsCache | null {
  try {
    const raw = localStorage.getItem(CONTACTS_CACHE_KEY);
    if (!raw) return null;
    const data: ContactsCache = JSON.parse(raw);
    if (Date.now() - data.ts > CONTACTS_CACHE_TTL) { localStorage.removeItem(CONTACTS_CACHE_KEY); return null; }
    return data;
  } catch { return null; }
}
function saveContactsCache(matched: MatchedContact[], unmatched: UnmatchedContact[]) {
  try { localStorage.setItem(CONTACTS_CACHE_KEY, JSON.stringify({ matched, unmatched, ts: Date.now() })); } catch {}
}
function clearContactsCache() {
  try { localStorage.removeItem(CONTACTS_CACHE_KEY); } catch {}
}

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

  const name = n.senderName || t('friends.sentRequest');
  const firstName = name.split(' ')[0];

  let borderClass = 'border-primary/10';
  if (isEncourage) borderClass = 'border-primary/30';
  if (isAccepted) borderClass = 'border-green-500/20';

  const isTappable = (isEncourage || isAccepted) && !!n.fromUserId;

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

export default function Friends() {
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<'friends' | 'notifications'>('friends');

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

  const [searchResult, setSearchResult] = useState<{ userId: string; username: string; displayName: string | null; profileImage: string | null } | null | 'not-found'>(null);
  const [isSearching, setIsSearching] = useState(false);

  const [matchedContacts, setMatchedContacts] = useState<MatchedContact[]>([]);
  const [unmatchedContacts, setUnmatchedContacts] = useState<UnmatchedContact[]>([]);
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);
  const [contactSyncDone, setContactSyncDone] = useState(false);
  const [contactPermDenied, setContactPermDenied] = useState(false);
  const [contactPluginError, setContactPluginError] = useState(false);

  const contactsAvailable = isNative() || !!(navigator as any).contacts;

  const openAppSettings = useCallback(async () => {
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url: 'app-settings:' });
    } catch {
      try {
        window.open('app-settings:', '_system');
      } catch {
        window.location.href = 'app-settings:';
      }
    }
  }, []);

  useEffect(() => {
    const cached = loadContactsCache();
    if (cached) {
      setMatchedContacts(cached.matched);
      setUnmatchedContacts(cached.unmatched);
      setContactSyncDone(true);
    }
  }, []);

  const handleContactSync = async (force = false) => {
    if (force) clearContactsCache();
    setIsSyncingContacts(true);
    setContactPermDenied(false);
    setContactPluginError(false);
    try {
      let rawContacts: { name: string; emails: string[]; phones: string[] }[] = [];

      if (isNative()) {
        let Contacts: any;
        try {
          const mod = await import('@capacitor-community/contacts');
          Contacts = mod.Contacts;
        } catch {
          setContactPluginError(true);
          setIsSyncingContacts(false);
          return;
        }

        let perm: any;
        try {
          const current = await Contacts.checkPermissions();
          console.log('[Contacts] checkPermissions:', JSON.stringify(current));
          if (current.contacts === 'granted' || current.contacts === 'limited') {
            perm = current;
          } else if (current.contacts === 'denied') {
            toast({ description: `Contacts: already denied by iOS — tap Open Settings`, duration: 6000 });
            setContactPermDenied(true);
            setIsSyncingContacts(false);
            return;
          } else {
            toast({ description: `Contacts status: ${current.contacts} — requesting now…`, duration: 4000 });
            perm = await Contacts.requestPermissions();
            console.log('[Contacts] requestPermissions:', JSON.stringify(perm));
          }
        } catch (err: any) {
          const msg = err?.message ?? String(err);
          console.error('[Contacts] permission error:', msg);
          toast({ description: `Contacts error: ${msg}`, duration: 8000 });
          setContactPermDenied(true);
          setIsSyncingContacts(false);
          return;
        }

        // 'limited' means user chose to share specific contacts — treat same as 'granted'
        const allowed = perm.contacts === 'granted' || perm.contacts === 'limited';
        if (!allowed) {
          toast({ description: `Contacts result: ${perm?.contacts} — go to Settings`, duration: 6000 });
          setContactPermDenied(true);
          setIsSyncingContacts(false);
          return;
        }

        const result = await Contacts.getContacts({
          projection: { name: true, emails: true, phones: true },
        });
        rawContacts = result.contacts.map((c: any) => ({
          name: c.name?.display || c.name?.given || 'Unknown',
          emails: (c.emails || []).map((e: any) => e.address || '').filter(Boolean),
          phones: (c.phones || []).map((p: any) => p.number || '').filter(Boolean),
        }));
      } else if ((navigator as any).contacts) {
        const selected = await (navigator as any).contacts.select(['email', 'name', 'tel'], { multiple: true });
        rawContacts = selected.map((c: any) => ({
          name: (c.name?.[0]) || 'Unknown',
          emails: (c.email || []).filter(Boolean),
          phones: (c.tel || []).filter(Boolean),
        }));
      }

      if (rawContacts.length === 0) {
        setMatchedContacts([]);
        setUnmatchedContacts([]);
        setContactSyncDone(true);
        saveContactsCache([], []);
        return;
      }

      // Collect unique emails → hash, keeping order
      const seenEmails = new Set<string>();
      const emailList: string[] = [];
      for (const c of rawContacts) {
        for (const e of c.emails) {
          const norm = e.trim().toLowerCase();
          if (norm && !seenEmails.has(norm)) { seenEmails.add(norm); emailList.push(norm); }
        }
      }

      let freshMatched: MatchedContact[] = [];
      if (emailList.length > 0) {
        const emailHashes = await Promise.all(emailList.slice(0, 500).map(sha256hex));
        const res = await fetch('/api/social/contacts-match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ emailHashes }),
          credentials: 'include',
        });
        if (!res.ok) throw new Error('Match failed');
        const { matched }: { matched: MatchedContact[] } = await res.json();
        const friendIds = new Set((friends || []).map(f => f.userId));
        freshMatched = matched.filter(u => !friendIds.has(u.userId));
      }

      // Invite list: all contacts with a phone or email, capped at 30
      const seenNames = new Set<string>();
      const freshUnmatched: UnmatchedContact[] = [];
      for (const c of rawContacts) {
        if (!c.name || c.name === 'Unknown') continue;
        if (seenNames.has(c.name)) continue;
        if (!c.phones.length && !c.emails.length) continue;
        seenNames.add(c.name);
        freshUnmatched.push({ name: c.name, phone: c.phones[0] });
        if (freshUnmatched.length >= 30) break;
      }

      setMatchedContacts(freshMatched);
      setUnmatchedContacts(freshUnmatched);
      setContactSyncDone(true);
      saveContactsCache(freshMatched, freshUnmatched);
    } catch {
      toast({ description: t('friends.contactsError', 'Could not load contacts. Please try again.') });
    } finally {
      setIsSyncingContacts(false);
    }
  };

  const handleInviteContact = (contact: UnmatchedContact) => {
    const url = 'https://upperroomlearning.com';
    const msg = t('friends.inviteMessage', 'Join me on The Upper Room for daily Bible reading. Together in the Word.');
    if (contact.phone) {
      const smsUri = `sms:${contact.phone.replace(/\s/g, '')}${/iphone|ipad|ipod/i.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(`${msg} ${url}`)}`;
      window.open(smsUri, '_blank');
    } else if (navigator.share) {
      navigator.share({ title: 'The Upper Room', text: msg, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`${msg} ${url}`);
      toast({ description: t('friends.inviteCopied', 'Invite link copied') });
    }
  };

  const handleSearch = async () => {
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

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <Users className="w-12 h-12 text-primary/40 mx-auto mb-4" />
        <h2 className="text-2xl font-display font-bold text-foreground mb-2">
          {t('friends.accountabilityTitle', 'Accountability with Friends')}
        </h2>
        <p className="text-muted-foreground mb-6">
          {t('friends.accountabilityDesc', 'Sign in to connect with friends, encourage each other, and stay consistent in the Word.')}
        </p>
        <a href={getLoginUrl()}>
          <Button className="gap-2" data-testid="button-sign-in-friends">
            <UserPlus className="w-4 h-4" />
            {t('friends.signInToConnect', 'Sign In to Connect')}
          </Button>
        </a>
      </div>
    );
  }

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

          </div>

          {/* Contacts Sync */}
          {contactsAvailable && (
            <div className="space-y-3">
              {/* On Upper Room */}
              {contactSyncDone && matchedContacts.length > 0 && (
                <div className="bg-card/40 border border-border/25 rounded-xl p-3 backdrop-blur-sm space-y-2">
                  <p className="text-xs font-semibold text-foreground/70 flex items-center gap-1.5 uppercase tracking-wide">
                    <Contact className="w-3.5 h-3.5 text-primary/60" />
                    {t('friends.onUpperRoom', 'On Upper Room')}
                  </p>
                  <div className="space-y-1.5">
                    {matchedContacts.map((s) => {
                      const sentToThis = sendRequestMutation.isSuccess && sendRequestMutation.variables === s.userId;
                      return (
                        <div key={s.userId} className="flex items-center justify-between gap-3 bg-muted/30 rounded-lg p-2.5" data-testid={`contact-match-${s.userId}`}>
                          <div className="flex items-center gap-2 min-w-0">
                            {s.profileImage ? (
                              <img src={s.profileImage} className="w-8 h-8 rounded-full object-cover flex-shrink-0" alt="" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                                {(s.displayName || '?').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="text-sm text-foreground font-medium truncate">{s.displayName}</span>
                          </div>
                          {sentToThis ? (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <CheckCircle className="w-3 h-3 text-primary/60" />
                              {t('friends.sent', 'Sent')}
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => sendRequestMutation.mutate(s.userId)}
                              disabled={sendRequestMutation.isPending}
                              className="gap-1 text-xs h-7 flex-shrink-0"
                              data-testid={`button-add-contact-${s.userId}`}
                            >
                              <UserPlus className="w-3 h-3" />
                              {t('friends.addFriend', 'Add')}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Invite Friends */}
              <div className="bg-card/40 border border-border/25 rounded-xl p-3 backdrop-blur-sm space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-foreground/70 flex items-center gap-1.5 uppercase tracking-wide">
                    <Contact className="w-3.5 h-3.5 text-primary/60" />
                    {contactSyncDone ? t('friends.inviteFriends', 'Invite Friends') : t('friends.findFriends', 'Find Friends')}
                  </p>
                  {contactSyncDone && (
                    <button
                      onClick={() => handleContactSync(true)}
                      disabled={isSyncingContacts}
                      className="text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors flex items-center gap-1"
                      data-testid="button-resync-contacts"
                    >
                      {isSyncingContacts ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : null}
                      {t('friends.syncContacts', 'Sync')}
                    </button>
                  )}
                </div>

                {contactPluginError ? (
                  <p className="text-xs text-muted-foreground/60 text-center py-1">
                    {t('friends.contactsPluginError', 'Contacts are not available on this device.')}
                  </p>
                ) : contactPermDenied ? (
                  <div className="flex flex-col items-center gap-3 py-1">
                    <p className="text-xs text-muted-foreground/60 text-center leading-relaxed">
                      {t('friends.contactsPermDeniedRetry', 'Contacts access is blocked. Open Settings and enable Contacts for this app, then come back and tap Try Again.')}
                    </p>
                    <p className="text-[10px] text-muted-foreground/40 text-center">
                      {t('friends.contactsSettingsPath', 'Settings \u203a Privacy \u203a Contacts \u203a The Upper Room')}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleContactSync(true)}
                        disabled={isSyncingContacts}
                        className="text-xs px-3 py-1.5 rounded-lg border border-border/40 text-foreground/70 hover:text-foreground hover:border-border/70 transition-colors"
                        data-testid="button-contacts-retry"
                      >
                        {isSyncingContacts ? t('friends.checkingContacts', 'Checking...') : t('friends.tryAgain', 'Try Again')}
                      </button>
                      <button
                        onClick={openAppSettings}
                        className="text-xs px-3 py-1.5 rounded-lg bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-colors"
                        data-testid="button-contacts-open-settings"
                      >
                        {t('friends.contactsOpenSettings', 'Open Settings')}
                      </button>
                    </div>
                  </div>
                ) : !contactSyncDone ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 text-xs h-8 border-border/30"
                    onClick={() => handleContactSync(false)}
                    disabled={isSyncingContacts}
                    data-testid="button-sync-contacts"
                  >
                    {isSyncingContacts
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Contact className="w-3.5 h-3.5" />}
                    {isSyncingContacts
                      ? t('friends.checkingContacts', 'Checking contacts...')
                      : t('friends.findFromContacts', 'Find from Contacts')}
                  </Button>
                ) : unmatchedContacts.length > 0 ? (
                  <div className="space-y-1.5">
                    {unmatchedContacts.map((c, i) => (
                      <div key={i} className="flex items-center justify-between gap-3 bg-muted/20 rounded-lg p-2.5" data-testid={`contact-invite-${i}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-muted/40 flex items-center justify-center text-xs font-semibold text-muted-foreground flex-shrink-0">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-sm text-foreground/80 truncate">{c.name}</span>
                        </div>
                        <button
                          onClick={() => handleInviteContact(c)}
                          className="flex items-center gap-1 text-xs text-primary/70 hover:text-primary transition-colors font-medium flex-shrink-0"
                          data-testid={`button-invite-${i}`}
                        >
                          <Send className="w-3 h-3" />
                          {t('friends.invite', 'Invite')}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground/60 text-center py-1">
                    {t('friends.noContactsToInvite', 'No contacts to invite right now.')}
                  </p>
                )}
              </div>
            </div>
          )}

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
    </div>
  );
}
