import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { User, LogOut, Settings, Shield, Loader2, Share2, Flame, Clock, Pencil, Camera, X, Check, Trash2, Crown, Heart, Headphones, ChevronDown, ChevronUp } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link } from "wouter";
import type { UserJourney, Profile, AchievementsResponse } from "@shared/schema";
import { getLevelProgress, type FaithfulServantContext } from "@/lib/levels";
import { getTitleInfo, getTitleI18nKey, getTitleStyle, TITLE_ORDER, MILESTONE_SECTIONS, getBadgeDef, type BadgeDef } from "@/lib/badges";
import { useToast } from "@/hooks/use-toast";
import { parseApiError } from "@/lib/feedback";
import { StageAvatar } from "@/components/StageAvatar";

function BadgeIcon({ category, earned = true, imagePath }: { category: BadgeDef["category"]; earned?: boolean; imagePath?: string }) {
  const cls = earned ? "w-3.5 h-3.5 text-primary" : "w-3.5 h-3.5 text-muted-foreground/50";
  if (imagePath) return (
    <img
      src={imagePath}
      alt=""
      className="object-contain"
      style={{
        width: "78%",
        height: "78%",
        opacity: earned ? 1 : 0.7,
        filter: "brightness(1.15) contrast(1.1)",
        display: "block",
      }}
    />
  );
  if (category === "completion")  return <Crown className={cls} />;
  if (category === "consistency") return <Flame className={cls} />;
  if (category === "time")        return <Clock className={cls} />;
  if (category === "action")      return <Heart className={cls} />;
  return <Crown className={cls} />;
}


