import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery } from "@tanstack/react-query";
import { User, Mail, LogOut, Settings, Shield, Info, Loader2, Share2, Play } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { Link, useLocation } from "wouter";
import type { BookProgress as BookProgressType } from "@shared/schema";

function formatTimeLarge(seconds: number): { hours: number; minutes: number } {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return { hours, minutes };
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

  const totalTime = formatTimeLarge(progress?.totalScriptureTime || 0);
  const streak = progress?.streak || 0;

  const totalCompleted = books ? books.reduce((sum, b) => sum + b.completedChapters.length, 0) : 0;
  const totalChapters = 1189;
  const overallPercent = totalChapters > 0 ? Math.round((totalCompleted / totalChapters) * 100) : 0;

  const currentBook = playbackState ? books?.find(b => b.bookName === playbackState.bookName) : null;
  const currentBookPercent = currentBook ? currentBook.percentComplete : 0;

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

      <Card className="bg-card border-border overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-card flex items-center justify-center overflow-hidden border-2 border-primary/30 shadow-sm">
              {user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt={t('profile.title')} className="w-full h-full object-cover" />
              ) : (
                <User className="w-8 h-8 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-display font-bold text-foreground">
                {user?.firstName} {user?.lastName}
              </h2>
              <p className="text-muted-foreground flex items-center gap-2 mt-0.5 text-sm">
                <Mail className="w-3.5 h-3.5" />
                {user?.email || t('profile.noEmail')}
              </p>
            </div>
          </div>
        </div>
      </Card>

      <Card className="bg-card border-border">
        <CardContent className="py-8 text-center space-y-3">
          {progressLoading ? (
            <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
          ) : (
            <>
              <p className="text-sm text-muted-foreground font-medium" data-testid="text-time-label">
                {t('profile.yourTimeWithGod', 'Your time with God')}
              </p>
              <p className="text-5xl font-display font-bold text-foreground" data-testid="text-total-time">
                {totalTime.hours > 0 ? `${totalTime.hours}h ${totalTime.minutes}m` : `${totalTime.minutes}m`}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('profile.timeSpentListening', 'Time spent listening')}
              </p>
              {streak > 0 && (
                <p className="text-xs text-primary font-medium" data-testid="text-streak">
                  {t('profile.listenedDaysThisWeek', "You've listened {{count}} days this week", { count: streak })}
                </p>
              )}
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => setShareOpen(true)}
                data-testid="button-share-journey"
              >
                <Share2 className="w-3.5 h-3.5 mr-1.5" />
                {t('profile.shareYourJourney', 'Share your journey')}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardContent className="py-6 space-y-4">
          <p className="text-sm font-medium text-foreground" data-testid="text-journey-title">
            {t('profile.journeyThroughScripture', 'Your journey through scripture')}
          </p>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-muted-foreground">
                {t('profile.wholeBibleProgress', 'Whole Bible progress')}
              </span>
              <span className="text-xs font-medium text-primary">{overallPercent}%</span>
            </div>
            <Progress value={overallPercent} className="h-2.5" />
            <p className="text-xs text-muted-foreground mt-2" data-testid="text-bible-progress-detail">
              {totalCompleted} {t('profile.ofChaptersCompleted', 'of 1,189 chapters completed')}
            </p>
          </div>
        </CardContent>
      </Card>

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
                  {currentBook ? ` \u00B7 ${currentBookPercent}% ${t('profile.complete', 'complete')}` : ''}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => navigate('/')}
                data-testid="button-continue-listening"
              >
                <Play className="w-3.5 h-3.5 mr-1.5" />
                {t('profile.continueListening', 'Continue listening')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="bg-card border-border">
        <CardContent className="p-5 flex items-center gap-4">
          <img src={logoImage} alt="The Upper Room" className="w-14 h-14 rounded-xl object-cover shadow-sm" />
          <div>
            <p className="font-display text-primary font-bold text-sm">{t('profile.tagline')}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t('profile.description')}
            </p>
          </div>
        </CardContent>
      </Card>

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
