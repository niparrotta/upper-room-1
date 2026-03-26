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
  milestoneNotificationsEnabled: boolean;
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
  const [socialNotificationsEnabled, setSocialNotificationsEnabled] = useState(true);
  const [milestoneNotificationsEnabled, setMilestoneNotificationsEnabled] = useState(true);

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
    { title: 'Settings updated', description: 'Your path is aligned' },
    { title: 'Saved successfully', description: 'Your journey is set' },
    { title: 'Preferences updated', description: 'Stay the course' },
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
      setSocialNotificationsEnabled(settings.socialNotificationsEnabled ?? true);
      setMilestoneNotificationsEnabled(settings.milestoneNotificationsEnabled ?? true);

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
        socialNotificationsEnabled !== (settings.socialNotificationsEnabled ?? true) ||
        milestoneNotificationsEnabled !== (settings.milestoneNotificationsEnabled ?? true);

      if (!langOrVersionChanged && !notifChanged) {
        toast({ title: 'No changes to save', description: 'Everything is already up to date' });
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
        socialNotificationsEnabled,
        milestoneNotificationsEnabled,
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
        title: 'Reading plan updated',
        description: 'Stay consistent. Faith comes by hearing.',
      });
    } catch {
      setPlanSaveState('idle');
      toast({
        title: 'Something went wrong',
        description: 'Please try again',
        variant: 'destructive',
      });
    }
  };

  const handleSavePlan = () => {
    if (!hasPlanChanges) {
      toast({ title: 'No plan changes to save', description: 'Your plan is already up to date' });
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
      toast({ title: 'Password too short', description: 'Password must be at least 8 characters', variant: 'destructive' });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: 'Passwords do not match', description: 'Please enter the same password in both fields', variant: 'destructive' });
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
      toast({ title: 'Could not save password', description: 'Please try again', variant: 'destructive' });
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
          <p className="text-sm text-muted-foreground/70">{t('settings.languageAndBible', 'Language and Bible version')}</p>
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
              Reading Plan
              {hasPlanChanges && (
                <Badge
                  className="ml-auto text-xs px-2 py-0.5"
                  style={{ background: 'hsl(var(--primary) / 0.15)', color: 'hsl(var(--primary))', border: '1px solid hsl(var(--primary) / 0.25)' }}
                >
                  Unsaved changes
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground/70">
              Choose how you want to read through the Bible. Community follows the shared global reading.
              Personal lets you set your own pace and starting point.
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
                    Community Plan
                  </p>
                  <p className="text-xs text-muted-foreground/60 mt-0.5">Shared global reading</p>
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
                    Personal Plan
                  </p>
                  <p className="text-xs text-muted-foreground/60 mt-0.5">Your own pace and path</p>
                </div>
                {planType === 'personal' && savedPlanType === 'personal' && (
                  <Badge className="absolute top-2 right-2 text-xs px-1.5 py-0 bg-primary text-primary-foreground">Active</Badge>
                )}
              </button>
            </div>

            {planType === 'community' && (
              <div className="bg-primary/5 border border-primary/12 rounded-xl p-4 text-xs text-muted-foreground/80 leading-relaxed">
                You follow the shared reading with the global community. Everyone reads the same chapters each day.
              </div>
            )}

            {/* Personal plan setup — inline when personal is selected */}
            {planType === 'personal' && (
              <div className="space-y-5 pt-2 border-t border-border/30">
                <div>
                  <p className="text-sm font-medium text-foreground mb-1">Daily chapters</p>
                  <p className="text-xs text-muted-foreground/70 mb-3">How many chapters do you want to read each day?</p>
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
                  <p className="text-sm font-medium text-foreground mb-1">Start from</p>
                  <p className="text-xs text-muted-foreground/70 mb-3">
                    Choose a book to begin with. Your plan will always start at Chapter 1 and continue through Scripture in order.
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
                    Current progress: {settings.personalPlanCurrentBook} {settings.personalPlanCurrentChapter}
                    {startBook !== savedStartBook && (
                      <span className="text-muted-foreground/50"> (saving will restart from {startBook} 1)</span>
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
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving plan...</>
                  ) : planSaveState === 'success' ? (
                    <><Check className="w-4 h-4 mr-2" />Plan saved</>
                  ) : (
                    <><Target className="w-4 h-4 mr-2" />Save Plan</>
                  )}
                </Button>

                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Change reading plan?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Changing your reading plan may affect your current progress, today's reading, and where your plan resumes.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel
                      onClick={() => {
                        setPlanConfirmOpen(false);
                        // Revert pending UI selections back to saved values
                        setPlanType(savedPlanType);
                        setDailyGoal(savedDailyGoal);
                        setStartBook(savedStartBook);
                      }}
                      data-testid="button-cancel-plan-change"
                    >
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        setPlanConfirmOpen(false);
                        executePlanSave();
                      }}
                      data-testid="button-confirm-plan-change"
                    >
                      Confirm Change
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
              {t('settings.communityPrivacy', 'Community Privacy')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Trophy className="w-4 h-4 text-primary/70" />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {t('settings.showOnLeaderboard', 'Show my profile on leaderboards')}
                  </p>
                  {!showOnLeaderboard && (
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      {t('settings.showOnLeaderboardOff', 'Your progress will still be saved privately.')}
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
              {t('settings.notifications', 'Notifications')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {notificationsEnabled ? <Bell className="w-4 h-4 text-primary/70" /> : <BellOff className="w-4 h-4 text-muted-foreground/50" />}
                <div>
                  <p className="text-sm font-medium text-foreground">{t('settings.notificationsEnabled', 'Push Notifications')}</p>
                  <p className="text-xs text-muted-foreground/60">{t('settings.notificationsEnabledDesc', 'Receive reminders and updates on this device')}</p>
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
                    <p className="text-sm font-medium text-foreground">{t('settings.dailyReminder', 'Daily Reminder')}</p>
                    <p className="text-xs text-muted-foreground/60">{t('settings.dailyReminderDesc', "Today's reading is ready")}</p>
                  </div>
                </div>
                <Switch
                  checked={scriptureReminderEnabled}
                  onCheckedChange={setScriptureReminderEnabled}
                  data-testid="toggle-scripture-reminder"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Heart className="w-3.5 h-3.5 text-primary/60" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{t('settings.socialNotifications', 'Friend Activity')}</p>
                    <p className="text-xs text-muted-foreground/60">{t('settings.socialNotificationsDesc', 'Encouragements and friend requests')}</p>
                  </div>
                </div>
                <Switch
                  checked={socialNotificationsEnabled}
                  onCheckedChange={setSocialNotificationsEnabled}
                  data-testid="toggle-social-notifications"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Trophy className="w-3.5 h-3.5 text-primary/60" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{t('settings.milestoneNotifications', 'Milestones')}</p>
                    <p className="text-xs text-muted-foreground/60">{t('settings.milestoneNotificationsDesc', 'New badges and level-ups')}</p>
                  </div>
                </div>
                <Switch
                  checked={milestoneNotificationsEnabled}
                  onCheckedChange={setMilestoneNotificationsEnabled}
                  data-testid="toggle-milestone-notifications"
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
              Mobile App Password
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground/70 leading-relaxed">
              Set a password here to sign in to the iOS app with your email and password.
              This does not affect your browser sign-in.
            </p>
            <div className="space-y-3">
              <Input
                type="password"
                placeholder="New password (min 8 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                data-testid="input-new-password"
                className="bg-background/50"
              />
              <Input
                type="password"
                placeholder="Confirm password"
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
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</>
                ) : passwordSaveState === 'success' ? (
                  <><Check className="w-4 h-4 mr-2" />Password saved</>
                ) : (
                  'Set App Password'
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
