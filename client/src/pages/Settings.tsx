import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Globe, Check, Loader2, Trash2, Book, AlertTriangle, Target, Users, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { BIBLE_BOOKS_IN_ORDER } from "@/lib/bibleOrder";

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

  const [language, setLanguage] = useState(i18n.language || localStorage.getItem('i18nextLng') || 'en');
  const [bibleVersionId, setBibleVersionId] = useState<string>('');
  const [dailyGoal, setDailyGoal] = useState(5);
  const [planType, setPlanType] = useState<'community' | 'personal'>('community');
  const [startBook, setStartBook] = useState<string>('Genesis');
  const [startChapter, setStartChapter] = useState<number>(1);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const { data: bibleVersions, isLoading: versionsLoading } = useQuery<{ versions: BibleVersion[]; defaultVersionId: string }>({
    queryKey: ['/api/bible/versions', language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/versions?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch Bible versions');
      return res.json();
    }
  });

  useEffect(() => {
    if (settings) {
      setLanguage(settings.language || i18n.language || 'en');
      if (settings.bibleVersionId) setBibleVersionId(settings.bibleVersionId);
      if (settings.dailyGoalChapters) setDailyGoal(settings.dailyGoalChapters);
      if (settings.planType) setPlanType(settings.planType as 'community' | 'personal');
      if (settings.personalPlanStartBook) setStartBook(settings.personalPlanStartBook);
      if (settings.personalPlanStartChapter) setStartChapter(settings.personalPlanStartChapter);
    }
  }, [settings, i18n.language]);

  useEffect(() => {
    if (bibleVersions && bibleVersions.defaultVersionId && !bibleVersionId) {
      setBibleVersionId(bibleVersions.defaultVersionId);
      if (isAuthenticated) {
        updateSettingsMutation.mutate({ bibleVersionId: bibleVersions.defaultVersionId });
      }
    }
  }, [bibleVersions, bibleVersionId]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<UserSettings>) => {
      if (!isAuthenticated) return;
      return await apiRequest('PATCH', '/api/settings', data);
    },
    onSuccess: () => {
      if (isAuthenticated) queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
    }
  });

  const handleLanguageChange = async (lang: string) => {
    setLanguage(lang);
    setBibleVersionId('');
    await i18n.changeLanguage(lang);
    localStorage.setItem('i18nextLng', lang);
    document.documentElement.lang = lang;
    if (isAuthenticated) {
      try { await updateSettingsMutation.mutateAsync({ language: lang }); } catch {}
      queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
    }
    queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapters'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapter'] });
  };

  const handleBibleVersionChange = async (versionId: string) => {
    setBibleVersionId(versionId);
    queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    if (isAuthenticated) {
      try { await updateSettingsMutation.mutateAsync({ bibleVersionId: versionId }); } catch {}
    }
  };

  const handlePlanTypeChange = async (type: 'community' | 'personal') => {
    setPlanType(type);
    if (isAuthenticated) {
      await updateSettingsMutation.mutateAsync({ planType: type });
      toast({
        title: type === 'community' ? 'Switched to Community Plan' : 'Switched to Personal Plan',
        description: type === 'community'
          ? 'You are now following the shared community reading'
          : 'Set your pace and starting book below',
      });
    }
  };

  const handlePersonalPlanSave = async () => {
    if (!isAuthenticated) return;
    try {
      await updateSettingsMutation.mutateAsync({
        planType: 'personal',
        dailyGoalChapters: dailyGoal,
        personalPlanStartBook: startBook,
        personalPlanStartChapter: startChapter,
        personalPlanCurrentBook: startBook,
        personalPlanCurrentChapter: startChapter,
      });
      toast({
        title: 'Personal plan saved',
        description: `${dailyGoal} chapters/day starting from ${startBook} ${startChapter}`,
      });
    } catch {
      toast({ title: 'Could not save plan', variant: 'destructive' });
    }
  };

  const handleSave = async () => {
    try {
      await updateSettingsMutation.mutateAsync({ language, bibleVersionId });
      toast({ title: t('common.success'), description: t('settings.savedSuccess') });
    } catch {
      toast({ title: t('common.error'), variant: 'destructive' });
    }
  };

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
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
          <Globe className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">{t('settings.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('settings.languageAndBible', 'Language and Bible version')}</p>
        </div>
      </div>

      <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" />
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

      <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <Book className="w-5 h-5 text-primary" />
            {t('settings.bibleVersion')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">{t('settings.bibleVersionDesc')}</p>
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

      {isAuthenticated && (
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Reading Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Choose how you want to read through the Bible. Community follows the shared global reading.
              Personal lets you set your own pace and starting point.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handlePlanTypeChange('community')}
                className={`relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-left ${
                  planType === 'community'
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-card hover:border-primary/40'
                }`}
                data-testid="button-plan-community"
              >
                <Users className={`w-6 h-6 ${planType === 'community' ? 'text-primary' : 'text-muted-foreground'}`} />
                <div className="text-center">
                  <p className={`text-sm font-semibold ${planType === 'community' ? 'text-primary' : 'text-foreground'}`}>
                    Community Plan
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Shared global reading</p>
                </div>
                {planType === 'community' && (
                  <Badge className="absolute top-2 right-2 text-xs px-1.5 py-0 bg-primary text-primary-foreground">Active</Badge>
                )}
              </button>

              <button
                onClick={() => handlePlanTypeChange('personal')}
                className={`relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-left ${
                  planType === 'personal'
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-card hover:border-primary/40'
                }`}
                data-testid="button-plan-personal"
              >
                <User className={`w-6 h-6 ${planType === 'personal' ? 'text-primary' : 'text-muted-foreground'}`} />
                <div className="text-center">
                  <p className={`text-sm font-semibold ${planType === 'personal' ? 'text-primary' : 'text-foreground'}`}>
                    Personal Plan
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Your own pace and path</p>
                </div>
                {planType === 'personal' && (
                  <Badge className="absolute top-2 right-2 text-xs px-1.5 py-0 bg-primary text-primary-foreground">Active</Badge>
                )}
              </button>
            </div>

            {planType === 'community' && (
              <div className="bg-primary/5 border border-primary/15 rounded-xl p-4 text-sm text-muted-foreground">
                You follow the shared reading with the global community. Everyone reads the same chapters each day.
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isAuthenticated && planType === 'personal' && (
        <Card className="bg-card/70 border-primary/25 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Personal Plan Setup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <p className="text-sm font-medium text-foreground mb-2">Daily chapters</p>
              <p className="text-xs text-muted-foreground mb-3">How many chapters do you want to read each day?</p>
              <div className="flex gap-2 flex-wrap">
                {[1, 3, 5, 10, 15, 20, 25].map((n) => (
                  <button
                    key={n}
                    onClick={() => setDailyGoal(n)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                      dailyGoal === n
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                    data-testid={`button-goal-${n}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-foreground mb-2">Start from</p>
              <p className="text-xs text-muted-foreground mb-3">
                Which book and chapter do you want to start from? The app will continue in Bible order from there.
              </p>
              <div className="flex gap-2">
                <Select value={startBook} onValueChange={(val) => { setStartBook(val); setStartChapter(1); }}>
                  <SelectTrigger className="flex-1" data-testid="select-start-book">
                    <SelectValue placeholder="Book" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {BIBLE_BOOKS_IN_ORDER.map((book) => (
                      <SelectItem key={book.name} value={book.name} data-testid={`option-book-${book.name}`}>
                        {book.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={String(startChapter)}
                  onValueChange={(val) => setStartChapter(Number(val))}
                >
                  <SelectTrigger className="w-24" data-testid="select-start-chapter">
                    <SelectValue placeholder="Ch." />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {Array.from(
                      { length: BIBLE_BOOKS_IN_ORDER.find(b => b.name === startBook)?.chapters ?? 1 },
                      (_, i) => i + 1
                    ).map((ch) => (
                      <SelectItem key={ch} value={String(ch)}>
                        {ch}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {settings?.personalPlanCurrentBook && (
              <div className="bg-card/60 border border-border rounded-lg p-3 text-xs text-muted-foreground">
                Current progress: {settings.personalPlanCurrentBook} {settings.personalPlanCurrentChapter}
                <span className="text-muted-foreground/60"> (saving will restart from {startBook} {startChapter})</span>
              </div>
            )}

            <Button
              onClick={handlePersonalPlanSave}
              className="w-full gap-2"
              disabled={updateSettingsMutation.isPending}
              data-testid="button-save-personal-plan"
            >
              {updateSettingsMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              Save personal plan
            </Button>
          </CardContent>
        </Card>
      )}

      {isAuthenticated && (
        <Button
          onClick={handleSave}
          className="w-full"
          disabled={updateSettingsMutation.isPending}
          data-testid="button-save-settings"
        >
          {updateSettingsMutation.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t('settings.saving')}
            </>
          ) : (
            <>
              <Check className="w-4 h-4 mr-2" />
              {t('settings.save')}
            </>
          )}
        </Button>
      )}

      {isAuthenticated && (
        <Card className="bg-card border-destructive/50">
          <CardHeader>
            <CardTitle className="text-lg text-destructive flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              {t('settings.deleteAccount')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('settings.deleteAccountDesc')}</p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  className="w-full"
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
                      <Trash2 className="w-4 h-4 mr-2" />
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
