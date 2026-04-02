import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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
import { Globe, Check, Loader2, Trash2, Book, AlertTriangle, Target, Users, User, Smartphone, Bell, BellOff, Heart, Trophy } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { localYMD } from "@/lib/readingPlan";
import { BIBLE_BOOKS_IN_ORDER } from "@/lib/bibleOrder";

function isNativePlatform(): boolean {
  try {
    return (window as any).Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

interface BibleVersion {
  id: string;
  name: string;
  nameLocal: string;
  abbreviation: string;
  description: string;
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
  dailyGoalChapters: number;
  planType: string;
  personalPlanStartBook: string | null;
  personalPlanStartChapter: number | null;
  personalPlanCurrentBook: string | null;
  personalPlanCurrentChapter: number | null;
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
  const [bibleVersionId, setBibleVersionId] = useState<string>('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [scriptureReminderEnabled, setScriptureReminderEnabled] = useState(true);
  const [scriptureReminderTime, setScriptureReminderTime] = useState('06:33');
  const [socialNotificationsEnabled, setSocialNotificationsEnabled] = useState(true);

  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'success'>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaveState, setPasswordSaveState] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const passwordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);

  // -------------------------------------------------------------------------
  // Reading plan state — fully decoupled from general settings
  // -------------------------------------------------------------------------
  const [planType, setPlanType] = useState<'community' | 'personal'>('community');
  const [dailyGoal, setDailyGoal] = useState(5);
  const [startBook, setStartBook] = useState<string>('Genesis');

  // Mirrors of last-saved plan values, used to detect unsaved changes
  const [savedPlanType, setSavedPlanType] = useState<'community' | 'personal'>('community');
  const [savedDailyGoal, setSavedDailyGoal] = useState(5);
  const [savedStartBook, setSavedStartBook] = useState<string>('Genesis');

  const [planSaveState, setPlanSaveState] = useState<'idle' | 'saving' | 'success'>('idle');
  const planSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [planConfirmOpen, setPlanConfirmOpen] = useState(false);

  // Unsaved plan detection
  const hasPlanChanges =
    planType !== savedPlanType ||
    (planType === 'personal' && dailyGoal !== savedDailyGoal) ||
    (planType === 'personal' && startBook !== savedStartBook);

  // Whether the pending change requires a confirmation modal
  // (plan type switch or start-book change resets reading position)
  const planChangeNeedsConfirmation =
    planType !== savedPlanType ||
    (planType === 'personal' && startBook !== savedStartBook);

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

  const { data: bibleVersions, isLoading: versionsLoading } = useQuery<{ versions: BibleVersion[]; defaultVersionId: string }>({
    queryKey: ['/api/bible/versions', language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/versions?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch Bible versions');
      return res.json();
    }
  });

  // -------------------------------------------------------------------------
  // Hydration — runs once when settings first arrive from the server
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (settings && !settingsLoadedRef.current) {
      settingsLoadedRef.current = true;

      // General settings
      const lang = settings.language || 'en';
      setLanguage(lang);
      savedLanguageRef.current = lang;
      if (settings.bibleVersionId) setBibleVersionId(settings.bibleVersionId);
      setNotificationsEnabled(settings.notificationsEnabled ?? true);
      setScriptureReminderEnabled(settings.scriptureReminderEnabled ?? true);
      setScriptureReminderTime(settings.scriptureReminderTime || '06:33');
      setSocialNotificationsEnabled(settings.socialNotificationsEnabled ?? true);

      // Plan settings — hydrated separately and tracked with their own "saved" mirrors
      const pt = (settings.planType as 'community' | 'personal') || 'community';
      const dg = settings.dailyGoalChapters || 5;
      const sb = settings.personalPlanStartBook || 'Genesis';

      setPlanType(pt);
      setDailyGoal(dg);
      setStartBook(sb);

      setSavedPlanType(pt);
      setSavedDailyGoal(dg);
      setSavedStartBook(sb);
    }
  }, [settings]);

  useEffect(() => {
    if (leaderboardSettings !== undefined) {
      setShowOnLeaderboard(leaderboardSettings.showOnLeaderboard ?? true);
    }
  }, [leaderboardSettings]);

  useEffect(() => {
    if (bibleVersions && bibleVersions.defaultVersionId && !bibleVersionId) {
      setBibleVersionId(bibleVersions.defaultVersionId);
      if (isAuthenticated) {
        updateSettingsMutation.mutate({ bibleVersionId: bibleVersions.defaultVersionId });
      }
    }
  }, [bibleVersions, bibleVersionId]);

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
    setBibleVersionId('');
    await i18n.changeLanguage(lang);
    localStorage.setItem('i18nextLng', lang);
    document.documentElement.lang = lang;
    queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapters'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapter'] });
  };

  const handleBibleVersionChange = (versionId: string) => {
    setBibleVersionId(versionId);
  };

  const handleSave = async () => {
    if (isAuthenticated && settings) {
      const langOrVersionChanged =
        language !== savedLanguageRef.current ||
        bibleVersionId !== (settings.bibleVersionId || '');
      const notifChanged =
        notificationsEnabled !== (settings.notificationsEnabled ?? true) ||
        scriptureReminderEnabled !== (settings.scriptureReminderEnabled ?? true) ||
        scriptureReminderTime !== (settings.scriptureReminderTime || '06:33') ||
        socialNotificationsEnabled !== (settings.socialNotificationsEnabled ?? true);

      if (!langOrVersionChanged && !notifChanged) {
        toast({ title: t('settings.noChangesToSave', 'No changes to save'), description: t('settings.alreadyUpToDate', 'Everything is already up to date') });
        return;
      }
    }

    try {
      // Only general/profile fields — plan fields are intentionally excluded
      await updateSettingsMutation.mutateAsync({
        language,
        bibleVersionId,
        notificationsEnabled,
        scriptureReminderEnabled,
        scriptureReminderTime,
        socialNotificationsEnabled,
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
  // Plan save — separate from general save, with confirmation when needed
  // -------------------------------------------------------------------------
  const executePlanSave = async () => {
    setPlanSaveState('saving');
    try {
      const payload: Partial<UserSettings> = {
        planType,
        dailyGoalChapters: dailyGoal,
      };

      if (planType === 'personal') {
        payload.personalPlanStartBook = startBook;
        // Send the user's local date so the server stamps the correct personalPlanStartDate
        (payload as any).localDate = localYMD();
        // Only reset position if the start book actually changed or plan type changed
        const bookChanged = startBook !== savedStartBook;
        const typeChanged = planType !== savedPlanType;
        if (bookChanged || typeChanged) {
          payload.personalPlanStartChapter = 1;
          payload.personalPlanCurrentBook = startBook;
          payload.personalPlanCurrentChapter = 1;
        }
      }

      await updateSettingsMutation.mutateAsync(payload);

      // Update saved-plan mirrors so unsaved-change indicator resets
      setSavedPlanType(planType);
      setSavedDailyGoal(dailyGoal);
      setSavedStartBook(startBook);

      setPlanSaveState('success');
      if (planSaveTimerRef.current) clearTimeout(planSaveTimerRef.current);
      planSaveTimerRef.current = setTimeout(() => setPlanSaveState('idle'), 2000);

      toast({
        title: t('settings.planUpdated', 'Reading plan updated'),
        description: t('settings.faithByHearing', 'Stay consistent. Faith comes by hearing.'),
      });
    } catch {
      setPlanSaveState('idle');
      toast({
        title: t('settings.somethingWentWrong', 'Something went wrong'),
        description: t('settings.pleaseRetry', 'Please try again'),
        variant: 'destructive',
      });
    }
  };

  const handleSavePlan = () => {
    if (!hasPlanChanges) {
      toast({ title: t('settings.noPlanChangesToSave', 'No plan changes to save'), description: t('settings.planAlreadyUpToDate', 'Your plan is already up to date') });
      return;
    }
    if (planChangeNeedsConfirmation) {
      setPlanConfirmOpen(true);
    } else {
      // Goal-only change — no confirmation needed, save immediately
      executePlanSave();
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

      {/* Bible Version */}
      <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <Book className="w-4 h-4 text-primary" />
            {t('settings.bibleVersion')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground/70 mb-3">{t('settings.bibleVersionDesc')}</p>
          {versionsLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : bibleVersions?.versions && bibleVersions.versions.length > 0 ? (
            <Select value={bibleVersionId} onValueChange={handleBibleVersionChange}>
              <SelectTrigger className="w-full" data-testid="select-bible-version">
                <SelectValue placeholder={t('settings.selectBibleVersion')} />
              </SelectTrigger>
              <SelectContent>
                {bibleVersions.versions.map((version) => (
                  <SelectItem key={version.id} value={version.id} data-testid={`option-bible-${version.abbreviation}`}>
                    {version.nameLocal || version.name} ({version.abbreviation})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm text-muted-foreground">{t('settings.noBibleVersions')}</p>
          )}
        </CardContent>
      </Card>

      {/* General Save Button */}
      {isAuthenticated && (
        <Button
          onClick={handleSave}
          className={`w-full py-5 text-base font-semibold transition-all duration-300 ${
            saveState === 'success' ? 'scale-[1.01]' : ''
          }`}
          disabled={updateSettingsMutation.isPending && planSaveState !== 'saving'}
          style={{
            boxShadow: saveState === 'success'
              ? '0 0 36px hsl(var(--primary) / 0.60), 0 2px 14px hsl(var(--primary) / 0.38)'
              : '0 0 22px hsl(var(--primary) / 0.38), 0 2px 10px hsl(var(--primary) / 0.22)',
          }}
          data-testid="button-save-settings"
        >
          {updateSettingsMutation.isPending && planSaveState !== 'saving' ? (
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

      {/* ------------------------------------------------------------------ */}
      {/* Reading Plan — fully decoupled section with its own Save Plan button */}
      {/* ------------------------------------------------------------------ */}
      {isAuthenticated && (
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              {t('settings.readingPlan')}
              {hasPlanChanges && (
                <Badge
                  className="ml-auto text-xs px-2 py-0.5"
                  style={{ background: 'hsl(var(--primary) / 0.15)', color: 'hsl(var(--primary))', border: '1px solid hsl(var(--primary) / 0.25)' }}
                >
                  {t('settings.unsavedChanges')}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground/70">
              {t('settings.communityPlanDesc')}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {/* Community plan card */}
              <button
                onClick={() => setPlanType('community')}
                className="relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-left"
                style={planType === 'community' ? {
                  borderColor: 'hsl(var(--primary) / 0.65)',
                  background: 'hsl(var(--primary) / 0.10)',
                  boxShadow: '0 0 0 1px hsl(var(--primary) / 0.20), 0 0 16px hsl(var(--primary) / 0.12)',
                } : {
                  borderColor: 'hsl(var(--border))',
                  background: 'hsl(var(--card) / 0.60)',
                  opacity: 0.72,
                }}
                data-testid="button-plan-community"
              >
                <Users className={`w-6 h-6 ${planType === 'community' ? 'text-primary' : 'text-muted-foreground/60'}`} />
                <div className="text-center">
                  <p className={`text-sm font-semibold ${planType === 'community' ? 'text-primary' : 'text-foreground/70'}`}>
                    {t('settings.communityPlan')}
                  </p>
                  <p className="text-xs text-muted-foreground/60 mt-0.5">{t('settings.sharedGlobalReading')}</p>
                </div>
                {planType === 'community' && savedPlanType === 'community' && (
                  <Badge className="absolute top-2 right-2 text-xs px-1.5 py-0 bg-primary text-primary-foreground">Active</Badge>
                )}
              </button>

              {/* Personal plan card */}
              <button
                onClick={() => setPlanType('personal')}
                className="relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-left"
                style={planType === 'personal' ? {
                  borderColor: 'hsl(var(--primary) / 0.65)',
                  background: 'hsl(var(--primary) / 0.10)',
                  boxShadow: '0 0 0 1px hsl(var(--primary) / 0.20), 0 0 16px hsl(var(--primary) / 0.12)',
                } : {
                  borderColor: 'hsl(var(--border))',
                  background: 'hsl(var(--card) / 0.60)',
                  opacity: 0.72,
                }}
                data-testid="button-plan-personal"
              >
                <User className={`w-6 h-6 ${planType === 'personal' ? 'text-primary' : 'text-muted-foreground/60'}`} />
                <div className="text-center">
                  <p className={`text-sm font-semibold ${planType === 'personal' ? 'text-primary' : 'text-foreground/70'}`}>
                    {t('settings.personalPlan')}
                  </p>
                  <p className="text-xs text-muted-foreground/60 mt-0.5">{t('settings.yourOwnPace')}</p>
                </div>
                {planType === 'personal' && savedPlanType === 'personal' && (
                  <Badge className="absolute top-2 right-2 text-xs px-1.5 py-0 bg-primary text-primary-foreground">Active</Badge>
                )}
              </button>
            </div>

            {planType === 'community' && (
              <div className="bg-primary/5 border border-primary/12 rounded-xl p-4 text-xs text-muted-foreground/80 leading-relaxed">
                {t('settings.communityPlanDesc')}
              </div>
            )}

            {/* Personal plan setup — inline when personal is selected */}
            {planType === 'personal' && (
              <div className="space-y-5 pt-2 border-t border-border/30">
                <div>
                  <p className="text-sm font-medium text-foreground mb-1">{t('settings.dailyChapters')}</p>
                  <p className="text-xs text-muted-foreground/70 mb-3">{t('settings.dailyChaptersDesc')}</p>
                  <div className="flex gap-2 flex-wrap">
                    {[1, 3, 5, 10, 15, 20, 25].map((n) => (
                      <button
                        key={n}
                        onClick={() => setDailyGoal(n)}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                          dailyGoal === n
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted/70 text-muted-foreground/70 hover:bg-muted/90'
                        }`}
                        data-testid={`button-goal-${n}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-foreground mb-1">{t('settings.startFrom')}</p>
                  <p className="text-xs text-muted-foreground/70 mb-3">
                    {t('settings.startFromDesc')}
                  </p>
                  <Select value={startBook} onValueChange={(val) => setStartBook(val)}>
                    <SelectTrigger className="w-full" data-testid="select-start-book">
                      <SelectValue placeholder="Choose a book" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {BIBLE_BOOKS_IN_ORDER.map((book) => (
                        <SelectItem key={book.name} value={book.name} data-testid={`option-book-${book.name}`}>
                          {book.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {settings?.personalPlanCurrentBook && (
                  <div className="bg-card/60 border border-border/50 rounded-lg p-3 text-xs text-muted-foreground/70 leading-relaxed">
                    {t('settings.currentProgress')}: {settings.personalPlanCurrentBook} {settings.personalPlanCurrentChapter}
                    {startBook !== savedStartBook && (
                      <span className="text-muted-foreground/50"> ({t('settings.restartFrom', { book: startBook })})</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Save Plan button */}
            <div className="pt-2">
              <AlertDialog open={planConfirmOpen} onOpenChange={setPlanConfirmOpen}>
                <Button
                  onClick={handleSavePlan}
                  disabled={planSaveState === 'saving'}
                  className={`w-full transition-all duration-300 ${planSaveState === 'success' ? 'scale-[1.01]' : ''}`}
                  variant={hasPlanChanges ? 'default' : 'outline'}
                  style={hasPlanChanges ? {
                    boxShadow: '0 0 18px hsl(var(--primary) / 0.30)',
                  } : {}}
                  data-testid="button-save-plan"
                >
                  {planSaveState === 'saving' ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('settings.savingPlan')}</>
                  ) : planSaveState === 'success' ? (
                    <><Check className="w-4 h-4 mr-2" />{t('settings.planSaved')}</>
                  ) : (
                    <><Target className="w-4 h-4 mr-2" />{t('settings.savePlan')}</>
                  )}
                </Button>

                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('settings.changeReadingPlanTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('settings.changeReadingPlanDesc')}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel
                      onClick={() => {
                        setPlanConfirmOpen(false);
                        setPlanType(savedPlanType);
                        setDailyGoal(savedDailyGoal);
                        setStartBook(savedStartBook);
                      }}
                      data-testid="button-cancel-plan-change"
                    >
                      {t('common.cancel')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        setPlanConfirmOpen(false);
                        executePlanSave();
                      }}
                      data-testid="button-confirm-plan-change"
                    >
                      {t('settings.confirmChange')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>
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
                    <p className="text-xs text-muted-foreground/60">{t('settings.reminderTimeDesc', 'UTC time for your daily reminder')}</p>
                  </div>
                  <input
                    type="time"
                    value={scriptureReminderTime}
                    onChange={(e) => setScriptureReminderTime(e.target.value)}
                    data-testid="input-reminder-time"
                    className="bg-background/50 border border-border rounded-md px-2 py-1 text-sm text-foreground"
                  />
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
