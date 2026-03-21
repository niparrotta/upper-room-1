import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { Play, Pause, X, Loader2, BookOpen, AlertCircle, RotateCcw, RotateCw } from "lucide-react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { getTitleStyle } from "@/lib/badges";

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
  const { isAuthenticated } = useAuth();
  const { data: achievements } = useQuery<{ currentTitle?: string }>({
    queryKey: ['/api/achievements'],
    enabled: isAuthenticated,
    staleTime: 60000,
  });

  if (!currentTrack) return null;
  if (location === '/' || location === '/start') return null;
  if (location.startsWith('/library') && currentTrack.sourceRoute === location) return null;

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTitleClick = () => {
    // For Library tracks, always navigate to the exact chapter currently playing
    // (sourceRoute may point to where playback started, not the current chapter)
    if (currentTrack.sourceRoute?.startsWith('/library') && currentTrack.bookName && currentTrack.chapter) {
      navigate(`/library?book=${encodeURIComponent(currentTrack.bookName)}&chapter=${currentTrack.chapter}`);
      return;
    }
    if (currentTrack.sourceRoute) {
      navigate(currentTrack.sourceRoute);
    }
  };

  const ts = getTitleStyle(achievements?.currentTitle || 'Seeker');
  const playerShadow = ts.boxShadow
    ? `0 -2px 16px hsl(var(--primary) / 0.08), 0 -16px 40px rgba(0,0,0,0.28), ${ts.boxShadow.replace('0 0 20px', '0 -6px 20px')}`
    : '0 -2px 16px hsl(var(--primary) / 0.08), 0 -16px 40px rgba(0,0,0,0.28)';

  return (
    <div
      className="fixed left-0 right-0 mini-player-position z-50"
      style={{
        background: 'hsl(var(--card) / 0.97)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderTop: `1px solid ${ts.borderColor}`,
        boxShadow: playerShadow,
      }}
      data-testid="global-mini-player"
    >
      {/* Progress line — gold, full-bleed, flush at the very top */}
      <div className="relative h-0.5 w-full bg-muted/40 overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="flex items-center gap-3 px-4 py-2.5 md:px-6">
        {/* Book icon */}
        <div className="w-8 h-8 rounded-lg bg-primary/12 border border-primary/15 flex items-center justify-center flex-shrink-0">
          <BookOpen className="w-4 h-4 text-primary" />
        </div>

        {/* Track info */}
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={handleTitleClick}
          data-testid="button-mini-player-navigate"
        >
          <p className="font-semibold text-sm text-foreground truncate leading-tight" data-testid="text-mini-player-title">
            {currentTrack.title}
          </p>
          {error ? (
            <p className="text-xs text-destructive flex items-center gap-1 truncate mt-0.5">
              <AlertCircle className="w-3 h-3 flex-shrink-0" />
              {error}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground/60 truncate mt-0.5 tabular-nums">
              {duration > 0
                ? `${formatTime(currentTime)} / ${formatTime(duration)}`
                : currentTrack.subtitle ?? ''}
              {sleepTimerRemaining !== null && (
                <span className="text-primary ml-2 font-medium">
                  {formatTime(sleepTimerRemaining)}
                </span>
              )}
            </p>
          )}
        </div>

        {/* Controls — three balanced icon buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => seekRelative(-15)}
            disabled={isLoading}
            className="w-9 h-9 flex items-center justify-center rounded-full text-foreground/70 hover:text-foreground hover:bg-muted/60 active:scale-90 transition-all disabled:opacity-30"
            data-testid="button-mini-player-rewind"
            aria-label="Rewind 15 seconds"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={isPlaying ? pause : resume}
            disabled={isLoading}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 active:scale-90 shadow-md shadow-primary/30 transition-all disabled:opacity-50"
            data-testid="button-mini-player-play-pause"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={() => seekRelative(15)}
            disabled={isLoading}
            className="w-9 h-9 flex items-center justify-center rounded-full text-foreground/70 hover:text-foreground hover:bg-muted/60 active:scale-90 transition-all disabled:opacity-30"
            data-testid="button-mini-player-forward"
            aria-label="Skip 15 seconds"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            onClick={stop}
            className="w-9 h-9 flex items-center justify-center rounded-full text-muted-foreground/60 hover:text-foreground hover:bg-muted/60 active:scale-90 transition-all ml-0.5"
            data-testid="button-mini-player-stop"
            aria-label="Stop"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
