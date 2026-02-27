import { useState } from "react";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { Play, Pause, X, Loader2, Book, Sparkles, AlertCircle, RotateCcw, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ShareCard } from "@/components/ShareCard";
import { useAuth } from "@/hooks/use-auth";
import { useProgress } from "@/hooks/use-progress";
import { useLocation } from "wouter";

export function GlobalMiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    isLoading,
    error,
    pause,
    resume,
    stop,
    seekRelative,
  } = useGlobalAudio();
  const { isAuthenticated } = useAuth();
  const { data: userProgress } = useProgress();
  const [shareOpen, setShareOpen] = useState(false);
  const [, setLocation] = useLocation();

  if (!currentTrack) return null;

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const Icon = currentTrack.type === 'scripture' ? Book : Sparkles;

  // Uses .mini-player-position CSS class from index.css for responsive positioning
  // - Mobile: above nav bar with safe area inset
  // - Desktop: bottom-0 with sidebar offset
  return (
    <div 
      className="fixed left-0 right-0 mini-player-position bg-card border-t border-border shadow-lg z-50"
      data-testid="global-mini-player"
    >
      <Progress value={progressPercent} className="h-1 rounded-none" />
      
      <div className="flex items-center gap-3 p-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Icon className="w-5 h-5 text-primary" />
        </div>
        
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => {
            if (currentTrack.sourceRoute) {
              setLocation(currentTrack.sourceRoute);
            }
          }}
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
            </p>
          )}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground hidden sm:block">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <Button
            size="icon"
            variant="ghost"
            onClick={() => seekRelative(-10)}
            disabled={isLoading}
            data-testid="button-mini-player-rewind"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
          
          <Button
            size="icon"
            variant="ghost"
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
          
          {isAuthenticated && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setShareOpen(true)}
              data-testid="button-mini-player-share"
            >
              <Share2 className="w-4 h-4" />
            </Button>
          )}

          <Button
            size="icon"
            variant="ghost"
            onClick={stop}
            data-testid="button-mini-player-stop"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <ShareCard
        open={shareOpen}
        onOpenChange={setShareOpen}
        totalTime={userProgress?.totalScriptureTime || 0}
        readingName={currentTrack?.fullReference || currentTrack?.title}
      />
    </div>
  );
}
