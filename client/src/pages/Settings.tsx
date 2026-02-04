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
import { Bell, Globe, Clock, Check, Loader2, Download, HardDrive, Trash2, CheckCircle, WifiOff, Book, AlertTriangle, Mic, Upload, X, Volume2 } from "lucide-react";
import { useVoiceProfile, useUploadVoiceSample, useDeleteVoiceProfile } from "@/hooks/use-voice-profile";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useOffline } from "@/hooks/use-offline";
import { Progress } from "@/components/ui/progress";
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
  const { isOnline, cacheStatus, formattedCacheSize, refreshCacheStatus, isServiceWorkerReady } = useOffline();

  const { data: settings, isLoading } = useQuery<UserSettings>({
    queryKey: ['/api/settings'],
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
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [canRecord, setCanRecord] = useState(false);
  const [supportedMimeType, setSupportedMimeType] = useState<string>('audio/webm');
  const [recordingTime, setRecordingTime] = useState(0);
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState<{
    current: number;
    total: number;
    currentTitle?: string;
    status?: string;
    error?: string;
  } | null>(null);
  
  const { data: voiceProfile, isLoading: voiceLoading } = useVoiceProfile();

  interface VoiceMeditationStatus {
    hasVoice: boolean;
    generatedCount: number;
    totalMeditations: number;
    isComplete: boolean;
    availableFiles: string[];
  }

  const { data: voiceMeditationStatus, refetch: refetchVoiceStatus } = useQuery<VoiceMeditationStatus>({
    queryKey: ['/api/my-voice-meditation-status'],
    enabled: !!voiceProfile && voiceProfile.status === 'ready',
    refetchInterval: voiceProfile?.status === 'ready' ? 5000 : false,
  });

  const startVoiceGeneration = () => {
    if (isGenerating) return;
    
    console.log('[GenerateMeditations] Starting SSE generation...');
    setIsGenerating(true);
    setGenerationProgress({ current: 0, total: 14, status: 'connecting' });
    
    const eventSource = new EventSource('/api/generate-my-voice-meditations-stream', {
      withCredentials: true,
    });
    
    eventSource.addEventListener('start', (event) => {
      const data = JSON.parse(event.data);
      console.log('[GenerateMeditations] Started:', data);
      setGenerationProgress({ 
        current: 0, 
        total: data.toGenerate,
        status: 'started'
      });
      toast({
        title: t('settings.generatingVoice', 'Generating Your Voice'),
        description: data.message,
      });
    });
    
    eventSource.addEventListener('progress', (event) => {
      const data = JSON.parse(event.data);
      console.log('[GenerateMeditations] Progress:', data);
      setGenerationProgress({
        current: data.generated + data.failed,
        total: data.total,
        currentTitle: data.meditationTitle,
        status: data.status,
        error: data.error,
      });
    });
    
    eventSource.addEventListener('complete', (event) => {
      const data = JSON.parse(event.data);
      console.log('[GenerateMeditations] Complete:', data);
      setIsGenerating(false);
      setGenerationProgress(null);
      eventSource.close();
      
      queryClient.invalidateQueries({ queryKey: ['/api/my-voice-meditation-status'] });
      
      if (data.failed > 0) {
        toast({
          title: t('settings.generationPartial', 'Generation Partially Complete'),
          description: `${data.generated} meditations created, ${data.failed} failed.`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: t('settings.generationComplete', 'Generation Complete'),
          description: data.message,
        });
      }
    });
    
    eventSource.addEventListener('error', (event: any) => {
      console.error('[GenerateMeditations] SSE Error:', event);
      
      // Try to parse error data if available
      if (event.data) {
        try {
          const data = JSON.parse(event.data);
          toast({
            title: t('common.error', 'Error'),
            description: data.message || 'Generation failed',
            variant: 'destructive',
          });
        } catch {
          // Ignore parse errors
        }
      }
      
      setIsGenerating(false);
      setGenerationProgress(null);
      eventSource.close();
    });
    
    eventSource.onerror = () => {
      console.error('[GenerateMeditations] Connection error');
      toast({
        title: t('common.error', 'Error'),
        description: 'Connection lost. Please try again.',
        variant: 'destructive',
      });
      setIsGenerating(false);
      setGenerationProgress(null);
      eventSource.close();
    };
  };
  
  // Check if MediaRecorder is supported and find supported MIME type
  useEffect(() => {
    const checkRecordingSupport = () => {
      if (typeof window !== 'undefined' && 'MediaRecorder' in window) {
        try {
          // Check supported MIME types in preference order
          const mimeTypes = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav'];
          for (const mimeType of mimeTypes) {
            if (MediaRecorder.isTypeSupported(mimeType)) {
              setSupportedMimeType(mimeType);
              setCanRecord(true);
              return;
            }
          }
          setCanRecord(false);
        } catch {
          setCanRecord(false);
        }
      }
    };
    checkRecordingSupport();
  }, []);
  const uploadVoice = useUploadVoiceSample();
  const deleteVoice = useDeleteVoiceProfile();

  // Timer effect for recording
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      setRecordingTime(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording]);

  // Format seconds to mm:ss
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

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
      return await apiRequest('PATCH', '/api/settings', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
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
    queryClient.invalidateQueries({ queryKey: ['/api/meditation-scripts'] });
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

  const handleVoiceFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    try {
      await uploadVoice.mutateAsync(file);
      toast({ title: t('common.success'), description: t('settings.voiceUploaded') });
    } catch (error: any) {
      toast({ 
        title: t('common.error'), 
        description: error.message || t('settings.voiceUploadFailed'),
        variant: "destructive" 
      });
    }
    // Reset input
    event.target.value = '';
  };

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const options = supportedMimeType ? { mimeType: supportedMimeType } : undefined;
      const recorder = new MediaRecorder(stream, options);
      const chunks: Blob[] = [];
      const ext = supportedMimeType.split('/')[1] || 'webm';
      
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(chunks, { type: supportedMimeType });
        const file = new File([blob], `voice-recording.${ext}`, { type: supportedMimeType });
        
        try {
          await uploadVoice.mutateAsync(file);
          toast({ title: t('common.success'), description: t('settings.voiceUploaded') });
        } catch (error: any) {
          toast({ 
            title: t('common.error'), 
            description: error.message || t('settings.voiceUploadFailed'),
            variant: "destructive" 
          });
        }
      };
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (error) {
      toast({ 
        title: t('common.error'), 
        description: t('settings.microphoneAccessDenied'),
        variant: "destructive" 
      });
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
      setIsRecording(false);
      setMediaRecorder(null);
    }
  };

  const handleDeleteVoice = async () => {
    try {
      await deleteVoice.mutateAsync();
      toast({ title: t('common.success'), description: t('settings.voiceDeleted') });
    } catch (error) {
      toast({ title: t('common.error'), variant: "destructive" });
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

      {/* Voice Profile Management */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg text-foreground flex items-center gap-2">
            <Mic className="w-5 h-5 text-primary" />
            {t('settings.voiceProfile', 'Voice Profile')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t('settings.voiceProfileDesc', 'Upload or record your voice to create personalized meditations. Your voice will be used to generate custom audio for all meditation scripts.')}
          </p>
          
          {voiceLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : voiceProfile ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    voiceProfile.status === 'ready' ? 'bg-green-500/20 text-green-500' :
                    voiceProfile.status === 'processing' ? 'bg-yellow-500/20 text-yellow-500' :
                    voiceProfile.status === 'failed' ? 'bg-red-500/20 text-red-500' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {voiceProfile.status === 'ready' ? <CheckCircle className="w-5 h-5" /> :
                     voiceProfile.status === 'processing' ? <Loader2 className="w-5 h-5 animate-spin" /> :
                     <Mic className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-medium text-foreground">
                      {voiceProfile.status === 'ready' ? t('settings.voiceReady', 'Voice Ready') :
                       voiceProfile.status === 'processing' ? t('settings.voiceProcessing', 'Processing...') :
                       voiceProfile.status === 'failed' ? t('settings.voiceFailed', 'Voice Failed') :
                       t('settings.voicePending', 'Voice Pending')}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {voiceProfile.status === 'ready' ? t('settings.voiceReadyDesc', 'Your personalized voice is active') :
                       voiceProfile.status === 'processing' ? t('settings.voiceProcessingDesc', 'Creating your voice profile...') :
                       t('settings.voiceFailedDesc', 'Try uploading again')}
                    </p>
                  </div>
                </div>
              </div>

              {voiceProfile.status === 'ready' && (
                <div className="space-y-3 p-3 bg-muted/30 rounded-lg border border-border/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium">
                        {t('settings.meditationAudio', 'Meditation Audio')}
                      </span>
                    </div>
                    {voiceMeditationStatus && !isGenerating && (
                      <span className="text-xs text-muted-foreground">
                        {voiceMeditationStatus.generatedCount}/{voiceMeditationStatus.totalMeditations}
                      </span>
                    )}
                  </div>
                  
                  {isGenerating && generationProgress && (
                    <div className="space-y-2">
                      <Progress 
                        value={(generationProgress.current / generationProgress.total) * 100} 
                        className="h-2"
                      />
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {generationProgress.status === 'generating' ? (
                            <span className="flex items-center gap-1">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              {t('settings.generatingMeditation', 'Generating')}: {generationProgress.currentTitle}
                            </span>
                          ) : generationProgress.status === 'success' ? (
                            <span className="flex items-center gap-1 text-green-500">
                              <CheckCircle className="w-3 h-3" />
                              {generationProgress.currentTitle}
                            </span>
                          ) : generationProgress.status === 'failed' ? (
                            <span className="flex items-center gap-1 text-destructive">
                              <AlertTriangle className="w-3 h-3" />
                              {t('settings.generationFailed', 'Failed')}: {generationProgress.error}
                            </span>
                          ) : (
                            t('settings.connecting', 'Connecting...')
                          )}
                        </span>
                        <span className="text-muted-foreground">
                          {generationProgress.current}/{generationProgress.total}
                        </span>
                      </div>
                    </div>
                  )}
                  
                  {!isGenerating && voiceMeditationStatus && voiceMeditationStatus.generatedCount > 0 && (
                    <Progress 
                      value={(voiceMeditationStatus.generatedCount / voiceMeditationStatus.totalMeditations) * 100} 
                      className="h-2"
                    />
                  )}
                  
                  {voiceMeditationStatus?.isComplete ? (
                    <div className="flex items-center gap-2 text-green-500 text-sm">
                      <CheckCircle className="w-4 h-4" />
                      {t('settings.allMeditationsGenerated', 'All meditations generated with your voice!')}
                    </div>
                  ) : (
                    <Button
                      variant="default"
                      className="w-full"
                      onClick={startVoiceGeneration}
                      disabled={isGenerating}
                      data-testid="button-generate-voice-meditations"
                    >
                      {isGenerating ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Volume2 className="w-4 h-4 mr-2" />
                      )}
                      {isGenerating 
                        ? t('settings.generating', 'Generating...')
                        : voiceMeditationStatus && voiceMeditationStatus.generatedCount > 0 
                          ? t('settings.continueGenerating', 'Continue Generating')
                          : t('settings.generateMeditationsWithVoice', 'Generate Meditations with My Voice')}
                    </Button>
                  )}
                  
                  <p className="text-xs text-muted-foreground">
                    {t('settings.generationNote', 'Generation takes about 1 minute per meditation. Stay on this page to see progress.')}
                  </p>
                </div>
              )}
              
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    className="w-full text-destructive border-destructive/50"
                    disabled={deleteVoice.isPending}
                    data-testid="button-delete-voice"
                  >
                    {deleteVoice.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4 mr-2" />
                    )}
                    {t('settings.deleteVoice', 'Delete Voice Profile')}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('settings.deleteVoiceConfirm', 'Delete voice profile?')}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('settings.deleteVoiceWarning', 'This will remove your personalized voice and all generated meditations will revert to default audio.')}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteVoice} className="bg-destructive text-destructive-foreground">
                      {t('settings.deleteVoice', 'Delete Voice')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          ) : (
            <div className="space-y-4">
              {/* How Voice Cloning Works - Step by step */}
              <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-2">
                <p className="text-sm font-medium text-primary">
                  {t('settings.howItWorks', 'How Voice Cloning Works')}
                </p>
                <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal list-inside">
                  <li>{t('settings.step1', 'Record or upload 30+ seconds of your voice speaking clearly')}</li>
                  <li>{t('settings.step2', 'Our AI creates a unique voice model from your sample')}</li>
                  <li>{t('settings.step3', 'All 14 meditations are generated with your personalized voice')}</li>
                </ol>
                <p className="text-xs text-primary/70 mt-2">
                  {t('settings.voiceAttempts', 'You have 2 free attempts to create your voice profile.')}
                </p>
              </div>

              {/* Recording Timer Display */}
              {isRecording && (
                <div className="flex items-center justify-center p-4 bg-destructive/10 rounded-lg border border-destructive/30">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-destructive rounded-full animate-pulse" />
                    <span className="text-2xl font-mono font-bold text-destructive">
                      {formatTime(recordingTime)}
                    </span>
                  </div>
                  <span className="ml-4 text-sm text-muted-foreground">
                    {recordingTime < 30 
                      ? t('settings.keepRecording', 'Keep going! Need 30+ seconds')
                      : t('settings.goodRecording', 'Great! You can stop now')}
                  </span>
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className={canRecord ? "flex-1" : "w-full"}
                  disabled={uploadVoice.isPending || isRecording}
                  onClick={() => document.getElementById('voice-file-input')?.click()}
                  data-testid="button-upload-voice"
                >
                  {uploadVoice.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 mr-2" />
                  )}
                  {t('settings.uploadVoice', 'Upload Audio')}
                </Button>
                
                {canRecord && (
                  <Button
                    variant={isRecording ? "destructive" : "outline"}
                    className="flex-1"
                    disabled={uploadVoice.isPending}
                    onClick={isRecording ? handleStopRecording : handleStartRecording}
                    data-testid="button-record-voice"
                  >
                    {isRecording ? (
                      <>
                        <X className="w-4 h-4 mr-2" />
                        {t('settings.stopRecording', 'Stop')} ({formatTime(recordingTime)})
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 mr-2" />
                        {t('settings.recordVoice', 'Record')}
                      </>
                    )}
                  </Button>
                )}
              </div>
              
              <input
                id="voice-file-input"
                type="file"
                accept="audio/*"
                onChange={handleVoiceFileUpload}
                className="hidden"
              />
              
              <p className="text-xs text-muted-foreground">
                {t('settings.voiceTip', 'Tip: Read a paragraph naturally, speak clearly, and minimize background noise.')}
              </p>
            </div>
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
    </div>
  );
}
