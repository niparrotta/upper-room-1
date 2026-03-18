import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery } from "@tanstack/react-query";
import { User, LogOut, Settings, Shield, Info, Loader2, Share2, Play, BookOpen, CheckCircle2, Trophy, Flame, Calendar, Clock, TrendingUp } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Link, useLocation } from "wouter";
import type { BookProgress as BookProgressType, UserJourney } from "@shared/schema";
import { getLevelProgress } from "@/lib/levels";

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

  const totalCompleted = books ? books.reduce((sum, b) => sum + b.completedChapters.length, 0) : 0;
  const totalBooksCompleted = books ? books.filter(b => b.completedChapters.length >= b.totalChapters).length : 0;
  const totalChapters = 1189;
  const totalBibleBooks = 66;
  const levelInfo = getLevelProgress(totalCompleted);

  const currentBook = playbackState ? books?.find(b => b.bookName === playbackState.bookName) : null;

  const handleShare = async () => {
    const shareText = `I'm a ${levelInfo.level.name} in The Upper Room. ${totalCompleted} chapters completed, ${currentStreak}-day streak. Join me: ${window.location.origin}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Bible Journey - The Upper Room', text: shareText, url: window.location.origin });
      } catch { setShareOpen(true); }
    } else {
      setShareOpen(true);
    }
  };
  const journeyDays = journey?.journeyDaysCompleted || 0;
  const currentStreak = journey?.currentStreak || 0;
  const bibleCompletions = journey?.bibleCompletions || 0;
  const totalSeconds = progress?.totalScriptureTime || 0;
  const totalHours = Math.floor(totalSeconds / 3600);
  const totalMinutes = Math.floor((totalSeconds % 3600) / 60);
  const timeDisplay = totalHours > 0 ? `${totalHours}h ${totalMinutes}m` : `${totalMinutes}m`;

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
              <div data-testid="stat-days-on-journey">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Calendar className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{journeyDays}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.daysOnJourney', 'Days on journey')}</p>
              </div>
              <div data-testid="stat-current-streak">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Flame className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{currentStreak}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.currentStreak', 'Current streak')}</p>
              </div>
              <div data-testid="stat-chapters-completed">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <BookOpen className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{totalCompleted} <span className="text-sm font-normal text-muted-foreground">/ {totalChapters}</span></p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.chaptersCompleted', 'Chapters completed')}</p>
              </div>
              <div data-testid="stat-books-completed">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{totalBooksCompleted} <span className="text-sm font-normal text-muted-foreground">/ {totalBibleBooks}</span></p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.booksCompleted', 'Books completed')}</p>
              </div>
              <div data-testid="stat-bible-completed">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1.5">
                  <Trophy className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl font-display font-bold text-foreground">{bibleCompletions} <span className="text-sm font-normal text-muted-foreground">{bibleCompletions === 1 ? t('profile.time', 'time') : t('profile.times', 'times')}</span></p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.bibleCompleted', 'Bible completed')}</p>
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

        <Card className="bg-card border-border">
          <CardContent className="py-5 px-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Your Level</p>
              </div>
            </div>
            <div className="flex items-center justify-between mb-2">
              <p className={`text-lg font-display font-bold ${levelInfo.level.color}`} data-testid="text-user-level">{levelInfo.level.name}</p>
              {levelInfo.nextLevel && (
                <p className="text-xs text-muted-foreground">{levelInfo.nextLevel.name} in {levelInfo.nextLevel.minChapters - totalCompleted} chapters</p>
              )}
            </div>
            <Progress value={levelInfo.progressPct} className="h-2" data-testid="progress-level" />
            {levelInfo.nextLevel ? (
              <p className="text-[10px] text-muted-foreground mt-1.5">{totalCompleted} / {levelInfo.nextLevel.minChapters} chapters</p>
            ) : (
              <p className="text-[10px] text-primary mt-1.5 font-medium">You have reached the highest level</p>
            )}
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
        <Link href="/about" className="block md:hidden">
          <Button variant="outline" className="w-full justify-start" data-testid="link-profile-about-mobile">
            <Info className="w-4 h-4 mr-2" />
            {t('nav.aboutUs', 'About Us')}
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
