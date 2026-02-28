import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery } from "@tanstack/react-query";
import { User, LogOut, Settings, Shield, Info, Loader2, Share2, Play, BookOpen, Clock, CheckCircle2, Trophy, Flame, Calendar } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Link, useLocation } from "wouter";
import type { BookProgress as BookProgressType, UserJourney } from "@shared/schema";

function formatTimeLarge(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default function Profile() {
  const { t } = useTranslation();
  const { user, logout, isAuthenticated } = useAuth();
  const { data: userData, isLoading: userLoading } = useCurrentUser();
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
  const overallPercent = totalChapters > 0 ? Math.round((totalCompleted / totalChapters) * 100) : 0;

  const currentBook = playbackState ? books?.find(b => b.bookName === playbackState.bookName) : null;
  const journeyDays = journey?.journeyDaysCompleted || 0;
  const currentStreak = journey?.currentStreak || 0;
  const bibleCompletions = journey?.bibleCompletions || 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display font-bold text-foreground">{t('profile.title')}</h1>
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
              <p className="text-sm font-medium text-foreground" data-testid="text-daily-journey-title">
                {t('profile.dailyJourneyTitle', 'Daily Journey')}
              </p>
              <div className="grid grid-cols-2 gap-6 text-center">
                <div data-testid="stat-current-streak">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                    <Flame className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">{currentStreak}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t('profile.currentStreak', 'Current streak')}</p>
                </div>
                <div data-testid="stat-days-completed">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">{journeyDays}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t('profile.daysCompleted', 'Days completed')}</p>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground/60 text-center">
                {t('profile.journeyDayExplainer', 'Days you completed the daily 5 chapter journey')}
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="py-6 space-y-5">
              <p className="text-sm font-medium text-foreground" data-testid="text-bible-run-title">
                {t('profile.bibleRunTitle', 'Your Bible Run')}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                <div data-testid="stat-chapters-completed">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                    <BookOpen className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">{totalCompleted}</p>
                  <p className="text-[11px] text-muted-foreground leading-tight">/ {totalChapters.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t('profile.chaptersCompleted', 'Chapters')}</p>
                </div>
                <div data-testid="stat-books-completed">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">{totalBooksCompleted}</p>
                  <p className="text-[11px] text-muted-foreground leading-tight">/ {totalBibleBooks}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t('profile.booksCompleted', 'Books')}</p>
                </div>
                <div data-testid="stat-time-with-god">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">
                    {formatTimeLarge(progress?.totalScriptureTime || 0)}
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-tight">{t('profile.lifetime', 'lifetime')}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t('profile.timeWithGod', 'Time with God')}</p>
                </div>
                <div data-testid="stat-bible-completed">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                    <Trophy className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">{bibleCompletions}</p>
                  <p className="text-[11px] text-muted-foreground leading-tight">{t('profile.lifetime', 'lifetime')}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t('profile.bibleCompleted', 'Bible completed')}</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-muted-foreground">
                    {t('profile.currentRunProgress', 'Progress in your current Bible run')}
                  </span>
                  <span className="text-xs font-medium text-primary">{overallPercent}%</span>
                </div>
                <Progress value={overallPercent} className="h-3" />
              </div>

              <div className="flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShareOpen(true)}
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
                onClick={() => navigate(`/bible?book=${encodeURIComponent(playbackState.bookName)}&chapter=${playbackState.chapter}`)}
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
