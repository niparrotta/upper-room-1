import { useState, useRef, useEffect, useCallback } from "react";
import { useOffline, useMediaDownload } from "@/hooks/use-offline";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Play, Pause, Repeat, Download, CheckCircle, Loader2, X, Volume2, VolumeX, SkipBack, SkipForward, MicVocal, User, AlertCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

interface MeditationPlayerProps {
  title: string;
  audioUrl?: string;
  personalizedAudioUrl?: string;
  script: string;
  onClose: () => void;
  onTimeLogged?: (seconds: number) => void;
  isPlaylist?: boolean;
  currentIndex?: number;
  totalItems?: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
  onNext?: () => void;
  onPrevious?: () => void;
}

export function MeditationPlayer({ 
  title, 
  audioUrl, 
  personalizedAudioUrl,
  script, 
  onClose, 
  onTimeLogged,
  isPlaylist = false,
  currentIndex = 0,
  totalItems = 0,
  hasNext = false,
  hasPrevious = false,
  onNext,
  onPrevious
}: MeditationPlayerProps) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [usePersonalizedVoice, setUsePersonalizedVoice] = useState(!!personalizedAudioUrl);
  const [playCount, setPlayCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const { isOnline } = useOffline();
  
  const PLAYS_PER_MEDITATION = 3;
  
  const activeAudioUrl = usePersonalizedVoice && personalizedAudioUrl ? personalizedAudioUrl : audioUrl;
  const { status: downloadStatus, isCached, download } = useMediaDownload(activeAudioUrl);

  // Reset voice preference and play count when meditation changes
  useEffect(() => {
    setUsePersonalizedVoice(!!personalizedAudioUrl);
    setPlayCount(0);
  }, [personalizedAudioUrl, audioUrl, currentIndex]);

  // Track time spent for logging
  useEffect(() => {
    startTimeRef.current = Date.now();
    return () => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (elapsed > 5 && onTimeLogged) {
        onTimeLogged(elapsed);
      }
    };
  }, [onTimeLogged]);

  // Setup audio element when URL changes
  useEffect(() => {
    if (!activeAudioUrl) return;

    // Create new audio element for each track
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = 1;
    audioRef.current = audio;

    // Reset state
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    setIsLoading(true);
    setIsPlaying(false);

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      console.log('[MeditationPlayer] Metadata loaded, duration:', audio.duration);
      setDuration(audio.duration);
      setIsLoading(false);
    };
    const handleCanPlay = () => {
      console.log('[MeditationPlayer] Can play');
      setIsLoading(false);
    };
    const handlePlay = () => {
      console.log('[MeditationPlayer] Playing');
      setIsPlaying(true);
      setIsLoading(false);
    };
    const handlePause = () => {
      console.log('[MeditationPlayer] Paused');
      setIsPlaying(false);
    };
    const handleEnded = () => {
      console.log('[MeditationPlayer] Ended, playCount:', playCount);
      const newPlayCount = playCount + 1;
      
      if (newPlayCount < PLAYS_PER_MEDITATION) {
        setPlayCount(newPlayCount);
        audio.currentTime = 0;
        audio.play().catch(console.error);
      } else {
        setPlayCount(0);
        if (isPlaylist && onNext) {
          onNext();
        } else {
          setIsPlaying(false);
        }
      }
    };
    const handleError = () => {
      const err = audio.error;
      console.error('[MeditationPlayer] Error:', err?.code, err?.message);
      setAudioError('Audio failed to load. Please try again.');
      setIsLoading(false);
      setIsPlaying(false);
    };
    const handleWaiting = () => {
      console.log('[MeditationPlayer] Buffering...');
      setIsLoading(true);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('waiting', handleWaiting);

    // Set source and start loading
    audio.src = activeAudioUrl;
    console.log('[MeditationPlayer] Loading audio:', activeAudioUrl);

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('waiting', handleWaiting);
    };
  }, [activeAudioUrl, isPlaylist, onNext, playCount]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      console.error('[MeditationPlayer] No audio element');
      return;
    }
    
    console.log('[MeditationPlayer] togglePlay, isPlaying:', isPlaying);
    setAudioError(null);
    
    if (isPlaying) {
      audio.pause();
    } else {
      setIsLoading(true);
      audio.volume = 1; // Ensure volume is up
      audio.muted = isMuted;
      
      audio.play()
        .then(() => {
          console.log('[MeditationPlayer] Play successful');
          setIsLoading(false);
        })
        .catch((err) => {
          console.error('[MeditationPlayer] Play failed:', err.name, err.message);
          setIsLoading(false);
          
          if (err.name === 'NotAllowedError') {
            setAudioError('Tap anywhere first to enable audio, then try again');
          } else if (err.name !== 'AbortError') {
            setAudioError('Failed to play audio');
          }
        });
    }
  }, [isPlaying, isMuted]);

  const toggleMute = useCallback(() => {
    if (audioRef.current) {
      const newMuted = !isMuted;
      audioRef.current.muted = newMuted;
      setIsMuted(newMuted);
    }
  }, [isMuted]);

  const formatTime = (time: number): string => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <Card className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex flex-col">
      <CardContent className="flex flex-col p-4 sm:p-6 max-w-2xl mx-auto w-full h-full">
        {/* Header */}
        <div className="flex justify-between items-center mb-2 flex-shrink-0">
          <h2 className="text-base sm:text-lg font-display font-semibold text-primary line-clamp-1">{title}</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            data-testid="button-close-player"
            className="flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Script text */}
        <div className="flex-1 overflow-auto mb-4 min-h-0 max-h-[40vh] sm:max-h-[50vh]">
          <div className="prose prose-sm sm:prose-lg dark:prose-invert max-w-none">
            <p className="text-foreground/80 leading-relaxed whitespace-pre-wrap">{script}</p>
          </div>
        </div>

        {/* Error display */}
        {audioError && (
          <div className="flex items-center gap-2 p-3 mb-4 bg-destructive/10 text-destructive rounded-md" data-testid="audio-error">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm">{audioError}</span>
          </div>
        )}

        {/* Controls section */}
        {activeAudioUrl && (
          <div className="space-y-3 flex-shrink-0 pb-safe">
            <Progress value={progressPercent} className="h-2" />
            
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>

            {isPlaylist && (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-2">
                <span>Playing {currentIndex + 1} of {totalItems}</span>
              </div>
            )}

            <div className="flex items-center justify-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleMute}
                data-testid="button-toggle-mute"
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </Button>

              {isPlaylist && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onPrevious}
                  disabled={!hasPrevious}
                  data-testid="button-previous"
                >
                  <SkipBack className="w-5 h-5" />
                </Button>
              )}

              <Button
                size="icon"
                className="w-14 h-14"
                onClick={togglePlay}
                disabled={isLoading && !isPlaying}
                data-testid="button-toggle-play"
              >
                {isLoading && !isPlaying ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-6 h-6" />
                ) : (
                  <Play className="w-6 h-6 fill-current" />
                )}
              </Button>

              {isPlaylist && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onNext}
                  disabled={!hasNext}
                  data-testid="button-next"
                >
                  <SkipForward className="w-5 h-5" />
                </Button>
              )}

              {/* Play count indicator */}
              <div className="flex items-center gap-1 px-2 py-1 bg-muted rounded-full text-sm" data-testid="play-count-indicator">
                <Repeat className="w-4 h-4" />
                <span>{playCount + 1}/{PLAYS_PER_MEDITATION}</span>
              </div>
            </div>

            {/* Voice Toggle */}
            {personalizedAudioUrl && audioUrl && (
              <div className="flex items-center justify-center gap-2 pt-2 border-t border-border">
                <span className="text-sm text-muted-foreground mr-2">{t('meditations.voiceLabel', 'Voice:')}</span>
                <div className="flex rounded-full bg-muted p-1">
                  <button
                    onClick={() => setUsePersonalizedVoice(false)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                      !usePersonalizedVoice 
                        ? 'bg-primary text-primary-foreground shadow-sm' 
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    data-testid="button-use-default-voice"
                  >
                    <User className="w-3.5 h-3.5" />
                    {t('meditations.defaultVoice', 'Default')}
                  </button>
                  <button
                    onClick={() => setUsePersonalizedVoice(true)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                      usePersonalizedVoice 
                        ? 'bg-primary text-primary-foreground shadow-sm' 
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    data-testid="button-use-my-voice"
                  >
                    <MicVocal className="w-3.5 h-3.5" />
                    {t('meditations.myVoice', 'My Voice')}
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-center">
              {isCached ? (
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <CheckCircle className="w-4 h-4" />
                  <span>{t('meditations.availableOffline', 'Available offline')}</span>
                </div>
              ) : downloadStatus === 'downloading' ? (
                <Button variant="ghost" size="sm" disabled>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t('meditations.downloading', 'Downloading...')}
                </Button>
              ) : (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={download}
                  disabled={!isOnline}
                  data-testid="button-download-meditation"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {t('meditations.downloadOffline', 'Download for offline')}
                </Button>
              )}
            </div>
          </div>
        )}

        {!audioUrl && (
          <div className="text-center py-8 text-muted-foreground">
            <p>No audio available. Read the meditation above to center yourself.</p>
          </div>
        )}

        {isPlaylist && (
          <div className="text-center text-sm text-muted-foreground mt-4">
            {t('meditations.playCountStatus', 'Each meditation plays {{plays}} times', { plays: PLAYS_PER_MEDITATION })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
