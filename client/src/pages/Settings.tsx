import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Globe, Check, Loader2, Trash2, Book, AlertTriangle, Smartphone, Bell, BellOff, Heart, Trophy, Send, Clock } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

function isNativePlatform(): boolean {
  try {
    return (window as any).Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

function snapToFiveMinutes(hhmm: string): string {
  const parts = hhmm.split(':');
  const hh = parts[0] ?? '06';
  const rawMm = parseInt(parts[1] ?? '0', 10);
  const snapped = Math.floor(rawMm / 5) * 5;
  return `${hh}:${String(snapped).padStart(2, '0')}`;
}

interface UserSettings {
  id: number;
  userId: string;
  language: string;
  gender: string | null;
  bibleVersionId: string | null;
  notificationsEnabled: boolean;
  scriptureReminderEnabled: boolean;
  scriptureReminderTime: string;
  socialNotificationsEnabled: boolean;
  timezone: string | null;
}

export default function Settings() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();

  const { data: settings, isLoading } = useQuery<UserSettings>({
    queryKey: ['/api/settings'],
    enabled: isAuthenticated,
  });

  // -------------------------------------------------------------------------
  // General / profile settings state
  // -------------------------------------------------------------------------
  const [language, setLanguage] = useState('en');
  const savedLanguageRef = useRef('en');
  const settingsLoadedRef = useRef(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [scriptureReminderEnabled, setScriptureReminderEnabled] = useState(true);
  const [scriptureReminderTime, setScriptureReminderTime] = useState('06:00');
  const [socialNotificationsEnabled, setSocialNotificationsEnabled] = useState(true);

  const [testPushState, setTestPushState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const testPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'success'>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaveState, setPasswordSaveState] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const passwordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);


  // -------------------------------------------------------------------------
  // Queries
  // -------------------------------------------------------------------------
  const { data: leaderboardSettings } = useQuery<{ showOnLeaderboard: boolean; isAnonymous: boolean; displayName: string | null }>({
    queryKey: ['/api/leaderboard/settings'],
    enabled: isAuthenticated,
  });

  const GENERIC_MESSAGES = [
    { title: t('settings.settingsUpdated', 'Settings updated'), description: t('settings.pathAligned', 'Your path is aligned') },
    { title: t('settings.savedSuccessfully', 'Saved successfully'), description: t('settings.journeyIsSet', 'Your journey is set') },
    { title: t('settings.preferencesUpdated', 'Preferences updated'), description: t('settings.stayTheCourse', 'Stay the course') },
  ];

  // -------------------------------------------------------------------------
  // Hydration — runs once when settings first arrive from the server
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (settings && !settingsLoadedRef.current) {
      settingsLoadedRef.current = true;

      const lang = settings.language || 'en';
      setLanguage(lang);
      savedLanguageRef.current = lang;
      setNotificationsEnabled(settings.notificationsEnabled ?? true);
      setScriptureReminderEnabled(settings.scriptureReminderEnabled ?? true);
      setScriptureReminderTime(snapToFiveMinutes(settings.scriptureReminderTime || '06:00'));
      setSocialNotificationsEnabled(settings.socialNotificationsEnabled ?? true);
    }
  }, [settings]);

  useEffect(() => {
    if (leaderboardSettings !== undefined) {
      setShowOnLeaderboard(leaderboardSettings.showOnLeaderboard ?? true);
    }
  }, [leaderboardSettings]);

  // -------------------------------------------------------------------------
  // Mutations
  // -------------------------------------------------------------------------
  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<UserSettings>) => {
      if (!isAuthenticated) return;
      return await apiRequest('PATCH', '/api/settings', data);
    },
    onSuccess: () => {
      if (isAuthenticated) queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
    }
  });

  const leaderboardSettingsMutation = useMutation({
    mutationFn: async (show: boolean) => {
      const res = await apiRequest('POST', '/api/leaderboard/settings', {
        showOnLeaderboard: show,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/leaderboard/settings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/leaderboard'] });
    },
  });

  // -------------------------------------------------------------------------
  // General settings save — never touches plan fields
  // -------------------------------------------------------------------------
  const handleLanguageChange = async (lang: string) => {
    setLanguage(lang);
    await i18n.changeLanguage(lang);
    localStorage.setItem('i18nextLng', lang);
    document.documentElement.lang = lang;
    queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapters'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapter'] });
  };

  const handleSave = async () => {
    if (isAuthenticated && settings) {
      const langOrVersionChanged =
        language !== savedLanguageRef.current;
      const notifChanged =
        notificationsEnabled !== (settings.notificationsEnabled ?? true) ||
        scriptureReminderEnabled !== (settings.scriptureReminderEnabled ?? true) ||
        scriptureReminderTime !== snapToFiveMinutes(settings.scriptureReminderTime || '06:00') ||
        socialNotificationsEnabled !== (settings.socialNotificationsEnabled ?? true);
      // Treat missing timezone as unsaved — ensures legacy users can backfill via Save
      const needsTimezoneBackfill = !settings.timezone;

      if (!langOrVersionChanged && !notifChanged && !needsTimezoneBackfill) {
        toast({ title: t('settings.noChangesToSave', 'No changes to save'), description: t('settings.alreadyUpToDate', 'Everything is already up to date') });
        return;
      }
    }

    try {
      const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      // Only general/profile fields — plan fields are intentionally excluded
      await updateSettingsMutation.mutateAsync({
        language,
        notificationsEnabled,
        scriptureReminderEnabled,
        scriptureReminderTime,
        socialNotificationsEnabled,
        timezone: detectedTimezone,
      });

      savedLanguageRef.current = language;

      queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bible/chapters'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bible/chapter'] });

      setSaveState('success');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => setSaveState('idle'), 2000);

      const msg = GENERIC_MESSAGES[Math.floor(Math.random() * GENERIC_MESSAGES.length)];
      toast({ title: msg.title, description: msg.description });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Please try again',
        variant: 'destructive',
      });
    }
  };


  // -------------------------------------------------------------------------
  // Test push notification
  // -------------------------------------------------------------------------
  const handleSendTestPush = async () => {
    setTestPushState('sending');
    try {
      const res = await apiRequest('POST', '/api/push/test');
      const data = await res.json();
      if (data.ok) {
        setTestPushState('sent');
        toast({ title: 'Notification sent', description: 'Check your device — it should arrive within seconds.' });
      } else {
        const firstFailure = Array.isArray(data.results) && data.results.length > 0
          ? data.results.find((r: { success: boolean; reason?: string }) => !r.success)
          : null;
        const rawReason = firstFailure?.reason ?? data.message ?? 'Could not deliver the notification';
        const detail = rawReason === 'APNs not configured'
          ? 'Apple push credentials are not configured on the server'
          : rawReason;
        setTestPushState('error');
        toast({ title: 'Notification not delivered', description: detail, variant: 'destructive' });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Please try again';
      setTestPushState('error');
      toast({ title: 'Request failed', description: detail, variant: 'destructive' });
    } finally {
      if (testPushTimerRef.current) clearTimeout(testPushTimerRef.current);
      testPushTimerRef.current = setTimeout(() => setTestPushState('idle'), 3000);
    }
  };

  // -------------------------------------------------------------------------
  // Account
  // -------------------------------------------------------------------------
  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      await apiRequest('DELETE', '/api/account');
      toast({ title: t('common.success'), description: t('settings.accountDeleted') });
      window.location.href = '/landing';
    } catch {
      toast({ title: t('common.error'), variant: 'destructive' });
      setIsDeletingAccount(false);
    }
  };

  const handleSetPassword = async () => {
    if (newPassword.length < 8) {
      toast({ title: t('settings.appPassword.errorTooShort'), description: t('settings.appPassword.errorTooShortDesc'), variant: 'destructive' });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: t('settings.appPassword.errorNoMatch'), description: t('settings.appPassword.errorNoMatchDesc'), variant: 'destructive' });
      return;
    }
    setPasswordSaveState('saving');
    try {
      const res = await apiRequest('POST', '/api/auth/email/set-password', { password: newPassword });
      if (!res.ok) throw new Error('Failed');
      setPasswordSaveState('success');
      setNewPassword('');
      setConfirmPassword('');
      if (passwordTimerRef.current) clearTimeout(passwordTimerRef.current);
      passwordTimerRef.current = setTimeout(() => setPasswordSaveState('idle'), 3000);
    } catch {
      setPasswordSaveState('error');
      toast({ title: t('settings.passwordSaveFailed', 'Could not save password'), description: t('settings.pleaseRetry', 'Please try again'), variant: 'destructive' });
      if (passwordTimerRef.current) clearTimeout(passwordTimerRef.current);
      passwordTimerRef.current = setTimeout(() => setPasswordSaveState('idle'), 2000);
    }
  };

  if (isAuthenticated && isLoading) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Page header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
          <Globe className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">{t('settings.title')}</h1>
          <p className="text-sm text-muted-foreground/70">{t('settings.languageAndBible')}</p>
        </div>
      </div>

      {/* Language */}
      <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" />
            {t('settings.language')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={language} onValueChange={handleLanguageChange}>
            <SelectTrigger className="w-full" data-testid="select-language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en" data-testid="option-language-en">{t('settings.languageEnglish')}</SelectItem>
              <SelectItem value="es" data-testid="option-language-es">{t('settings.languageSpanish')}</SelectItem>
              <SelectItem value="it" data-testid="option-language-it">{t('settings.languageItalian')}</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* General Save Button */}
      {isAuthenticated && (
        <Button
          onClick={handleSave}
          className={`w-full py-5 text-base font-semibold transition-all duration-300 ${
            saveState === 'success' ? 'scale-[1.01]' : ''
          }`}
          disabled={updateSettingsMutation.isPending}
          style={{
            boxShadow: saveState === 'success'
              ? '0 0 36px hsl(var(--primary) / 0.60), 0 2px 14px hsl(var(--primary) / 0.38)'
              : '0 0 22px hsl(var(--primary) / 0.38), 0 2px 10px hsl(var(--primary) / 0.22)',
          }}
          data-testid="button-save-settings"
        >
          {updateSettingsMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t('settings.saving')}
            </>
          ) : saveState === 'success' ? (
            <>
              <Check className="w-4 h-4 mr-2" />
              Saved
            </>
          ) : (
            <>
              <Check className="w-4 h-4 mr-2" />
              {t('settings.save')}
            </>
          )}
        </Button>
      )}


      {/* Leaderboard Privacy */}
      {isAuthenticated && (
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              {t('settings.communityPrivacy')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Trophy className="w-4 h-4 text-primary/70" />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {t('settings.showOnLeaderboard')}
                  </p>
                  {!showOnLeaderboard && (
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      {t('settings.showOnLeaderboardOff')}
                    </p>
                  )}
                </div>
              </div>
              <Switch
                checked={showOnLeaderboard}
                onCheckedChange={(val) => {
                  setShowOnLeaderboard(val);
                  leaderboardSettingsMutation.mutate(val);
                }}
                data-testid="toggle-show-on-leaderboard"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notifications */}
      {isAuthenticated && (
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Bell className="w-4 h-4 text-primary" />
              {t('settings.notifications')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Timezone nudge — shown when reminders are on but no timezone is stored */}
            {settings && !settings.timezone && notificationsEnabled && scriptureReminderEnabled && (
              <div
                className="flex items-start gap-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2.5"
                data-testid="banner-timezone-nudge"
              >
                <Clock className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {t('settings.timezoneNudge', 'Timezone not saved yet')}
                  </p>
                  <p className="text-xs text-amber-600/80 dark:text-amber-400/80 mt-0.5">
                    {t('settings.timezoneNudgeDesc', 'Your reminders may not arrive at the right time. Tap Save Settings below to fix this.')}
                  </p>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {notificationsEnabled ? <Bell className="w-4 h-4 text-primary/70" /> : <BellOff className="w-4 h-4 text-muted-foreground/50" />}
                <div>
                  <p className="text-sm font-medium text-foreground">{t('settings.notificationsEnabled')}</p>
                  <p className="text-xs text-muted-foreground/60">{t('settings.notificationsEnabledDesc')}</p>
                </div>
              </div>
              <Switch
                checked={notificationsEnabled}
                onCheckedChange={setNotificationsEnabled}
                data-testid="toggle-notifications"
              />
            </div>

            <div className={`space-y-3 pl-7 border-l border-border/20 ml-2 transition-opacity ${notificationsEnabled ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Book className="w-3.5 h-3.5 text-primary/60" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{t('settings.dailyReminder')}</p>
                    <p className="text-xs text-muted-foreground/60">{t('settings.dailyReminderDesc')}</p>
                  </div>
                </div>
                <Switch
                  checked={scriptureReminderEnabled}
                  onCheckedChange={setScriptureReminderEnabled}
                  data-testid="toggle-scripture-reminder"
                />
              </div>

              {scriptureReminderEnabled && (
                <div className="flex items-center justify-between gap-4 pl-7">
                  <div>
                    <p className="text-xs font-medium text-foreground">{t('settings.reminderTime', 'Reminder Time')}</p>
                    <p className="text-xs text-muted-foreground/60">{t('settings.reminderTimeDesc', 'Your local time')}</p>
                  </div>
                  <div className="flex items-center gap-1" data-testid="input-reminder-time">
                    <Select
                      value={scriptureReminderTime.split(':')[0]}
                      onValueChange={(h) => setScriptureReminderTime(`${h}:${scriptureReminderTime.split(':')[1]}`)}
                    >
                      <SelectTrigger className="w-16 h-8 text-sm bg-background/50" data-testid="select-reminder-hour">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => (
                          <SelectItem key={h} value={h}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-sm text-muted-foreground">:</span>
                    <Select
                      value={scriptureReminderTime.split(':')[1]}
                      onValueChange={(m) => setScriptureReminderTime(`${scriptureReminderTime.split(':')[0]}:${m}`)}
                    >
                      <SelectTrigger className="w-16 h-8 text-sm bg-background/50" data-testid="select-reminder-minute">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((m) => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Heart className="w-3.5 h-3.5 text-primary/60" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{t('settings.socialNotifications')}</p>
                    <p className="text-xs text-muted-foreground/60">{t('settings.socialNotificationsDesc')}</p>
                  </div>
                </div>
                <Switch
                  checked={socialNotificationsEnabled}
                  onCheckedChange={setSocialNotificationsEnabled}
                  data-testid="toggle-social-notifications"
                />
              </div>

            </div>

            <div className="pt-2 border-t border-border/20">
              <Button
                variant="outline"
                size="sm"
                className="w-full text-sm font-medium"
                onClick={handleSendTestPush}
                disabled={testPushState === 'sending'}
                data-testid="button-send-test-notification"
              >
                {testPushState === 'sending' ? (
                  <><Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />Sending…</>
                ) : testPushState === 'sent' ? (
                  <><Check className="w-3.5 h-3.5 mr-2" />Notification sent — check your device</>
                ) : testPushState === 'error' ? (
                  <><Bell className="w-3.5 h-3.5 mr-2" />Try again</>
                ) : (
                  <><Send className="w-3.5 h-3.5 mr-2" />Send test notification</>
                )}
              </Button>
            </div>

          </CardContent>
        </Card>
      )}

      {/* Mobile App Password */}
      {isAuthenticated && !isNativePlatform() && (
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary" />
              {t('settings.mobileAppPassword')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground/70 leading-relaxed">
              {t('settings.mobileAppPasswordDesc')}
            </p>
            <div className="space-y-3">
              <Input
                type="password"
                placeholder={t('settings.appPassword.newPassword')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                data-testid="input-new-password"
                className="bg-background/50"
              />
              <Input
                type="password"
                placeholder={t('settings.appPassword.confirmPassword')}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                data-testid="input-confirm-password"
                className="bg-background/50"
              />
              <Button
                onClick={handleSetPassword}
                disabled={passwordSaveState === 'saving' || !newPassword || !confirmPassword}
                className="w-full"
                data-testid="button-set-password"
              >
                {passwordSaveState === 'saving' ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('settings.appPassword.saving')}</>
                ) : passwordSaveState === 'success' ? (
                  <><Check className="w-4 h-4 mr-2" />{t('settings.appPassword.saved')}</>
                ) : (
                  t('settings.appPassword.setPassword')
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Account */}
      {isAuthenticated && (
        <Card
          className="backdrop-blur-sm"
          style={{
            background: 'hsl(var(--card) / 0.65)',
            borderColor: 'hsl(var(--destructive) / 0.22)',
          }}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2"
              style={{ color: 'hsl(var(--destructive) / 0.60)' }}
            >
              <AlertTriangle className="w-4 h-4" style={{ color: 'hsl(var(--destructive) / 0.55)' }} />
              {t('settings.deleteAccount')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground/60 leading-relaxed">{t('settings.deleteAccountDesc')}</p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full border-destructive/30 text-destructive/65 hover:bg-destructive/10 hover:text-destructive/85 hover:border-destructive/50 transition-colors"
                  disabled={isDeletingAccount}
                  data-testid="button-delete-account"
                >
                  {isDeletingAccount ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {t('settings.deletingAccount')}
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4 mr-2 opacity-70" />
                      {t('settings.deleteAccountButton')}
                    </>
                  )}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('settings.deleteAccountConfirm')}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t('settings.deleteAccountWarning')}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel data-testid="button-cancel-delete">{t('common.cancel')}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteAccount}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    data-testid="button-confirm-delete"
                  >
                    {t('settings.deleteAccountButton')}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
