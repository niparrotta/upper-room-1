import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { User, LogOut, Settings, Shield, Loader2, Share2, Play, BookOpen, Flame, Clock, Target, Pencil, Camera, X, Check, Trash2, Crown, Heart, Headphones, ChevronDown, ChevronUp } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link, useLocation } from "wouter";
import type { BookProgress as BookProgressType, UserJourney, Profile, AchievementsResponse } from "@shared/schema";
import { getLevelProgress, type FaithfulServantContext } from "@/lib/levels";
import { getNextTitle, getTitleInfo, getTitleI18nKey, getTitleStyle, TITLE_ORDER, MILESTONE_SECTIONS, getBadgeDef, type BadgeDef } from "@/lib/badges";
import { useToast } from "@/hooks/use-toast";
import { parseApiError } from "@/lib/feedback";
import { StageAvatar } from "@/components/StageAvatar";

function BadgeIcon({ category, earned = true }: { category: BadgeDef["category"]; earned?: boolean }) {
  const cls = earned ? "w-3.5 h-3.5 text-primary" : "w-3.5 h-3.5 text-muted-foreground/50";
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
  const [, navigate] = useLocation();

  const toggleSection = (key: string) => {
    setExpandedSection(prev => prev === key ? '' : key);
  };

  const { data: books } = useQuery<BookProgressType[]>({
    queryKey: ['/api/progress/books'],
    enabled: isAuthenticated,
  });

  const { data: playbackState } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });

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

  const currentCycleChapters = books ? books.reduce((sum, b) => sum + b.completedChapters.length, 0) : 0;
  const currentCycleBooks = books ? books.filter(b => b.completedChapters.length >= b.totalChapters).length : 0;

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
  const currentBook = playbackState ? books?.find(b => b.bookName === playbackState.bookName) : null;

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
    <div className="max-w-2xl mx-auto space-y-5 pb-6">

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
                <p className="text-xs text-foreground/50 mt-2 leading-relaxed" data-testid="text-bio">{bio}</p>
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
        {/* 2. Your Path */}
        {achievements && (() => {
          const titleInfo = getTitleInfo(achievements.currentTitle);
          const nextTitle = getNextTitle(achievements.currentTitle);
          const tName = t(getTitleI18nKey(achievements.currentTitle), achievements.currentTitle);
          const stage = achievements.currentStage ?? 1;
          const titleKey = achievements.currentTitle.charAt(0).toUpperCase() + achievements.currentTitle.slice(1).toLowerCase();
          const meaningKey = stage >= 3 ? `titles.meaning${titleKey}Late` : `titles.meaning${titleKey}`;
          const meaningLine = t(meaningKey, '');
          const nextMeaningLine = nextTitle
            ? t(`titles.meaning${nextTitle.charAt(0).toUpperCase() + nextTitle.slice(1).toLowerCase()}`, '')
            : '';
          return (
            <Card className="bg-card/70 backdrop-blur-sm" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
              <CardContent className="py-5 px-5">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
                  {t('titles.yourPath', 'Your Path')}
                </p>
                <p className="text-[11px] text-muted-foreground/50 mb-4">
                  {t('titles.pathSubtitle', 'This is how you\'re walking')}
                </p>

                {/* Current identity block */}
                <div>
                  <p className="text-3xl font-display font-bold text-primary leading-tight" data-testid="text-user-title">
                    {tName}
                  </p>
                  <p className="text-xs text-muted-foreground/50 mt-1">
                    {t('titles.stage', 'Stage')} {stage} {t('titles.of', 'of')} 5
                  </p>
                  {meaningLine ? (
                    <p className="text-xs text-muted-foreground/60 mt-1.5 italic leading-relaxed">
                      {meaningLine}
                    </p>
                  ) : null}
                  {bibleCompletions > 0 && (
                    <p className="text-xs font-semibold text-primary/70 mt-1.5" data-testid="text-bible-completions">
                      {bibleCompletions} {bibleCompletions === 1 ? t('profile.completion', 'Completion') : t('profile.completions', 'Completions')}
                    </p>
                  )}
                </div>

                {/* Separator */}
                <div className="border-t border-muted-foreground/10 my-4" />

                {/* Next direction block */}
                {nextTitle ? (
                  <div>
                    <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-widest mb-1.5">
                      {t('titles.next', 'Next')}
                    </p>
                    <p className="text-base font-semibold text-muted-foreground/60 leading-tight">
                      {t(getTitleI18nKey(nextTitle), nextTitle)}
                    </p>
                    {nextMeaningLine ? (
                      <p className="text-xs text-muted-foreground/40 mt-1 italic leading-relaxed">
                        {nextMeaningLine}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div>
                    <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-widest mb-1.5">
                      {t('titles.next', 'Next')}
                    </p>
                    <p className="text-sm text-primary/60">{t('titles.finalLevel', 'Final Level')}</p>
                  </div>
                )}

                {/* Title path dots */}
                <div className="flex items-center gap-0 mt-4 flex-wrap" data-testid="your-path-row">
                  {TITLE_ORDER.map((tKey, idx) => {
                    const isCurrent = idx === titleInfo.index;
                    const isPast = idx < titleInfo.index;
                    return (
                      <span key={tKey} className="flex items-center">
                        {idx > 0 && <span className="text-[9px] text-muted-foreground/20 px-0.5">•</span>}
                        <span className={`text-[11px] font-medium ${
                          isCurrent ? 'text-primary font-semibold' : isPast ? 'text-muted-foreground/35' : 'text-muted-foreground/20'
                        }`}>
                          {t(getTitleI18nKey(tKey), tKey)}
                        </span>
                      </span>
                    );
                  })}
                </div>

                {/* Micro CTA */}
                <div className="mt-3">
                  <Link href="/">
                    <span className="text-[11px] text-primary/50 hover:text-primary/70 transition-colors cursor-pointer" data-testid="link-continue-reading">
                      {t('titles.continueReading', "Continue today's reading")}
                    </span>
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })()}

        {/* 4. Continue Listening */}
        {playbackState && (
          <Card className="bg-primary/8 border-primary/30 backdrop-blur-sm shadow-sm">
            <CardContent className="py-4 px-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold text-primary/60 uppercase tracking-widest mb-1" data-testid="text-continue-title">
                    {t('profile.continueWhereYouLeftOff', 'Continue where you left off')}
                  </p>
                  <p className="text-foreground font-semibold text-sm leading-tight truncate" data-testid="text-current-book">
                    {t(`bibleBooks.${playbackState.bookName}`, playbackState.bookName)}
                  </p>
                  <p className="text-xs text-muted-foreground/80 mt-0.5">
                    {t('profile.chapterXofY', 'Chapter {{current}} of {{total}}', {
                      current: playbackState.chapter,
                      total: currentBook?.totalChapters || '?',
                    })}
                  </p>
                </div>
                <Button
                  onClick={() => navigate(`/library?book=${encodeURIComponent(playbackState.bookName)}&chapter=${playbackState.chapter}`)}
                  className="flex-shrink-0 gap-1.5 px-4"
                  data-testid="button-continue-listening"
                >
                  <Play className="w-3.5 h-3.5" />
                  {t('profile.continueListening', 'Continue')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 5. Milestones */}
        {achievements && (() => {
          const earnedSet = new Set((achievements.badges || []).map((b: { id: string }) => b.id));
          const STRIP_MAX = 4;
          return (
            <Card className="bg-card/70 backdrop-blur-sm" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }} data-testid="card-milestones">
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
                        {/* Section header row */}
                        <div className="flex items-center justify-between mb-2.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                            {sectionLabel}
                          </p>
                          <p className="text-[11px] font-medium text-muted-foreground/50 tabular-nums">
                            {earnedCount} {t('milestones.of', 'of')} {allDefs.length} {t('milestones.earned', 'earned')}
                          </p>
                        </div>

                        {/* Collapsed: badge strip */}
                        {!isExpanded && (
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              {stripDefs.length > 0 ? (
                                <>
                                  {stripDefs.map(def => (
                                    <div
                                      key={def.id}
                                      className="w-7 h-7 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center"
                                      title={def.name}
                                      data-testid={`badge-strip-${def.id}`}
                                    >
                                      <BadgeIcon category={def.category} earned={true} />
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
                            <button
                              onClick={() => toggleSection(section.key)}
                              className="flex items-center gap-1 text-[11px] text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors"
                              data-testid={`button-toggle-section-${section.key}`}
                            >
                              {t('profile.viewAll', 'View all')}
                              <ChevronDown className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        {/* Expanded: full list */}
                        {isExpanded && (
                          <div>
                            <div className="space-y-1.5 mb-2">
                              {allDefs.map(def => {
                                const isEarned = earnedSet.has(def.id);
                                return (
                                  <div
                                    key={def.id}
                                    className={`flex items-center gap-3 rounded-lg px-2 py-2 ${isEarned ? '' : 'opacity-35'}`}
                                    data-testid={`milestone-${def.id}`}
                                  >
                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                                      isEarned ? 'bg-primary/15 border border-primary/30' : 'bg-muted/40 border border-border/30'
                                    }`}>
                                      <BadgeIcon category={def.category} earned={isEarned} />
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
                            <button
                              onClick={() => toggleSection(section.key)}
                              className="flex items-center gap-1 text-[11px] text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors"
                              data-testid={`button-toggle-section-${section.key}`}
                            >
                              <ChevronUp className="w-3 h-3" />
                              Show less
                            </button>
                          </div>
                        )}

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

        {/* 6. My Progress */}
        <Card className="bg-card/70 backdrop-blur-sm" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
          <CardContent className="py-5 px-5 space-y-3">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest" data-testid="text-my-progress-label">
              {t('profile.myProgress', 'My Progress')}
            </p>

            {/* Primary stats: Time + Streak */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="py-3 bg-primary/5 rounded-xl" data-testid="stat-time-with-god">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground leading-tight">{timeDisplay}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.timeWithGod', 'Time in the Word')}</p>
              </div>
              <div className="py-3 bg-primary/5 rounded-xl" data-testid="stat-current-streak">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Flame className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground leading-tight">{currentStreak}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.currentStreak', 'Daily Consistency')}</p>
                {bestStreak > 0 && (
                  <p className="text-[10px] text-muted-foreground/40 mt-1 leading-tight tabular-nums">
                    {t('profile.longestStreak', 'Longest')}: {bestStreak}
                  </p>
                )}
              </div>
            </div>

            {/* Secondary stats: Active days + Chapters */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="py-2 bg-muted/20 rounded-xl" data-testid="stat-active-days">
                <div className="w-6 h-6 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-1 mt-1">
                  <Target className="w-3 h-3 text-muted-foreground/70" />
                </div>
                <p className="text-base font-display font-bold text-foreground/75 leading-tight">{activeDays}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-0.5 mb-1 leading-tight">{t('profile.activeDays', 'Active days')}</p>
              </div>
              <div className="py-2 bg-muted/20 rounded-xl" data-testid="stat-books-completed">
                <div className="w-6 h-6 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-1 mt-1">
                  <BookOpen className="w-3 h-3 text-muted-foreground/70" />
                </div>
                <p className="text-base font-display font-bold text-foreground/75 leading-tight">{currentCycleBooks}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-0.5 mb-1 leading-tight">{t('profile.booksCompleted', 'Books completed')}</p>
              </div>
            </div>

            <div className="flex justify-center pt-1">
              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 text-xs text-muted-foreground/45 hover:text-muted-foreground/70 transition-colors px-3 py-1.5"
                data-testid="button-share-journey"
              >
                <Share2 className="w-3 h-3" />
                {t('profile.shareYourJourney', 'Share your journey')}
              </button>
            </div>
          </CardContent>
        </Card>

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
