import { useState, useRef, useEffect, useCallback } from "react";
import { useOffline, useMediaDownload } from "@/hooks/use-offline";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Play, Pause, Repeat, Download, CheckCircle, Loader2, X, Volume2, VolumeX, SkipBack, SkipForward, ListMusic } from "lucide-react";

interface MeditationPlayerProps {
  title: string;
  audioUrl?: string;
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const prevAudioUrlRef = useRef<string | undefined>(audioUrl);
  const { isOnline } = useOffline();
  const { status: downloadStatus, isCached, download } = useMediaDownload(audioUrl);

  useEffect(() => {
    startTimeRef.current = Date.now();

    return () => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (elapsed > 5 && onTimeLogged) {
        onTimeLogged(elapsed);
      }
    };
  }, [onTimeLogged]);

  // Auto-play when audioUrl changes in playlist mode
  useEffect(() => {
    if (isPlaylist && audioUrl && audioUrl !== prevAudioUrlRef.current) {
      prevAudioUrlRef.current = audioUrl;
      // Reset current time display for new track
      setCurrentTime(0);
      setDuration(0);
      // Auto-play the new track after a short delay to allow audio element to load
      const timer = setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.play().then(() => {
            setIsPlaying(true);
          }).catch(console.error);
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [audioUrl, isPlaylist]);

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

        {audioUrl && (
          <>
            <audio ref={audioRef} src={audioUrl} preload="metadata" />
            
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

              <div className="flex justify-center">
                {isCached ? (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle className="w-4 h-4" />
                    <span>Available offline</span>
                  </div>
                ) : downloadStatus === 'downloading' ? (
                  <Button variant="ghost" size="sm" disabled>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Downloading...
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
                    Download for offline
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
