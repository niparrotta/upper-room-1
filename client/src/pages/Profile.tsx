import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { User, Mail, LogOut, Clock, BookOpen, Settings, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { Link } from "wouter";

type ViewPeriod = 'day' | 'week' | 'month' | 'year';

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export default function Profile() {
  const { t } = useTranslation();
  const { user, logout, isAuthenticated } = useAuth();
  const { data: userData, isLoading: userLoading } = useCurrentUser();
  const { data: progress, isLoading: progressLoading } = useProgress();
  const [viewPeriod, setViewPeriod] = useState<ViewPeriod>('day');

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto flex flex-col items-center justify-center py-20 space-y-6">
        <div className="w-20 h-20 rounded-full bg-sidebar-accent flex items-center justify-center">
          <User className="w-10 h-10 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-display font-bold text-primary">{t('profile.title')}</h1>
        <p className="text-muted-foreground text-center">{t('profile.signInPrompt', 'Sign in to view your profile and track your progress.')}</p>
        <a href="/api/login">
          <Button data-testid="button-signin-profile">{t('nav.signIn', 'Sign In')}</Button>
        </a>
      </div>
    );
  }

  // Chapters completed (5 per day goal)
  const todayChapters = progress?.todayBooksCount || 0;
  const weeklyChapters = progress?.weeklyBooksCount || 0;
  const monthlyChapters = progress?.monthlyBooksCount || 0;
  const yearlyChapters = progress?.yearlyBooksCount || 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-display font-bold text-primary">{t('profile.title')}</h1>
        {userData?.isAdmin && (
          <Link href="/admin">
            <Button variant="outline" size="sm" data-testid="link-admin-panel">
              <Settings className="w-4 h-4 mr-2" />
              {t('profile.adminPanel')}
            </Button>
          </Link>
        )}
      </div>

      <Card className="bg-card border-border">
        <CardHeader className="flex flex-row items-center gap-4 pb-4">
          <div className="w-20 h-20 rounded-full bg-sidebar-accent flex items-center justify-center overflow-hidden border-2 border-primary/30">
            {user?.profileImageUrl ? (
              <img src={user.profileImageUrl} alt={t('profile.title')} className="w-full h-full object-cover" />
            ) : (
              <User className="w-10 h-10 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1">
            <CardTitle className="text-2xl text-foreground">
              {user?.firstName} {user?.lastName}
            </CardTitle>
            <p className="text-muted-foreground flex items-center gap-2 mt-1">
              <Mail className="w-4 h-4" />
              {user?.email || t('profile.noEmail')}
            </p>
          </div>
        </CardHeader>
      </Card>

      {/* My Time with Father */}
      <Card className="bg-card border-border">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary" />
              {t('profile.timeWithFather', 'My Time with Father')}
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {t('profile.timeWithFatherDesc', 'Your journey of time spent in Scripture')}
            </p>
            {progress && (
              <p className="text-xs text-primary font-medium mt-2" data-testid="text-total-time">
                Total: {formatTime((progress.totalScriptureTime || 0) + (progress.totalMeditationTime || 0))}
              </p>
            )}
          </div>
          <div className="flex gap-1 flex-wrap">
            {(['day', 'week', 'month', 'year'] as ViewPeriod[]).map((period) => (
              <Button
                key={period}
                variant={viewPeriod === period ? "default" : "outline"}
                size="sm"
                onClick={() => setViewPeriod(period)}
                className="text-xs px-2 py-1 h-7"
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
              {/* Today's chapters progress bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {viewPeriod === 'day' ? "Today's Chapters" : 
                     viewPeriod === 'week' ? "This Week's Chapters" :
                     viewPeriod === 'month' ? "This Month's Chapters" : "This Year's Chapters"}
                  </span>
                  <span className="text-foreground font-medium">
                    {viewPeriod === 'day' ? `${todayChapters} / 5 completed` :
                     viewPeriod === 'week' ? `${weeklyChapters} / 35 completed` :
                     viewPeriod === 'month' ? `${monthlyChapters} chapters` :
                     `${yearlyChapters} chapters`}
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
                <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
                  <BookOpen className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">
                    {viewPeriod === 'day' ? `${todayChapters}/5` :
                     viewPeriod === 'week' ? `${weeklyChapters}/35` :
                     viewPeriod === 'month' ? monthlyChapters :
                     yearlyChapters}
                  </p>
                  <p className="text-sm text-muted-foreground">{t('profile.books')}</p>
                </div>
                <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
                  <Clock className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">
                    {formatTime(
                      viewPeriod === 'day' ? (progress?.todayScriptureTime || 0) :
                      viewPeriod === 'week' ? (progress?.weeklyScriptureTime || 0) :
                      viewPeriod === 'month' ? (progress?.monthlyScriptureTime || 0) :
                      (progress?.yearlyScriptureTime || 0)
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">{t('profile.minutes')}</p>
                </div>
              </div>

              {/* Amplification Tools (Meditation) */}
              <div className="pt-4 border-t border-border">
                <p className="text-sm font-medium text-muted-foreground mb-3">{t('profile.meditationTools')}</p>
                <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
                  <p className="text-2xl font-bold text-foreground">
                    {formatTime(
                      viewPeriod === 'day' ? (progress?.todayMeditationTime || 0) :
                      viewPeriod === 'week' ? (progress?.weeklyMeditationTime || 0) :
                      viewPeriod === 'month' ? (progress?.monthlyMeditationTime || 0) :
                      (progress?.yearlyMeditationTime || 0)
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">{t('profile.meditationToolsDesc')}</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg text-foreground">{t('profile.about')}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <img src={logoImage} alt="The Upper Room" className="w-16 h-16 rounded-lg object-cover" />
          <div>
            <p className="font-display text-primary font-bold">{t('profile.tagline')}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {t('profile.description')}
            </p>
          </div>
        </CardContent>
      </Card>

      <Button 
        variant="outline" 
        className="w-full border-destructive/30 text-destructive hover:bg-destructive/10"
        onClick={() => logout()}
        data-testid="button-profile-logout"
      >
        <LogOut className="w-4 h-4 mr-2" />
        {t('nav.signOut')}
      </Button>
    </div>
  );
}
