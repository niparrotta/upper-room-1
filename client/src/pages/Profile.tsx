import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery } from "@tanstack/react-query";
import { User, LogOut, Settings, Shield, Loader2, Share2, Play, BookOpen, CheckCircle2, Trophy, Flame, Calendar, Clock, TrendingUp, Star, Target } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Link, useLocation } from "wouter";
import type { BookProgress as BookProgressType, UserJourney } from "@shared/schema";
import { getLevelProgress, type FaithfulServantContext } from "@/lib/levels";

export default function Profile() {
  const { t } = useTranslation();
  const { user, logout, isAuthenticated } = useAuth();
  const { data: userData } = useCurrentUser();
  const { data: progress, isLoading: progressLoading } = useProgress();
  const [shareOpen, setShareOpen] = useState(false);
  const [, navigate] = useLocation();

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

  // Current cycle stats (from books query)
  const currentCycleChapters = books ? books.reduce((sum, b) => sum + b.completedChapters.length, 0) : 0;
  const currentCycleBooks = books ? books.filter(b => b.completedChapters.length >= b.totalChapters).length : 0;

  // Lifetime stats
  const bibleCompletions = journey?.bibleCompletions || 0;
  const totalChaptersLifetime = bibleCompletions * 1189 + currentCycleChapters;
  const totalBooksLifetime = bibleCompletions * 66 + currentCycleBooks;

  // Journey stats
  const journeyScore = journey?.journeyScore || 0;
  const activeDays = journey?.journeyDaysCompleted || 0;
  const currentStreak = journey?.currentStreak || 0;
  const bestStreak = journey?.longestStreak || 0;

  // Days on Journey (total calendar days since account creation)
  const daysOnJourney = journey?.createdAt
    ? Math.max(1, Math.floor((Date.now() - new Date(journey.createdAt).getTime()) / 86400000))
    : 0;

  // Time stats
  const totalSeconds = progress?.totalScriptureTime || 0;
  const totalHours = Math.floor(totalSeconds / 3600);
  const totalMinutes = Math.floor((totalSeconds % 3600) / 60);
  const timeDisplay = totalHours > 0 ? `${totalHours}h ${totalMinutes}m` : `${totalMinutes}m`;

  // Level calculation with Faithful Servant context
  const faithfulCtx: FaithfulServantContext = {
    bibleCompletions,
    totalHoursInWord: totalHours,
    activeDays,
    longestStreak: bestStreak,
  };
  const levelInfo = getLevelProgress(journeyScore, faithfulCtx);

  const currentBook = playbackState ? books?.find(b => b.bookName === playbackState.bookName) : null;

  const handleShare = async () => {
    const shareText = `I am a ${levelInfo.level.name} in The Upper Room. ${journeyScore} Journey Score, ${currentStreak}-day streak. Join me: ${window.location.origin}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Bible Journey - The Upper Room', text: shareText, url: window.location.origin });
      } catch { setShareOpen(true); }
    } else {
      setShareOpen(true);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">{t('profile.title')}</h1>
          <p className="text-sm text-muted-foreground/70 mt-0.5" data-testid="text-profile-subtitle">{t('profile.subtitle', 'Your journey of time spent with HIM.')}</p>
        </div>
        {userData?.isAdmin && (
          <Link href="/admin">
            <Button variant="outline" size="sm" data-testid="link-admin-panel">
              <Settings className="w-4 h-4 mr-2" />
              {t('profile.adminPanel')}
            </Button>
          </Link>
        )}
      </div>

      {progressLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
        {/* Level Card */}
        <Card className="bg-card border-border">
          <CardContent className="py-5 px-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t('profile.yourLevel', 'Your Level')}</p>
              </div>
              <p className="text-xs text-muted-foreground" data-testid="text-journey-score-label">
                <span className="font-bold text-foreground" data-testid="text-journey-score">{journeyScore.toLocaleString()}</span> pts
              </p>
            </div>
            <div className="flex items-center justify-between mb-2">
              <p className={`text-lg font-display font-bold ${levelInfo.level.color}`} data-testid="text-user-level">{levelInfo.level.name}</p>
              {levelInfo.nextLevel && (
                <p className="text-xs text-muted-foreground">
                  {levelInfo.nextLevel.minScore - journeyScore} pts to {levelInfo.nextLevel.name}
                </p>
              )}
            </div>
            <Progress value={levelInfo.progressPct} className="h-2" data-testid="progress-level" />
            {levelInfo.nextLevel ? (
              <p className="text-[10px] text-muted-foreground mt-1.5">
                {journeyScore.toLocaleString()} / {levelInfo.nextLevel.minScore.toLocaleString()} Journey Score
                {levelInfo.nextLevel.key === 'faithfulServant' && (
                  <span className="ml-1 text-primary/70">+ faithfulness requirements</span>
                )}
              </p>
            ) : (
              <p className="text-[10px] text-primary mt-1.5 font-medium">{t('profile.highestLevel', 'Highest level reached. Keep walking faithfully.')}</p>
            )}
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <Card className="bg-card border-border">
          <CardContent className="py-6 space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider" data-testid="text-my-progress-label">{t('profile.myProgress', 'My Progress')}</p>
              <p className="text-[10px] text-muted-foreground/50 italic hidden sm:block" data-testid="text-consistency-motto">{t('profile.consistencyMotto', 'Consistency over intensity.')}</p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div data-testid="stat-time-with-god">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Clock className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{timeDisplay}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.timeWithGod', 'Time with God')}</p>
              </div>
              <div data-testid="stat-active-days">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Target className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{activeDays}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.activeDays', 'Active days')}</p>
              </div>
              <div data-testid="stat-days-on-journey">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Calendar className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{daysOnJourney}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.daysOnJourney', 'Days on journey')}</p>
              </div>
              <div data-testid="stat-current-streak">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Flame className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{currentStreak}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.currentStreak', 'Current streak')}</p>
              </div>
              <div data-testid="stat-best-streak">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Star className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{bestStreak}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.bestStreak', 'Best streak')}</p>
              </div>
              <div data-testid="stat-bible-completed">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Trophy className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{bibleCompletions}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.bibleCycles', 'Bible cycles')}</p>
              </div>
              <div data-testid="stat-chapters-completed">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <BookOpen className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{totalChaptersLifetime.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.chaptersCompleted', 'Chapters completed')}</p>
              </div>
              <div data-testid="stat-books-completed">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{totalBooksLifetime}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.booksCompleted', 'Books completed')}</p>
              </div>
              <div data-testid="stat-current-cycle">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <TrendingUp className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{currentCycleChapters} <span className="text-sm font-normal text-muted-foreground">/ 1189</span></p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.currentCycle', 'This cycle')}</p>
              </div>
            </div>
            <div className="flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={handleShare}
                data-testid="button-share-journey"
              >
                <Share2 className="w-3.5 h-3.5 mr-1.5" />
                {t('profile.shareYourJourney', 'Share your journey')}
              </Button>
            </div>
          </CardContent>
        </Card>
        </>
      )}

      {playbackState && (
        <Card className="bg-card border-border">
          <CardContent className="py-6 space-y-4">
            <p className="text-sm font-medium text-foreground" data-testid="text-continue-title">
              {t('profile.continueWhereYouLeftOff', 'Continue where you left off')}
            </p>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-foreground font-medium" data-testid="text-current-book">
                  {t(`bibleBooks.${playbackState.bookName}`, playbackState.bookName)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('profile.chapterXofY', 'Chapter {{current}} of {{total}}', {
                    current: playbackState.chapter,
                    total: currentBook?.totalChapters || '?',
                  })}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => navigate(`/library?book=${encodeURIComponent(playbackState.bookName)}&chapter=${playbackState.chapter}`)}
                data-testid="button-continue-listening"
              >
                <Play className="w-3.5 h-3.5 mr-1.5" />
                {t('profile.continueListening', 'Continue listening')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        <Link href="/settings" className="block">
          <Button variant="outline" className="w-full justify-start" data-testid="link-profile-settings">
            <Settings className="w-4 h-4 mr-2" />
            {t('settings.title')}
          </Button>
        </Link>
        {userData?.isAdmin && (
          <Link href="/admin" className="block md:hidden">
            <Button variant="outline" className="w-full justify-start" data-testid="link-profile-admin-mobile">
              <Shield className="w-4 h-4 mr-2" />
              {t('profile.adminPanel')}
            </Button>
          </Link>
        )}
        <Button 
          variant="outline" 
          className="w-full border-destructive/30 text-destructive"
          onClick={() => logout()}
          data-testid="button-profile-logout"
        >
          <LogOut className="w-4 h-4 mr-2" />
          {t('nav.signOut')}
        </Button>
      </div>

      <ShareCard
        open={shareOpen}
        onOpenChange={setShareOpen}
        totalTime={progress?.totalScriptureTime || 0}
      />
    </div>
  );
}
