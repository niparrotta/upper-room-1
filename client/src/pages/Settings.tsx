import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Bell, Globe, Clock, Check, Loader2, Download, HardDrive, Trash2, CheckCircle, WifiOff, Book, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useOffline } from "@/hooks/use-offline";
import { useAuth } from "@/hooks/use-auth";
import {
  requestNotificationPermission,
  registerServiceWorker,
  setupDailyReminders,
} from "@/lib/notifications";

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
  meditationReminderEnabled: boolean;
  meditationReminderTime: string;
}

export default function Settings() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const { isOnline, cacheStatus, formattedCacheSize, refreshCacheStatus, isServiceWorkerReady } = useOffline();

  const { data: settings, isLoading } = useQuery<UserSettings>({
    queryKey: ['/api/settings'],
    enabled: isAuthenticated,
  });

  const [language, setLanguage] = useState('en');
  const [bibleVersionId, setBibleVersionId] = useState<string>('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [scriptureEnabled, setScriptureEnabled] = useState(true);
  const [scriptureTime, setScriptureTime] = useState('07:00');
  const [meditationEnabled, setMeditationEnabled] = useState(true);
  const [meditationTime, setMeditationTime] = useState('20:00');
  const [isClearing, setIsClearing] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const { data: bibleVersions, isLoading: versionsLoading } = useQuery<{ versions: BibleVersion[]; defaultVersionId: string }>({
    queryKey: ['/api/bible/versions', language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/versions?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch Bible versions');
      return res.json();
    }
  });

  const handleClearCache = async () => {
    setIsClearing(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(key => caches.delete(key)));
        await refreshCacheStatus();
        toast({ title: t('common.success'), description: t('settings.cachecleared') });
      }
    } catch (error) {
      toast({ title: t('common.error'), variant: "destructive" });
    } finally {
      setIsClearing(false);
    }
  };

  useEffect(() => {
    if (settings) {
      setLanguage(settings.language || i18n.language || 'en');
      setNotificationsEnabled(settings.notificationsEnabled);
      setScriptureEnabled(settings.scriptureReminderEnabled);
      setScriptureTime(settings.scriptureReminderTime);
      setMeditationEnabled(settings.meditationReminderEnabled);
      setMeditationTime(settings.meditationReminderTime);
      if (settings.bibleVersionId) {
        setBibleVersionId(settings.bibleVersionId);
      }
    }
  }, [settings, i18n.language]);

  useEffect(() => {
    // Set default version when versions are loaded and no version is selected
    if (bibleVersions && bibleVersions.defaultVersionId && !bibleVersionId) {
      setBibleVersionId(bibleVersions.defaultVersionId);
      // Auto-save the default version for the current language
      updateSettingsMutation.mutate({ bibleVersionId: bibleVersions.defaultVersionId });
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
    // Reset Bible version so the new language's default will be applied
    setBibleVersionId('');
    await i18n.changeLanguage(lang);
    localStorage.setItem('i18nextLng', lang);
    // Update HTML lang attribute to prevent browser auto-translation
    document.documentElement.lang = lang;
    
    try {
      // Save language preference to server first
      await updateSettingsMutation.mutateAsync({ language: lang });
    } catch (error) {
      console.error('Failed to save language preference:', error);
    }
    
    // Invalidate all queries AFTER language is saved so refetch uses new language
    queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapters'] });
    queryClient.invalidateQueries({ queryKey: ['/api/bible/chapter'] });
  };


  const handleNotificationToggle = async (enabled: boolean) => {
    if (enabled) {
      const permission = await requestNotificationPermission();
      if (!permission) {
        toast({
          title: t('settings.permissionDenied'),
          description: t('settings.permissionDeniedDesc'),
          variant: "destructive"
        });
        return;
      }
      await registerServiceWorker();
    }
    setNotificationsEnabled(enabled);
  };

  const handleBibleVersionChange = async (versionId: string) => {
    setBibleVersionId(versionId);
    queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    // Auto-save the selected Bible version
    try {
      await updateSettingsMutation.mutateAsync({ bibleVersionId: versionId });
    } catch (error) {
      console.error('Failed to save Bible version preference:', error);
    }
  };

  const handleSave = async () => {
    try {
      await updateSettingsMutation.mutateAsync({
        language,
        bibleVersionId,
        notificationsEnabled,
        scriptureReminderEnabled: scriptureEnabled,
        scriptureReminderTime: scriptureTime,
        meditationReminderEnabled: meditationEnabled,
        meditationReminderTime: meditationTime
      });

      if (notificationsEnabled) {
        await setupDailyReminders({
          enabled: notificationsEnabled,
          scriptureEnabled,
          scriptureTime,
          meditationEnabled,
          meditationTime
        });
      }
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
      // Redirect to landing page after account deletion
      window.location.href = '/landing';
    } catch (error) {
      toast({ title: t('common.error'), variant: "destructive" });
      setIsDeletingAccount(false);
    }
  };

  if (isLoading) {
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
      <h1 className="text-3xl font-display font-bold text-primary">{t('settings.title')}</h1>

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

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            {t('settings.notifications')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <Label htmlFor="notifications-enabled" className="text-foreground">
              {t('settings.enableNotifications')}
            </Label>
            <Switch
              id="notifications-enabled"
              checked={notificationsEnabled}
              onCheckedChange={handleNotificationToggle}
              data-testid="switch-notifications"
            />
          </div>

          {notificationsEnabled && (
            <>
              <div className="border-t border-border pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-foreground">{t('settings.scriptureReminder')}</Label>
                    <p className="text-sm text-muted-foreground">{t('settings.scriptureReminderDesc')}</p>
                  </div>
                  <Switch
                    checked={scriptureEnabled}
                    onCheckedChange={setScriptureEnabled}
                    data-testid="switch-scripture-reminder"
                  />
                </div>

                {scriptureEnabled && (
                  <div className="flex items-center gap-4 pl-4">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <Input
                      type="time"
                      value={scriptureTime}
                      onChange={(e) => setScriptureTime(e.target.value)}
                      className="w-32"
                      data-testid="input-scripture-time"
                    />
                  </div>
                )}
              </div>

              <div className="border-t border-border pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-foreground">{t('settings.meditationReminder')}</Label>
                    <p className="text-sm text-muted-foreground">{t('settings.meditationReminderDesc')}</p>
                  </div>
                  <Switch
                    checked={meditationEnabled}
                    onCheckedChange={setMeditationEnabled}
                    data-testid="switch-meditation-reminder"
                  />
                </div>

                {meditationEnabled && (
                  <div className="flex items-center gap-4 pl-4">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <Input
                      type="time"
                      value={meditationTime}
                      onChange={(e) => setMeditationTime(e.target.value)}
                      className="w-32"
                      data-testid="input-meditation-time"
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-primary" />
            {t('settings.offlineStorage')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('settings.offlineStorageDesc')}</p>
          
          <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              {isOnline ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : (
                <WifiOff className="w-5 h-5 text-yellow-500" />
              )}
              <div>
                <p className="text-sm font-medium text-foreground">
                  {isOnline ? t('settings.offlineReady') : 'Offline Mode'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('settings.storageUsed')}: {formattedCacheSize} ({cacheStatus?.itemCount || 0} {t('settings.itemsCached')})
                </p>
              </div>
            </div>
          </div>

          <Button 
            variant="outline" 
            onClick={handleClearCache}
            disabled={isClearing || !isServiceWorkerReady}
            className="w-full"
            data-testid="button-clear-cache"
          >
            {isClearing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {t('common.loading')}
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 mr-2" />
                {t('settings.clearCache')}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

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
