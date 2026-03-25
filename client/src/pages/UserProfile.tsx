import { useState } from "react";
import { useParams, useLocation, useSearch } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { getTitleI18nKey, getTitleStyle, BADGE_DEFINITIONS, MILESTONE_SECTIONS } from "@/lib/badges";
import { parseApiError } from "@/lib/feedback";
import { StageAvatar } from "@/components/StageAvatar";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, ArrowLeft, Heart, UserPlus, UserMinus, Clock, ChevronRight, Headphones } from "lucide-react";
import { BadgePng } from "@/components/BadgePng";
import { Link } from "wouter";
import { getLoginUrl } from "@/lib/auth-utils";
import { EncourageSheet } from "@/components/EncourageSheet";

const ACTIVE_THRESHOLD_MS = 15 * 60 * 1000;

function isCurrentlyListening(updatedAt: string): boolean {
  return Date.now() - new Date(updatedAt).getTime() < ACTIVE_THRESHOLD_MS;
}

const ENCOURAGE_MESSAGES = [
  "Keep going",
  "Stay faithful",
  "Return to the Word",
  "You are doing well",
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
    totalScriptureTime?: number;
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




export default function UserProfile() {
  const { userId } = useParams<{ userId: string }>();
  const [, navigate] = useLocation();
  const searchStr = useSearch();
  const fromRoute = new URLSearchParams(searchStr).get("from") || "/friends";
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;

  const BACK_LABELS: Record<string, string> = {
    "/friends": t('nav.friends'),
    "/leaderboard": t('nav.community'),
  };
  const backLabel = BACK_LABELS[fromRoute] || t('common.back', 'Back');
  const [showEncourage, setShowEncourage] = useState(false);
  const [encourageSent, setEncourageSent] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);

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
      toast({ description: t('userProfile.friendRequestSent') });
      queryClient.invalidateQueries({ queryKey: ["/api/social/user", userId] });
    },
    onError: (err: any) => {
      toast({ description: parseApiError(err, t('userProfile.couldNotSendRequest')) });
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
      toast({ description: parseApiError(err, t('userProfile.couldNotSendEncouragement')) });
    },
  });

  const removeFriendMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/social/friends/${userId}`, {}),
    onSuccess: () => {
      toast({ description: t('userProfile.friendRemoved') });
      queryClient.invalidateQueries({ queryKey: ["/api/social/user", userId] });
      queryClient.invalidateQueries({ queryKey: ["/api/social/friends"] });
      setShowRemoveConfirm(false);
    },
    onError: (err: any) => {
      toast({ description: parseApiError(err, t('userProfile.couldNotRemoveFriend')) });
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

      {/* ── Section 1: Identity ─────────────────────────────────────────────── */}
      {/* Avatar, name, current title, bio, and current listening status         */}
      {(() => {
        const stage = profile.stats?.currentStage ?? 1;
        const titleName = profile.stats?.currentTitle || 'Seeker';
        const tTitle = t(getTitleI18nKey(titleName), titleName);
        const stageCfg = getStageConfig(stage);
        const titleStyle = getTitleStyle(titleName);
        const rawBio = profile.bio?.trim() ?? '';
        const hasHandle = !!profile.username;
        const hasBio = rawBio.length > 0;
        const bioLong = rawBio.length > 80;
        const showFallback = !hasBio && !hasHandle;

        const lastListened = profile.lastListened;
        const active = lastListened ? isCurrentlyListening(lastListened.updatedAt) : false;
        const msAgo = lastListened ? Date.now() - new Date(lastListened.updatedAt).getTime() : 0;
        const daysAgo = Math.floor(msAgo / (1000 * 60 * 60 * 24));
        const activityLabel = lastListened && !active
          ? daysAgo === 0
            ? t('userProfile.activeToday')
            : daysAgo === 1
              ? t('userProfile.lastActiveYesterday')
              : rawT('userProfile.lastActiveDays', { days: daysAgo })
          : null;

        return (
          <Card className="bg-card/70 backdrop-blur-sm overflow-hidden" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
            <div className={`h-16 bg-gradient-to-br ${stageCfg.headerGradient}`} />
            <CardContent className="pt-0 pb-6 px-6">
              <div className="-mt-12 flex flex-col items-center text-center gap-2">
                <StageAvatar src={profile.profileImageUrl} name={profile.displayName} title={titleName} size="2xl" className="shadow-lg" />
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
                  {tTitle}
                </span>
                {hasBio && (
                  <div className="mt-1.5 max-w-[260px] text-center" data-testid="text-profile-bio">
                    <p className={`text-xs text-muted-foreground/70 leading-relaxed${bioLong && !bioExpanded ? ' line-clamp-2' : ''}`}>
                      {rawBio}
                    </p>
                    {bioLong && (
                      <button
                        onClick={() => setBioExpanded(v => !v)}
                        className="text-[11px] text-primary/60 hover:text-primary mt-0.5 transition-colors"
                        data-testid="button-bio-toggle"
                      >
                        {bioExpanded ? t('common.showLess', 'Show less') : t('common.readMore', 'Read more')}
                      </button>
                    )}
                  </div>
                )}
                {showFallback && !lastListened && (
                  <p className="text-[11px] text-muted-foreground/35 tracking-wide mt-0.5">
                    {t('userProfile.showingUpInWord')}
                  </p>
                )}

                {/* Listening status — integrated into identity */}
                {lastListened && (
                  <div
                    className="mt-3 w-full flex items-center gap-2.5 px-3 py-2 rounded-xl"
                    style={{ background: active ? 'hsl(var(--primary) / 0.08)' : 'hsl(var(--muted) / 0.3)', border: active ? '1px solid hsl(var(--primary) / 0.20)' : '1px solid rgba(255,255,255,0.06)' }}
                    data-testid="card-currently-listening"
                  >
                    <Headphones className={`w-3.5 h-3.5 flex-shrink-0 ${active ? 'text-primary' : 'text-muted-foreground/50'}`} />
                    <div className="flex-1 text-left min-w-0">
                      <p className="text-[10px] text-muted-foreground/55 leading-tight">
                        {active ? t('userProfile.currentlyListening') : t('userProfile.lastInWord')}
                      </p>
                      <p className="text-xs font-semibold text-foreground/85 leading-tight truncate" data-testid="text-currently-listening">
                        {lastListened.bookName} {lastListened.chapter}
                      </p>
                      {activityLabel && (
                        <p className="text-[10px] text-muted-foreground/40">{activityLabel}</p>
                      )}
                    </div>
                    {active && (
                      <div className="flex gap-0.5 items-end h-4 flex-shrink-0">
                        <span className="w-1 bg-primary rounded-full animate-bounce" style={{ height: '40%', animationDelay: '0ms' }} />
                        <span className="w-1 bg-primary rounded-full animate-bounce" style={{ height: '70%', animationDelay: '150ms' }} />
                        <span className="w-1 bg-primary rounded-full animate-bounce" style={{ height: '55%', animationDelay: '300ms' }} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* ── Section 2: Key Stats ─────────────────────────────────────────────── */}
      {/* Current Path, Time in the Word, Journey Score, Days Active              */}
      {/* Same stat definitions as My Profile — single source of truth            */}
      {profile.stats ? (
        <div>
          <h2 className="text-xs font-semibold text-muted-foreground/50 uppercase tracking-wider mb-3 px-1">
            {t('userProfile.journeyProgress')}
          </h2>
          <div className="grid grid-cols-2 gap-3 text-center">
            {(() => {
              // Time in Word = lifetime listening time (totalScriptureTime from public profile stats)
              const totalSecs  = profile.stats!.totalScriptureTime ?? 0;
              const totalHours = Math.floor(totalSecs / 3600);
              // Current Path = current consecutive streak (resets on missed day)
              const streak     = profile.stats!.currentStreak;
              // Days Active  = lifetime distinct days of engagement (daysOnJourney from public stats)
              const daysActive = profile.stats!.daysOnJourney;
              // Journey Score = unified gamified progress score
              const score      = profile.stats!.journeyScore;
              return (
                <>
                  {/* Current Path */}
                  <div
                    className="py-4 px-2 rounded-xl"
                    style={{ background: 'radial-gradient(ellipse at 50% 35%, rgba(255,140,60,0.09) 0%, transparent 68%)', border: '1px solid rgba(255,140,60,0.18)' }}
                    data-testid="stat-friend-current-path"
                  >
                    <p className="text-2xl font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(255,168,80,0.92)' }}>
                      {streak}
                    </p>
                    <p className="text-[10px] mt-1 font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.28)' }}>
                      {t('profile.currentStreak', 'Current Path')}
                    </p>
                    <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.16)' }}>
                      {t('profile.currentPathHelper', 'Consecutive days in the Word')}
                    </p>
                  </div>

                  {/* Time in the Word */}
                  <div
                    className="py-4 px-2 rounded-xl"
                    style={{ background: 'radial-gradient(ellipse at 50% 35%, rgba(212,175,55,0.10) 0%, transparent 68%)', border: '1px solid rgba(212,175,55,0.18)' }}
                    data-testid="stat-friend-time"
                  >
                    <p className="text-2xl font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(212,175,55,0.92)' }}>
                      {totalHours > 0 ? `${totalHours}h` : '0h'}
                    </p>
                    <p className="text-[10px] mt-1 font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.28)' }}>
                      {t('profile.timeWithGod', 'Time in the Word')}
                    </p>
                    <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.16)' }}>
                      {t('profile.timeHelper', 'Lifetime listening')}
                    </p>
                  </div>

                  {/* Journey Score */}
                  <div
                    className="py-4 px-2 rounded-xl"
                    style={{ background: 'radial-gradient(ellipse at 50% 35%, rgba(100,210,140,0.08) 0%, transparent 68%)', border: '1px solid rgba(100,210,140,0.15)' }}
                    data-testid="stat-friend-score"
                  >
                    <p className="text-2xl font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(120,220,160,0.88)' }}>
                      {score.toLocaleString()}
                    </p>
                    <p className="text-[10px] mt-1 font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.28)' }}>
                      {t('userProfile.journeyScore')}
                    </p>
                    <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.16)' }}>
                      &nbsp;
                    </p>
                  </div>

                  {/* Days Active */}
                  <div
                    className="py-4 px-2 rounded-xl"
                    style={{ background: 'radial-gradient(ellipse at 50% 35%, rgba(100,160,255,0.08) 0%, transparent 68%)', border: '1px solid rgba(100,160,255,0.16)' }}
                    data-testid="stat-friend-days-active"
                  >
                    <p className="text-2xl font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(140,180,255,0.88)' }}>
                      {daysActive}
                    </p>
                    <p className="text-[10px] mt-1 font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.28)' }}>
                      {t('userProfile.daysActive')}
                    </p>
                    <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.16)' }}>
                      {t('profile.activeDaysHelper', 'Total days walked')}
                    </p>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      ) : (
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardContent className="py-6 text-center text-sm text-muted-foreground">
            {t('userProfile.progressPrivate')}
          </CardContent>
        </Card>
      )}

      {/* ── Section 3: Best Milestones ──────────────────────────────────────── */}
      {/* Strongest achievement per category with level progression               */}
      {/* Consistency = Longest Path, Time = hours, Completion = Bible/books      */}
      {/* Action = level only (counts not exposed for friend privacy)             */}
      {profile.stats && profile.stats.badges.length > 0 && (() => {
        const CATEGORY_ORDER = ['consistency', 'time', 'completion', 'action'] as const;
        const earnedIds  = new Set(profile.stats!.badges.map(b => b.id));
        const earnedMap  = new Map(profile.stats!.badges.map(b => [b.id, b.unlockedAt]));

        const categoryLabels: Record<string, string> = {
          consistency: t('milestones.consistency', 'Consistency'),
          time:        t('milestones.time', 'Time'),
          completion:  t('milestones.completion', 'Completion'),
          action:      t('milestones.action', 'Action'),
        };

        const totalHours       = Math.floor((profile.stats!.totalScriptureTime ?? 0) / 3600);
        const bibleCompletions = profile.stats!.bibleCompletions ?? 0;
        const longestPath      = profile.stats!.longestStreak ?? 0;

        const summaryBadges = CATEGORY_ORDER.map(cat => {
          const section = MILESTONE_SECTIONS.find(s => s.key === cat);
          if (!section) return null;
          const allInSection = section.badgeIds
            .map(id => BADGE_DEFINITIONS.find(d => d.id === id))
            .filter((d): d is typeof BADGE_DEFINITIONS[0] => !!d && !!d.imagePath);
          const earned = allInSection.filter(d => earnedIds.has(d.id));
          if (earned.length === 0) return null;
          const highest = earned[earned.length - 1];

          // Achievement value — meaningful, not duplicating a core stat card
          let achievementValue = '';
          if (cat === 'consistency') {
            // Longest Path ever (different from current streak in stat cards)
            achievementValue = longestPath === 1 ? '1 day' : `${longestPath} days`;
          } else if (cat === 'time') {
            // Show badge threshold (what was earned), not live count.
            // Live hours appear in the stat card; milestone card stays self-consistent.
            const timeMatch = highest.id.match(/^hours_(\d+)$/);
            achievementValue = timeMatch ? `${timeMatch[1]}h` : (totalHours > 0 ? `${totalHours}h` : '');
          } else if (cat === 'completion') {
            if (bibleCompletions > 0) {
              achievementValue = bibleCompletions === 1 ? '1 Completion' : `${bibleCompletions} Completions`;
            }
          } else if (cat === 'action') {
            // Do not expose specific action counts for friend profiles (privacy)
            // Level progression alone is sufficient context
          }

          return {
            def: highest,
            category: cat,
            catLabel: categoryLabels[cat] ?? cat,
            earnedCount: earned.length,
            total: allInSection.length,
            achievementValue,
          };
        }).filter((b): b is NonNullable<typeof b> => b !== null);

        if (!summaryBadges.length) return null;

        return (
          <div data-testid="section-milestones-friend">
            <h2 className="text-xs font-semibold text-muted-foreground/50 uppercase tracking-wider mb-3 px-1">
              {t('userProfile.milestones')}
            </h2>
            <div className="flex gap-3 justify-center">
              {summaryBadges.map(({ def, category, catLabel, earnedCount, total, achievementValue }) => (
                <div
                  key={category}
                  className="flex flex-col items-center gap-2"
                  style={{ width: 74 }}
                  data-testid={`milestone-friend-${category}`}
                >
                  <div className="w-[64px] h-[64px] flex items-center justify-center flex-shrink-0">
                    {def.imagePath && (
                      <BadgePng imagePath={def.imagePath} alt={def.name} size="large" earned />
                    )}
                  </div>
                  <div className="text-center space-y-0.5 w-full">
                    <p
                      className="text-[10px] font-bold uppercase tracking-[0.14em] leading-none"
                      style={{ color: 'rgba(212,175,55,0.72)' }}
                    >
                      {catLabel}
                    </p>
                    {achievementValue ? (
                      <p
                        className="text-[11px] font-semibold text-foreground/80 leading-tight tabular-nums"
                        data-testid={`milestone-friend-value-${category}`}
                      >
                        {achievementValue}
                      </p>
                    ) : null}
                    <p className="text-[9px] text-muted-foreground/28 tabular-nums leading-tight">
                      {t('milestones.levelOf', 'Level')} {earnedCount} {t('milestones.of', 'of')} {total}
                    </p>
                  </div>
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
              {t('userProfile.signInToConnect')}
            </p>
            <a href={getLoginUrl()} className="block">
              <Button className="w-full" data-testid="button-signin-profile">
                {t('userProfile.signIn')}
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
                    {t('userProfile.encouragementSent')}
                  </div>
                ) : (
                  <Button
                    className="w-full gap-2 h-12 text-sm font-semibold active:scale-95 transition-transform duration-100"
                    style={{ boxShadow: '0 0 16px hsl(var(--primary) / 0.25), 0 2px 8px hsl(var(--primary) / 0.15)' }}
                    onClick={() => setShowEncourage(!showEncourage)}
                    data-testid="button-encourage"
                  >
                    <Heart className="w-4 h-4" />
                    {t('userProfile.encourage')}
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
                  {t('userProfile.removeFriend')}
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
                    {t('userProfile.confirmRemove')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setShowRemoveConfirm(false)}
                    data-testid="button-cancel-remove"
                  >
                    {t('userProfile.cancel')}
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
              {t('userProfile.addFriend')}
            </Button>
          )}

          {profile.friendshipStatus === "pending_sent" && (
            <div className="flex items-center justify-center gap-2 py-2.5 text-sm text-muted-foreground/50" data-testid="button-pending-sent">
              <Clock className="w-3.5 h-3.5 text-primary/40" />
              {t('userProfile.requestSent')}
            </div>
          )}

          {profile.friendshipStatus === "pending_received" && (
            <div className="space-y-2">
              <p className="text-sm text-center text-muted-foreground">
                {profile.displayName.split(" ")[0]} {t('userProfile.sentYouFriendRequest')}
              </p>
              <Link href="/friends">
                <Button variant="outline" className="w-full gap-2" data-testid="button-respond-request">
                  <ChevronRight className="w-4 h-4" />
                  {t('userProfile.respondInFriends')}
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
