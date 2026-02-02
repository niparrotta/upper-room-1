import { useMeditationScripts, useGenerateVoiceMeditation, useVoiceMeditations } from "@/hooks/use-meditations";
import { useLogProgress } from "@/hooks/use-progress";
import { useVoiceProfile, useUploadVoiceSample, useDeleteVoiceProfile } from "@/hooks/use-voice-profile";
import { useCurrentUser } from "@/hooks/use-user";
import { Sparkles, Mic, Loader2, Play, CheckCircle, Info, ChevronDown, ChevronUp, ListMusic, Upload, Trash2, MicVocal, AlertCircle, XCircle } from "lucide-react";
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
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaylist, setIsPlaylist] = useState(false);
  const [isLoopingPlaylist, setIsLoopingPlaylist] = useState(true); // Default to loop all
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
      setIsLoopingPlaylist(true); // Always enable loop all when starting playlist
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
    
    // If we're at the end and looping is enabled, wrap to the beginning
    if (nextIndex >= meditations.length) {
      if (isLoopingPlaylist) {
        nextIndex = 0;
      } else {
        return; // Stop at the end
      }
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

  return (
    <div className="space-y-8">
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

      {/* Why Meditate Info Card - Visible at top */}
      <Card className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border-amber-200 dark:border-amber-800">
        <CardContent className="p-5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/50 rounded-full flex items-center justify-center shrink-0">
              <Info className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="space-y-2">
              <h4 className="font-display font-bold text-amber-900 dark:text-amber-100">{t('info.whyTitle')}</h4>
              <p className="text-amber-800 dark:text-amber-200 text-sm leading-relaxed">{t('info.meditationWhy')}</p>
              <Collapsible open={showInfo} onOpenChange={setShowInfo}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-amber-700 dark:text-amber-300 hover:text-amber-900 p-0 h-auto" data-testid="button-show-how">
                    {showInfo ? t('meditations.hideHow', 'Hide how to meditate') : t('meditations.showHow', 'How to meditate')}
                    {showInfo ? <ChevronUp className="w-4 h-4 ml-1" /> : <ChevronDown className="w-4 h-4 ml-1" />}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-3">
                  <div className="border-t border-amber-200 dark:border-amber-700 pt-3">
                    <h4 className="font-medium text-amber-900 dark:text-amber-100 text-sm mb-1">{t('info.howTitle')}</h4>
                    <p className="text-amber-800 dark:text-amber-200 text-sm leading-relaxed">{t('info.meditationHow')}</p>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Voice Profile Section */}
      {user && (
        <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-primary/20 rounded-full flex items-center justify-center shrink-0">
                  <MicVocal className="w-7 h-7 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-display font-bold text-foreground">
                    {t('meditations.yourVoice', 'Your Voice Profile')}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {voiceProfile?.status === 'ready' 
                      ? t('meditations.voiceReady', 'Your voice is ready! Meditations will use your personal voice.')
                      : voiceProfile?.status === 'processing'
                      ? t('meditations.voiceProcessing', 'Processing your voice sample...')
                      : voiceProfile?.status === 'failed'
                      ? t('meditations.voiceFailed', 'Voice cloning failed. Please try again with a clearer recording.')
                      : t('meditations.voicePrompt', 'Upload or record your voice for personalized meditations')}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 flex-wrap">
                {voiceProfile?.status === 'ready' ? (
                  <>
                    <div className="flex items-center gap-2 text-green-600 bg-green-50 dark:bg-green-950/30 px-3 py-1.5 rounded-full">
                      <CheckCircle className="w-4 h-4" />
                      <span className="text-sm font-medium">{t('meditations.voiceActive', 'Voice Active')}</span>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={handleDeleteVoice}
                      disabled={deleteVoice.isPending}
                      className="text-muted-foreground"
                      data-testid="button-delete-voice"
                    >
                      {deleteVoice.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </>
                ) : voiceProfile?.status === 'processing' || uploadVoice.isPending ? (
                  <div className="flex items-center gap-2 text-primary">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-sm">{t('meditations.processing', 'Processing...')}</span>
                  </div>
                ) : voiceProfile?.status === 'failed' ? (
                  <>
                    <div className="flex items-center gap-2 text-destructive bg-destructive/10 px-3 py-1.5 rounded-full">
                      <XCircle className="w-4 h-4" />
                      <span className="text-sm font-medium">{t('meditations.voiceError', 'Failed')}</span>
                    </div>
                    {(voiceProfile?.cloneAttempts ?? 0) < 2 ? (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="audio/*"
                          onChange={handleFileUpload}
                          className="hidden"
                          data-testid="input-voice-file-retry"
                        />
                        <Button 
                          variant="outline"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploadVoice.isPending}
                          data-testid="button-retry-upload"
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          {t('meditations.retryUpload', 'Try Again')}
                        </Button>
                        <span className="text-xs text-muted-foreground">
                          ({2 - (voiceProfile?.cloneAttempts ?? 0)} {t('meditations.attemptsRemaining', 'attempts remaining')})
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {t('meditations.noAttemptsRemaining', 'No attempts remaining. Contact support for help.')}
                      </span>
                    )}
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={handleDeleteVoice}
                      disabled={deleteVoice.isPending}
                      className="text-muted-foreground"
                      data-testid="button-delete-failed-voice"
                    >
                      {deleteVoice.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </>
                ) : (voiceProfile?.cloneAttempts ?? 0) >= 2 ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-sm">{t('meditations.noAttemptsRemaining', 'No attempts remaining. Contact support for help.')}</span>
                  </div>
                ) : (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*"
                      onChange={handleFileUpload}
                      className="hidden"
                      data-testid="input-voice-file"
                    />
                    <Button 
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadVoice.isPending}
                      data-testid="button-upload-voice"
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {t('meditations.uploadVoice', 'Upload Audio')}
                    </Button>
                    <Button 
                      variant={isRecording ? "destructive" : "default"}
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={uploadVoice.isPending}
                      data-testid="button-record-voice"
                    >
                      <Mic className={`w-4 h-4 mr-2 ${isRecording ? 'animate-pulse' : ''}`} />
                      {isRecording 
                        ? t('meditations.stopRecording', 'Stop Recording')
                        : t('meditations.recordVoice', 'Record Voice')}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      ({2 - (voiceProfile?.cloneAttempts ?? 0)} {t('meditations.attemptsRemaining', 'attempts remaining')})
                    </span>
                  </>
                )}
              </div>
            </div>
            
            {!voiceProfile && !uploadVoice.isPending && (
              <p className="text-xs text-muted-foreground mt-4 border-t border-primary/10 pt-4">
                {t('meditations.voiceTip', 'Tip: Record 10-30 seconds of yourself speaking naturally for best results. Read aloud any text or describe your day.')}
              </p>
            )}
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
          hasNext={meditations ? (isLoopingPlaylist || currentIndex < meditations.length - 1) : false}
          hasPrevious={currentIndex > 0}
          onNext={handleNext}
          onPrevious={handlePrevious}
          isLoopingPlaylist={isLoopingPlaylist}
          onToggleLoopPlaylist={() => setIsLoopingPlaylist(!isLoopingPlaylist)}
        />
      )}
    </div>
  );
}
