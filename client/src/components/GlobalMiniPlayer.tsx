import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { ENABLE_ROOMS } from "@/lib/featureFlags";
import { Play, Pause, X, Loader2, AlertCircle, RotateCcw, RotateCw, Radio, Users } from "lucide-react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { getTitleStyle } from "@/lib/badges";
import { getBookImage, getBookImagePosition } from "@/lib/bookImages";
import { ParticipantRoomPanel } from "@/components/ParticipantRoomPanel";

export function GlobalMiniPlayer() {
  const { t } = useTranslation();
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    isLoading,
    error,
    sleepTimerRemaining,
    suppressMiniPlayer,
    readAlongActive,
    pause,
    resume,
    stop,
    seekRelative,
    setSuppressMiniPlayer,
  } = useGlobalAudio();
  const { role, code, participantCount, hostDisplayName, leaveSession } = useListeningSession();
  const [showRoomPanel, setShowRoomPanel] = useState(false);
  const [location, navigate] = useLocation();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (location !== '/' && location !== '/start') {
      setSuppressMiniPlayer(false);
    }
  }, [location, setSuppressMiniPlayer]);

  const { data: achievements } = useQuery<{ currentTitle?: string }>({
    queryKey: ['/api/achievements'],
    enabled: isAuthenticated,
    staleTime: 60000,
  });

  if (!currentTrack) return null;
  if (suppressMiniPlayer) return null;
  if ((location === '/' || location === '/start') && !readAlongActive) return null;

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTitleClick = () => {
    if (!currentTrack.sourceRoute) return;

    let target = currentTrack.sourceRoute;

    // If sourceRoute is the bare /library path (no book/chapter params), construct
    // the proper URL from the track's own bookName and chapter. This handles legacy
    // sessions and any edge case where query params were lost.
    if (
      target === '/library' &&
      currentTrack.bookName &&
      currentTrack.chapter != null
    ) {
      target = `/library?book=${encodeURIComponent(currentTrack.bookName)}&chapter=${currentTrack.chapter}`;
      console.log(`[MiniPlayer] sourceRoute was bare /library — constructed: ${target}`);
    }

    const ctx = target === '/'
      ? 'today_reading'
      : target.startsWith('/library')
        ? 'audio_bible'
        : 'other';

    console.log(`[MiniPlayer] Tapped — context=${ctx} target=${target} book=${currentTrack.bookName} chapter=${currentTrack.chapter} currentTime=${currentTime.toFixed(1)}s`);

    navigate(target);
  };

  const displayTitle = (currentTrack.bookName && currentTrack.chapter != null)
    ? `${t(`bibleBooks.${currentTrack.bookName}`, currentTrack.bookName)} ${currentTrack.chapter}`
    : currentTrack.title;

  const ts = getTitleStyle(achievements?.currentTitle || 'Seeker');
  const playerShadow = ts.boxShadow
    ? `0 -2px 16px hsl(var(--primary) / 0.08), 0 -16px 40px rgba(0,0,0,0.28), ${ts.boxShadow.replace('0 0 20px', '0 -6px 20px')}`
    : '0 -2px 16px hsl(var(--primary) / 0.08), 0 -16px 40px rgba(0,0,0,0.28)';

  const isParticipant = role === 'participant';
  const isHost = role === 'host';

  return (
    <div
      className={`fixed left-0 right-0 z-[65] ${readAlongActive ? '' : 'mini-player-position'}`}
      style={{
        background: 'hsl(var(--card) / 0.97)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderTop: `1px solid ${ts.borderColor}`,
        boxShadow: playerShadow,
        ...(readAlongActive ? { bottom: 0 } : {}),
      }}
      data-testid="global-mini-player"
    >
      {/* Room banner — participant or host indicator */}
      {ENABLE_ROOMS && (isParticipant || isHost) && code && (
        <div
          className={`flex items-center gap-2 px-4 py-1.5 border-b border-primary/10 ${isParticipant ? 'cursor-pointer active:opacity-80' : ''}`}
          style={{ background: 'hsl(var(--primary) / 0.06)' }}
          onClick={isParticipant ? () => setShowRoomPanel(true) : undefined}
          data-testid="banner-room-mini"
        >
          <Radio className="w-3 h-3 text-primary flex-shrink-0 animate-pulse" />
          <span className="text-xs text-primary/80 flex-1 truncate">
            {isParticipant
              ? `Listening with ${hostDisplayName || 'someone'}`
              : `Hosting room ${code}`}
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="w-3 h-3" />
            {participantCount}
          </span>
          {isParticipant && (
            <span className="text-[10px] text-muted-foreground ml-1 opacity-60">tap</span>
          )}
        </div>
      )}

      {ENABLE_ROOMS && <ParticipantRoomPanel isOpen={showRoomPanel} onClose={() => setShowRoomPanel(false)} />}

      {/* Progress line */}
      <div className="relative h-0.5 w-full bg-muted/40 overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="flex items-center gap-3 px-4 py-2.5 md:px-6">
        {/* Cover art + track info — combined tap target */}
        <div
          className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
          onClick={handleTitleClick}
          data-testid="button-mini-player-navigate"
        >
          <img
            src={getBookImage(currentTrack.bookName || '')}
            alt={currentTrack.bookName || ''}
            className="w-9 h-9 rounded-lg object-cover flex-shrink-0 border border-primary/15"
            style={{ objectPosition: getBookImagePosition(currentTrack.bookName || '') }}
            data-testid="img-mini-player-cover"
          />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate leading-tight" data-testid="text-mini-player-title">
              {displayTitle}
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
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => seekRelative(-15)}
            disabled={isLoading || isParticipant}
            className="w-9 h-9 flex items-center justify-center rounded-full text-foreground/70 hover:text-foreground hover:bg-muted/60 active:scale-90 transition-all disabled:opacity-30"
            data-testid="button-mini-player-rewind"
            aria-label={t('player.rewind')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={isPlaying ? pause : resume}
            disabled={isLoading || isParticipant}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 active:scale-90 shadow-md shadow-primary/30 transition-all disabled:opacity-50"
            data-testid="button-mini-player-play-pause"
            aria-label={isPlaying ? t('player.pause') : t('player.play')}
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
            disabled={isLoading || isParticipant}
            className="w-9 h-9 flex items-center justify-center rounded-full text-foreground/70 hover:text-foreground hover:bg-muted/60 active:scale-90 transition-all disabled:opacity-30"
            data-testid="button-mini-player-forward"
            aria-label={t('player.forward')}
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            onClick={() => { stop(); setSuppressMiniPlayer(true); }}
            disabled={isParticipant}
            className="w-9 h-9 flex items-center justify-center rounded-full text-muted-foreground/60 hover:text-foreground hover:bg-muted/60 active:scale-90 transition-all ml-0.5 disabled:opacity-30"
            data-testid="button-mini-player-dismiss"
            aria-label={t('player.dismiss')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
