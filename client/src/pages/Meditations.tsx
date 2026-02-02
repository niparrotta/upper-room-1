import { useMeditationScripts, useGenerateVoiceMeditation, useVoiceMeditations } from "@/hooks/use-meditations";
import { useLogProgress } from "@/hooks/use-progress";
import { useVoiceProfile, useUploadVoiceSample, useDeleteVoiceProfile } from "@/hooks/use-voice-profile";
import { useCurrentUser } from "@/hooks/use-user";
import { Sparkles, Mic, Loader2, Play, CheckCircle, Info, ChevronDown, ChevronUp, ListMusic, Upload, Trash2, MicVocal, AlertCircle, XCircle, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useRef } from "react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useOffline } from "@/hooks/use-offline";
import { MeditationPlayer } from "@/components/MeditationPlayer";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface SelectedMeditation {
  id: number;
  title: string;
  script: string;
  audioUrl?: string;
  personalizedAudioUrl?: string;
}

export default function Meditations() {
  const { data: meditations, isLoading } = useMeditationScripts();
  const { data: voiceProfile, isLoading: voiceLoading } = useVoiceProfile();
  const { data: voiceMeditations } = useVoiceMeditations();
  const { data: user } = useCurrentUser();
  const uploadVoice = useUploadVoiceSample();
  const deleteVoice = useDeleteVoiceProfile();
  const generateVoiceMeditation = useGenerateVoiceMeditation();
  const logProgress = useLogProgress();
  const [generatingScriptId, setGeneratingScriptId] = useState<number | null>(null);
  const { toast } = useToast();
  const { isMediaCached } = useOffline();
  const { t } = useTranslation();
  const [selectedMeditation, setSelectedMeditation] = useState<SelectedMeditation | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [showLoopGuide, setShowLoopGuide] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaylist, setIsPlaylist] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    try {
      await uploadVoice.mutateAsync(file);
      toast({ title: t('meditations.voiceUploadSuccess', 'Voice sample uploaded successfully!') });
    } catch (error: any) {
      toast({ title: t('meditations.voiceUploadError', 'Failed to upload voice'), variant: "destructive" });
    }
  };
  
  const startRecording = async () => {
    // Guard against multiple recordings or if already processing
    if (isRecording || uploadVoice.isPending || voiceProfile?.status === 'processing') {
      return;
    }
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = async () => {
        // Always stop stream tracks first
        stream.getTracks().forEach(track => track.stop());
        setIsRecording(false);
        
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([audioBlob], 'voice-sample.webm', { type: 'audio/webm' });
        
        try {
          await uploadVoice.mutateAsync(file);
          toast({ title: t('meditations.voiceUploadSuccess', 'Voice recorded and uploaded!') });
        } catch (error: any) {
          toast({ title: t('meditations.voiceUploadError', 'Failed to upload voice'), variant: "destructive" });
        }
      };
      
      mediaRecorder.onerror = () => {
        stream.getTracks().forEach(track => track.stop());
        setIsRecording(false);
        mediaRecorderRef.current = null;
        toast({ title: t('meditations.recordingError', 'Recording error occurred'), variant: "destructive" });
      };
      
      mediaRecorder.start();
      setIsRecording(true);
      toast({ title: t('meditations.recordingStarted', 'Recording... Speak for 10-30 seconds') });
    } catch (error) {
      toast({ title: t('meditations.microphoneError', 'Could not access microphone'), variant: "destructive" });
    }
  };
  
  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch (e) {
        // MediaRecorder might already be stopped
      }
      mediaRecorderRef.current = null;
    }
    setIsRecording(false);
  };
  
  const handleDeleteVoice = async () => {
    try {
      await deleteVoice.mutateAsync();
      toast({ title: t('meditations.voiceDeleted', 'Voice profile deleted') });
    } catch (error) {
      toast({ title: t('meditations.voiceDeleteError', 'Failed to delete voice profile'), variant: "destructive" });
    }
  };
  
  const handleGenerateWithVoice = async (scriptId: number) => {
    setGeneratingScriptId(scriptId);
    try {
      await generateVoiceMeditation.mutateAsync(scriptId);
      toast({ title: t('meditations.voiceGenerated', 'Meditation generated with your voice!') });
    } catch (error: any) {
      toast({ 
        title: t('meditations.voiceGenerateError', 'Failed to generate meditation'), 
        description: error?.message,
        variant: "destructive" 
      });
    } finally {
      setGeneratingScriptId(null);
    }
  };
  
  // Check if user has a voice meditation for a given script
  const getUserVoiceMeditation = (scriptId: number) => {
    return voiceMeditations?.find((vm: any) => vm.scriptId === scriptId && vm.status === 'ready');
  };

  const handlePlay = (meditation: { id: number; title: string; script: string; audioUrl?: string | null }, index?: number) => {
    setCurrentIndex(index ?? 0);
    setIsPlaylist(false); // Single meditation mode
    const userVoiceMeditation = getUserVoiceMeditation(meditation.id);
    setSelectedMeditation({
      id: meditation.id,
      title: meditation.title,
      script: meditation.script,
      audioUrl: meditation.audioUrl || undefined,
      personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
    });
  };
  
  const handlePlayAll = () => {
    if (meditations && meditations.length > 0) {
      setIsPlaylist(true);
      setCurrentIndex(0);
      const first = meditations[0];
      const userVoiceMeditation = getUserVoiceMeditation(first.id);
      setSelectedMeditation({
        id: first.id,
        title: first.title,
        script: first.script,
        audioUrl: first.audioUrl || undefined,
        personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
      });
    }
  };
  
  const handleNext = () => {
    if (!meditations) return;
    
    let nextIndex = currentIndex + 1;
    
    // Always loop back to the beginning after the last meditation
    if (nextIndex >= meditations.length) {
      nextIndex = 0;
    }
    
    const next = meditations[nextIndex];
    const userVoiceMeditation = getUserVoiceMeditation(next.id);
    setCurrentIndex(nextIndex);
    setSelectedMeditation({
      id: next.id,
      title: next.title,
      script: next.script,
      audioUrl: next.audioUrl || undefined,
      personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
    });
  };
  
  const handlePrevious = () => {
    if (meditations && currentIndex > 0) {
      const prevIndex = currentIndex - 1;
      const prev = meditations[prevIndex];
      const userVoiceMeditation = getUserVoiceMeditation(prev.id);
      setCurrentIndex(prevIndex);
      setSelectedMeditation({
        id: prev.id,
        title: prev.title,
        script: prev.script,
        audioUrl: prev.audioUrl || undefined,
        personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
      });
    }
  };

  const handleClosePlayer = () => {
    setSelectedMeditation(null);
    setIsPlaylist(false);
  };

  const handleTimeLogged = (seconds: number) => {
    if (selectedMeditation && seconds > 5) {
      logProgress.mutate({
        type: "meditation",
        durationSeconds: seconds,
        meditationId: selectedMeditation.id,
      });
      toast({ title: `Logged ${Math.floor(seconds / 60)}m ${seconds % 60}s of meditation time` });
    }
  };

  // Check if user needs to set up voice (new user without voice profile)
  const needsVoiceSetup = user && !voiceProfile && !uploadVoice.isPending && !voiceLoading;
  const hasActiveVoice = voiceProfile?.status === 'ready';
  const isProcessingVoice = voiceProfile?.status === 'processing' || uploadVoice.isPending;
  const voiceFailed = voiceProfile?.status === 'failed';
  const noAttemptsLeft = (voiceProfile?.cloneAttempts ?? 0) >= 2;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">{t('meditations.title')}</h1>
          <p className="text-muted-foreground font-serif text-lg">{t('meditations.subtitle')}</p>
        </div>

        {meditations && meditations.length > 0 && (
          <Button 
            size="lg" 
            className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 rounded-full px-6"
            onClick={handlePlayAll}
            data-testid="button-play-all-meditations"
          >
            <ListMusic className="w-5 h-5 mr-2" />
            Play All ({meditations.length})
          </Button>
        )}
      </div>

      {/* Loop Meditation Guide - Collapsible */}
      <Collapsible open={showLoopGuide} onOpenChange={setShowLoopGuide}>
        <Card className="bg-gradient-to-br from-indigo-50 via-purple-50/50 to-indigo-50 dark:from-indigo-950/30 dark:via-purple-950/20 dark:to-indigo-950/30 border-indigo-200/50 dark:border-indigo-800/30">
          <CardContent className="p-0">
            <CollapsibleTrigger asChild>
              <Button 
                variant="ghost" 
                className="w-full flex items-center justify-between p-4 hover:bg-transparent"
                data-testid="button-loop-guide-toggle"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center">
                    <Moon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-foreground">{t('meditations.loopGuideTitle', 'How to Use Loop Meditations')}</h3>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideSubtitle', 'Let scripture transform your sleep')}</p>
                  </div>
                </div>
                {showLoopGuide ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-4 pt-2 space-y-4">
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="bg-white/60 dark:bg-background/40 rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-2">{t('meditations.loopGuideStep1Title', '1. Choose Your Meditation')}</h4>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideStep1', 'Select any meditation or tap "Play All" to create a playlist. Each meditation plays 3 times before moving to the next.')}</p>
                  </div>
                  <div className="bg-white/60 dark:bg-background/40 rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-2">{t('meditations.loopGuideStep2Title', '2. Prepare for Sleep')}</h4>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideStep2', 'Place your phone on your nightstand with the screen facing down. Connect to a speaker or use earbuds for comfort.')}</p>
                  </div>
                  <div className="bg-white/60 dark:bg-background/40 rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-2">{t('meditations.loopGuideStep3Title', '3. Let It Play All Night')}</h4>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideStep3', 'The playlist loops continuously. Your subconscious absorbs the truth while you rest. No action needed until morning.')}</p>
                  </div>
                </div>
                <div className="bg-indigo-100/50 dark:bg-indigo-900/20 rounded-lg p-3 flex items-start gap-3">
                  <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-indigo-800 dark:text-indigo-200">{t('meditations.loopGuideTip', 'For best results, use this practice consistently. Science shows repeated exposure during sleep strengthens neural pathways for peace and stability.')}</p>
                </div>
              </div>
            </CollapsibleContent>
          </CardContent>
        </Card>
      </Collapsible>

      {/* Voice Status Indicator - Only shown when voice is active */}
      {hasActiveVoice && (
        <div className="flex items-center justify-between bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg px-4 py-3">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="text-green-800 dark:text-green-200 font-medium">
              {t('meditations.voiceActiveStatus', 'Your voice is active - meditations will play in your voice')}
            </span>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={handleDeleteVoice}
            disabled={deleteVoice.isPending}
            className="text-muted-foreground"
            data-testid="button-delete-voice"
          >
            {deleteVoice.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          </Button>
        </div>
      )}

      {/* Processing Voice Indicator */}
      {isProcessingVoice && (
        <div className="flex items-center gap-3 bg-primary/10 border border-primary/20 rounded-lg px-4 py-3">
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
          <span className="text-foreground font-medium">
            {t('meditations.processingVoice', 'Processing your voice sample... This may take a minute.')}
          </span>
        </div>
      )}

      {/* Voice Failed - Retry Option */}
      {voiceFailed && !noAttemptsLeft && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <XCircle className="w-6 h-6 text-destructive" />
                <div>
                  <h3 className="font-medium text-foreground">{t('meditations.voiceFailedTitle', 'Voice Processing Failed')}</h3>
                  <p className="text-sm text-muted-foreground">{t('meditations.voiceFailedDesc', 'Please try again with a clearer 10-30 second recording.')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" data-testid="input-voice-file-retry" />
                <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploadVoice.isPending} data-testid="button-retry-upload">
                  <Upload className="w-4 h-4 mr-2" />
                  {t('meditations.tryAgain', 'Try Again')}
                </Button>
                <span className="text-xs text-muted-foreground">({2 - (voiceProfile?.cloneAttempts ?? 0)} {t('meditations.attemptsLeft', 'left')})</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* No Attempts Left */}
      {noAttemptsLeft && !hasActiveVoice && (
        <div className="flex items-center gap-3 bg-muted rounded-lg px-4 py-3">
          <AlertCircle className="w-5 h-5 text-muted-foreground" />
          <span className="text-muted-foreground">{t('meditations.noAttemptsRemaining', 'No attempts remaining. Contact support for help.')}</span>
        </div>
      )}

      {/* NEW USER ONBOARDING - Voice Upload Invitation */}
      {needsVoiceSetup && !noAttemptsLeft && (
        <Card className="bg-gradient-to-br from-primary/5 via-primary/10 to-primary/5 border-primary/20 overflow-hidden">
          <CardContent className="p-0">
            <div className="p-6 md:p-8">
              {/* Main CTA Section */}
              <div className="text-center mb-8">
                <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <MicVocal className="w-10 h-10 text-primary" />
                </div>
                <h2 className="text-2xl md:text-3xl font-display font-bold text-foreground mb-3">
                  {t('meditations.voiceOnboardingTitle', 'Hear Scripture in Your Own Voice')}
                </h2>
                <p className="text-muted-foreground text-lg max-w-lg mx-auto mb-6">
                  {t('meditations.voiceOnboardingDesc', 'Upload a short voice recording and we\'ll create personalized meditations that speak to you in your own voice.')}
                </p>
                
                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
                  <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" data-testid="input-voice-file" />
                  <Button 
                    size="lg"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadVoice.isPending}
                    className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25"
                    data-testid="button-upload-voice"
                  >
                    <Upload className="w-5 h-5 mr-2" />
                    {t('meditations.uploadVoiceFile', 'Upload Audio File')}
                  </Button>
                  <Button 
                    size="lg"
                    variant={isRecording ? "destructive" : "outline"}
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={uploadVoice.isPending}
                    data-testid="button-record-voice"
                  >
                    <Mic className={`w-5 h-5 mr-2 ${isRecording ? 'animate-pulse' : ''}`} />
                    {isRecording ? t('meditations.stopRecording', 'Stop Recording') : t('meditations.recordNow', 'Record Now')}
                  </Button>
                </div>
                
                <p className="text-sm text-muted-foreground">
                  {t('meditations.recordingTip', 'Record 10-30 seconds of yourself speaking naturally.')}
                </p>
              </div>

              {/* Why This Works - Collapsible */}
              <Collapsible open={showInfo} onOpenChange={setShowInfo}>
                <div className="border-t border-primary/10 pt-4">
                  <CollapsibleTrigger asChild>
                    <Button 
                      variant="ghost" 
                      className="w-full flex items-center justify-center gap-2 text-sm text-muted-foreground" 
                      data-testid="button-why-voice"
                    >
                      <Info className="w-4 h-4" />
                      {showInfo ? t('meditations.hideWhyVoice', 'Hide details') : t('meditations.showWhyVoice', 'Why does this work?')}
                      {showInfo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </Button>
                  </CollapsibleTrigger>
                </div>
                <CollapsibleContent className="pt-4">
                  <div className="bg-background/50 rounded-lg p-6 space-y-4">
                    <div className="space-y-3">
                      <h4 className="font-medium text-foreground">{t('info.meditationPoint1Title')}</h4>
                      <p className="text-sm text-muted-foreground">{t('info.meditationPoint1')}</p>
                    </div>
                    <div className="space-y-3">
                      <h4 className="font-medium text-foreground">{t('info.meditationPoint2Title')}</h4>
                      <p className="text-sm text-muted-foreground">{t('info.meditationPoint2')}</p>
                    </div>
                    <div className="space-y-3">
                      <h4 className="font-medium text-foreground">{t('info.meditationPoint3Title')}</h4>
                      <p className="text-sm text-muted-foreground">{t('info.meditationPoint3')}</p>
                    </div>
                    <div className="border-l-2 border-primary/40 pl-4 py-2 bg-primary/5 rounded-r-md">
                      <p className="text-foreground text-sm italic">"{t('info.meditationQuote1')}"</p>
                      <p className="text-muted-foreground text-xs mt-1">— {t('info.meditationQuote1Ref')}</p>
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
             <div key={i} className="h-40 bg-white/50 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : meditations?.length === 0 ? (
        <div className="text-center py-20 bg-white/30 rounded-3xl border border-dashed border-primary/20">
          <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <Mic className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-serif font-bold mb-2">No meditations available</h3>
          <p className="text-muted-foreground max-w-sm mx-auto">Meditation scripts are coming soon. Check back later for personalized content.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {meditations?.map((meditation, index) => (
            <div key={meditation.id} className="bg-white p-6 rounded-2xl shadow-sm border border-border/60 hover:shadow-md hover:border-primary/30 transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                  <Sparkles className="w-5 h-5" />
                </div>
                {meditation.createdAt && (
                   <span className="text-xs text-muted-foreground font-medium bg-secondary px-2 py-1 rounded-full">
                     {formatDistanceToNow(new Date(meditation.createdAt), { addSuffix: true })}
                   </span>
                )}
              </div>
              
              <h3 className="text-lg font-bold font-serif mb-2 line-clamp-1">{meditation.title}</h3>
              <p className="text-sm text-muted-foreground line-clamp-3 mb-6 leading-relaxed">
                {meditation.description || meditation.script.slice(0, 120)}...
              </p>

              <div className="flex gap-2 flex-wrap">
                {(() => {
                  const userVoiceMeditation = getUserVoiceMeditation(meditation.id);
                  const hasAudio = userVoiceMeditation?.audioUrl || meditation.audioUrl;
                  
                  return hasAudio ? (
                    <Button 
                      variant="outline"
                      className="flex-1 border-primary/20 text-primary"
                      onClick={() => {
                        if (userVoiceMeditation?.audioUrl) {
                          handlePlay({ ...meditation, audioUrl: userVoiceMeditation.audioUrl }, index);
                        } else {
                          handlePlay(meditation, index);
                        }
                      }}
                      data-testid={`button-play-meditation-${meditation.id}`}
                    >
                      <Play className="w-4 h-4 mr-2 fill-current" />
                      {t('meditations.play', 'Play')}
                    </Button>
                  ) : (
                    <Button 
                      variant="outline"
                      className="flex-1 border-muted text-muted-foreground cursor-not-allowed"
                      disabled
                      data-testid={`button-no-audio-${meditation.id}`}
                      title={t('meditations.noAudioAvailable', 'Audio coming soon')}
                    >
                      <AlertCircle className="w-4 h-4 mr-2" />
                      {t('meditations.audioComingSoon', 'Audio Coming Soon')}
                    </Button>
                  );
                })()}
                
                {/* Show generate with voice button if user has a ready voice profile */}
                {voiceProfile?.status === 'ready' && !getUserVoiceMeditation(meditation.id) && (
                  <Button 
                    variant="ghost"
                    size="icon"
                    className="text-primary"
                    onClick={() => handleGenerateWithVoice(meditation.id)}
                    disabled={generatingScriptId === meditation.id}
                    title={t('meditations.generateWithVoice', 'Generate with my voice')}
                    data-testid={`button-generate-voice-${meditation.id}`}
                  >
                    {generatingScriptId === meditation.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <MicVocal className="w-4 h-4" />
                    )}
                  </Button>
                )}
                
                {/* Show checkmark if personalized audio exists */}
                {getUserVoiceMeditation(meditation.id) && (
                  <div className="flex items-center justify-center w-10 text-primary" title={t('meditations.personalizedAudio', 'Personalized audio ready')}>
                    <MicVocal className="w-4 h-4" />
                  </div>
                )}
                
                {meditation.audioUrl && isMediaCached(meditation.audioUrl) && (
                  <div className="flex items-center justify-center w-10 text-green-500" title={t('meditations.cachedOffline', 'Cached for offline')}>
                    <CheckCircle className="w-4 h-4" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}


      {selectedMeditation && (
        <MeditationPlayer
          title={selectedMeditation.title}
          audioUrl={selectedMeditation.audioUrl}
          personalizedAudioUrl={selectedMeditation.personalizedAudioUrl}
          script={selectedMeditation.script}
          onClose={handleClosePlayer}
          onTimeLogged={handleTimeLogged}
          isPlaylist={isPlaylist}
          currentIndex={currentIndex}
          totalItems={meditations?.length || 0}
          hasNext={meditations ? true : false}
          hasPrevious={currentIndex > 0}
          onNext={handleNext}
          onPrevious={handlePrevious}
        />
      )}
    </div>
  );
}
