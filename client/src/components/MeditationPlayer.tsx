import { useState, useRef, useEffect, useCallback } from "react";
import { useOffline, useMediaDownload } from "@/hooks/use-offline";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Play, Pause, Repeat, Download, CheckCircle, Loader2, X, Volume2, VolumeX, SkipBack, SkipForward, ListMusic, MicVocal, User } from "lucide-react";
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
  isLoopingPlaylist?: boolean;
  onToggleLoopPlaylist?: () => void;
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
  onPrevious,
  isLoopingPlaylist = false,
  onToggleLoopPlaylist
}: MeditationPlayerProps) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [usePersonalizedVoice, setUsePersonalizedVoice] = useState(!!personalizedAudioUrl);
  const prevActiveAudioUrlRef = useRef<string | undefined>(undefined);
  const wasPlayingRef = useRef<boolean>(false);
  const { isOnline } = useOffline();
  
  const activeAudioUrl = usePersonalizedVoice && personalizedAudioUrl ? personalizedAudioUrl : audioUrl;
  const { status: downloadStatus, isCached, download } = useMediaDownload(activeAudioUrl);

  // Track playing state in a ref for access in effects
  useEffect(() => {
    wasPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Reset voice preference when meditation changes (default to personalized if available)
  useEffect(() => {
    setUsePersonalizedVoice(!!personalizedAudioUrl);
  }, [personalizedAudioUrl, audioUrl]);

  useEffect(() => {
    startTimeRef.current = Date.now();

    return () => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (elapsed > 5 && onTimeLogged) {
        onTimeLogged(elapsed);
      }
    };
  }, [onTimeLogged]);

  // Handle audio source changes (voice toggle or track changes)
  useEffect(() => {
    if (!activeAudioUrl || activeAudioUrl === prevActiveAudioUrlRef.current) return;
    
    const shouldAutoPlay = wasPlayingRef.current || (isPlaylist && prevActiveAudioUrlRef.current !== undefined);
    prevActiveAudioUrlRef.current = activeAudioUrl;
    
    // Reset state and load new audio
    setCurrentTime(0);
    setDuration(0);
    
    if (audioRef.current) {
      audioRef.current.load();
      
      // Auto-play if we were playing or in playlist mode with existing track
      if (shouldAutoPlay) {
        const timer = setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.play().then(() => {
              setIsPlaying(true);
            }).catch(console.error);
          }
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [activeAudioUrl, isPlaylist]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration);
    const handleEnded = () => {
      if (isLooping) {
        return;
      }
      if (isPlaylist && hasNext && onNext) {
        onNext();
      } else if (isPlaylist && isLoopingPlaylist && onNext) {
        // Loop back to the first meditation
        onNext();
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [isLooping, isPlaylist, hasNext, onNext, isLoopingPlaylist]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = isLooping;
    }
  }, [isLooping]);

  const togglePlay = useCallback(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(console.error);
      }
      setIsPlaying(!isPlaying);
    }
  }, [isPlaying]);

  const toggleMute = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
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
      <CardContent className="flex-1 flex flex-col p-6 max-w-2xl mx-auto w-full">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-display font-bold text-primary">{title}</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            data-testid="button-close-player"
          >
            <X className="w-6 h-6" />
          </Button>
        </div>

        <div className="flex-1 overflow-auto mb-6">
          <div className="prose prose-lg dark:prose-invert max-w-none">
            <p className="text-foreground/80 leading-relaxed whitespace-pre-wrap">{script}</p>
          </div>
        </div>

        {activeAudioUrl && (
          <>
            <audio ref={audioRef} src={activeAudioUrl} preload="metadata" />
            
            <div className="space-y-4">
              <Progress value={progressPercent} className="h-2" />
              
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>

              {isPlaylist && (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-2">
                  <ListMusic className="w-4 h-4" />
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
                  data-testid="button-toggle-play"
                >
                  {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 fill-current" />}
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

                <Button
                  variant={isLooping ? "default" : "ghost"}
                  size="icon"
                  onClick={() => setIsLooping(!isLooping)}
                  data-testid="button-toggle-loop"
                  title="Loop current meditation"
                >
                  <Repeat className="w-5 h-5" />
                </Button>

                {isPlaylist && onToggleLoopPlaylist && (
                  <Button
                    variant={isLoopingPlaylist ? "default" : "ghost"}
                    size="icon"
                    onClick={onToggleLoopPlaylist}
                    data-testid="button-toggle-loop-all"
                    title="Loop all meditations"
                  >
                    <ListMusic className="w-5 h-5" />
                  </Button>
                )}
              </div>

              {/* Voice Toggle - only show if personalized voice is available */}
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
          </>
        )}

        {!audioUrl && (
          <div className="text-center py-8 text-muted-foreground">
            <p>No audio available. Read the meditation above to center yourself.</p>
          </div>
        )}

        {isLooping && (
          <div className="text-center text-sm text-primary mt-4 animate-pulse">
            Loop enabled - meditation will repeat continuously
          </div>
        )}

        {isLoopingPlaylist && !isLooping && (
          <div className="text-center text-sm text-primary mt-4 animate-pulse">
            Loop All enabled - playlist will repeat from the beginning
          </div>
        )}
      </CardContent>
    </Card>
  );
}
