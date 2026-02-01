import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Mic, Upload, Play, Pause, Lock, CreditCard, Loader2, Check, Volume2, Repeat } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface VoiceProfile {
  id: string;
  name: string;
  status: 'pending' | 'processing' | 'ready' | 'error';
}

interface MeditationScript {
  id: number;
  title: string;
  script: string;
  audioUrl?: string;
}

export default function VoiceCloning() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRecording) {
      setRecordingTime(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(t => t + 1);
      }, 1000);
    } else {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    }
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    };
  }, [isRecording]);

  const formatRecordingTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const isDev = import.meta.env.DEV;
  const [, setLocation] = useLocation();
  
  const { data: purchaseStatus, isLoading: purchaseLoading } = useQuery<{ hasPurchased: boolean }>({
    queryKey: ['/api/payments/purchase-status'],
    enabled: !!user
  });
  
  const hasPurchased = isDev || purchaseStatus?.hasPurchased || false;
  
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('success') === 'true') {
      toast({ title: t('common.success'), description: t('voiceCloning.purchaseComplete') });
      queryClient.invalidateQueries({ queryKey: ['/api/payments/purchase-status'] });
      setLocation('/voice-cloning', { replace: true });
    } else if (urlParams.get('canceled') === 'true') {
      toast({ title: t('voiceCloning.purchaseCanceled'), variant: "destructive" });
      setLocation('/voice-cloning', { replace: true });
    }
  }, [toast, t, setLocation]);

  const { data: voiceProfile, isLoading: voiceLoading } = useQuery<VoiceProfile | null>({
    queryKey: ['/api/voice-profile'],
    enabled: hasPurchased
  });

  const { data: meditationScripts } = useQuery<MeditationScript[]>({
    queryKey: ['/api/meditation-scripts'],
    enabled: hasPurchased
  });

  const uploadVoiceMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('voiceSample', file);
      const response = await fetch('/api/voice-profile/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Upload failed');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/voice-profile'] });
      toast({ title: t('common.success'), description: t('voiceCloning.voiceUploaded') });
    },
    onError: () => {
      toast({ title: t('common.error'), variant: "destructive" });
    }
  });

  const generateMeditationMutation = useMutation({
    mutationFn: async (scriptId: number) => {
      return apiRequest('POST', '/api/voice-meditations/generate', { scriptId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/meditation-scripts'] });
      toast({ title: t('common.success'), description: t('voiceCloning.meditationGenerated') });
    }
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAudioFile(file);
      setAudioPreview(URL.createObjectURL(file));
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], 'voice-sample.webm', { type: 'audio/webm' });
        setAudioFile(file);
        setAudioPreview(URL.createObjectURL(blob));
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setIsRecording(true);
    } catch (error) {
      toast({ title: t('voiceCloning.micDenied'), variant: "destructive" });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleSubmitVoice = () => {
    if (audioFile) {
      uploadVoiceMutation.mutate(audioFile);
    }
  };

  const togglePlayback = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/payments/create-checkout-session', {});
    },
    onSuccess: (data: { url: string }) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: (error: Error) => {
      toast({ 
        title: t('common.error'),
        description: error.message || t('voiceCloning.stripeRequiredDesc'),
        variant: "destructive"
      });
    }
  });

  const handlePurchase = () => {
    checkoutMutation.mutate();
  };

  if (!hasPurchased) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-display font-bold mb-2 text-primary">
            {t('voiceCloning.title')}
          </h1>
          <p className="text-muted-foreground font-serif text-lg">
            {t('voiceCloning.subtitle')}
          </p>
        </div>

        <Card className="bg-card border-border overflow-hidden">
          <div className="bg-gradient-to-br from-primary/20 to-primary/5 p-8 text-center">
            <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Mic className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-2xl font-display font-bold mb-2">{t('voiceCloning.personalizedMeditations')}</h2>
            <p className="text-muted-foreground mb-4">
              {t('voiceCloning.personalizedDesc')}
            </p>
          </div>
          
          <CardContent className="p-6 space-y-4">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Check className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">{t('voiceCloning.featureVoiceClone')}</p>
                  <p className="text-sm text-muted-foreground">{t('voiceCloning.featureVoiceCloneDesc')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Check className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">{t('voiceCloning.featureScripts')}</p>
                  <p className="text-sm text-muted-foreground">{t('voiceCloning.featureScriptsDesc')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Check className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">{t('voiceCloning.featureLoop')}</p>
                  <p className="text-sm text-muted-foreground">{t('voiceCloning.featureLoopDesc')}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between mb-4">
                <span className="text-2xl font-bold text-primary">{t('voiceCloning.price')}</span>
                <span className="text-sm text-muted-foreground">{t('voiceCloning.oneTime')}</span>
              </div>
              <Button 
                onClick={handlePurchase}
                className="w-full bg-primary hover:bg-primary/90 h-12 text-lg"
                data-testid="button-unlock-voice-cloning"
              >
                <Lock className="w-5 h-5 mr-2" />
                {t('voiceCloning.unlock')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl md:text-4xl font-display font-bold mb-2 text-primary">
          {t('voiceCloning.title')}
        </h1>
        <p className="text-muted-foreground font-serif text-lg">
          {t('voiceCloning.subtitle')}
        </p>
      </div>

      {!voiceProfile ? (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg text-foreground flex items-center gap-2">
              <Upload className="w-5 h-5 text-primary" />
              {t('voiceCloning.uploadVoice')}
            </CardTitle>
            <p className="text-sm text-muted-foreground">{t('voiceCloning.uploadDesc')}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-1 flex flex-col gap-2">
                <Button
                  variant={isRecording ? "destructive" : "outline"}
                  className="w-full"
                  onClick={isRecording ? stopRecording : startRecording}
                  data-testid="button-record-voice"
                >
                  <Mic className={`w-5 h-5 mr-2 ${isRecording ? 'animate-pulse' : ''}`} />
                  {isRecording ? t('voiceCloning.stopRecording') : t('voiceCloning.recordVoice')}
                </Button>
                {isRecording && (
                  <div className="flex items-center justify-center gap-2 py-2 px-4 bg-destructive/10 rounded-lg border border-destructive/20" data-testid="recording-timer">
                    <div className="w-3 h-3 bg-destructive rounded-full animate-pulse" />
                    <span className="text-lg font-mono font-bold text-destructive">{formatRecordingTime(recordingTime)}</span>
                  </div>
                )}
              </div>
              
              <label className="flex-1">
                <Button variant="outline" className="w-full" asChild>
                  <span>
                    <Upload className="w-5 h-5 mr-2" />
                    {t('voiceCloning.uploadFile')}
                  </span>
                </Button>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={handleFileUpload}
                  data-testid="input-upload-voice"
                />
              </label>
            </div>

            {audioPreview && (
              <div className="p-4 bg-sidebar-accent/50 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{t('voiceCloning.voiceSamplePreview')}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={togglePlayback}
                    data-testid="button-preview-voice"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </Button>
                </div>
                <audio
                  ref={audioRef}
                  src={audioPreview}
                  onEnded={() => setIsPlaying(false)}
                />
                <Button
                  onClick={handleSubmitVoice}
                  className="w-full"
                  disabled={uploadVoiceMutation.isPending}
                  data-testid="button-submit-voice"
                >
                  {uploadVoiceMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {t('voiceCloning.uploading')}
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      {t('voiceCloning.submitVoiceSample')}
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : voiceProfile.status === 'processing' ? (
        <Card className="bg-card border-border">
          <CardContent className="p-8 text-center">
            <Loader2 className="w-12 h-12 text-primary mx-auto mb-4 animate-spin" />
            <h3 className="text-xl font-bold mb-2">{t('voiceCloning.processing')}</h3>
            <p className="text-muted-foreground">{t('voiceCloning.processingTime')}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="bg-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center">
                  <Volume2 className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-foreground">{t('voiceCloning.yourVoiceProfile')}</p>
                  <p className="text-sm text-muted-foreground">{t('voiceCloning.ready')}</p>
                </div>
                <div className="flex items-center gap-2 px-3 py-1 bg-green-500/20 text-green-600 rounded-full text-sm">
                  <Check className="w-4 h-4" />
                  {t('common.ready')}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-lg text-foreground">{t('voiceCloning.availableMeditations')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {meditationScripts?.map((script) => (
                <div
                  key={script.id}
                  className="p-4 bg-sidebar-accent/30 rounded-xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium">{script.title}</h4>
                    {script.audioUrl && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setIsLooping(!isLooping)}
                        data-testid={`button-loop-${script.id}`}
                      >
                        <Repeat className={`w-4 h-4 ${isLooping ? 'text-primary' : ''}`} />
                      </Button>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{script.script}</p>
                  
                  {script.audioUrl ? (
                    <audio
                      controls
                      loop={isLooping}
                      className="w-full"
                      src={script.audioUrl}
                    />
                  ) : (
                    <Button
                      onClick={() => generateMeditationMutation.mutate(script.id)}
                      disabled={generateMeditationMutation.isPending}
                      className="w-full"
                      data-testid={`button-generate-${script.id}`}
                    >
                      {generateMeditationMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          {t('voiceCloning.generating')}
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4 mr-2" />
                          {t('voiceCloning.generateInVoice')}
                        </>
                      )}
                    </Button>
                  )}
                </div>
              ))}

              {(!meditationScripts || meditationScripts.length === 0) && (
                <p className="text-center text-muted-foreground py-8">
                  {t('voiceCloning.noScriptsYet')}
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
