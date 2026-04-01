import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { X, Radio, Users, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { translateBookName } from "@/lib/bookUtils";

interface ParticipantRoomPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ParticipantRoomPanel({ isOpen, onClose }: ParticipantRoomPanelProps) {
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const {
    code,
    role,
    hostDisplayName,
    hostAvatarUrl,
    participantCount,
    hostIsPlaying,
    hostBook,
    hostChapter,
    isConnected,
    isReconnecting,
    leaveSession,
  } = useListeningSession();

  if (!isOpen || role !== 'participant') return null;

  const initials = (hostDisplayName || 'S')
    .split(' ')
    .map((w: string) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const statusLabel = isReconnecting
    ? 'Reconnecting...'
    : !isConnected
    ? 'Disconnected'
    : hostIsPlaying
    ? 'Listening Now'
    : 'Paused';

  const statusColor = isReconnecting || !isConnected
    ? 'rgba(255,180,50,0.85)'
    : hostIsPlaying
    ? 'rgba(74,222,128,0.85)'
    : 'rgba(180,180,180,0.65)';

  const dotColor = isReconnecting || !isConnected ? '#FFAA33' : hostIsPlaying ? '#4ADE80' : '#666';

  const handleLeave = async () => {
    await leaveSession();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative w-full sm:max-w-sm mx-auto border border-border/40 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 z-10"
        style={{ background: 'hsl(220 35% 11%)' }}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          data-testid="button-participant-panel-close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(120,160,255,0.10)', border: '1px solid rgba(120,160,255,0.18)' }}
          >
            <Radio className="w-5 h-5 animate-pulse" style={{ color: 'rgba(120,160,255,0.85)' }} />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Listening Together</h2>
            <p className="text-xs text-muted-foreground">Following {hostDisplayName || 'the host'}</p>
          </div>
        </div>

        {/* Host card */}
        <div
          className="rounded-2xl p-4 mb-4"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
        >
          <div className="flex items-center gap-3 mb-3.5">
            {hostAvatarUrl ? (
              <img
                src={hostAvatarUrl}
                alt={hostDisplayName || 'Host'}
                className="w-12 h-12 rounded-full object-cover flex-shrink-0"
                style={{ border: '2px solid rgba(255,255,255,0.10)' }}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-base font-bold"
                style={{ background: 'rgba(212,175,55,0.12)', color: 'rgba(212,175,55,0.85)', border: '2px solid rgba(212,175,55,0.18)' }}
              >
                {initials}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{hostDisplayName || 'Someone'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                {isReconnecting ? (
                  <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" style={{ color: dotColor }} />
                ) : (
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: dotColor }} />
                )}
                <span className="text-xs" style={{ color: statusColor }}>{statusLabel}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
              <Users className="w-3.5 h-3.5" />
              <span>{participantCount}</span>
            </div>
          </div>

          {/* Current chapter */}
          {(hostBook || hostChapter != null) && (
            <div
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
              style={{ background: 'rgba(212,175,55,0.04)', border: '1px solid rgba(212,175,55,0.11)' }}
            >
              <div
                className="w-1 h-6 rounded-full flex-shrink-0"
                style={{ background: dotColor }}
              />
              <div>
                <p className="text-[10px] uppercase tracking-widest font-semibold text-muted-foreground">Now Playing</p>
                <p className="text-sm font-medium text-foreground mt-0.5">
                  {hostBook ? translateBookName(hostBook, t) : ''} {hostChapter ?? ''}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Info note */}
        <p className="text-[11px] text-center text-muted-foreground mb-4 px-2">
          You are following the host. Audio advances automatically with theirs.
        </p>

        {code && (
          <p className="text-center mb-4">
            <span className="text-[10px] text-muted-foreground">Room </span>
            <span className="text-xs font-mono font-bold tracking-wider text-primary">{code}</span>
          </p>
        )}

        <button
          onClick={handleLeave}
          className="w-full py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          style={{ border: '1px solid rgba(239,68,68,0.20)', background: 'rgba(239,68,68,0.06)', color: 'rgba(239,68,68,0.72)' }}
          data-testid="button-leave-room"
        >
          Leave Room
        </button>
      </div>
    </div>
  );
}
