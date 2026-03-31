import { useState } from "react";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { getTodaysReading } from "@/lib/readingPlan";
import { X, Copy, Check, Radio, StopCircle, BookOpen, Headphones } from "lucide-react";
import { useTranslation } from "react-i18next";

interface OpenMyRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function OpenMyRoomModal({ isOpen, onClose }: OpenMyRoomModalProps) {
  const { t, i18n } = useTranslation();
  const { code, role, participantCount, startSession, endSession } = useListeningSession();
  const globalAudio = useGlobalAudio();
  const [isStarting, setIsStarting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isHost = role === 'host' && code != null;
  const joinUrl = code ? `${window.location.origin}/join/${code}` : '';
  const audioBibleLanguage = (i18n.language ?? 'en').split('-')[0];

  const fetchAndPlay = async (bookName: string, chapter: number) => {
    const res = await fetch(
      `/api/bible/chapter/${encodeURIComponent(bookName)}/${chapter}?language=${audioBibleLanguage}`,
      { credentials: 'include' }
    );
    if (!res.ok) throw new Error('Failed to fetch chapter');
    const data = await res.json();
    if (!data.audioUrl) throw new Error('No audio available for this chapter');
    globalAudio.play({
      type: 'scripture',
      audioUrl: data.audioUrl,
      title: `${bookName} ${chapter}`,
      subtitle: t('bible.audioNarration', 'Audio Bible'),
      bookName,
      chapter,
      sourceRoute: '/',
    });
  };

  const handleTodaysReading = async () => {
    setIsStarting(true);
    setError(null);
    try {
      const todayReading = getTodaysReading();
      if (!todayReading || todayReading.chapters.length === 0) {
        setError("Could not load today's reading. Please try again.");
        setIsStarting(false);
        return;
      }
      const firstCh = todayReading.chapters[0];
      await fetchAndPlay(firstCh.bookName, firstCh.chapter);
      const result = await startSession();
      if (!result) throw new Error('Session could not be created');
    } catch (e: any) {
      setError(e?.message || 'Could not start room. Please try again.');
    }
    setIsStarting(false);
  };

  const handleContinue = async () => {
    setIsStarting(true);
    setError(null);
    try {
      if (globalAudio.currentTrack) {
        const result = await startSession();
        if (!result) throw new Error('Session could not be created');
      } else {
        const res = await fetch('/api/progress/playback-state', { credentials: 'include' });
        const state = await res.json();
        if (state && state.bookName) {
          await fetchAndPlay(state.bookName, state.chapter);
          const result = await startSession();
          if (!result) throw new Error('Session could not be created');
        } else {
          setError('No saved position found. Start listening first.');
          setIsStarting(false);
          return;
        }
      }
    } catch (e: any) {
      setError(e?.message || 'Could not start room. Please try again.');
    }
    setIsStarting(false);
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
        className="relative w-full sm:max-w-sm mx-auto border border-border/40 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 z-10"
        style={{ background: 'hsl(220 35% 11%)' }}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          data-testid="button-room-close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
            <Radio className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              {isHost ? 'My Room' : t('room.openMyRoom', 'Open My Room')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isHost
                ? t('room.sharingRealTime', 'Sharing your listening in real time')
                : t('room.inviteOthers', 'Invite others to listen with you')}
            </p>
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-400 text-center mb-4 px-2">{error}</p>
        )}

        {!isHost ? (
          <div className="space-y-3">
            <button
              onClick={handleTodaysReading}
              disabled={isStarting}
              className="w-full flex items-center gap-3.5 px-4 py-4 rounded-2xl text-left transition-all active:scale-[0.98] hover:bg-muted/20 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ border: '1px solid rgba(212,175,55,0.30)', background: 'rgba(212,175,55,0.04)' }}
              data-testid="button-room-today"
            >
              <BookOpen className="w-5 h-5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.80)' }} />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {isStarting ? t('room.starting', 'Starting...') : t('room.todaysReading', "Today's Reading")}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
                  {t('room.todaysReadingDesc', "Start today's assigned chapters")}
                </p>
              </div>
            </button>

            <button
              onClick={handleContinue}
              disabled={isStarting}
              className="w-full flex items-center gap-3.5 px-4 py-4 rounded-2xl text-left transition-all active:scale-[0.98] hover:bg-muted/20 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ border: '1px solid rgba(100,160,255,0.25)', background: 'rgba(100,160,255,0.03)' }}
              data-testid="button-room-continue"
            >
              <Headphones className="w-5 h-5 flex-shrink-0" style={{ color: 'rgba(140,180,255,0.80)' }} />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {isStarting ? t('room.starting', 'Starting...') : t('room.continueMyPath', 'Continue My Path')}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
                  {t('room.continueDesc', 'Resume from your last saved position')}
                </p>
              </div>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div
              className="flex items-center justify-between px-4 py-3 rounded-xl"
              style={{ background: 'rgba(74,222,128,0.06)', border: '1px solid rgba(74,222,128,0.18)' }}
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-sm font-medium" style={{ color: 'rgba(74,222,128,0.90)' }}>
                  {t('room.listeningNow', 'Listening now')}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {participantCount} {participantCount === 1
                  ? t('room.listener', 'listener')
                  : t('room.listeners', 'listeners')}
              </span>
            </div>

            <button
              onClick={handleCopyLink}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-muted/20 active:scale-[0.98] transition-all"
              style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}
              data-testid="button-copy-room-link"
            >
              <div className="flex items-center gap-2.5">
                {copied
                  ? <Check className="w-4 h-4 text-green-400" />
                  : <Copy className="w-4 h-4 text-muted-foreground" />
                }
                <span className="text-sm text-foreground/80">
                  {copied ? t('room.copied', 'Copied!') : t('room.copyInviteLink', 'Copy Invite Link')}
                </span>
              </div>
              <span className="text-xs font-mono text-primary/55 tracking-wider">{code}</span>
            </button>

            <button
              onClick={handleEnd}
              className="w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              style={{ border: '1px solid rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.07)', color: 'rgba(239,68,68,0.75)' }}
              data-testid="button-end-room"
            >
              <StopCircle className="w-4 h-4" />
              {t('room.endRoom', 'End Room')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