export default function Profile() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user, logout, isAuthenticated } = useAuth();
  const { data: userData } = useCurrentUser();
  const { data: progress, isLoading: progressLoading } = useProgress();
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string>('');
  const [bioExpanded, setBioExpanded] = useState(false);
  const [statsPeriod, setStatsPeriod] = useState<'today' | 'week' | 'month' | 'year'>('today');
  const milestonesRef = useRef<HTMLDivElement>(null);

  const toggleSection = (key: string) => {
    setExpandedSection(prev => prev === key ? '' : key);
  };

  useEffect(() => {
    if (!expandedSection) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (milestonesRef.current && !milestonesRef.current.contains(e.target as Node)) {
        setExpandedSection('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside as EventListener);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside as EventListener);
    };
  }, [expandedSection]);

  const { data: journey } = useQuery<UserJourney>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
  });

  const { data: profile } = useQuery<Profile>({
    queryKey: ['/api/profiles/me'],
    enabled: isAuthenticated,
  });

  const { data: achievements } = useQuery<AchievementsResponse>({
    queryKey: ['/api/achievements'],
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (user && achievements) {
      const titleIndex = ['Seeker','Listener','Disciple','Builder','Shepherd','Overcomer'].indexOf(achievements.currentTitle);
      console.log(`[Profile] userId=${(user as any).id ?? 'unknown'} currentTitle=${achievements.currentTitle} titleIndex=${titleIndex}`);
    }
  }, [user, achievements]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto flex flex-col items-center justify-center py-20 space-y-6">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
          <User className="w-10 h-10 text-primary/50" />
        </div>
        <h1 className="text-2xl font-display font-bold text-foreground">{t('profile.title')}</h1>
        <p className="text-muted-foreground text-center max-w-sm">{t('profile.signInPrompt', 'Sign in to view your profile and track your progress.')}</p>
        <a href={getLoginUrl()}>
          <Button data-testid="button-signin-profile">{t('nav.signIn', 'Sign In')}</Button>
        </a>
      </div>
    );
  }

  const bibleCompletions = journey?.bibleCompletions || 0;
  const journeyScore = journey?.journeyScore || 0;
  const activeDays = journey?.journeyDaysCompleted || 0;
  const currentStreak = journey?.currentStreak || 0;
  const bestStreak = journey?.longestStreak || 0;

  const daysOnJourney = journey?.createdAt
    ? Math.max(1, Math.floor((Date.now() - new Date(journey.createdAt).getTime()) / 86400000))
    : 0;

  const totalSeconds = progress?.totalScriptureTime || 0;
  const totalHours = Math.floor(totalSeconds / 3600);
  const timeDisplay = `${totalHours}h`;

  const faithfulCtx: FaithfulServantContext = {
    bibleCompletions,
    totalHoursInWord: totalHours,
    activeDays,
    longestStreak: bestStreak,
  };
  const levelInfo = getLevelProgress(journeyScore, faithfulCtx);

  const todaySeconds = progress?.todayScriptureTime || 0;
  const todayChapters = progress?.todayBooksCount || 0;

  const periodSeconds = statsPeriod === 'today' ? (progress?.todayScriptureTime || 0)
    : statsPeriod === 'week' ? (progress?.weeklyScriptureTime || 0)
    : statsPeriod === 'month' ? (progress?.monthlyScriptureTime || 0)
    : (progress?.yearlyScriptureTime || 0);

  const periodChapters = statsPeriod === 'today' ? (progress?.todayBooksCount || 0)
    : statsPeriod === 'week' ? (progress?.weeklyBooksCount || 0)
    : statsPeriod === 'month' ? (progress?.monthlyBooksCount || 0)
    : (progress?.yearlyBooksCount || 0);

  const periodHours = Math.floor(periodSeconds / 3600);
  const periodMinutes = Math.floor((periodSeconds % 3600) / 60);
  const periodTimeDisplay = periodHours > 0 ? `${periodHours}h ${periodMinutes}m` : `${periodMinutes}m`;

  const displayName = profile?.displayName || profile?.username || (user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : '') || 'Member';
  const avatarSrc = profile?.profileImageUrl || (user as any)?.profileImageUrl || null;
  const username = profile?.username || null;
  const bio = profile?.bio || null;

  const handleShare = async () => {
    const shareText = `I am a ${levelInfo.level.name} in The Upper Room. ${timeDisplay} in the Word, ${currentStreak}-day streak. Join me: ${window.location.origin}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Bible Journey - The Upper Room', text: shareText, url: window.location.origin });
      } catch { setShareOpen(true); }
    } else {
      setShareOpen(true);
    }
  };

  const titleStyle = getTitleStyle(achievements?.currentTitle || 'Seeker');

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-6">

      {/* 1. Profile Header */}
      <Card className="bg-card/70 backdrop-blur-sm" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
        <CardContent className="pt-4 pb-4 px-5">
          <div className="flex items-center gap-3">
            <StageAvatar src={avatarSrc} name={displayName} title={achievements?.currentTitle || 'Seeker'} size="xl" />
            <div className="flex-1 min-w-0">
              <p className="text-2xl font-display font-bold text-foreground leading-tight" data-testid="text-display-name">{displayName}</p>
              {username && (
                <p className="text-xs text-muted-foreground/55 mt-0.5" data-testid="text-username">@{username}</p>
              )}
              {bio && (
                <div className="mt-2" data-testid="text-bio">
                  <p className={`text-xs text-foreground/50 leading-relaxed${bio.length > 80 && !bioExpanded ? ' line-clamp-2' : ''}`}>
                    {bio}
                  </p>
                  {bio.length > 80 && (
                    <button
                      onClick={() => setBioExpanded(v => !v)}
                      className="text-[11px] text-primary/55 hover:text-primary mt-0.5 transition-colors"
                      data-testid="button-bio-toggle"
                    >
                      {bioExpanded ? t('common.showLess', 'Show less') : t('common.readMore', 'Read more')}
                    </button>
                  )}
                </div>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditOpen(true)}
              className="flex-shrink-0 text-muted-foreground hover:text-foreground -mt-0.5"
              data-testid="button-edit-profile"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {progressLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <>

        {/* 1. Your Path */}
        {achievements && (() => {
          const titleInfo = getTitleInfo(achievements.currentTitle);
          const tName = t(getTitleI18nKey(achievements.currentTitle), achievements.currentTitle);
          const stage = achievements.currentStage ?? 1;
          const titleKey = achievements.currentTitle.charAt(0).toUpperCase() + achievements.currentTitle.slice(1).toLowerCase();
          const meaningKey = stage >= 3 ? `titles.meaning${titleKey}Late` : `titles.meaning${titleKey}`;
          const meaningLine = t(meaningKey, '');
          return (
            <Card className="bg-card/70 backdrop-blur-sm" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
              <CardContent className="pt-6 pb-6 px-5">
                <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-widest mb-4">
                  {t('titles.yourPath', 'Your Path')}
                </p>

                {/* Identity — primary focal point */}
                <p
                  className="text-5xl font-display font-bold text-primary leading-none"
                  style={{ letterSpacing: '-0.01em' }}
                  data-testid="text-user-title"
                >
                  {tName}
                </p>
                <p className="text-sm text-muted-foreground/50 mt-2.5">
                  {t('titles.stage', 'Stage')} {stage} {t('titles.of', 'of')} 5
                </p>
                {meaningLine ? (
                  <p className="text-xs text-muted-foreground/55 mt-2 italic leading-relaxed">
                    {meaningLine}
                  </p>
                ) : null}
                {bibleCompletions > 0 && (
                  <p className="text-xs font-semibold text-primary/70 mt-2" data-testid="text-bible-completions">
                    {bibleCompletions} {bibleCompletions === 1 ? t('profile.completion', 'Completion') : t('profile.completions', 'Completions')}
                  </p>
                )}

                {/* Progression track */}
                <div
                  className="flex items-center gap-0 mt-6 overflow-x-auto pb-0.5"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                  data-testid="your-path-row"
                >
                  {TITLE_ORDER.map((tKey, idx) => {
                    const isCurrent = idx === titleInfo.index;
                    const isPast = idx < titleInfo.index;
                    return (
                      <div key={tKey} className="flex items-center flex-shrink-0">
                        {idx > 0 && (
                          <div
                            className="w-3 h-px mx-0.5 flex-shrink-0"
                            style={{ background: isPast ? 'hsl(var(--primary) / 0.3)' : 'hsl(var(--muted-foreground) / 0.15)' }}
                          />
                        )}
                        {isCurrent ? (
                          <span
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold text-primary flex-shrink-0"
                            style={{
                              background: 'hsl(var(--primary) / 0.14)',
                              border: '1px solid hsl(var(--primary) / 0.35)',
                            }}
                          >
                            {t(getTitleI18nKey(tKey), tKey)}
                          </span>
                        ) : (
                          <span
                            className={`text-[11px] font-medium flex-shrink-0 ${
                              isPast ? 'text-primary/45' : 'text-muted-foreground/22'
                            }`}
                          >
                            {t(getTitleI18nKey(tKey), tKey)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })()}

        {/* 2. My Progress with Period Toggle */}
        <Card className="bg-card/70 backdrop-blur-sm mt-8" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
          <CardContent className="py-5 px-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest" data-testid="text-my-progress-label">
                {t('profile.myProgress', 'My Progress')}
              </p>
              <div className="flex gap-0.5 bg-muted/30 rounded-lg p-0.5">
                {(['today', 'week', 'month', 'year'] as const).map(p => (
                  <button
                    key={p}
                    onClick={() => setStatsPeriod(p)}
                    data-testid={`button-period-${p}`}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-semibold tracking-wide transition-all ${
                      statsPeriod === p
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground/55 hover:text-muted-foreground'
                    }`}
                  >
                    {p === 'today' ? t('profile.today', 'Today')
                      : p === 'week' ? t('profile.week', 'Week')
                      : p === 'month' ? t('profile.month', 'Month')
                      : t('profile.year', 'Year')}
                  </button>
                ))}
              </div>
            </div>

            {/* Radial glow behind grid */}
            <div className="relative">
              <div
                className="absolute inset-0 rounded-2xl pointer-events-none"
                style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(212,175,55,0.05) 0%, transparent 65%)' }}
              />

              {/* Primary stats row */}
              <div className="grid grid-cols-2 gap-3 text-center mb-3">
                {/* Time in the Word — warm gold, primary emphasis */}
                <div
                  className="py-6 rounded-xl cursor-pointer select-none transition-all duration-150 active:scale-[0.97]"
                  style={{
                    background: 'radial-gradient(ellipse at 50% 35%, rgba(212,175,55,0.11) 0%, rgba(0,0,0,0) 68%)',
                    border: '1px solid rgba(212,175,55,0.24)',
                    boxShadow: '0 0 16px rgba(212,175,55,0.08), inset 0 1px 0 rgba(255,255,255,0.04)',
                  }}
                  data-testid="stat-period-time"
                >
                  <p
                    className="text-4xl font-display font-bold leading-tight tabular-nums"
                    style={{ color: 'rgba(212,175,55,0.95)' }}
                  >{periodTimeDisplay}</p>
                  <p
                    className="text-[10px] mt-1.5 leading-tight font-medium tracking-wide"
                    style={{ color: 'rgba(255,255,255,0.32)' }}
                  >{t('profile.timeInTheWord', 'Time in the Word')}</p>
                </div>

                {/* Chapters — neutral, secondary */}
                <div
                  className="py-6 rounded-xl cursor-pointer select-none transition-all duration-150 active:scale-[0.97]"
                  style={{
                    background: 'radial-gradient(ellipse at 50% 35%, rgba(255,255,255,0.045) 0%, transparent 68%)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
                  }}
                  data-testid="stat-period-chapters"
                >
                  <p className="text-3xl font-display font-bold leading-tight tabular-nums text-foreground/90">{periodChapters}</p>
                  <p
                    className="text-[10px] mt-1.5 leading-tight font-medium tracking-wide"
                    style={{ color: 'rgba(255,255,255,0.30)' }}
                  >{t('profile.chaptersListened', 'Chapters listened')}</p>
                </div>
              </div>

              {/* Secondary stats row */}
              <div className="grid grid-cols-2 gap-3 text-center">
                {/* Active days — cool blue */}
                <div
                  className="py-4 rounded-xl cursor-pointer select-none transition-all duration-150 active:scale-[0.97]"
                  style={{
                    background: 'radial-gradient(ellipse at 50% 35%, rgba(100,160,255,0.08) 0%, transparent 68%)',
                    border: '1px solid rgba(100,160,255,0.16)',
                    boxShadow: '0 0 10px rgba(100,160,255,0.05)',
                  }}
                  data-testid="stat-active-days"
                >
                  <p
                    className="text-2xl font-display font-bold leading-tight tabular-nums"
                    style={{ color: 'rgba(140,180,255,0.88)' }}
                  >{activeDays}</p>
                  <p
                    className="text-[10px] mt-1 leading-tight font-medium tracking-wide"
                    style={{ color: 'rgba(255,255,255,0.28)' }}
                  >{t('profile.activeDays', 'Active days')}</p>
                </div>

                {/* Daily streak — warm orange */}
                <div
                  className="py-4 rounded-xl cursor-pointer select-none transition-all duration-150 active:scale-[0.97]"
                  style={{
                    background: 'radial-gradient(ellipse at 50% 35%, rgba(255,140,60,0.09) 0%, transparent 68%)',
                    border: '1px solid rgba(255,140,60,0.18)',
                    boxShadow: '0 0 10px rgba(255,140,60,0.06)',
                  }}
                  data-testid="stat-current-streak"
                >
                  <p
                    className="text-2xl font-display font-bold leading-tight tabular-nums"
                    style={{ color: 'rgba(255,168,80,0.92)' }}
                  >{currentStreak}</p>
                  <p
                    className="text-[10px] mt-1 leading-tight font-medium tracking-wide"
                    style={{ color: 'rgba(255,255,255,0.28)' }}
                  >{t('profile.currentStreak', 'Daily streak')}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 3. Milestones */}
        {achievements && (() => {
          const earnedSet = new Set((achievements.badges || []).map((b: { id: string }) => b.id));
          const STRIP_MAX = 4;
          return (
            <Card ref={milestonesRef} className="bg-card/70 backdrop-blur-sm mt-8" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }} data-testid="card-milestones">
              <CardContent className="py-5 px-5">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-5">
                  {t('profile.milestones', 'Milestones')}
                </p>
                <div className="space-y-5">
                  {MILESTONE_SECTIONS.map((section, sIdx) => {
                    const isExpanded = expandedSection === section.key;
                    const allDefs = section.badgeIds
                      .map(id => getBadgeDef(id))
                      .filter((d): d is NonNullable<typeof d> => !!d);
                    const earnedDefs = allDefs.filter(d => earnedSet.has(d.id));
                    const earnedCount = earnedDefs.length;
                    const stripDefs = earnedDefs.slice(0, STRIP_MAX);
                    const overflow = earnedCount - STRIP_MAX;

                    const sectionLabel = section.key === 'consistency' ? t('milestones.consistency', 'Consistency')
                      : section.key === 'time' ? t('milestones.time', 'Time')
                      : section.key === 'completion' ? t('milestones.completion', 'Completion')
                      : t('milestones.action', 'Action');

                    return (
                      <div key={section.key} data-testid={`milestone-section-${section.key}`}>
                        {/* Tappable header row — always visible, toggles open/close */}
                        <button
                          onClick={() => toggleSection(section.key)}
                          className="w-full flex items-center justify-between mb-2.5 active:opacity-70 transition-opacity"
                          data-testid={`button-toggle-section-${section.key}`}
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                            {sectionLabel}
                          </p>
                          <div className="flex items-center gap-2">
                            <p className="text-[11px] font-medium text-muted-foreground/50 tabular-nums">
                              {earnedCount} {t('milestones.of', 'of')} {allDefs.length}
                            </p>
                            {isExpanded
                              ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/50 transition-transform duration-200" />
                              : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40 transition-transform duration-200" />
                            }
                          </div>
                        </button>

                        {/* Badge strip (always shown when collapsed) */}
                        {!isExpanded && (
                          <div className="flex items-center gap-1.5">
                            {stripDefs.length > 0 ? (
                              <>
                                {stripDefs.map(def => (
                                  <div
                                    key={def.id}
                                    className={`w-7 h-7 rounded-full flex items-center justify-center ${def.imagePath ? '' : 'bg-primary/15 border border-primary/30'}`}
                                    style={(def.imagePath && def.category === 'consistency') ? { width: '1.925rem', height: '1.925rem' } : {}}
                                    title={def.name}
                                    data-testid={`badge-strip-${def.id}`}
                                  >
                                    <BadgeIcon category={def.category} earned={true} imagePath={def.imagePath} />
                                  </div>
                                ))}
                                {overflow > 0 && (
                                  <span className="text-[11px] text-muted-foreground/50 ml-0.5">+{overflow}</span>
                                )}
                              </>
                            ) : (
                              <span className="text-[11px] text-muted-foreground/30 italic">None yet</span>
                            )}
                          </div>
                        )}

                        {/* Expanded: animated full list */}
                        <div
                          className="overflow-hidden transition-all duration-200 ease-out"
                          style={{ maxHeight: isExpanded ? '600px' : '0px' }}
                        >
                          <div className="space-y-1.5 pt-0.5">
                            {allDefs.map(def => {
                              const isEarned = earnedSet.has(def.id);
                              return (
                                <div
                                  key={def.id}
                                  className={`flex items-center gap-3 rounded-lg px-2 py-2 ${isEarned ? '' : 'opacity-35'}`}
                                  data-testid={`milestone-${def.id}`}
                                >
                                  <div
                                    className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                                      def.imagePath ? '' : isEarned ? 'bg-primary/15 border border-primary/30' : 'bg-muted/40 border border-border/30'
                                    }`}
                                    style={(def.imagePath && def.category === 'consistency') ? { width: '1.925rem', height: '1.925rem' } : {}}
                                  >
                                    <BadgeIcon category={def.category} earned={isEarned} imagePath={def.imagePath} />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className={`text-xs font-medium leading-snug ${isEarned ? 'text-foreground/85' : 'text-muted-foreground/60'}`}>
                                      {def.name}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground/40 leading-snug mt-0.5">{def.description}</p>
                                  </div>
                                  {isEarned && <Check className="w-3 h-3 text-primary/70 shrink-0" />}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {sIdx < MILESTONE_SECTIONS.length - 1 && (
                          <div className="mt-4 border-t border-border/10" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })()}

        </>
      )}

      {/* 5. Bottom Actions */}
      <div className="mt-1 pt-3 border-t border-border/15 space-y-0.5">
        <Link href="/settings" className="block">
          <button className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/30 transition-colors" data-testid="link-profile-settings">
            <Settings className="w-4 h-4" />
            {t('settings.title')}
          </button>
        </Link>
        {userData?.isAdmin && (
          <Link href="/admin" className="block">
            <button className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/30 transition-colors" data-testid="link-profile-admin">
              <Shield className="w-4 h-4" />
              {t('profile.adminPanel')}
            </button>
          </Link>
        )}
        <button
          className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-destructive/70 hover:text-destructive rounded-lg hover:bg-destructive/5 transition-colors"
          onClick={() => logout()}
          data-testid="button-profile-logout"
        >
          <LogOut className="w-4 h-4" />
          {t('nav.signOut')}
        </button>
      </div>

      <ShareCard
        open={shareOpen}
        onOpenChange={setShareOpen}
        totalTime={progress?.totalScriptureTime || 0}
      />

      <EditProfileSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        currentProfile={profile}
        currentDisplayName={displayName}
        currentAvatarSrc={avatarSrc}
      />
    </div>
  );
}

function EditProfileSheet({
  open,
  onClose,
  currentProfile,
  currentDisplayName,
  currentAvatarSrc,
}: {
  open: boolean;
  onClose: () => void;
  currentProfile?: Profile;
  currentDisplayName: string;
  currentAvatarSrc: string | null;
}) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removePhoto, setRemovePhoto] = useState(false);

  const initForm = useCallback(() => {
    setDisplayName(currentProfile?.displayName || currentDisplayName || '');
    setUsername(currentProfile?.username || '');
    setBio(currentProfile?.bio || '');
    setPreviewUrl(null);
    setPendingFile(null);
    setUploadingPhoto(false);
    setRemovePhoto(false);
  }, [currentProfile, currentDisplayName]);

  useEffect(() => {
    if (open) initForm();
  }, [open]);

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) onClose();
  };

  const saveProfileMutation = useMutation({
    mutationFn: async (data: { displayName: string; username: string; bio: string; profileImageUrl?: string | null }) => {
      return apiRequest('PATCH', '/api/profiles/me', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/profiles/me'] });
      queryClient.invalidateQueries({ queryKey: ['/api/leaderboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/user'] });
      toast({ title: 'Profile updated' });
      onClose();
    },
    onError: () => {
      toast({ title: 'Something went wrong. Try again.' });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Please choose an image file.' });
      return;
    }
    setPendingFile(file);
    setRemovePhoto(false);
    const reader = new FileReader();
    reader.onload = ev => setPreviewUrl(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setRemovePhoto(true);
    setPendingFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async () => {
    const trimmedUsername = username.trim().toLowerCase();
    if (trimmedUsername && !/^[a-z0-9_]{3,30}$/.test(trimmedUsername)) {
      toast({ title: 'Username can be 3 to 30 characters: letters, numbers, and underscores.' });
      return;
    }

    let profileImageUrl: string | null | undefined = undefined;

    if (removePhoto) {
      profileImageUrl = null;
    } else if (pendingFile) {
      setUploadingPhoto(true);
      try {
        const formData = new FormData();
        formData.append('photo', pendingFile);
        const res = await fetch('/api/profile/upload-photo', { method: 'POST', body: formData, credentials: 'include' });
        if (!res.ok) throw new Error('Upload failed');
        const { url } = await res.json();
        profileImageUrl = url;
      } catch {
        toast({ title: 'Photo could not be uploaded. Try again.' });
        setUploadingPhoto(false);
        return;
      }
      setUploadingPhoto(false);
    }

    saveProfileMutation.mutate({
      displayName: displayName.trim(),
      username: trimmedUsername,
      bio: bio.trim(),
      ...(profileImageUrl !== undefined && { profileImageUrl }),
    });
  };

  const shownAvatar = removePhoto ? null : previewUrl || currentAvatarSrc;
  const shownName = displayName || currentDisplayName || 'Member';
  const isBusy = uploadingPhoto || saveProfileMutation.isPending;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl max-h-[90vh] overflow-y-auto pb-safe">
        <SheetHeader className="mb-5">
          <SheetTitle className="text-lg font-display">Edit Profile</SheetTitle>
        </SheetHeader>

        <div className="space-y-6">
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              {shownAvatar ? (
                <img
                  src={shownAvatar}
                  alt="Profile"
                  className="w-24 h-24 rounded-full object-cover border-2 border-primary/30"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-primary/15 border-2 border-primary/30 flex items-center justify-center">
                  <span className="text-3xl font-bold text-primary">
                    {shownName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                </div>
              )}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md"
                data-testid="button-change-photo"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
              data-testid="input-profile-photo"
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-xs gap-1.5"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-photo"
              >
                <Camera className="w-3.5 h-3.5" />
                {pendingFile ? 'Change photo' : 'Upload photo'}
              </Button>
              {(shownAvatar || currentAvatarSrc) && !removePhoto && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/5"
                  onClick={handleRemovePhoto}
                  data-testid="button-remove-photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Name</label>
              <Input
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Your name"
                maxLength={60}
                data-testid="input-display-name"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Username</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
                <Input
                  value={username}
                  onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="yourname"
                  className="pl-7"
                  maxLength={30}
                  data-testid="input-username"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">3-30 characters, letters, numbers, underscores only</p>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Bio</label>
              <Textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="A short note about your journey..."
                maxLength={200}
                rows={3}
                data-testid="input-bio"
              />
              <p className="text-xs text-muted-foreground mt-1 text-right">{bio.length}/200</p>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={onClose}
              disabled={isBusy}
              data-testid="button-cancel-edit"
            >
              <X className="w-4 h-4 mr-1.5" />
              Cancel
            </Button>
            <Button
              className="flex-1 gap-2"
              onClick={handleSave}
              disabled={isBusy}
              data-testid="button-save-profile"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {uploadingPhoto ? 'Uploading...' : 'Save changes'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
