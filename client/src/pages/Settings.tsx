import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Globe, Check, Loader2, Trash2, Book, AlertTriangle, Target } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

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
      if (settings.bibleVersionId) {
        setBibleVersionId(settings.bibleVersionId);
      }
      if (settings.dailyGoalChapters) {
        setDailyGoal(settings.dailyGoalChapters);
      }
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
      if (isAuthenticated) {
        queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
      }
    }
  });

  const handleLanguageChange = async (lang: string) => {
    setLanguage(lang);
    setBibleVersionId('');
    await i18n.changeLanguage(lang);
    localStorage.setItem('i18nextLng', lang);
    document.documentElement.lang = lang;
    
    if (isAuthenticated) {
      try {
        await updateSettingsMutation.mutateAsync({ language: lang });
      } catch (error) {
        console.error('Failed to save language preference:', error);
      }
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
      try {
        await updateSettingsMutation.mutateAsync({ bibleVersionId: versionId });
      } catch (error) {
        console.error('Failed to save Bible version preference:', error);
      }
    }
  };

  const handleSave = async () => {
    try {
      await updateSettingsMutation.mutateAsync({
        language,
        bibleVersionId,
      });
      toast({ title: t('common.success'), description: t('settings.savedSuccess') });
    } catch (error) {
      toast({ title: t('common.error'), variant: "destructive" });
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      await apiRequest('DELETE', '/api/account');
      toast({ title: t('common.success'), description: t('settings.accountDeleted') });
      window.location.href = '/landing';
    } catch (error) {
      toast({ title: t('common.error'), variant: "destructive" });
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

      <Card className="bg-card border-border">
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

      <Card className="bg-card border-border">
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
                  <SelectItem 
                    key={version.id} 
                    value={version.id}
                    data-testid={`option-bible-${version.abbreviation}`}
                  >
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
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Daily Reading Pace
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">How many chapters would you like to read each day? Selecting 5 follows the shared community reading plan.</p>
            <div className="flex gap-2 flex-wrap">
              {[1, 3, 5, 10, 15, 20, 25].map((n) => (
                <button
                  key={n}
                  onClick={async () => {
                    setDailyGoal(n);
                    if (isAuthenticated) {
                      await updateSettingsMutation.mutateAsync({ dailyGoalChapters: n } as Partial<UserSettings>);
                      toast({ title: 'Daily pace updated', description: n === 5 ? 'Following the community reading plan' : `${n} chapters per day` });
                    }
                  }}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    dailyGoal === n
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                  data-testid={`button-goal-${n}`}
                >
                  {n} {n === 1 ? 'chapter' : 'chapters'}{n === 5 ? ' (community)' : ''}
                </button>
              ))}
            </div>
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
