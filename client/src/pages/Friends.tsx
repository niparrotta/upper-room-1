import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, UserPlus, Search, Users, Bell, Link2, Heart, CheckCircle, X, Flame, Star, ChevronRight, Contact } from "lucide-react";
import { getLevel } from "@/lib/levels";
import { getLoginUrl } from "@/lib/auth-utils";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";

const ENCOURAGE_MESSAGES = [
  "Keep going",
  "Stay faithful",
  "Jump back in today",
  "You are doing great",
  "Today's reading is waiting for you",
];

interface FriendProgress {
  userId: string;
  username: string;
  displayName: string | null;
  profileImage: string | null;
  currentStreak: number;
  journeyScore: number;
  activeToday: boolean;
  lastListenedAt: string | null;
  bibleCompletions: number;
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
}

function FriendCard({ friend, dimmed = false }: { friend: FriendProgress; dimmed?: boolean }) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [showMessages, setShowMessages] = useState(false);
  const [encouraged, setEncouraged] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);

  const level = getLevel(friend.journeyScore);

  const encourageMutation = useMutation({
    mutationFn: (message: string) =>
      apiRequest("POST", "/api/social/encourage", { toUserId: friend.userId, message }),
    onSuccess: () => {
      setShowMessages(false);
      setEncouraged(true);
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 600);
      setTimeout(() => setEncouraged(false), 3000);
    },
    onError: (err: any) => {
      toast({ description: err.message || "Could not send encouragement", variant: "destructive" });
    },
  });

  const goToProfile = () => navigate(`/user/${friend.userId}`);

  return (
    <div
      className={`relative rounded-xl border backdrop-blur-sm transition-colors ${
        dimmed
          ? 'bg-card/40 border-border/20'
          : friend.activeToday
            ? 'bg-card/85 border-green-500/20 shadow-sm'
            : 'bg-card/55 border-primary/10'
      }`}
      data-testid={`card-friend-${friend.userId}`}
    >
      {friend.activeToday && !dimmed && (
        <div className="absolute left-0 top-3 bottom-3 w-0.5 bg-green-500/50 rounded-full" />
      )}

      <div className="flex items-center gap-3 px-4 py-3">
        <button onClick={goToProfile} className="flex-shrink-0 focus:outline-none" data-testid={`button-friend-avatar-${friend.userId}`}>
          {friend.profileImage ? (
            <img
              src={friend.profileImage}
              alt={friend.displayName || friend.username}
              className={`w-10 h-10 rounded-full object-cover hover:opacity-80 transition-opacity ${dimmed ? 'opacity-60' : ''}`}
            />
          ) : (
            <div className={`w-10 h-10 rounded-full flex items-center justify-center hover:bg-primary/20 transition-colors ${dimmed ? 'bg-primary/5' : 'bg-primary/10'}`}>
              <span className={`font-bold text-base ${dimmed ? 'text-primary/35' : friend.activeToday ? 'text-primary' : 'text-primary/60'}`}>
                {(friend.displayName || friend.username || "?").charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={goToProfile}
              className={`font-medium text-sm truncate text-left transition-colors hover:text-primary ${
                dimmed ? 'text-foreground/40' : friend.activeToday ? 'text-foreground' : 'text-foreground/70'
              }`}
              data-testid={`button-friend-name-${friend.userId}`}
            >
              {friend.displayName || friend.username}
            </button>
            {friend.activeToday && !dimmed && (
              <span className="text-[10px] font-semibold text-green-500 uppercase tracking-wide" data-testid={`badge-active-${friend.userId}`}>
                Active today
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 mt-1">
            <span className={`text-xs font-medium ${dimmed ? 'text-muted-foreground/30' : friend.activeToday ? level.color : 'text-muted-foreground'}`}>
              {level.name}
            </span>
            {friend.currentStreak > 0 && (
              <>
                <span className="text-muted-foreground/30 text-xs">·</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground" data-testid={`text-streak-${friend.userId}`}>
                  <Flame className="w-3 h-3 text-orange-500/70" />
                  {friend.currentStreak}
                </span>
              </>
            )}
            {!dimmed && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Star className="w-3 h-3 text-primary/60" />
                {friend.journeyScore}
              </span>
            )}
          </div>
        </div>

        {!dimmed && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <div className="relative">
              <button
                onClick={() => !encouraged && setShowMessages(!showMessages)}
                disabled={encourageMutation.isPending || encouraged}
                className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border transition-all duration-300 ${
                  encouraged
                    ? 'bg-green-500/10 border-green-500/30 text-green-500'
                    : encourageMutation.isPending
                    ? 'border-primary/15 text-muted-foreground'
                    : 'border-primary/20 text-primary hover:bg-primary/8 active:scale-95'
                }`}
                data-testid={`button-encourage-${friend.userId}`}
              >
                <Heart className={`w-3 h-3 transition-all duration-300 ${
                  heartBurst ? 'scale-150 fill-green-500 text-green-500' : encouraged ? 'fill-green-500 text-green-500' : ''
                } ${encourageMutation.isPending ? 'animate-pulse' : ''}`} />
                <span className="transition-all duration-200">{encouraged ? 'Sent' : 'Encourage'}</span>
              </button>

              {showMessages && !encouraged && (
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-popover border border-border rounded-xl shadow-xl p-1.5 space-y-0.5 z-20">
                  {ENCOURAGE_MESSAGES.map((msg) => (
                    <button
                      key={msg}
                      onClick={() => encourageMutation.mutate(msg)}
                      disabled={encourageMutation.isPending}
                      className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-primary/10 text-foreground transition-colors leading-snug"
                      data-testid={`button-msg-${msg.replace(/\s+/g, '-').toLowerCase()}`}
                    >
                      {msg}
                    </button>
                  ))}
                  <button
                    onClick={() => setShowMessages(false)}
                    className="w-full text-center text-xs text-muted-foreground/60 pt-1 pb-0.5 hover:text-muted-foreground transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={goToProfile}
              className="text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              data-testid={`button-friend-profile-${friend.userId}`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {dimmed && (
          <button
            onClick={goToProfile}
            className="text-muted-foreground/25 hover:text-muted-foreground/50 transition-colors flex-shrink-0"
            data-testid={`button-friend-profile-${friend.userId}`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function NotificationsSection() {
  const { data, isLoading } = useQuery<{ notifications: AppNotification[]; unreadCount: number }>({
    queryKey: ['/api/social/notifications'],
  });

  const markReadMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/social/notifications/read", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/social/notifications'] }),
  });

  useEffect(() => {
    if (data && data.unreadCount > 0) {
      markReadMutation.mutate();
    }
  }, [data?.unreadCount]);

  if (isLoading) return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;

  if (!data?.notifications?.length) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">No notifications yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {data.notifications.map((n) => (
        <div
          key={n.id}
          className="p-3 rounded-xl border text-sm bg-card/60 border-primary/10 backdrop-blur-sm"
          data-testid={`notification-${n.id}`}
        >
          <p className="text-foreground">{n.message}</p>
          <p className="text-xs text-muted-foreground mt-1">{new Date(n.createdAt).toLocaleDateString()}</p>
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

  const [contactSuggestions, setContactSuggestions] = useState<{ userId: string; displayName: string; profileImage: string | null; email: string }[]>([]);
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);
  const [contactSyncDone, setContactSyncDone] = useState(false);
  const contactsApiAvailable = !!(navigator as any).contacts;

  const handleContactSync = async () => {
    if (!(navigator as any).contacts) return;
    setIsSyncingContacts(true);
    try {
      const contacts = await (navigator as any).contacts.select(['email', 'name'], { multiple: true });
      const emails: string[] = [];
      for (const c of contacts) {
        if (c.email) emails.push(...c.email.filter(Boolean));
      }
      if (emails.length === 0) {
        setContactSuggestions([]);
        setContactSyncDone(true);
        return;
      }
      const uniqueEmails = Array.from(new Set(emails.map((e: string) => e.toLowerCase()))).slice(0, 100);
      const res = await fetch('/api/social/search/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: uniqueEmails }),
      });
      if (!res.ok) throw new Error('Search failed');
      const matched = await res.json();
      const friendIds = new Set((friends || []).map(f => f.userId));
      const filtered = matched.filter((u: { userId: string }) => !friendIds.has(u.userId));
      setContactSuggestions(filtered);
      setContactSyncDone(true);
    } catch {
      toast({ description: 'Could not load contacts', variant: 'destructive' });
    } finally {
      setIsSyncingContacts(false);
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
      toast({ description: "Friend request sent" });
      setSearchResult(null);
      setSearchQuery("");
    },
    onError: (err: any) => {
      toast({ description: err.message || "Could not send request", variant: "destructive" });
    },
  });

  const respondMutation = useMutation({
    mutationFn: ({ friendId, status }: { friendId: number; status: 'accepted' | 'declined' }) =>
      apiRequest("POST", "/api/social/friends/respond", { friendId, status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends/pending'] });
      toast({ description: "Response sent" });
    },
  });

  const handleShareInvite = () => {
    const url = window.location.origin;
    const text = "Join me on The Upper Room for daily scripture reading. Together in the Word.";
    if (navigator.share) {
      navigator.share({ title: "The Upper Room", text, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`${text}\n${url}`);
      toast({ description: "Invite link copied" });
    }
  };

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
      return bTime - aTime;
    });
  const notActiveToday = (friends || [])
    .filter(f => !f.activeToday)
    .sort((a, b) => {
      const aTime = a.lastListenedAt ? new Date(a.lastListenedAt).getTime() : 0;
      const bTime = b.lastListenedAt ? new Date(b.lastListenedAt).getTime() : 0;
      return bTime - aTime;
    });

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-8">
      <div className="pt-4">
        <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-friends-title">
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

            <button
              onClick={handleShareInvite}
              className="flex items-center gap-2 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors w-full justify-center py-0.5"
              data-testid="button-invite-friend"
            >
              <Link2 className="w-3.5 h-3.5" />
              {t('friends.inviteLink', 'Invite a friend')}
            </button>
          </div>

          {/* Contacts API */}
          {contactsApiAvailable && (
            <div className="bg-card/40 border border-border/25 rounded-xl p-3 backdrop-blur-sm space-y-2">
              <p className="text-xs font-medium text-foreground/70 flex items-center gap-1.5">
                <Contact className="w-3.5 h-3.5 text-primary/60" />
                {t('friends.peopleYouKnow', 'People You May Know')}
              </p>
              {!contactSyncDone ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full gap-2 text-xs h-8 border-border/30"
                  onClick={handleContactSync}
                  disabled={isSyncingContacts}
                  data-testid="button-sync-contacts"
                >
                  {isSyncingContacts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Contact className="w-3.5 h-3.5" />}
                  {isSyncingContacts ? t('friends.checkingContacts', 'Checking...') : t('friends.findFromContacts', 'Find from Contacts')}
                </Button>
              ) : contactSuggestions.length > 0 ? (
                <div className="space-y-1.5">
                  {contactSuggestions.map((s) => {
                    const sentToThis = sendRequestMutation.variables === s.userId && sendRequestMutation.isSuccess;
                    return (
                      <div key={s.userId} className="flex items-center justify-between gap-3 bg-muted/30 rounded-lg p-2.5" data-testid={`suggestion-${s.userId}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          {s.profileImage ? (
                            <img src={s.profileImage} className="w-7 h-7 rounded-full object-cover flex-shrink-0" alt="" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                              {(s.displayName || "?").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="text-sm text-foreground truncate">{s.displayName}</span>
                        </div>
                        {sentToThis ? (
                          <span className="text-xs text-muted-foreground">Sent</span>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => sendRequestMutation.mutate(s.userId)}
                            disabled={sendRequestMutation.isPending}
                            className="gap-1 text-xs h-7 flex-shrink-0"
                            data-testid={`button-suggest-add-${s.userId}`}
                          >
                            <UserPlus className="w-3 h-3" />
                            {t('friends.addFriend', 'Add')}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    onClick={() => setContactSyncDone(false)}
                    className="w-full text-xs text-muted-foreground hover:text-foreground pt-0.5 transition-colors"
                    data-testid="button-resync-contacts"
                  >
                    {t('friends.refresh', 'Refresh')}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-1">
                  {t('friends.noContacts', 'No contacts found on Upper Room yet.')}
                </p>
              )}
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
              {/* Active Today - primary section */}
              {activeToday.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block animate-pulse" />
                    <p className="text-sm font-semibold text-foreground/80">
                      {t('friends.friendsInWordToday', '{{count}} friends in the Word today', { count: activeToday.length })}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {activeToday.map((f) => (
                      <FriendCard key={f.userId} friend={f} />
                    ))}
                  </div>
                </div>
              )}

              {/* Not active - secondary section */}
              {notActiveToday.length > 0 && (
                <div className="space-y-2">
                  {activeToday.length > 0 && (
                    <p className="text-xs font-medium text-muted-foreground/50 uppercase tracking-wide mt-1">
                      {t('friends.allFriends', 'All Friends')} ({friends.length})
                    </p>
                  )}
                  {notActiveToday.map((f) => (
                    <FriendCard key={f.userId} friend={f} dimmed={activeToday.length > 0} />
                  ))}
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
