import { useState } from "react";
import { useParams, useLocation, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { getTitleI18nKey, getTitleStyle } from "@/lib/badges";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, ArrowLeft, Flame, Star, Calendar, Heart, UserPlus, UserMinus, Clock, ChevronRight, Headphones, Crown } from "lucide-react";
import { Link } from "wouter";
import { getLoginUrl } from "@/lib/auth-utils";
import { getTopBadges, type BadgeDef } from "@/lib/badges";
import { EncourageSheet } from "@/components/EncourageSheet";

const ACTIVE_THRESHOLD_MS = 15 * 60 * 1000;

function isCurrentlyListening(updatedAt: string): boolean {
  return Date.now() - new Date(updatedAt).getTime() < ACTIVE_THRESHOLD_MS;
}

const ENCOURAGE_MESSAGES = [
  "Keep going",
  "Stay faithful",
  "Jump back in today",
  "You are doing great",
  "Today's reading is waiting for you",
];

interface PublicProfile {
  userId: string;
  displayName: string;
  username: string | null;
  profileImageUrl: string | null;
  bio: string | null;
  isOwnProfile: boolean;
  friendshipStatus: "none" | "pending_sent" | "pending_received" | "friends";
  stats: {
    journeyScore: number;
    currentStreak: number;
    longestStreak: number;
    bibleCompletions: number;
    daysOnJourney: number;
    currentTitle?: string;
    badges: { id: string; unlockedAt: string }[];
  } | null;
  lastListened: { bookName: string; chapter: number; updatedAt: string } | null;
}

function getStageConfig(stage: number) {
  if (stage >= 4) return {
    headerGradient: 'from-primary/30 via-primary/14 to-transparent',
    avatarGlow: '0 0 26px hsl(var(--primary) / 0.30), 0 0 8px hsl(var(--primary) / 0.18)',
    avatarBorder: 'border-primary/40',
    badgeBg: 'bg-primary/14 border-primary/32',
  };
  if (stage === 3) return {
    headerGradient: 'from-primary/24 via-primary/12 to-transparent',
    avatarGlow: '0 0 20px hsl(var(--primary) / 0.22), 0 0 6px hsl(var(--primary) / 0.12)',
    avatarBorder: 'border-primary/35',
    badgeBg: 'bg-primary/10 border-primary/25',
  };
  if (stage === 2) return {
    headerGradient: 'from-primary/18 via-primary/9 to-transparent',
    avatarGlow: '0 0 14px hsl(var(--primary) / 0.15), 0 0 4px hsl(var(--primary) / 0.08)',
    avatarBorder: 'border-primary/28',
    badgeBg: 'bg-primary/8 border-primary/20',
  };
  return {
    headerGradient: 'from-muted/50 via-muted/20 to-transparent',
    avatarGlow: 'none',
    avatarBorder: 'border-primary/20',
    badgeBg: 'bg-muted/30 border-border/40',
  };
}

function Avatar({ src, name, stage = 1 }: { src?: string | null; name?: string; stage?: number }) {
  const dim = "w-24 h-24 sm:w-28 sm:h-28";
  const textSize = "text-4xl sm:text-5xl";
  const initials = name
    ? name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
    : "?";
  const cfg = getStageConfig(stage);
  const glowStyle = cfg.avatarGlow !== 'none' ? { boxShadow: cfg.avatarGlow } : {};

  if (src) {
    return (
      <img
        src={src}
        alt={name || "Profile"}
        className={`${dim} rounded-full object-cover border-2 ${cfg.avatarBorder} shadow-lg`}
        style={glowStyle}
      />
    );
  }
  return (
    <div className={`${dim} rounded-full bg-primary/15 border-2 ${cfg.avatarBorder} shadow-lg flex items-center justify-center flex-shrink-0`} style={glowStyle}>
      <span className={`${textSize} font-bold text-primary`}>{initials}</span>
    </div>
  );
}

function BadgeIcon({ category }: { category: BadgeDef["category"] }) {
  const cls = "w-3 h-3 text-primary";
  if (category === "completion")  return <Crown className={cls} />;
  if (category === "consistency") return <Flame className={cls} />;
  if (category === "time")        return <Clock className={cls} />;
  if (category === "action")      return <Heart className={cls} />;
  return <Crown className={cls} />;
}

