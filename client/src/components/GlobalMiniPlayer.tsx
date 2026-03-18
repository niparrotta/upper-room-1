import { useState, useRef, useEffect } from "react";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { Play, Pause, X, Loader2, Book, Sparkles, AlertCircle, RotateCcw, RotateCw, Share2, ChevronUp, ChevronDown, Moon, Gauge, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { ShareCard } from "@/components/ShareCard";
import { useAuth } from "@/hooks/use-auth";
import { useProgress } from "@/hooks/use-progress";
import { useLocation } from "wouter";

const AMBIENT_OPTIONS = [
  { label: "Off", value: null },
  { label: "Rain", value: "https://cdn.pixabay.com/audio/2022/03/10/audio_e158dbe6d0.mp3" },
  { label: "Nature", value: "https://cdn.pixabay.com/audio/2022/03/24/audio_ebe87e9e55.mp3" },
  { label: "Focus", value: "https://cdn.pixabay.com/audio/2022/01/18/audio_d0c6ff1f47.mp3" },
];

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];
const SLEEP_OPTIONS = [
  { label: "Off", value: null },
  { label: "5 min", value: 5 },
  { label: "10 min", value: 10 },
  { label: "15 min", value: 15 },
  { label: "30 min", value: 30 },
];

export function GlobalMiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    isLoading,
    error,
    playbackRate,
    sleepTimerRemaining,
    pause,
    resume,
    stop,
    seek,
    seekRelative,
    setPlaybackRate,
    setSleepTimer,
  } = useGlobalAudio();
  const { isAuthenticated } = useAuth();
  const { data: userProgress } = useProgress();
  const [shareOpen, setShareOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [, setLocation] = useLocation();
  const [selectedAmbient, setSelectedAmbient] = useState<string | null>(null);
  const [ambientVolume, setAmbientVolume] = useState(30);
  const ambientRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (selectedAmbient) {
      if (!ambientRef.current) {
        ambientRef.current = new Audio();
        ambientRef.current.loop = true;
      }
      ambientRef.current.src = selectedAmbient;
      ambientRef.current.volume = ambientVolume / 100;
      ambientRef.current.play().catch(() => {});
    } else {
      if (ambientRef.current) {
        ambientRef.current.pause();
        ambientRef.current.src = '';
      }
    }
    return () => {
      if (!selectedAmbient && ambientRef.current) {
        ambientRef.current.pause();
      }
    };
  }, [selectedAmbient]);

  useEffect(() => {
    if (ambientRef.current) {
      ambientRef.current.volume = ambientVolume / 100;
    }
  }, [ambientVolume]);

  if (!currentTrack) return null;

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

  const handleSeek = (value: number[]) => {
    if (duration > 0) {
      const newTime = (value[0] / 100) * duration;
      seek(newTime);
    }
  };

  const Icon = currentTrack.type === 'scripture' ? Book : Sparkles;

  if (expanded) {
    return (
      <div
        className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col"
        data-testid="expanded-player"
      >
        <div className="flex items-center justify-between p-4">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setExpanded(false)}
            data-testid="button-expanded-player-collapse"
          >
            <ChevronDown className="w-5 h-5" />
          </Button>
          <p className="text-sm text-muted-foreground">Now Playing</p>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => { stop(); setExpanded(false); }}
            data-testid="button-expanded-player-stop"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-8 gap-8">
          <div className="w-32 h-32 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Icon className="w-16 h-16 text-primary" />
          </div>

          <div className="text-center w-full max-w-sm">
            <h2
              className="text-lg font-semibold text-foreground truncate cursor-pointer"
              onClick={() => {
                if (currentTrack.sourceRoute) {
                  setExpanded(false);
                  setLocation(currentTrack.sourceRoute);
                }
              }}
              data-testid="text-expanded-player-title"
            >
              {currentTrack.title}
            </h2>
            {error ? (
              <p className="text-sm text-destructive flex items-center justify-center gap-1 mt-1">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </p>
            ) : currentTrack.subtitle && (
              <p className="text-sm text-muted-foreground mt-1">{currentTrack.subtitle}</p>
            )}
          </div>

          <div className="w-full max-w-sm">
            <Slider
              value={[progressPercent]}
              onValueChange={handleSeek}
              max={100}
              step={0.1}
              className="cursor-pointer"
              data-testid="slider-expanded-player-progress"
            />
            <div className="flex justify-between text-xs text-muted-foreground mt-2">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Button
              size="icon"
              variant="ghost"
              className="w-12 h-12"
              onClick={() => seekRelative(-15)}
              disabled={isLoading}
              data-testid="button-expanded-player-rewind"
            >
              <RotateCcw className="w-6 h-6" />
            </Button>

            <Button
              size="icon"
              className="w-16 h-16 rounded-full bg-primary hover:bg-primary/90"
              onClick={isPlaying ? pause : resume}
              disabled={isLoading}
              data-testid="button-expanded-player-play-pause"
            >
              {isLoading ? (
                <Loader2 className="w-8 h-8 text-primary-foreground animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-8 h-8 text-primary-foreground" />
              ) : (
                <Play className="w-8 h-8 text-primary-foreground ml-1" />
              )}
            </Button>

            <Button
              size="icon"
              variant="ghost"
              className="w-12 h-12"
              onClick={() => seekRelative(15)}
              disabled={isLoading}
              data-testid="button-expanded-player-forward"
            >
              <RotateCw className="w-6 h-6" />
            </Button>
          </div>

          <div className="w-full max-w-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Gauge className="w-4 h-4" />
                <span>Speed</span>
              </div>
              <div className="flex gap-1">
                {SPEED_OPTIONS.map(speed => (
                  <button
                    key={speed}
                    onClick={() => setPlaybackRate(speed)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      playbackRate === speed
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                    data-testid={`button-speed-${speed}`}
                  >
                    {speed}x
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Moon className="w-4 h-4" />
                <span>Sleep Timer</span>
                {sleepTimerRemaining !== null && (
                  <span className="text-primary text-xs">
                    {formatSleepRemaining(sleepTimerRemaining)}
                  </span>
                )}
              </div>
              <div className="flex gap-1">
                {SLEEP_OPTIONS.map(opt => (
                  <button
                    key={opt.label}
                    onClick={() => setSleepTimer(opt.value)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      (opt.value === null && sleepTimerRemaining === null) ||
                      (opt.value !== null && sleepTimerRemaining !== null && sleepTimerRemaining > (opt.value - 1) * 60 && sleepTimerRemaining <= opt.value * 60)
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                    data-testid={`button-sleep-${opt.label.replace(' ', '-')}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between w-full max-w-sm">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Wind className="w-4 h-4" />
              <span>Ambient</span>
            </div>
            <div className="flex gap-1">
              {AMBIENT_OPTIONS.map(opt => (
                <button
                  key={opt.label}
                  onClick={() => setSelectedAmbient(opt.value)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    selectedAmbient === opt.value
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                  data-testid={`button-ambient-${opt.label.toLowerCase()}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {selectedAmbient && (
            <div className="flex items-center gap-3 w-full max-w-sm">
              <span className="text-xs text-muted-foreground w-12">Volume</span>
              <Slider
                value={[ambientVolume]}
                onValueChange={(v) => setAmbientVolume(v[0])}
                max={100}
                min={0}
                step={5}
                className="flex-1 cursor-pointer"
                data-testid="slider-ambient-volume"
              />
              <span className="text-xs text-muted-foreground w-8 text-right">{ambientVolume}%</span>
            </div>
          )}

          {isAuthenticated && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShareOpen(true)}
              className="gap-2"
              data-testid="button-expanded-player-share"
            >
              <Share2 className="w-4 h-4" />
              Share
            </Button>
          )}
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
          onClick={() => setExpanded(true)}
          data-testid="button-mini-player-expand"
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
            onClick={() => setExpanded(true)}
            data-testid="button-mini-player-expand-icon"
          >
            <ChevronUp className="w-4 h-4" />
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

      <ShareCard
        open={shareOpen}
        onOpenChange={setShareOpen}
        totalTime={userProgress?.totalScriptureTime || 0}
        readingName={currentTrack?.fullReference || currentTrack?.title}
      />
    </div>
  );
}
