import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { User, Mail, LogOut, Clock, BookOpen, Settings, Shield, Info, Loader2, Share2 } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { BookProgressSection } from "@/components/BookProgress";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { Link } from "wouter";

type ViewPeriod = 'day' | 'week' | 'month' | 'year';

function formatTime(seconds: number, t: (key: string) => string): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}${t('time.hours')} ${minutes}${t('time.minutes')}`;
  }
  return `${minutes}${t('time.minutes')}`;
}

export default function Profile() {
  const { t } = useTranslation();
  const { user, logout, isAuthenticated } = useAuth();
  const { data: userData, isLoading: userLoading } = useCurrentUser();
  const { data: progress, isLoading: progressLoading } = useProgress();
  const [viewPeriod, setViewPeriod] = useState<ViewPeriod>('day');
  const [shareOpen, setShareOpen] = useState(false);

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

  const todayChapters = progress?.todayBooksCount || 0;
  const weeklyChapters = progress?.weeklyBooksCount || 0;
  const monthlyChapters = progress?.monthlyBooksCount || 0;
  const yearlyChapters = progress?.yearlyBooksCount || 0;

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

      {/* User card */}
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

      {/* My Time with FATHER */}
      <Card className="bg-card border-border">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-primary" />
              </div>
              {t('profile.timeWithFather', 'My Time with FATHER')}
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {t('profile.timeWithFatherDesc', 'Your journey of time spent with HIM')}
            </p>
            {progress && (
              <div className="flex items-center gap-2 mt-2">
                <p className="text-xs text-primary font-semibold" data-testid="text-total-time">
                  {t('profile2.total')} {formatTime(progress.totalScriptureTime || 0, t)}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => setShareOpen(true)}
                  data-testid="button-profile-share"
                >
                  <Share2 className="w-3 h-3 mr-1" />
                  {t('share.title', 'Share')}
                </Button>
              </div>
            )}
          </div>
          <div className="flex gap-1 flex-wrap">
            {(['day', 'week', 'month', 'year'] as ViewPeriod[]).map((period) => (
              <Button
                key={period}
                variant={viewPeriod === period ? "default" : "outline"}
                size="sm"
                onClick={() => setViewPeriod(period)}
                className="text-xs px-2 py-1"
                data-testid={`button-view-${period}`}
              >
                {t(`profile.${period}`)}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {progressLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {viewPeriod === 'day' ? t('profile2.todaysChapters') : 
                     viewPeriod === 'week' ? t('profile2.thisWeeksChapters') :
                     viewPeriod === 'month' ? t('profile2.thisMonthsChapters') : t('profile2.thisYearsChapters')}
                  </span>
                  <span className="text-foreground font-medium">
                    {viewPeriod === 'day' ? `${todayChapters} / 5 ${t('profile2.completed')}` :
                     viewPeriod === 'week' ? `${weeklyChapters} / 35 ${t('profile2.completed')}` :
                     viewPeriod === 'month' ? `${monthlyChapters} ${t('profile2.chapters')}` :
                     `${yearlyChapters} ${t('profile2.chapters')}`}
                  </span>
                </div>
                <Progress 
                  value={Math.min((
                    viewPeriod === 'day' ? (todayChapters / 5) * 100 :
                    viewPeriod === 'week' ? (weeklyChapters / 35) * 100 :
                    viewPeriod === 'month' ? Math.min((monthlyChapters / 150) * 100, 100) :
                    Math.min((yearlyChapters / 1800) * 100, 100)
                  ), 100)} 
                  className="h-3" 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-primary/5 border border-primary/10 rounded-xl text-center">
                  <BookOpen className="w-7 h-7 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">
                    {viewPeriod === 'day' ? `${todayChapters}/5` :
                     viewPeriod === 'week' ? `${weeklyChapters}/35` :
                     viewPeriod === 'month' ? monthlyChapters :
                     yearlyChapters}
                  </p>
                  <p className="text-xs text-muted-foreground">{t('profile.books')}</p>
                </div>
                <div className="p-4 bg-primary/5 border border-primary/10 rounded-xl text-center">
                  <Clock className="w-7 h-7 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">
                    {formatTime(
                      viewPeriod === 'day' ? (progress?.todayScriptureTime || 0) :
                      viewPeriod === 'week' ? (progress?.weeklyScriptureTime || 0) :
                      viewPeriod === 'month' ? (progress?.monthlyScriptureTime || 0) :
                      (progress?.yearlyScriptureTime || 0),
                      t
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{t('profile.minutes')}</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <BookProgressSection />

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
