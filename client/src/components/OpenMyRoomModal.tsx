import { useState } from "react";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { getTodaysReading } from "@/lib/readingPlan";
import { BIBLE_BOOKS_IN_ORDER } from "@/lib/bibleOrder";
import { X, Copy, Check, Radio, StopCircle, BookOpen, Headphones, BookMarked, Share2, Users, ChevronDown, ChevronUp } from "lucide-react";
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
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [showChapterPicker, setShowChapterPicker] = useState(false);
  const [pickerBook, setPickerBook] = useState(BIBLE_BOOKS_IN_ORDER[0].name);
  const [pickerChapter, setPickerChapter] = useState(1);

  const isHost = role === 'host' && code != null;
  const joinUrl = code ? `${window.location.origin}/join/${code}` : '';
  const audioBibleLanguage = (i18n.language ?? 'en').split('-')[0];

  const selectedBookData = BIBLE_BOOKS_IN_ORDER.find(b => b.name === pickerBook);
  const maxChapters = selectedBookData?.chapters ?? 1;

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
    await new Promise(r => setTimeout(r, 300));
  };

  const startWithTrack = async (trackFetcher?: () => Promise<void>) => {
    setIsStarting(true);
    setError(null);
    try {
      if (trackFetcher) await trackFetcher();
      const result = await startSession();
      if (!result) throw new Error('Room could not be created');
    } catch (e: any) {
      setError(e?.message || 'Could not open room. Please try again.');
    }
    setIsStarting(false);
  };

  const handleTodaysReading = () => startWithTrack(async () => {
    const todayReading = getTodaysReading();
    if (!todayReading || todayReading.readings.length === 0) throw new Error("Could not load today's reading.");
    const firstReading = todayReading.readings[0];
    await fetchAndPlay(firstReading.book, firstReading.startChapter);
  });

  const handleContinue = () => startWithTrack(async () => {
    if (globalAudio.currentTrack) return;
    const res = await fetch('/api/progress/playback-state', { credentials: 'include' });
    const saved = await res.json();
    if (saved?.bookName) {
      await fetchAndPlay(saved.bookName, saved.chapter);
    } else {
      throw new Error('No saved position found. Start listening first.');
    }
  });

  const handleChooseChapter = () => startWithTrack(async () => {
    await fetchAndPlay(pickerBook, pickerChapter);
  });

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join me in The Upper Room',
          text: `Listen to scripture together with me. Room code: ${code}`,
          url: joinUrl,
        });
      } catch {
        handleCopyLink();
      }
    } else {
      handleCopyLink();
    }
  };

  const handleEndConfirmed = async () => {
    await endSession();
    setShowEndConfirm(false);
    onClose();
  };

  const handleClose = () => {
    if (isHost) {
      setShowEndConfirm(true);
    } else {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      <div
        className="relative w-full sm:max-w-sm mx-auto border border-border/40 rounded-t-3xl sm:rounded-3xl shadow-2xl z-10 overflow-hidden"
        style={{ background: 'hsl(220 35% 11%)' }}
      >
        {/* End confirmation overlay */}
        {showEndConfirm && (
          <div
            className="absolute inset-0 z-20 flex flex-col items-center justify-center p-8 rounded-t-3xl sm:rounded-3xl"
            style={{ background: 'hsl(220 35% 11%)' }}
          >
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center mb-5"
              style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.22)' }}
            >
              <StopCircle className="w-7 h-7" style={{ color: 'rgba(239,68,68,0.78)' }} />
            </div>
            <h3 className="text-base font-bold text-foreground mb-2">End your room?</h3>
            <p className="text-sm text-center text-muted-foreground mb-7 max-w-[260px]">
              Ending the room will disconnect everyone who is listening.
            </p>
            <div className="w-full space-y-3">
              <button
                onClick={handleEndConfirmed}
                className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                style={{ background: 'rgba(239,68,68,0.13)', border: '1px solid rgba(239,68,68,0.28)', color: 'rgba(239,68,68,0.85)' }}
                data-testid="button-confirm-end-room"
              >
                <StopCircle className="w-4 h-4" />
                End Room For Everyone
              </button>
              <button
                onClick={() => { setShowEndConfirm(false); onClose(); }}
                className="w-full py-3 rounded-xl text-sm font-medium text-foreground/75 transition-all active:scale-[0.98]"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                data-testid="button-keep-room-open"
              >
                Keep Room Open
              </button>
            </div>
          </div>
        )}

        <div className="p-6">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
            data-testid="button-room-close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3 mb-5">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
              style={{
                background: isHost ? 'rgba(74,222,128,0.10)' : 'rgba(212,175,55,0.10)',
                border: `1px solid ${isHost ? 'rgba(74,222,128,0.22)' : 'rgba(212,175,55,0.22)'}`,
              }}
            >
              <Radio
                className={`w-5 h-5 ${isHost ? 'animate-pulse' : ''}`}
                style={{ color: isHost ? 'rgba(74,222,128,0.90)' : 'rgba(212,175,55,0.85)' }}
              />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {isHost ? 'My Room' : 'Open My Room'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isHost ? 'Your room is live' : 'Listen to scripture with others'}
              </p>
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-400 text-center mb-4 px-2">{error}</p>
          )}

          {/* Setup view */}
          {!isHost && (
            <div className="space-y-3">
              <button
                onClick={handleTodaysReading}
                disabled={isStarting}
                className="w-full flex items-center gap-3.5 px-4 py-4 rounded-2xl text-left transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ border: '1px solid rgba(212,175,55,0.25)', background: 'rgba(212,175,55,0.04)' }}
                data-testid="button-room-today"
              >
                <BookOpen className="w-5 h-5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.80)' }} />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Today's Reading</p>
                  <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>Start today's assigned chapters</p>
                </div>
              </button>

              <button
                onClick={handleContinue}
                disabled={isStarting}
                className="w-full flex items-center gap-3.5 px-4 py-4 rounded-2xl text-left transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ border: '1px solid rgba(100,160,255,0.20)', background: 'rgba(100,160,255,0.03)' }}
                data-testid="button-room-continue"
              >
                <Headphones className="w-5 h-5 flex-shrink-0" style={{ color: 'rgba(140,180,255,0.80)' }} />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Continue My Path</p>
                  <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>Resume from your last position</p>
                </div>
              </button>

              {/* Choose a Chapter (expandable) */}
              <div
                className="rounded-2xl overflow-hidden"
                style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}
              >
                <button
                  className="w-full flex items-center gap-3.5 px-4 py-4 text-left"
                  onClick={() => setShowChapterPicker(v => !v)}
                  disabled={isStarting}
                  data-testid="button-room-choose-chapter"
                >
                  <BookMarked className="w-5 h-5 flex-shrink-0 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Choose a Chapter</p>
                    <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
                      {showChapterPicker ? `${pickerBook} ${pickerChapter}` : 'Pick any book and chapter'}
                    </p>
                  </div>
                  {showChapterPicker
                    ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  }
                </button>

                {showChapterPicker && (
                  <div className="px-4 pb-4 space-y-3 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                    <div className="pt-3 space-y-2">
                      <label className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Book</label>
                      <select
                        value={pickerBook}
                        onChange={e => { setPickerBook(e.target.value); setPickerChapter(1); }}
                        className="w-full rounded-xl px-3 py-2.5 text-sm text-foreground outline-none"
                        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)' }}
                        data-testid="select-room-book"
                      >
                        {BIBLE_BOOKS_IN_ORDER.map(b => (
                          <option key={b.name} value={b.name} style={{ background: 'hsl(220 35% 11%)' }}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Chapter</label>
                      <div className="flex items-center gap-2.5">
                        <input
                          type="number"
                          min={1}
                          max={maxChapters}
                          value={pickerChapter}
                          onChange={e => setPickerChapter(Math.min(maxChapters, Math.max(1, parseInt(e.target.value) || 1)))}
                          className="w-20 rounded-xl px-3 py-2 text-sm text-center text-foreground outline-none"
                          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)' }}
                          data-testid="input-room-chapter"
                        />
                        <span className="text-xs text-muted-foreground">of {maxChapters}</span>
                      </div>
                    </div>
                    <button
                      onClick={handleChooseChapter}
                      disabled={isStarting}
                      className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] disabled:opacity-50"
                      style={{ background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.22)', color: 'rgba(212,175,55,0.88)' }}
                      data-testid="button-room-start-chosen-chapter"
                    >
                      {isStarting ? 'Opening...' : `Open Room with ${pickerBook} ${pickerChapter}`}
                    </button>
                  </div>
                )}
              </div>

              {isStarting && (
                <p className="text-xs text-center text-muted-foreground animate-pulse pb-1">Opening your room...</p>
              )}
            </div>
          )}

          {/* Active host view */}
          {isHost && (
            <div className="space-y-3">
              {/* Live status */}
              <div
                className="flex items-center justify-between px-4 py-3 rounded-xl"
                style={{ background: 'rgba(74,222,128,0.05)', border: '1px solid rgba(74,222,128,0.16)' }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'rgba(74,222,128,0.90)' }}>Live Now</p>
                    {globalAudio.currentTrack && (
                      <p className="text-xs" style={{ color: 'rgba(255,255,255,0.38)' }}>
                        {globalAudio.currentTrack.bookName} {globalAudio.currentTrack.chapter}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="w-3.5 h-3.5" />
                  <span>{participantCount} {participantCount === 1 ? 'listener' : 'listeners'}</span>
                </div>
              </div>

              {/* Room code + share */}
              <div
                className="px-4 py-3.5 rounded-xl"
                style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.07)' }}
              >
                <p className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mb-1.5">Room Code</p>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-2xl font-mono font-bold tracking-[0.22em] text-primary">{code}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyLink}
                      className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all active:scale-[0.95]"
                      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.09)', color: 'rgba(255,255,255,0.65)' }}
                      data-testid="button-copy-room-link"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    {typeof navigator !== 'undefined' && 'share' in navigator && (
                      <button
                        onClick={handleNativeShare}
                        className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all active:scale-[0.95]"
                        style={{ background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.16)', color: 'rgba(212,175,55,0.75)' }}
                        data-testid="button-native-share-room"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowEndConfirm(true)}
                className="w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                style={{ border: '1px solid rgba(239,68,68,0.20)', background: 'rgba(239,68,68,0.05)', color: 'rgba(239,68,68,0.70)' }}
                data-testid="button-end-room"
              >
                <StopCircle className="w-4 h-4" />
                End Room
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
