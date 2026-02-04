import { useState, useRef, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Play, Pause, SkipBack, SkipForward, 
  RotateCw, Square, Info, ChevronUp, ChevronDown,
  Mic, Volume2, Upload, Download, Sparkles
} from 'lucide-react';
import { Link } from 'wouter';
import { MEDITATIONS, getMeditationScript, type MeditationItem } from '@/lib/meditationData';
import { useMeditationPlayer, type PersonalizedAudioConfig } from '@/hooks/use-meditation-player';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';

interface UserSettings {
  language: string;
  gender: 'male' | 'female';
}

interface VoiceMeditationStatus {
  hasVoice: boolean;
  generatedCount: number;
  totalMeditations: number;
  isComplete: boolean;
  availableFiles: string[];
}

interface AuthUser {
  id: string;
}

export default function MeditationHub() {
  const { t } = useTranslation();
  const [scriptExpanded, setScriptExpanded] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const { data: settings } = useQuery<UserSettings>({
    queryKey: ['/api/user/settings'],
  });

  const { data: user } = useQuery<AuthUser>({
    queryKey: ['/api/auth/user'],
  });

  const { data: voiceStatus } = useQuery<VoiceMeditationStatus>({
    queryKey: ['/api/my-voice-meditation-status'],
    enabled: !!user,
    refetchInterval: 5000,
  });

  const language = (settings?.language?.split('-')[0] as 'en' | 'es' | 'it') || 'en';
  const gender = settings?.gender || 'male';

  const personalizedAudio = useMemo((): PersonalizedAudioConfig | undefined => {
    if (!user?.id || !voiceStatus?.hasVoice || voiceStatus.generatedCount === 0) {
      return undefined;
    }
    const availableIds = voiceStatus.availableFiles
      .filter(f => f.includes(`_${language}.mp3`))
      .map(f => parseInt(f.split('_')[0]))
      .filter(id => !isNaN(id));
    
    if (availableIds.length === 0) return undefined;

    return {
      enabled: true,
      userId: user.id,
      availableMeditationIds: availableIds,
    };
  }, [user, voiceStatus, language]);

  const player = useMeditationPlayer(language, gender, personalizedAudio);

  useEffect(() => {
    if (audioRef.current) {
      (player.audioRef as any).current = audioRef.current;
    }
  }, [player.audioRef]);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'daily': return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
      case 'focus': return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'peace': return 'bg-green-500/20 text-green-300 border-green-500/30';
      case 'gratitude': return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'daily': return t('meditation.categoryDaily', 'Daily');
      case 'focus': return t('meditation.categoryFocus', 'Focus');
      case 'peace': return t('meditation.categoryPeace', 'Peace');
      case 'gratitude': return t('meditation.categoryGratitude', 'Gratitude');
      default: return category;
    }
  };

  const showVoiceUploadPrompt = user && voiceStatus && !voiceStatus.hasVoice;
  const showGenerateVoicePrompt = user && voiceStatus && voiceStatus.hasVoice && voiceStatus.generatedCount === 0;

  // Get the audio URL for a specific meditation (for download)
  const getMeditationAudioUrl = (meditationId: number): string => {
    // Check if personalized audio is available for this meditation
    if (personalizedAudio?.enabled && personalizedAudio.availableMeditationIds.includes(meditationId)) {
      return `/audio/user-meditations/${personalizedAudio.userId}/${meditationId}_${language}.mp3`;
    }
    // Default audio
    return `/audio/meditations/${meditationId}_${language}_${gender}.mp3`;
  };

  return (
    <div className="space-y-6 pb-32">
      <audio ref={audioRef} className="hidden" />
      
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary">
            {t('meditation.title', 'Meditations')}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t('meditation.subtitle', 'Renew your mind through guided meditation')}
          </p>
        </div>
        
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" data-testid="button-meditation-info">
              <Info className="w-5 h-5" />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('meditation.infoTitle', 'Why Repetition?')}</DialogTitle>
              <DialogDescription className="space-y-4 pt-4">
                <blockquote className="border-l-4 border-primary pl-4 italic text-foreground">
                  "Do not conform to the pattern of this world, but be transformed by the renewing of your mind."
                  <footer className="text-muted-foreground mt-1">— Romans 12:2</footer>
                </blockquote>
                <p>
                  {t('meditation.infoExplanation', 
                    'Research shows it takes approximately 21 days to form a new habit. Hearing each meditation 3 times helps embed God\'s truth deep in your heart and mind. This practice of repetition mirrors ancient scriptural meditation practices.'
                  )}
                </p>
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={player.loopModeEnabled ? player.stopLoopAll : player.startLoopAll}
          className="gap-2"
          variant={player.loopModeEnabled ? "default" : "outline"}
          data-testid="button-loop-all"
        >
          <RotateCw className={`w-4 h-4 ${player.loopModeEnabled ? 'animate-spin' : ''}`} />
          {player.loopModeEnabled 
            ? t('meditation.stopLoop', 'Stop Loop') 
            : t('meditation.loopAll', 'Loop All')}
        </Button>
        
        {showVoiceUploadPrompt && (
          <Link href="/settings">
            <Button variant="outline" className="gap-2" data-testid="button-upload-voice">
              <Upload className="w-4 h-4" />
              {t('meditation.uploadVoice', 'Upload Your Voice')}
            </Button>
          </Link>
        )}
        
        {showGenerateVoicePrompt && (
          <Link href="/settings">
            <Button variant="default" className="gap-2" data-testid="button-generate-voice">
              <Sparkles className="w-4 h-4" />
              {t('meditation.generateYourVoice', 'Generate Your Voice')}
            </Button>
          </Link>
        )}
      </div>

      {player.currentMeditation && (
        <Card className="border-primary/50 bg-primary/5">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Volume2 className="w-4 h-4 text-primary animate-pulse" />
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">
                    {t('meditation.nowPlaying', 'Now Playing')}
                  </span>
                </div>
                <h3 className="font-semibold text-foreground">
                  {t(`meditation.meditation${player.currentMeditation.id}Title`, player.currentMeditation.title)}
                </h3>
              </div>
              
              <div className="text-right">
                <div className="text-sm font-medium text-primary">
                  {t('meditation.repeat', 'Repeat')} {player.currentRepeat}/{player.totalRepeats}
                </div>
                {player.loopModeEnabled && (
                  <div className="text-xs text-muted-foreground">
                    {player.playlistPosition}/{player.playlistTotal} {t('meditation.inPlaylist', 'in playlist')}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={player.previous}
                disabled={!player.loopModeEnabled}
                data-testid="button-previous-meditation"
              >
                <SkipBack className="w-5 h-5" />
              </Button>
              
              <Button
                variant="default"
                size="icon"
                className="h-12 w-12 rounded-full"
                onClick={player.isPlaying ? player.pause : player.resume}
                data-testid="button-play-pause-meditation"
              >
                {player.isPlaying ? (
                  <Pause className="w-6 h-6" />
                ) : (
                  <Play className="w-6 h-6 ml-0.5" />
                )}
              </Button>
              
              <Button
                variant="ghost"
                size="icon"
                onClick={player.next}
                disabled={!player.loopModeEnabled}
                data-testid="button-next-meditation"
              >
                <SkipForward className="w-5 h-5" />
              </Button>
              
              <Button
                variant="ghost"
                size="icon"
                onClick={player.stop}
                data-testid="button-stop-meditation"
              >
                <Square className="w-5 h-5" />
              </Button>
            </div>

            <Button
              variant="ghost"
              className="w-full justify-between"
              onClick={() => setScriptExpanded(!scriptExpanded)}
              data-testid="button-toggle-script"
            >
              <span className="text-sm">{t('meditation.viewScript', 'View Scripture Text')}</span>
              {scriptExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
            
            {scriptExpanded && (
              <div className="bg-background/50 rounded-lg p-4 text-sm text-muted-foreground leading-relaxed">
                {getMeditationScript(player.currentMeditation, language)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          {t('meditation.allMeditations', 'All Meditations')}
        </h2>
        
        {MEDITATIONS.map((meditation) => (
          <MeditationCard
            key={meditation.id}
            meditation={meditation}
            isActive={player.currentMeditation?.id === meditation.id}
            isPlaying={player.isPlaying && player.currentMeditation?.id === meditation.id}
            onPlay={() => player.play(meditation.id)}
            getCategoryColor={getCategoryColor}
            getCategoryLabel={getCategoryLabel}
            language={language}
            audioUrl={getMeditationAudioUrl(meditation.id)}
          />
        ))}
      </div>
    </div>
  );
}

interface MeditationCardProps {
  meditation: MeditationItem;
  isActive: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  getCategoryColor: (category: string) => string;
  getCategoryLabel: (category: string) => string;
  language: 'en' | 'es' | 'it';
  audioUrl: string;
}

function MeditationCard({ 
  meditation, 
  isActive, 
  isPlaying, 
  onPlay, 
  getCategoryColor,
  getCategoryLabel,
  language,
  audioUrl
}: MeditationCardProps) {
  const { t } = useTranslation();

  const translatedTitle = t(`meditation.meditation${meditation.id}Title`, meditation.title);
  const translatedDesc = t(`meditation.meditation${meditation.id}Desc`, meditation.description);

  const handleDownload = async () => {
    try {
      const response = await fetch(audioUrl);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meditation_${meditation.id}_${language}.mp3`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  return (
    <Card 
      className={`transition-all ${isActive ? 'border-primary ring-1 ring-primary/50' : 'hover-elevate'}`}
      data-testid={`card-meditation-${meditation.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className={getCategoryColor(meditation.category)}>
                {getCategoryLabel(meditation.category)}
              </Badge>
              <span className="text-xs text-muted-foreground">#{meditation.displayOrder}</span>
            </div>
            <h3 className="font-medium text-foreground truncate">{translatedTitle}</h3>
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {translatedDesc}
            </p>
          </div>
          
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDownload}
              title={t('meditation.download', 'Download')}
              data-testid={`button-download-meditation-${meditation.id}`}
            >
              <Download className="w-4 h-4" />
            </Button>
            
            <Button
              variant={isActive ? "default" : "outline"}
              size="icon"
              onClick={onPlay}
              data-testid={`button-play-meditation-${meditation.id}`}
            >
              {isPlaying ? (
                <Volume2 className="w-4 h-4 animate-pulse" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
