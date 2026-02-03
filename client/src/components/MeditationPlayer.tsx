import { useState, useRef, useEffect, useCallback } from "react";
import { useOffline, useMediaDownload } from "@/hooks/use-offline";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Play, Pause, Repeat, Download, CheckCircle, Loader2, X, Volume2, VolumeX, SkipBack, SkipForward, MicVocal, User } from "lucide-react";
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
  const [playCount, setPlayCount] = useState(0); // Track how many times current meditation has played (0, 1, 2)
  const [isLoading, setIsLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const prevActiveAudioUrlRef = useRef<string | undefined>(undefined);
  const wasPlayingRef = useRef<boolean>(false);
  const pendingPlayRef = useRef<boolean>(false); // Track if we're waiting for canplay to play
  const { isOnline } = useOffline();
  
  const PLAYS_PER_MEDITATION = 3;
  const audioUnlockedRef = useRef<boolean>(false);
  
  const activeAudioUrl = usePersonalizedVoice && personalizedAudioUrl ? personalizedAudioUrl : audioUrl;
  const { status: downloadStatus, isCached, download } = useMediaDownload(activeAudioUrl);

  // Track playing state in a ref for access in effects
  useEffect(() => {
    wasPlayingRef.current = isPlaying;
  }, [isPlaying]);
  
  // Safari/macOS audio unlock: Play/pause to unlock audio context on first interaction
  useEffect(() => {
    const unlockAudio = () => {
      if (audioUnlockedRef.current || !audioRef.current) return;
      
      const audio = audioRef.current;
      // Safari requires a play() call from user gesture to unlock audio
      audio.volume = 0;
      audio.play().then(() => {
        audio.pause();
        audio.volume = 1;
        audio.currentTime = 0;
        audioUnlockedRef.current = true;
        console.log('[MeditationPlayer] Audio unlocked for Safari/macOS');
      }).catch(() => {
        // Expected to fail if no src or not ready yet
        console.log('[MeditationPlayer] Audio unlock attempt (may retry)');
      });
      
      document.removeEventListener('click', unlockAudio);
      document.removeEventListener('touchstart', unlockAudio);
    };
    
    document.addEventListener('click', unlockAudio, { once: true });
    document.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    
    return () => {
      document.removeEventListener('click', unlockAudio);
      document.removeEventListener('touchstart', unlockAudio);
    };
  }, []);

  // Reset voice preference and play count when meditation changes
  useEffect(() => {
    setUsePersonalizedVoice(!!personalizedAudioUrl);
    setPlayCount(0); // Reset play count when meditation changes
  }, [personalizedAudioUrl, audioUrl, currentIndex]);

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
    
    // Reset state for new audio
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    
    if (audioRef.current) {
      const audio = audioRef.current;
      
      // Auto-play if we were playing or in playlist mode with existing track
      if (shouldAutoPlay) {
        setIsLoading(true);
        pendingPlayRef.current = true;
        audio.load();
        audio.play().then(() => {
          pendingPlayRef.current = false;
          setIsLoading(false);
        }).catch((err) => {
          console.error('[MeditationPlayer] Auto-play failed:', err);
          // Will retry via canplay event
        });
      } else {
        audio.load();
      }
    }
  }, [activeAudioUrl, isPlaylist]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration);
    const handleEnded = () => {
      // Each meditation plays 3 times before moving to next
      const newPlayCount = playCount + 1;
      
      if (newPlayCount < PLAYS_PER_MEDITATION) {
        // Replay the same meditation
        setPlayCount(newPlayCount);
        audio.currentTime = 0;
        audio.play().catch(console.error);
      } else {
        // Finished 3 plays, move to next meditation
        setPlayCount(0);
        if (isPlaylist && onNext) {
          // onNext handles looping back to first meditation after last one
          onNext();
        } else {
          setIsPlaying(false);
        }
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
  }, [isPlaylist, onNext, playCount, PLAYS_PER_MEDITATION]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      console.error('[MeditationPlayer] No audio element');
      return;
    }
    
    console.log('[MeditationPlayer] togglePlay called, isPlaying:', isPlaying, 'src:', audio.src);
    
    if (isPlaying) {
      audio.pause();
    } else {
      setAudioError(null);
      pendingPlayRef.current = true;
      
      // Ensure src is set and play directly (don't call load() which resets)
      const playPromise = audio.play();
      
      if (playPromise !== undefined) {
        playPromise.then(() => {
          console.log('[MeditationPlayer] Play promise resolved');
          pendingPlayRef.current = false;
        }).catch((err) => {
          console.error('[MeditationPlayer] Play failed:', err.name, err.message);
          if (err.name === 'NotAllowedError') {
            setAudioError('Click to play');
            pendingPlayRef.current = false;
          } else if (err.name === 'AbortError') {
            // AbortError means audio wasn't ready - canplay will retry
            console.log('[MeditationPlayer] AbortError - waiting for canplay');
            // But set a timeout fallback in case canplay never fires
            setTimeout(() => {
              if (pendingPlayRef.current) {
                console.log('[MeditationPlayer] Timeout reached, clearing pending');
                pendingPlayRef.current = false;
              }
            }, 5000);
          } else {
            // Other errors - clear pending state
            setAudioError(`Error: ${err.message || err.name}`);
            pendingPlayRef.current = false;
          }
        });
      }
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
      <CardContent className="flex flex-col p-4 sm:p-6 max-w-2xl mx-auto w-full h-full">
        {/* Header - fixed at top, compact */}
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

        {/* Script text - scrollable area with max height */}
        <div className="flex-1 overflow-auto mb-4 min-h-0 max-h-[40vh] sm:max-h-[50vh]">
          <div className="prose prose-sm sm:prose-lg dark:prose-invert max-w-none">
            <p className="text-foreground/80 leading-relaxed whitespace-pre-wrap">{script}</p>
          </div>
        </div>

        {/* Controls section - always visible at bottom */}
        {activeAudioUrl && (
          <>
            <audio 
              ref={audioRef} 
              src={activeAudioUrl} 
              preload="metadata"
              playsInline
              onLoadStart={() => {
                console.log('[MeditationPlayer] Audio load started:', activeAudioUrl);
              }}
              onLoadedMetadata={() => {
                console.log('[MeditationPlayer] Metadata loaded, duration:', audioRef.current?.duration);
              }}
              onPlay={() => {
                console.log('[MeditationPlayer] Audio playing');
                setIsPlaying(true);
                setIsLoading(false);
                pendingPlayRef.current = false;
              }}
              onPause={() => {
                console.log('[MeditationPlayer] Audio paused');
                setIsPlaying(false);
              }}
              onCanPlay={() => {
                console.log('[MeditationPlayer] Can play, pending:', pendingPlayRef.current);
                // If we were waiting for canplay to play, try now
                if (pendingPlayRef.current && audioRef.current) {
                  audioRef.current.play().then(() => {
                    pendingPlayRef.current = false;
                    setIsLoading(false);
                  }).catch((err) => {
                    console.error('[MeditationPlayer] Play after canplay failed:', err);
                  });
                } else {
                  // Audio is ready, no longer loading
                  setIsLoading(false);
                }
              }}
              onError={(e) => {
                const audio = e.currentTarget as HTMLAudioElement;
                const error = audio.error;
                console.error('[MeditationPlayer] Audio error:', {
                  code: error?.code,
                  message: error?.message,
                  src: audio.src
                });
                setAudioError('Audio failed to load');
                setIsLoading(false);
                setIsPlaying(false);
                pendingPlayRef.current = false;
              }}
              onWaiting={() => {
                console.log('[MeditationPlayer] Audio waiting/buffering');
                // Only show loading if we're trying to play
                if (isPlaying || pendingPlayRef.current) {
                  setIsLoading(true);
                }
              }}
              onStalled={() => {
                console.log('[MeditationPlayer] Audio stalled');
              }}
            />
            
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
                  data-testid="button-toggle-play"
                >
                  {isPlaying ? (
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

                {/* Play count indicator - shows which play of 3 we're on */}
                <div className="flex items-center gap-1 px-2 py-1 bg-muted rounded-full text-sm" data-testid="play-count-indicator">
                  <Repeat className="w-4 h-4" />
                  <span>{playCount + 1}/{PLAYS_PER_MEDITATION}</span>
                </div>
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

        {isPlaylist && (
          <div className="text-center text-sm text-muted-foreground mt-4">
            {t('meditations.playCountStatus', 'Each meditation plays {{plays}} times', { plays: PLAYS_PER_MEDITATION })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
