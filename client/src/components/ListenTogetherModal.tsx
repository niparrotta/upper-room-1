import { useState, useEffect } from "react";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { X, Copy, Check, Users, Radio, StopCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

interface ListenTogetherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ListenTogetherModal({ isOpen, onClose }: ListenTogetherModalProps) {
  const { t } = useTranslation();
  const { code, role, participantCount, startSession, endSession } = useListeningSession();
  const globalAudio = useGlobalAudio();
  const [isStarting, setIsStarting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isHost = role === 'host' && code != null;
  const joinUrl = code ? `${window.location.origin}/join/${code}` : '';

  useEffect(() => {
    if (!isOpen) {
      setError(null);
      setCopied(false);
    }
  }, [isOpen]);

  const handleStart = async () => {
    setIsStarting(true);
    setError(null);
    const result = await startSession();
    setIsStarting(false);
    if (!result) setError('Could not start session. Please try again.');
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        await navigator.clipboard.writeText(joinUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {}
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleEnd = async () => {
    await endSession();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full sm:max-w-sm mx-auto bg-card border border-border/50 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 z-10"
        style={{ background: 'hsl(220 35% 12%)' }}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          data-testid="button-listen-together-close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Radio className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Listen Together</h2>
            <p className="text-xs text-muted-foreground">Invite others to listen in sync</p>
          </div>
        </div>

        {!isHost ? (
          <>
            {!globalAudio.currentTrack ? (
              <p className="text-sm text-muted-foreground text-center py-4 mb-4">
                Start playing a chapter first, then invite others to listen along.
              </p>
            ) : (
              <div className="mb-4 p-3 rounded-xl bg-primary/10 border border-primary/20 text-sm text-foreground/80">
                <span className="font-medium">Now playing: </span>
                {globalAudio.currentTrack.bookName && globalAudio.currentTrack.chapter
                  ? `${globalAudio.currentTrack.bookName} ${globalAudio.currentTrack.chapter}`
                  : globalAudio.currentTrack.title}
              </div>
            )}
            {error && (
              <p className="text-sm text-red-400 text-center mb-3">{error}</p>
            )}
            <button
              onClick={handleStart}
              disabled={isStarting}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="button-start-session"
            >
              {isStarting ? 'Starting...' : 'Start Listening Session'}
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{participantCount}</span> listening
              </span>
              <span className="ml-auto flex items-center gap-1 text-xs text-green-400">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                Live
              </span>
            </div>

            <div className="mb-4">
              <p className="text-xs text-muted-foreground mb-2">Join code</p>
              <button
                onClick={handleCopyCode}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-muted/30 border border-border/40 hover:bg-muted/50 active:scale-95 transition-all group"
                data-testid="button-copy-code"
              >
                <span className="text-3xl font-mono font-bold tracking-[0.2em] text-primary">
                  {code}
                </span>
                {copied
                  ? <Check className="w-5 h-5 text-green-400 flex-shrink-0" />
                  : <Copy className="w-4 h-4 text-muted-foreground group-hover:text-foreground flex-shrink-0" />
                }
              </button>
            </div>

            <button
              onClick={handleCopyLink}
              className="w-full py-2.5 rounded-xl border border-border/50 bg-muted/20 text-sm text-foreground/80 font-medium hover:bg-muted/40 active:scale-95 transition-all mb-3 flex items-center justify-center gap-2"
              data-testid="button-copy-link"
            >
              {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy Invite Link'}
            </button>

            <p className="text-xs text-muted-foreground text-center mb-4">
              Share the code or link. Anyone with it can join.
            </p>

            <button
              onClick={handleEnd}
              className="w-full py-2.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 text-sm font-medium hover:bg-red-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
              data-testid="button-end-session"
            >
              <StopCircle className="w-4 h-4" />
              End Session
            </button>
          </>
        )}
      </div>
    </div>
  );
}
