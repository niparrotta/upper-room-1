import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { useCurrentUser, useUpdateUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { User, Mail, Crown, LogOut, Phone, Clock, BookOpen, Sparkles, Loader2, Check, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { Link } from "wouter";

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
  const { user, logout } = useAuth();
  const { data: userData, isLoading: userLoading } = useCurrentUser();
  const { data: progress, isLoading: progressLoading } = useProgress();
  const updateUser = useUpdateUser();
  const { toast } = useToast();
  
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  const handleSavePhone = async () => {
    try {
      await updateUser.mutateAsync({ phoneNumber });
      toast({ title: t('profile.phoneUpdated') });
      setIsEditing(false);
    } catch (err) {
      toast({ title: t('profile.phoneUpdateFailed'), variant: "destructive" });
    }
  };

  const weeklyGoalMinutes = 60;
  const weeklyMeditationMinutes = (progress?.weeklyMeditationTime || 0) / 60;
  const weeklyScriptureMinutes = (progress?.weeklyScriptureTime || 0) / 60;
  const weeklyTotalMinutes = weeklyMeditationMinutes + weeklyScriptureMinutes;
  const weeklyProgress = Math.min((weeklyTotalMinutes / weeklyGoalMinutes) * 100, 100);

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
            {userData?.phoneNumber && (
              <p className="text-muted-foreground flex items-center gap-2 mt-1">
                <Phone className="w-4 h-4" />
                {userData.phoneNumber}
              </p>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-sidebar-accent/50 rounded-xl">
            <Crown className="w-6 h-6 text-primary" />
            <div>
              <p className="font-medium text-foreground">{t('profile.freePlan')}</p>
              <p className="text-sm text-muted-foreground">{t('profile.upgrade')}</p>
            </div>
          </div>

          {!userData?.phoneNumber && !isEditing && (
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => setIsEditing(true)}
              data-testid="button-add-phone"
            >
              <Phone className="w-4 h-4 mr-2" />
              {t('profile.addPhone')}
            </Button>
          )}

          {isEditing && (
            <div className="space-y-3 p-4 bg-sidebar-accent/30 rounded-xl">
              <Label htmlFor="phone">{t('profile.phoneNumber')}</Label>
              <div className="flex gap-2">
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  data-testid="input-phone-number"
                />
                <Button 
                  onClick={handleSavePhone} 
                  disabled={updateUser.isPending}
                  data-testid="button-save-phone"
                >
                  {updateUser.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Time with God - Scripture Section */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            {t('profile.timeWithGod')}
          </CardTitle>
          <p className="text-sm text-muted-foreground">{t('profile.timeWithGodDesc')}</p>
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
                  <span className="text-muted-foreground">{t('profile.weeklyScriptureGoal')}</span>
                  <span className="text-foreground font-medium">{formatTime(progress?.weeklyScriptureTime || 0)} / 30m</span>
                </div>
                <Progress value={Math.min(((progress?.weeklyScriptureTime || 0) / 1800) * 100, 100)} className="h-3" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
                  <Clock className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">{formatTime(progress?.totalScriptureTime || 0)}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.totalTime')}</p>
                </div>
                <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
                  <BookOpen className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">{formatTime(progress?.todayScriptureTime || 0)}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.today')}</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Meditations - Amplification Tools Section */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            {t('profile.meditationTools')}
          </CardTitle>
          <p className="text-sm text-muted-foreground">{t('profile.meditationToolsDesc')}</p>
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
                  <span className="text-muted-foreground">{t('profile.weeklyMeditationGoal')}</span>
                  <span className="text-foreground font-medium">{formatTime(progress?.weeklyMeditationTime || 0)} / 30m</span>
                </div>
                <Progress value={Math.min(((progress?.weeklyMeditationTime || 0) / 1800) * 100, 100)} className="h-3" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
                  <Clock className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">{formatTime(progress?.totalMeditationTime || 0)}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.totalTime')}</p>
                </div>
                <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
                  <Sparkles className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">{formatTime(progress?.todayMeditationTime || 0)}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.today')}</p>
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