function StatBlock({
  icon,
  label,
  value,
  color = "text-primary",
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1 bg-muted/30 rounded-2xl py-4 px-2">
      <div className={`${color} mb-0.5`}>{icon}</div>
      <span className="text-lg font-bold text-foreground/95 leading-tight tabular-nums">{value}</span>
      <span className="text-[11px] text-muted-foreground/70 text-center leading-tight">{label}</span>
    </div>
  );
}

const BACK_LABELS: Record<string, string> = {
  "/friends": "Friends",
  "/leaderboard": "Community",
};

export default function UserProfile() {
  const { userId } = useParams<{ userId: string }>();
  const [, navigate] = useLocation();
  const searchStr = useSearch();
  const fromRoute = new URLSearchParams(searchStr).get("from") || "/friends";
  const backLabel = BACK_LABELS[fromRoute] || "Back";
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const [showEncourage, setShowEncourage] = useState(false);
  const [encourageSent, setEncourageSent] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  const { data: profile, isLoading } = useQuery<PublicProfile>({
    queryKey: ["/api/social/user", userId],
    queryFn: async () => {
      const res = await fetch(`/api/social/user/${userId}`);
      if (!res.ok) throw new Error("Could not load profile");
      return res.json();
    },
    enabled: !!userId,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const addFriendMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/social/friends/request", { toUserId: userId }),
    onSuccess: () => {
      toast({ description: "Friend request sent" });
      queryClient.invalidateQueries({ queryKey: ["/api/social/user", userId] });
    },
    onError: (err: any) => {
      toast({ description: err.message || "Could not send request", variant: "destructive" });
    },
  });

  const encourageMutation = useMutation({
    mutationFn: (message: string) =>
      apiRequest("POST", "/api/social/encourage", { toUserId: userId, message }),
    onSuccess: () => {
      setEncourageSent(true);
      setShowEncourage(false);
      setTimeout(() => setEncourageSent(false), 2000);
    },
    onError: (err: any) => {
      toast({ description: err.message || "Could not send encouragement", variant: "destructive" });
    },
  });

  const removeFriendMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/social/friends/${userId}`, {}),
    onSuccess: () => {
      toast({ description: "Friend removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/social/user", userId] });
      queryClient.invalidateQueries({ queryKey: ["/api/social/friends"] });
      setShowRemoveConfirm(false);
    },
    onError: (err: any) => {
      toast({ description: err.message || "Could not remove friend", variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!profile) {
    navigate(fromRoute, { replace: true });
    return null;
  }

  if (profile.isOwnProfile) {
    navigate("/profile", { replace: true });
    return null;
  }

  console.log(`[UserProfile] userId=${userId} currentTitle=${profile.stats?.currentTitle ?? 'n/a'} titleIndex=${profile.stats?.currentTitle ? ['Seeker','Listener','Disciple','Builder','Shepherd','Overcomer'].indexOf(profile.stats.currentTitle) : -1}`);

  return (
    <div className="max-w-lg mx-auto px-4 pb-12 space-y-5 animate-fade-in">
      <div className="pt-4 flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(fromRoute)}
          className="gap-1.5 text-muted-foreground hover:text-foreground px-2"
          data-testid="button-back-to-friends"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
        </Button>
      </div>

      {(() => {
        const stage = profile.stats?.currentStage ?? 1;
        const titleName = profile.stats?.currentTitle || 'Seeker';
        const tTitle = t(getTitleI18nKey(titleName), titleName);
        const stageCfg = getStageConfig(stage);
        const titleStyle = getTitleStyle(titleName);
        const rawBio = profile.bio?.trim() ?? '';
        const identityLine = rawBio.length > 40 ? rawBio.slice(0, 40) + '…' : rawBio;
        const hasIdentityLine = identityLine.length > 0;
        const hasHandle = !!profile.username;
        const showFallback = !hasIdentityLine && !hasHandle;
        return (
          <Card className="bg-card/70 backdrop-blur-sm overflow-hidden" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
            <div className={`h-16 bg-gradient-to-br ${stageCfg.headerGradient}`} />
            <CardContent className="pt-0 pb-6 px-6">
              <div className="-mt-12 flex flex-col items-center text-center gap-2">
                <Avatar src={profile.profileImageUrl} name={profile.displayName} stage={stage} />
                <div className="space-y-0.5">
                  <h1 className="text-xl font-display font-bold text-foreground" data-testid="text-profile-name">
                    {profile.displayName}
                  </h1>
                  {hasHandle && (
                    <p className="text-sm text-muted-foreground/60" data-testid="text-profile-username">
                      @{profile.username}
                    </p>
                  )}
                </div>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full border text-primary ${stageCfg.badgeBg}`}
                  data-testid="text-profile-title"
                >
                  {tTitle} · {t('titles.stage', 'Stage')} {stage}
                </span>
                {hasIdentityLine && (
                  <p className="text-xs text-muted-foreground/70 leading-snug max-w-[220px] truncate mt-0.5" data-testid="text-profile-bio">
                    {identityLine}
                  </p>
                )}
                {showFallback && (
                  <p className="text-[11px] text-muted-foreground/35 tracking-wide mt-0.5">
                    Showing up in the Word
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {profile.lastListened && (
        (() => {
          const active = isCurrentlyListening(profile.lastListened.updatedAt);
          const msAgo = Date.now() - new Date(profile.lastListened.updatedAt).getTime();
          const daysAgo = Math.floor(msAgo / (1000 * 60 * 60 * 24));
          const activityLabel = active
            ? null
            : daysAgo === 0
              ? "active today"
              : daysAgo === 1
                ? "last active yesterday"
                : `last active ${daysAgo} days ago`;
          return (
            <Card className="bg-card/50 border-primary/15" data-testid="card-currently-listening">
              <CardContent className="py-3 px-4 flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${active ? 'bg-primary/15' : 'bg-muted/50'}`}>
                  <Headphones className={`w-4 h-4 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    {active ? 'Currently Listening' : 'Last in the Word'}
                  </p>
                  <p className="text-sm font-semibold text-foreground leading-tight" data-testid="text-currently-listening">
                    {profile.lastListened.bookName} {profile.lastListened.chapter}
                  </p>
                  {activityLabel && (
                    <p className="text-[11px] text-muted-foreground/50 mt-0.5">{activityLabel}</p>
                  )}
                </div>
                {active && (
                  <div className="ml-auto flex gap-0.5 items-end h-4">
                    <span className="w-1 bg-primary rounded-full animate-bounce" style={{ height: '40%', animationDelay: '0ms' }} />
                    <span className="w-1 bg-primary rounded-full animate-bounce" style={{ height: '70%', animationDelay: '150ms' }} />
                    <span className="w-1 bg-primary rounded-full animate-bounce" style={{ height: '55%', animationDelay: '300ms' }} />
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })()
      )}

      {profile.stats ? (
        <div>
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 px-1">
            Journey Progress
          </h2>
          <div className="grid grid-cols-3 gap-3">
            <StatBlock
              icon={<Flame className="w-5 h-5 drop-shadow-[0_0_5px_rgba(249,115,22,0.45)]" />}
              label="Day Streak"
              value={profile.stats.currentStreak}
              color="text-orange-500"
            />
            <StatBlock
              icon={<Star className="w-5 h-5" />}
              label="Journey Score"
              value={profile.stats.journeyScore.toLocaleString()}
              color="text-primary"
            />
            <StatBlock
              icon={<Calendar className="w-5 h-5" />}
              label="Days Active"
              value={profile.stats.daysOnJourney}
              color="text-green-500"
            />
          </div>
          {profile.stats.journeyScore === 0 ? (
            <p className="text-center text-xs text-muted-foreground/45 mt-3 italic">
              Not active yet
            </p>
          ) : profile.stats.journeyScore < 50 && profile.stats.daysOnJourney <= 3 ? (
            <p className="text-center text-xs text-muted-foreground/45 mt-3 italic">
              Beginning their journey
            </p>
          ) : null}
        </div>
      ) : (
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardContent className="py-6 text-center text-sm text-muted-foreground">
            This person has chosen to keep their progress private.
          </CardContent>
        </Card>
      )}

      {profile.stats && profile.stats.badges.length > 0 && (() => {
        const topBadges = getTopBadges(profile.stats!.badges, 3);
        if (!topBadges.length) return null;
        return (
          <div data-testid="section-milestones-friend">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 px-1">
              Milestones
            </h2>
            <div className="flex flex-wrap gap-3 justify-center">
              {topBadges.map(({ def }) => (
                <div
                  key={def.id}
                  className="flex items-center gap-2 bg-primary/5 border border-primary/15 rounded-full px-3.5 py-2"
                  data-testid={`milestone-friend-${def.id}`}
                >
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                    <BadgeIcon category={def.category} />
                  </div>
                  <span className="text-xs font-medium text-foreground/75 leading-none">{def.name}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {!isAuthenticated ? (
        <Card className="bg-card/60 border-primary/15 backdrop-blur-sm">
          <CardContent className="p-5 text-center space-y-3">
            <p className="text-sm text-foreground leading-relaxed">
              Create an account to connect with others in the Word
            </p>
            <a href={getLoginUrl()} className="block">
              <Button className="w-full" data-testid="button-signin-profile">
                Sign In
              </Button>
            </a>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3 pt-1">
          {profile.friendshipStatus === "friends" && (
            <>
              <div>
                {encourageSent ? (
                  <div className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary/10 border border-primary/20 text-sm text-primary font-medium transition-all" data-testid="status-encouraged">
                    <Heart className="w-4 h-4 fill-primary" />
                    Encouragement sent
                  </div>
                ) : (
                  <Button
                    className="w-full gap-2 h-12 text-sm font-semibold active:scale-95 transition-transform duration-100"
                    style={{ boxShadow: '0 0 16px hsl(var(--primary) / 0.25), 0 2px 8px hsl(var(--primary) / 0.15)' }}
                    onClick={() => setShowEncourage(!showEncourage)}
                    data-testid="button-encourage"
                  >
                    <Heart className="w-4 h-4" />
                    Encourage
                  </Button>
                )}
                {!encourageSent && showEncourage && (
                  <EncourageSheet
                    messages={ENCOURAGE_MESSAGES}
                    onSelect={(msg) => encourageMutation.mutate(msg)}
                    onClose={() => setShowEncourage(false)}
                    isPending={encourageMutation.isPending}
                    recipientName={profile.displayName || undefined}
                  />
                )}
              </div>
              {!showRemoveConfirm ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-muted-foreground hover:text-destructive text-xs gap-1.5"
                  onClick={() => setShowRemoveConfirm(true)}
                  data-testid="button-remove-friend"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  Remove friend
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    className="flex-1 text-xs gap-1.5"
                    onClick={() => removeFriendMutation.mutate()}
                    disabled={removeFriendMutation.isPending}
                    data-testid="button-confirm-remove"
                  >
                    {removeFriendMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserMinus className="w-3.5 h-3.5" />}
                    Yes, remove
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setShowRemoveConfirm(false)}
                    data-testid="button-cancel-remove"
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </>
          )}

          {profile.friendshipStatus === "none" && (
            <Button
              className="w-full gap-2"
              onClick={() => addFriendMutation.mutate()}
              disabled={addFriendMutation.isPending}
              data-testid="button-add-friend"
            >
              {addFriendMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              Add Friend
            </Button>
          )}

          {profile.friendshipStatus === "pending_sent" && (
            <div className="flex items-center justify-center gap-2 py-2.5 text-sm text-muted-foreground/50" data-testid="button-pending-sent">
              <Clock className="w-3.5 h-3.5 text-primary/40" />
              Request sent
            </div>
          )}

          {profile.friendshipStatus === "pending_received" && (
            <div className="space-y-2">
              <p className="text-sm text-center text-muted-foreground">
                {profile.displayName.split(" ")[0]} sent you a friend request
              </p>
              <Link href="/friends">
                <Button variant="outline" className="w-full gap-2" data-testid="button-respond-request">
                  <ChevronRight className="w-4 h-4" />
                  Respond in Friends
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
