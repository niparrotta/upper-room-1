import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { Play, Pause, X, Loader2, Book, AlertCircle, RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useLocation } from "wouter";

export function GlobalMiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    isLoading,
    error,
    sleepTimerRemaining,
    pause,
    resume,
    stop,
    seekRelative,
  } = useGlobalAudio();
  const [location, navigate] = useLocation();

  if (!currentTrack) return null;
  if (location === '/' || location === '/start') return null;
  if (location.startsWith('/library') && currentTrack.sourceRoute === location) return null;

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatSleepRemaining = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTitleClick = () => {
    if (currentTrack.sourceRoute) {
      navigate(currentTrack.sourceRoute);
    }
  };

  return (
    <div
      className="fixed left-0 right-0 mini-player-position bg-card/95 backdrop-blur-sm border-t border-border/50 shadow-md z-50"
      data-testid="global-mini-player"
    >
      <Progress value={progressPercent} className="h-0.5 rounded-none" />

      <div className="flex items-center gap-2 px-3 py-1.5">
        <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Book className="w-4 h-4 text-primary" />
        </div>

        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={handleTitleClick}
          data-testid="button-mini-player-navigate"
        >
          <p className="font-medium text-sm text-foreground truncate" data-testid="text-mini-player-title">
            {currentTrack.title}
          </p>
          {error ? (
            <p className="text-xs text-destructive flex items-center gap-1 truncate">
              <AlertCircle className="w-3 h-3 flex-shrink-0" />
              {error}
            </p>
          ) : currentTrack.subtitle && (
            <p className="text-xs text-muted-foreground truncate">
              {currentTrack.subtitle}
              {sleepTimerRemaining !== null && (
                <span className="text-primary ml-2">
                  {formatSleepRemaining(sleepTimerRemaining)}
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          <span className="text-[10px] text-muted-foreground hidden sm:block mr-1">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <Button
            size="icon"
            variant="ghost"
            className="w-8 h-8"
            onClick={() => seekRelative(-15)}
            disabled={isLoading}
            data-testid="button-mini-player-rewind"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>

          <Button
            size="icon"
            variant="ghost"
            className="w-8 h-8"
            onClick={isPlaying ? pause : resume}
            disabled={isLoading}
            data-testid="button-mini-player-play-pause"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5" />
            )}
          </Button>

          <Button
            size="icon"
            variant="ghost"
            className="w-8 h-8"
            onClick={() => seekRelative(15)}
            disabled={isLoading}
            data-testid="button-mini-player-forward"
          >
            <RotateCw className="w-4 h-4" />
          </Button>

          <Button
            size="icon"
            variant="ghost"
            className="w-8 h-8"
            onClick={stop}
            data-testid="button-mini-player-stop"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
