import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2, UserPlus, Search, Users, Bell, Link2, Heart, CheckCircle, X, Flame, BookOpen, Star, Settings2, ChevronRight, Contact } from "lucide-react";
import { getLevel } from "@/lib/levels";
import { getLoginUrl } from "@/lib/auth-utils";
import { useLocation } from "wouter";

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

function FriendCard({ friend, myUserId }: { friend: FriendProgress; myUserId: string }) {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [showMessages, setShowMessages] = useState(false);

  const level = getLevel(friend.journeyScore);

  const encourageMutation = useMutation({
    mutationFn: (message: string) =>
      apiRequest("POST", "/api/social/encourage", { toUserId: friend.userId, message }),
    onSuccess: () => {
      toast({ description: "Encouragement sent" });
      setShowMessages(false);
    },
    onError: (err: any) => {
      toast({ description: err.message || "Could not send encouragement", variant: "destructive" });
    },
  });

  const goToProfile = () => navigate(`/user/${friend.userId}`);

  return (
    <div className="bg-card/70 border border-primary/15 rounded-2xl p-4 space-y-3 backdrop-blur-sm" data-testid={`card-friend-${friend.userId}`}>
      <div className="flex items-center gap-3">
        <button onClick={goToProfile} className="flex-shrink-0 focus:outline-none" data-testid={`button-friend-avatar-${friend.userId}`}>
          {friend.profileImage ? (
            <img src={friend.profileImage} alt={friend.displayName || friend.username} className="w-12 h-12 rounded-full object-cover hover:opacity-80 transition-opacity" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors">
              <span className="text-primary font-bold text-lg">{(friend.displayName || friend.username || "?").charAt(0).toUpperCase()}</span>
            </div>
          )}
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <button
              onClick={goToProfile}
              className="font-display font-bold text-foreground truncate hover:text-primary transition-colors text-left"
              data-testid={`button-friend-name-${friend.userId}`}
            >
              {friend.displayName || friend.username}
            </button>
            {friend.activeToday && (
              <Badge className="bg-green-500/10 text-green-600 border-green-500/20 text-xs px-1.5 py-0" data-testid={`badge-active-${friend.userId}`}>Active today</Badge>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-primary font-medium">{level.name}</span>
          </div>
        </div>
        <button onClick={goToProfile} className="text-muted-foreground hover:text-foreground flex-shrink-0" data-testid={`button-friend-profile-${friend.userId}`}>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="text-center bg-muted/40 rounded-xl py-2">
          <div className="flex items-center justify-center gap-1 mb-0.5">
            <Flame className="w-3 h-3 text-orange-500" />
            <span className="text-sm font-bold text-foreground" data-testid={`text-streak-${friend.userId}`}>{friend.currentStreak}</span>
          </div>
          <p className="text-xs text-muted-foreground">Streak</p>
        </div>
        <div className="text-center bg-muted/40 rounded-xl py-2">
          <div className="flex items-center justify-center gap-1 mb-0.5">
            <Star className="w-3 h-3 text-primary" />
            <span className="text-sm font-bold text-foreground">{friend.journeyScore}</span>
          </div>
          <p className="text-xs text-muted-foreground">Score</p>
        </div>
        <div className="text-center bg-muted/40 rounded-xl py-2">
          <div className="flex items-center justify-center gap-1 mb-0.5">
            <BookOpen className="w-3 h-3 text-blue-500" />
            <span className="text-sm font-bold text-foreground">{friend.bibleCompletions}</span>
          </div>
          <p className="text-xs text-muted-foreground">Cycles</p>
        </div>
      </div>

      <div className="relative">
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2 border-primary/20 text-primary hover:bg-primary/5"
          onClick={() => setShowMessages(!showMessages)}
          data-testid={`button-encourage-${friend.userId}`}
        >
          <Heart className="w-4 h-4" />
          Encourage
        </Button>
        {showMessages && (
          <div className="absolute bottom-full left-0 right-0 mb-2 bg-popover border border-border rounded-xl shadow-lg p-2 space-y-1 z-10">
            {ENCOURAGE_MESSAGES.map((msg) => (
              <button
                key={msg}
                onClick={() => encourageMutation.mutate(msg)}
                disabled={encourageMutation.isPending}
                className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-primary/10 text-foreground transition-colors"
                data-testid={`button-msg-${msg.replace(/\s+/g, '-').toLowerCase()}`}
              >
                {encourageMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin inline mr-1" /> : null}
                {msg}
              </button>
            ))}
            <button
              onClick={() => setShowMessages(false)}
              className="w-full text-center text-xs text-muted-foreground pt-1"
            >
              Cancel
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
      <div className="text-center py-8 text-muted-foreground">
        <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
        <p className="text-sm">No notifications yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {data.notifications.map((n) => (
        <div
          key={n.id}
          className="p-3 rounded-xl border text-sm bg-muted/30 border-border/50"
          data-testid={`notification-${n.id}`}
        >
          <p className="text-foreground">{n.message}</p>
          <p className="text-xs text-muted-foreground mt-1">{new Date(n.createdAt).toLocaleDateString()}</p>
        </div>
      ))}
    </div>
  );
}

function PrivacySection() {
  const { data: settings, isLoading } = useQuery<{
    allowFindByEmail: boolean;
    allowFindByUsername: boolean;
    showProgressToFriends: boolean;
    allowEncouragement: boolean;
    muteEncouragements: boolean;
    socialFeaturesEnabled: boolean;
  }>({ queryKey: ['/api/settings'] });

  const updateMutation = useMutation({
    mutationFn: (data: object) => apiRequest("PATCH", "/api/social/privacy", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/settings'] }),
  });

  if (isLoading || !settings) return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;

  const toggle = (key: string, value: boolean) => {
    updateMutation.mutate({ [key]: value });
  };

  return (
    <div className="space-y-3">
      {[
        { key: 'allowFindByEmail', label: 'Allow others to find me by email', value: settings.allowFindByEmail },
        { key: 'allowFindByUsername', label: 'Allow others to find me by name', value: settings.allowFindByUsername },
        { key: 'showProgressToFriends', label: 'Show my progress to friends', value: settings.showProgressToFriends },
        { key: 'allowEncouragement', label: 'Allow encouragement messages', value: settings.allowEncouragement },
        { key: 'muteEncouragements', label: 'Mute encouragement notifications', value: settings.muteEncouragements },
        { key: 'socialFeaturesEnabled', label: 'Enable social features', value: settings.socialFeaturesEnabled },
      ].map(({ key, label, value }) => (
        <div key={key} className="flex items-center justify-between gap-3">
          <Label className="text-sm text-foreground flex-1">{label}</Label>
          <Switch
            checked={value ?? true}
            onCheckedChange={(checked) => toggle(key, checked)}
            disabled={updateMutation.isPending}
            data-testid={`switch-privacy-${key}`}
          />
        </div>
      ))}
    </div>
  );
}

export default function Friends() {
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<'friends' | 'notifications' | 'privacy'>('friends');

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
        <h2 className="text-2xl font-display font-bold text-foreground mb-2">Accountability with Friends</h2>
        <p className="text-muted-foreground mb-6">Sign in to connect with friends, encourage each other, and stay consistent in the Word.</p>
        <a href={getLoginUrl()}>
          <Button className="gap-2" data-testid="button-sign-in-friends">
            <UserPlus className="w-4 h-4" />
            Sign In to Connect
          </Button>
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-8">
      <div className="pt-4">
        <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-friends-title">Friends</h1>
        <p className="text-sm text-muted-foreground mt-1">Encourage each other and stay consistent in the Word.</p>
      </div>

      <div className="flex gap-2 border-b border-border pb-1">
        {[
          { key: 'friends', label: 'Friends', badge: pending?.length || 0 },
          { key: 'notifications', label: 'Notifications', badge: notifData?.unreadCount || 0 },
          { key: 'privacy', label: 'Privacy', badge: 0 },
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
        <div className="space-y-4">
          <div className="bg-card/70 border border-primary/15 rounded-2xl p-4 space-y-3 backdrop-blur-sm">
            <h3 className="text-sm font-display font-bold text-foreground flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-primary" />
              Add a Friend
            </h3>
            <div className="flex gap-2">
              <Input
                placeholder="Search by username or email"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setSearchResult(null); }}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="flex-1"
                data-testid="input-friend-search"
              />
              <Button onClick={handleSearch} disabled={isSearching || searchQuery.length < 2} size="icon" data-testid="button-friend-search">
                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </Button>
            </div>
            {searchResult && searchResult !== 'not-found' && (
              <div className="flex items-center justify-between gap-3 bg-muted/40 rounded-xl p-3" data-testid="card-search-result">
                <div className="flex items-center gap-2">
                  {searchResult.profileImage ? (
                    <img src={searchResult.profileImage} className="w-8 h-8 rounded-full object-cover" alt="" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {(searchResult.displayName || searchResult.username || "?").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm font-medium text-foreground">{searchResult.displayName || searchResult.username}</span>
                </div>
                <Button
                  size="sm"
                  onClick={() => sendRequestMutation.mutate(searchResult.userId)}
                  disabled={sendRequestMutation.isPending}
                  className="gap-1.5 text-xs"
                  data-testid="button-send-request"
                >
                  {sendRequestMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
                  Add Friend
                </Button>
              </div>
            )}
            {searchResult === 'not-found' && !isSearching && (
              <p className="text-xs text-muted-foreground text-center">No user found. Try a different username or email.</p>
            )}
          </div>

          <div className="bg-card/70 border border-primary/15 rounded-2xl p-4 space-y-3 backdrop-blur-sm">
            <h3 className="text-sm font-display font-bold text-foreground flex items-center gap-2">
              <Link2 className="w-4 h-4 text-primary" />
              Invite a Friend
            </h3>
            <p className="text-xs text-muted-foreground">Share the app and invite someone to join you in the Word.</p>
            <Button variant="outline" size="sm" className="w-full gap-2" onClick={handleShareInvite} data-testid="button-invite-friend">
              <Link2 className="w-4 h-4" />
              Share Invite Link
            </Button>
          </div>

          {contactsApiAvailable && (
            <div className="bg-card/70 border border-primary/15 rounded-2xl p-4 space-y-3 backdrop-blur-sm">
              <h3 className="text-sm font-display font-bold text-foreground flex items-center gap-2">
                <Contact className="w-4 h-4 text-primary" />
                People You May Know
              </h3>
              {!contactSyncDone ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    Let the app check your contacts to see if anyone you know is already on Upper Room. Nothing is saved or shared.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2"
                    onClick={handleContactSync}
                    disabled={isSyncingContacts}
                    data-testid="button-sync-contacts"
                  >
                    {isSyncingContacts ? <Loader2 className="w-4 h-4 animate-spin" /> : <Contact className="w-4 h-4" />}
                    {isSyncingContacts ? 'Checking contacts...' : 'Find from Contacts'}
                  </Button>
                </>
              ) : contactSuggestions.length > 0 ? (
                <div className="space-y-2">
                  {contactSuggestions.map((s) => {
                    const sentToThis = sendRequestMutation.variables === s.userId && sendRequestMutation.isSuccess;
                    return (
                      <div key={s.userId} className="flex items-center justify-between gap-3 bg-muted/30 rounded-xl p-3" data-testid={`suggestion-${s.userId}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          {s.profileImage ? (
                            <img src={s.profileImage} className="w-9 h-9 rounded-full object-cover flex-shrink-0" alt="" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                              {(s.displayName || "?").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="text-sm font-medium text-foreground truncate">{s.displayName}</span>
                        </div>
                        {sentToThis ? (
                          <span className="text-xs text-muted-foreground">Sent</span>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => sendRequestMutation.mutate(s.userId)}
                            disabled={sendRequestMutation.isPending}
                            className="gap-1.5 text-xs flex-shrink-0"
                            data-testid={`button-suggest-add-${s.userId}`}
                          >
                            <UserPlus className="w-3 h-3" />
                            Add
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    onClick={() => setContactSyncDone(false)}
                    className="w-full text-xs text-muted-foreground hover:text-foreground pt-1 transition-colors"
                    data-testid="button-resync-contacts"
                  >
                    Refresh
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-2">
                  No contacts found who are on Upper Room yet.
                </p>
              )}
            </div>
          )}

          {pending && pending.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-display font-bold text-foreground">Pending Requests</h3>
              {pending.map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-3 bg-card border border-primary/10 rounded-xl p-3" data-testid={`pending-request-${req.id}`}>
                  <p className="text-sm text-foreground">{req.senderName} wants to connect</p>
                  <div className="flex gap-1.5">
                    <Button size="sm" className="text-xs gap-1 h-7" onClick={() => respondMutation.mutate({ friendId: req.id, status: 'accepted' })} data-testid={`button-accept-${req.id}`}>
                      <CheckCircle className="w-3 h-3" />
                      Accept
                    </Button>
                    <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => respondMutation.mutate({ friendId: req.id, status: 'declined' })} data-testid={`button-decline-${req.id}`}>
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {friendsLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : friends && friends.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-sm font-display font-bold text-foreground">Your Friends ({friends.length})</h3>
              {friends.map((f) => (
                <FriendCard key={f.userId} friend={f} myUserId={(user as any)?.id || ''} />
              ))}
            </div>
          ) : (
            <div className="text-center py-10">
              <Users className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground font-medium">No friends yet</p>
              <p className="text-xs text-muted-foreground mt-1">Search for someone above or share your invite link.</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsSection />
      )}

      {activeTab === 'privacy' && (
        <div className="bg-card/70 border border-primary/15 rounded-2xl p-4 backdrop-blur-sm">
          <h3 className="text-sm font-display font-bold text-foreground mb-4 flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-primary" />
            Privacy Settings
          </h3>
          <PrivacySection />
        </div>
      )}
    </div>
  );
}
