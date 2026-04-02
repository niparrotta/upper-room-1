import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useDailyReading, useTodayReadingPlan } from "@/hooks/use-readings";
import { useProgress } from "@/hooks/use-progress";
import { useOffline } from "@/hooks/use-offline";
import { useGlobalAudio, AudioTrack } from "@/contexts/GlobalAudioContext";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { ListenTogetherModal } from "@/components/ListenTogetherModal";
import { OpenMyRoomModal } from "@/components/OpenMyRoomModal";
import { ENABLE_ROOMS } from "@/lib/featureFlags";
import { estimateTimingData, getVerseAtTime, auditDrift, isLastChapter, type VerseTimingData } from "@/lib/verseTimingEngine";
import { useTranslation } from "react-i18next";
import { Book, Calendar, Loader2, Play, ChevronRight, Clock, BookOpen, Pause, CheckCircle, ChevronLeft, Flame, X, Radio, Undo2, Redo2, Volume2, LocateFixed, ChevronsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { enUS, es, it } from "date-fns/locale";
import { Link, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useLiveStats, userTz } from "@/hooks/use-live-stats";
import { APP_LOGO } from "@/lib/logo";
import type { GlobalListenerStats } from "@shared/schema";
import type { ChapterVideo } from "@shared/schema";
import { getCurrentReadingDay, getTodaysReading, formatReadingReference, getTotalChaptersForDay, READING_PLAN, READING_PLAN_START_DATE, localYMD } from "@/lib/readingPlan";
import { formatChapterRange, ChapterRef, getPersonalPlanCycleTotalDays, getPersonalPlanCycleDayChapters, getPersonalPlanCycleDayStart, findPersonalPlanCycleDayNumber } from "@/lib/bibleOrder";
import { addDays } from "date-fns";
import { getBookImage, getBookImagePosition } from "@/lib/bookImages";
import { useAuth } from "@/hooks/use-auth";


import { SaveVerseSheet } from "@/components/SaveVerseSheet";

import { saveListeningProgress, getListeningProgress, clearListeningProgress, markSessionRestored } from "@/lib/listeningProgress";
import { getLoginUrl } from "@/lib/auth-utils";
import { sessionCompletedChapters } from "@/hooks/use-chapter-tracking";

function getDateFnsLocale(lang: string) {
  if (lang.startsWith('es')) return es;
  if (lang.startsWith('it')) return it;
  return enUS;
}

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}


function FollowAlongText({ textContent, title, bookName, chapter }: { textContent: string; title: string; bookName?: string; chapter?: number }) {
  const globalAudio = useGlobalAudio();
  const { isAuthenticated } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const activeParaRef = useRef<HTMLParagraphElement | null>(null);
  const firstVerseRef = useRef<HTMLParagraphElement | null>(null);
  const prevActiveRef = useRef(-1);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasPlayingRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [autoFollow, setAutoFollow] = useState(true);
  const [selectedVerse, setSelectedVerse] = useState('');
  const [showSaveSheet, setShowSaveSheet] = useState(false);

  const paragraphs = useMemo(
    () => textContent.split('\n').filter(p => p.trim()),
    [textContent]
  );

  // Build timing data using the shared VerseTimingEngine so that pre-verse
  // spoken intros (chapter announcements, book titles) are properly handled.
  const followAlongTiming = useMemo((): VerseTimingData | null => {
    const d = globalAudio.duration;
    if (!d || d <= 0 || paragraphs.length === 0) return null;
    const bk = bookName ?? 'Unknown';
    const ch = chapter ?? 1;
    const timing = estimateTimingData(bk, ch, paragraphs, d, isLastChapter(bk, ch));
    console.log(
      `[ReadAlong] audio source loaded: ${bk} ${ch}, ` +
      `dur=${d.toFixed(1)}s, verse1 starts at ${timing.preVerseEndSec.toFixed(1)}s`,
    );
    return timing;
  }, [bookName, chapter, paragraphs, globalAudio.duration]);

  // Active verse is always derived from currentTime — re-anchors on any seek,
  // pause, resume, speed change, or chapter transition automatically.
  const activeIdx = useMemo(() => {
    if (!followAlongTiming) return -1;
    return getVerseAtTime(followAlongTiming, globalAudio.currentTime);
  }, [globalAudio.currentTime, followAlongTiming]);

  const programmaticScrollTo = (el: HTMLElement | null, options?: ScrollIntoViewOptions) => {
    if (!el) return;
    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current) clearTimeout(programmaticScrollTimerRef.current);
    el.scrollIntoView(options ?? { behavior: 'smooth', block: 'center' });
    programmaticScrollTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 700);
  };

  useEffect(() => {
    if (!followAlongTiming) return;

    const { driftDetected } = auditDrift(followAlongTiming, globalAudio.currentTime, prevActiveRef.current);
    if (driftDetected) {
      console.log(`[ReadAlong] current highlighted verse: ${activeIdx} at t=${globalAudio.currentTime.toFixed(2)}s`);
    }

    if (activeIdx !== prevActiveRef.current) {
      if (activeIdx === -1) {
        activeParaRef.current = null;
      } else if (activeParaRef.current && autoFollow) {
        programmaticScrollTo(activeParaRef.current, { behavior: 'smooth', block: 'center' });
      }
      prevActiveRef.current = activeIdx;
    }
  }, [activeIdx, globalAudio.currentTime, followAlongTiming, autoFollow]);

  // Reset autoFollow when the chapter or book changes.
  useEffect(() => {
    setAutoFollow(true);
  }, [bookName, chapter]);

  // Detect manual scroll within the container — disable autoFollow until user
  // explicitly returns to the live verse (matches Library behavior exactly).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onScroll = () => {
      if (!isProgrammaticScrollRef.current) {
        setAutoFollow(false);
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const startLongPress = (text: string) => {
    longPressTimer.current = setTimeout(() => {
      if (globalAudio.isPlaying) {
        wasPlayingRef.current = true;
        globalAudio.pause();
      }
      setSelectedVerse(text);
      setShowSaveSheet(true);
    }, 500);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  return (
    <>
      <div className="relative">
        <div ref={containerRef} className="max-h-[420px] overflow-y-auto px-1">
          <h4 className="text-xs font-semibold text-primary/70 uppercase tracking-wider mb-3">{title}</h4>
          {isAuthenticated && (
            <p className="text-[10px] text-muted-foreground/35 mb-3 leading-relaxed">Hold a verse to save or share</p>
          )}
          <div>
            {paragraphs.map((paragraph, i) => {
              const isActive = i === activeIdx;
              return (
                <p
                  key={i}
                  ref={el => {
                    if (isActive) activeParaRef.current = el;
                    if (i === 0) firstVerseRef.current = el;
                  }}
                  className="leading-8 mb-4 text-sm relative pl-5 transition-colors duration-500 pb-1"
                  style={{
                    color: isActive ? 'hsl(var(--primary))' : 'hsl(var(--foreground) / 0.85)',
                    WebkitUserSelect: 'none',
                    userSelect: 'none',
                  }}
                  onMouseDown={() => isAuthenticated && startLongPress(paragraph)}
                  onMouseUp={cancelLongPress}
                  onMouseLeave={cancelLongPress}
                  onTouchStart={() => isAuthenticated && startLongPress(paragraph)}
                  onTouchEnd={cancelLongPress}
                  onTouchMove={cancelLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  data-testid={`text-verse-${i}`}
                >
                  {isActive && (
                    <Volume2
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: '0.55em',
                        width: '12px',
                        height: '12px',
                        color: 'hsl(var(--primary))',
                        flexShrink: 0,
                      }}
                    />
                  )}
                  {paragraph}
                  {isActive && <span key={`ul-${i}`} className="verse-active-underline" aria-hidden="true" />}
                </p>
              );
            })}
          </div>
        </div>

        {/* Floating buttons — appear when user manually scrolls away from live verse */}
        {!autoFollow && (
          <div className="absolute bottom-3 right-2 z-10 flex flex-col gap-2">
            {activeIdx >= 0 && (
              <button
                onClick={() => {
                  setAutoFollow(true);
                  programmaticScrollTo(activeParaRef.current, { behavior: 'smooth', block: 'center' });
                }}
                className="w-9 h-9 flex items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95"
                style={{
                  background: 'hsl(var(--primary) / 0.15)',
                  border: '1px solid hsl(var(--primary) / 0.28)',
                  boxShadow: '0 2px 12px hsl(220 50% 5% / 0.35)',
                }}
                aria-label="Return to live verse"
                data-testid="button-return-to-live-verse"
              >
                <LocateFixed className="w-4 h-4" style={{ color: 'hsl(var(--primary) / 0.80)' }} />
              </button>
            )}
            <button
              onClick={() => {
                const el = containerRef.current;
                if (!el) return;
                isProgrammaticScrollRef.current = true;
                if (programmaticScrollTimerRef.current) clearTimeout(programmaticScrollTimerRef.current);
                el.scrollTo({ top: 0, behavior: 'smooth' });
                programmaticScrollTimerRef.current = setTimeout(() => {
                  isProgrammaticScrollRef.current = false;
                }, 700);
              }}
              className="w-9 h-9 flex items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95"
              style={{
                background: 'hsl(var(--card) / 0.70)',
                border: '1px solid hsl(var(--border) / 0.22)',
                boxShadow: '0 2px 12px hsl(220 50% 5% / 0.30)',
              }}
              aria-label="Go to top"
              data-testid="button-scroll-to-top-follow"
            >
              <ChevronsUp className="w-4 h-4" style={{ color: 'hsl(var(--muted-foreground) / 0.55)' }} />
            </button>
          </div>
        )}
      </div>
      {showSaveSheet && bookName && chapter !== undefined && (
        <SaveVerseSheet
          open={showSaveSheet}
          onClose={() => {
            setShowSaveSheet(false);
            if (wasPlayingRef.current) {
              wasPlayingRef.current = false;
              globalAudio.resume();
            }
          }}
          verseText={selectedVerse}
          bookName={bookName}
          chapter={chapter}
          verseReference={bookName && chapter !== undefined ? `${bookName} ${chapter}` : title}
        />
      )}
    </>
  );
}


interface ChapterData {
  audioUrl: string | null;
  audioComingSoon?: boolean;
  textContent: string;
  verses: { v: string; t: string }[];
  bookId: string;
  bookName: string;
  chapter: number;
}

function HomeAudioBiblePlayer({ 
  bookName, 
  chapter,
  title,
  fullReference,
  onEnded,
  onTextLoaded,
  autoPlay = false,
  onPlayStarted,
  resumeTime,
  nextChapterPreloadInfo,
}: { 
  bookName: string; 
  chapter: number;
  title: string;
  fullReference?: string;
  onEnded?: () => void;
  onTextLoaded?: (text: string) => void;
  autoPlay?: boolean;
  onPlayStarted?: () => void;
  resumeTime?: number;
  nextChapterPreloadInfo?: { bookName: string; chapter: number; title: string; sourceRoute?: string } | null;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.split('-')[0] || 'en';
  const globalAudio = useGlobalAudio();
  const { role: sessionRole, hostDisplayName } = useListeningSession();
  const isParticipant = sessionRole === 'participant';
  const pendingAutoPlay = useRef(false);
  const pendingResumeTime = useRef<number | undefined>(resumeTime);
  const chapterKey = `${bookName}-${chapter}`;
  const lastPlayedChapter = useRef<string>('');
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  useEffect(() => {
    pendingResumeTime.current = resumeTime;
  }, [resumeTime]);
  
  const { data: chapterData, isLoading: isFetching, error } = useQuery<ChapterData>({
    queryKey: ['/api/bible/chapter', bookName, chapter, language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapter/${encodeURIComponent(bookName)}/${chapter}?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch chapter');
      return res.json();
    },
    staleTime: 1000 * 60 * 60,
    retry: false,
  });

  // Pre-fetch next chapter data so it is available for autoAdvanceTrack.
  // The prefetch effect in Home() already seeds the cache, so this query
  // almost always resolves instantly from cache without a network request.
  const { data: nextChapterData } = useQuery<ChapterData>({
    queryKey: ['/api/bible/chapter', nextChapterPreloadInfo?.bookName, nextChapterPreloadInfo?.chapter, language],
    queryFn: async () => {
      if (!nextChapterPreloadInfo) throw new Error('nextChapterPreloadInfo is null');
      const res = await fetch(`/api/bible/chapter/${encodeURIComponent(nextChapterPreloadInfo.bookName)}/${nextChapterPreloadInfo.chapter}?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch chapter');
      return res.json();
    },
    enabled: !!nextChapterPreloadInfo,
    staleTime: 1000 * 60 * 60,
    retry: false,
  });

  const isThisChapterPlaying = globalAudio.currentTrack?.type === 'scripture' && 
    globalAudio.currentTrack?.bookName === bookName && 
    globalAudio.currentTrack?.chapter === chapter;
  
  const isPlaying = isThisChapterPlaying && globalAudio.isPlaying;
  const currentTime = isThisChapterPlaying ? globalAudio.currentTime : 0;
  const duration = isThisChapterPlaying ? globalAudio.duration : 0;
  const isLoadingAudio = isThisChapterPlaying && globalAudio.isLoading;

  useEffect(() => {
    if (chapterData?.textContent && onTextLoaded) {
      onTextLoaded(chapterData.textContent);
    }
  }, [chapterData?.textContent, onTextLoaded]);

  // Stamp lastPlayedChapter as soon as this chapter is confirmed playing —
  // whether it started via the React play effect below OR via autoAdvanceTrack
  // in GlobalAudioContext. Without this, the pendingAutoPlay effect below sees
  // lastPlayedChapter = '' when isThisChapterPlaying flips false (at the next
  // chapter advance), treats the chapter as "never played", sets pendingAutoPlay,
  // and the play effect immediately restarts the chapter that just finished —
  // causing the rapid oscillation between chapters.
  useEffect(() => {
    if (isThisChapterPlaying && lastPlayedChapter.current !== chapterKey) {
      lastPlayedChapter.current = chapterKey;
    }
  }, [isThisChapterPlaying, chapterKey]);

  useEffect(() => {
    if (autoPlay && chapterKey !== lastPlayedChapter.current && !isThisChapterPlaying) {
      pendingAutoPlay.current = true;
    }
  }, [autoPlay, chapterKey, isThisChapterPlaying]);

  const autoSkippedRef = useRef(false);

  useEffect(() => {
    if (
      pendingAutoPlay.current &&
      !isFetching &&
      chapterData !== undefined &&
      !chapterData?.audioUrl &&
      !chapterData?.audioComingSoon &&
      chapterKey !== lastPlayedChapter.current &&
      !autoSkippedRef.current
    ) {
      autoSkippedRef.current = true;
      pendingAutoPlay.current = false;
      lastPlayedChapter.current = chapterKey;
      console.log('[HomeAudioBiblePlayer] No audio for chapter, auto-skipping:', chapterKey);
      const timer = setTimeout(() => { onEnded?.(); }, 300);
      return () => clearTimeout(timer);
    }
  }, [chapterData, isFetching, chapterKey, onEnded]);

  useEffect(() => {
    autoSkippedRef.current = false;
  }, [chapterKey]);

  useEffect(() => {
    if (pendingAutoPlay.current && chapterData?.audioUrl && !isFetching && chapterKey !== lastPlayedChapter.current && !isThisChapterPlaying) {
      pendingAutoPlay.current = false;
      lastPlayedChapter.current = chapterKey;
      globalAudio.setPlaybackContext('today_reading');
      globalAudio.play({
        type: 'scripture',
        audioUrl: chapterData.audioUrl,
        title: title,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName: bookName,
        chapter: chapter,
        fullReference: fullReference,
        sourceRoute: window.location.pathname,
      });
      if (pendingResumeTime.current && pendingResumeTime.current > 0) {
        const seekTo = pendingResumeTime.current;
        pendingResumeTime.current = undefined;
        setTimeout(() => globalAudio.seek(seekTo), 500);
      }
      onPlayStarted?.();
    }
  }, [chapterData?.audioUrl, isFetching, chapterKey, isThisChapterPlaying, globalAudio, title, bookName, chapter, fullReference, t, onPlayStarted]);

  // When this chapter is actively playing AND a next chapter was provided,
  // pre-register it as autoAdvanceTrack so the chapter transition happens
  // directly inside the native 'ended' event handler. This keeps the iOS
  // audio session alive during the advance and prevents the NotAllowedError
  // that would otherwise occur when screen is locked (the React render chain
  // takes ~100-500 ms, long enough for iOS to deactivate the audio session).
  // Only applies to INTERMEDIATE chapters; the last chapter has no
  // nextChapterPreloadInfo and still goes through the hasEnded path below so
  // the day-complete modal and progress APIs fire correctly.
  useEffect(() => {
    if (!isThisChapterPlaying || !nextChapterPreloadInfo || !nextChapterData?.audioUrl) {
      return;
    }
    globalAudio.setAutoAdvanceTrack({
      type: 'scripture',
      audioUrl: nextChapterData.audioUrl,
      title: nextChapterPreloadInfo.title,
      subtitle: t('bible.audioNarration', 'Audio Bible'),
      bookName: nextChapterPreloadInfo.bookName,
      chapter: nextChapterPreloadInfo.chapter,
      sourceRoute: nextChapterPreloadInfo.sourceRoute ?? '/',
    });
    // NOTE: intentionally no cleanup that calls setAutoAdvanceTrack(null).
    // Removing the cleanup ensures that navigating away from Home (which unmounts
    // this component) does not wipe the pre-registered next chapter. The
    // GlobalAudioContext chapter queue is the durable fallback for chapters beyond
    // the immediately-next one; the single-step registration here covers the first
    // advance and keeps the iOS audio session alive during the transition.
  }, [isThisChapterPlaying, nextChapterPreloadInfo, nextChapterData?.audioUrl, globalAudio.setAutoAdvanceTrack, t]);

  useEffect(() => {
    if (isThisChapterPlaying && globalAudio.hasEnded) {
      globalAudio.clearEnded();
      if (onEnded) {
        onEnded();
      }
    }
  }, [isThisChapterPlaying, globalAudio.hasEnded, globalAudio.clearEnded, onEnded]);

  const formatTimeDisplay = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const togglePlay = async () => {
    if (!chapterData?.audioUrl) return;
    
    if (isPlaying) {
      globalAudio.pause();
    } else if (isThisChapterPlaying) {
      globalAudio.resume();
    } else {
      console.log(`[MiniPlayer] Playback context set: today_reading | book=${bookName} chapter=${chapter}`);
      globalAudio.setPlaybackContext('today_reading');
      globalAudio.play({
        type: 'scripture',
        audioUrl: chapterData.audioUrl,
        title: title,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName: bookName,
        chapter: chapter,
        fullReference: fullReference,
        sourceRoute: window.location.pathname,
      });
      if (pendingResumeTime.current && pendingResumeTime.current > 0) {
        const seekTo = pendingResumeTime.current;
        pendingResumeTime.current = undefined;
        setTimeout(() => globalAudio.seek(seekTo), 500);
      }
      onPlayStarted?.();
    }
  };

  const handleSeekDrag = (value: number[]) => {
    setDragProgress(value[0]);
  };

  const handleSeekCommit = (value: number[]) => {
    setDragProgress(null);
    if (isThisChapterPlaying && duration > 0) {
      globalAudio.seek((value[0] / 100) * duration);
    }
  };

  if (isFetching) {
    return (
      <div className="flex flex-col items-center w-full">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary/20 flex items-center justify-center mb-4">
          <Loader2 className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground/70 animate-spin" />
        </div>
        <div className="w-full max-w-xs px-2 opacity-30">
          <div className="h-1 w-full rounded-full bg-white/20" />
          <div className="flex justify-between text-[11px] text-white/50 mt-1 px-0.5">
            <span>0:00</span>
            <span>--:--</span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !chapterData?.audioUrl) {
    return (
      <div className="flex flex-col items-center w-full gap-2">
        <BookOpen className="w-10 h-10 text-white/30" />
        {chapterData?.audioComingSoon ? (
          <p className="text-white/60 text-sm font-medium">{t('bible.audioComingSoon', 'Audio Coming Soon')}</p>
        ) : (
          <p className="text-white/50 text-sm">{t('bible.audioNotAvailable', 'Audio not available')}</p>
        )}
      </div>
    );
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex flex-col items-center w-full">
      <div className="flex items-center gap-5 mb-4">
        <button
          onClick={() => globalAudio.seekRelative(-15)}
          disabled={!isThisChapterPlaying || isParticipant}
          className="w-10 h-10 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-30"
          data-testid="button-home-rewind-15"
        >
          <Undo2 className="w-5 h-5" />
        </button>

        <div
          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary flex items-center justify-center transition-all duration-300 ${
            isParticipant
              ? 'opacity-60 cursor-not-allowed'
              : isPlaying
              ? 'cursor-pointer shadow-2xl shadow-primary/60 ring-4 ring-primary/30 scale-105 hover:scale-110'
              : 'cursor-pointer shadow-2xl shadow-primary/40 hover:scale-110'
          }`}
          onClick={isParticipant ? undefined : togglePlay}
          data-testid="button-home-play-audio"
          aria-disabled={isParticipant}
        >
          {isLoadingAudio ? (
            <Loader2 className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground" />
          ) : (
            <Play className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground ml-1" />
          )}
        </div>

        <button
          onClick={() => globalAudio.seekRelative(15)}
          disabled={!isThisChapterPlaying || isParticipant}
          className="w-10 h-10 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-30"
          data-testid="button-home-forward-15"
        >
          <Redo2 className="w-5 h-5" />
        </button>
      </div>
      {isParticipant && (
        <p className="text-[11px] text-primary/80 mb-2 font-medium">
          Following {hostDisplayName || 'Host'}
        </p>
      )}
      <div className="w-full max-w-xs px-2">
        <Slider
          value={[dragProgress !== null ? dragProgress : progress]}
          onValueChange={isParticipant ? undefined : handleSeekDrag}
          onValueCommit={isParticipant ? undefined : handleSeekCommit}
          max={100}
          step={0.1}
          className={`transition-opacity duration-300 ${isParticipant ? 'opacity-40 pointer-events-none' : isPlaying ? 'cursor-pointer opacity-100' : 'cursor-pointer opacity-70'}`}
          data-testid="slider-home-audio-progress"
        />
        <div className="flex justify-between text-[11px] text-white/70 mt-1 px-0.5 drop-shadow tabular-nums">
          <span>{formatTimeDisplay(dragProgress !== null ? (dragProgress / 100) * duration : currentTime)}</span>
          <span>{formatTimeDisplay(duration)}</span>
        </div>
      </div>
    </div>
  );
}

interface ChapterInfo {
  bookName: string;
  chapter: number;
  title: string;
}

export default function Home() {
  const { data: legacyReading, isLoading: legacyLoading } = useDailyReading();
  const { data: todayPlan, isLoading: planLoading } = useTodayReadingPlan();
  const { data: progress } = useProgress();
  const { isOnline, cacheMedia, isMediaCached, isServiceWorkerReady, cacheStatus } = useOffline();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.language?.split('-')[0] || 'en';
  const [, navigate] = useLocation();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadedCount, setDownloadedCount] = useState(0);
  const [viewingDay, setViewingDay] = useState<number | null>(null);
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [currentTextContent, setCurrentTextContent] = useState<string>('');
  const [hasStartedPlaying, setHasStartedPlaying] = useState(false);
  const [todayCompleted, setTodayCompleted] = useState(false);
  const [hadCompletedBeforeReplay, setHadCompletedBeforeReplay] = useState(false);
  const [genuineCompletedIndices, setGenuineCompletedIndices] = useState<Set<number>>(new Set());
  const [followAlongEnabled, setFollowAlongEnabled] = useState(() => {
    try { return localStorage.getItem('readAlong') === 'true'; } catch { return false; }
  });
  const hasShownModalRef = useRef(false);
  const isAutoAdvancingRef = useRef(false);
  const hasRestoredRef = useRef(false);
  const hasRequestedReplayRef = useRef(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const [playerOutOfView, setPlayerOutOfView] = useState(false);
  const chapterScrollRef = useRef<HTMLDivElement>(null);
  const todayCompletedRef = useRef(false);
  const isViewingTodayRef = useRef(false);
  const isAuthenticatedRef = useRef(false);
  const displayDayRef = useRef(0);
  const dayCompleteKeyRef = useRef('');
  const activeAllChaptersRef = useRef<{ bookName: string; chapter: number }[]>([]);
  const { isAuthenticated, user } = useAuth();
  const isAdmin = user?.id === '54059218';

  const { data: journeyData } = useQuery<{ lastJourneyDayCompletedAt?: string | null; bibleCompletions?: number; currentStreak?: number; journeyDaysCompleted?: number; currentRunNumber?: number }>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
  });

  const { data: userSettings, isLoading: userSettingsLoading } = useQuery<{
    dailyGoalChapters: number;
    planType: string;
    personalPlanStartBook: string | null;
    personalPlanStartChapter: number | null;
    personalPlanStartDate: string | null;
    personalPlanCurrentBook: string | null;
    personalPlanCurrentChapter: number | null;
  }>({
    queryKey: ['/api/settings'],
    enabled: isAuthenticated,
  });

  const { data: savedPlaybackState, isLoading: savedPlaybackStateLoading } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });

  const { data: completedChaptersData } = useQuery<{ bookName: string; chapter: number }[]>({
    queryKey: ['/api/progress/chapters'],
    enabled: isAuthenticated,
    staleTime: 1000 * 60 * 5,
  });

  const { data: globalStats } = useQuery<GlobalListenerStats>({
    queryKey: ['/api/stats/global'],
    queryFn: () => fetch(`/api/stats/global?tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
    refetchInterval: 120000,
  });
  useLiveStats();

  const [viewMode, setViewMode] = useState<'personal' | 'community'>('community');
  const [personalViewingBase, setPersonalViewingBase] = useState<{ bookName: string; chapter: number } | null>(null);
  const [completionStep, setCompletionStep] = useState<'choose' | 'pace'>('choose');
  const [completionChoice, setCompletionChoice] = useState<'same' | 'genesis' | null>(null);
  const [completionNewPace, setCompletionNewPace] = useState<number>(5);
  const [completionLoading, setCompletionLoading] = useState(false);
  const [cycleCelebrationDismissed, setCycleCelebrationDismissed] = useState(false);
  const newCycleFiredRef = useRef<number>(-1);
  const lastSyncedPlanTypeRef = useRef<string | null>(null);
  const modeLoading = isAuthenticated && userSettingsLoading;

  const pace = userSettings?.dailyGoalChapters ?? 5;
  const planType = userSettings?.planType ?? 'community';
  const globalAudio = useGlobalAudio();
  // Stable ref kept current every render so the displayDay effect can read
  // the latest currentTrack without adding it to its dep array (which would
  // fire the full reset whenever the track changes, not just on day changes).
  const currentTrackRef = useRef(globalAudio.currentTrack);
  currentTrackRef.current = globalAudio.currentTrack;

  const { role: sessionRole, code: sessionCode, participantCount: sessionParticipantCount, hostDisplayName: sessionHostDisplayName, leaveSession } = useListeningSession();
  const [showListenTogetherModal, setShowListenTogetherModal] = useState(false);
  const [showOpenMyRoom, setShowOpenMyRoom] = useState(false);

  const personalPlanStartBook = userSettings?.personalPlanStartBook || 'Genesis';
  const personalPlanStartChapter = userSettings?.personalPlanStartChapter || 1;
  const personalPlanBaseBook = userSettings?.personalPlanCurrentBook
    || personalPlanStartBook;
  const personalPlanBaseChapter = userSettings?.personalPlanCurrentChapter
    || personalPlanStartChapter;

  const effectivePersonalBase = personalViewingBase ?? { bookName: personalPlanBaseBook, chapter: personalPlanBaseChapter };

  const personalPlanTotalDays = useMemo(() => {
    if (planType !== 'personal') return 0;
    return getPersonalPlanCycleTotalDays(personalPlanStartBook, personalPlanStartChapter, pace);
  }, [planType, pace, personalPlanStartBook, personalPlanStartChapter]);

  const isGenesisStart = personalPlanStartBook === 'Genesis' && personalPlanStartChapter === 1;

  // Raw calendar days elapsed since plan start (0 = first day).
  const personalElapsed = useMemo(() => {
    if (planType !== 'personal') return 0;
    const startDateStr = userSettings?.personalPlanStartDate;
    if (!startDateStr) return 0;
    const start = new Date(startDateStr + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    start.setHours(0, 0, 0, 0);
    return Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  }, [planType, userSettings?.personalPlanStartDate]);

  // Calendar-based day number: days elapsed since the plan start date + 1.
  // Genesis-start plans cap at total days (hard end). Non-Genesis plans wrap
  // modularly so the plan cycles automatically without a dead-end screen.
  const todayDayNum = useMemo(() => {
    if (planType !== 'personal') return 1;
    const startDateStr = userSettings?.personalPlanStartDate;
    if (startDateStr) {
      const rawDayNum = Math.max(1, personalElapsed + 1);
      if (personalPlanTotalDays <= 0) return rawDayNum;
      if (isGenesisStart) {
        return Math.min(rawDayNum, personalPlanTotalDays);
      }
      return ((rawDayNum - 1) % personalPlanTotalDays) + 1;
    }
    return findPersonalPlanCycleDayNumber(
      personalPlanStartBook, personalPlanStartChapter,
      personalPlanBaseBook, personalPlanBaseChapter,
      pace
    );
  }, [planType, userSettings?.personalPlanStartDate, personalPlanStartBook, personalPlanStartChapter, personalPlanBaseBook, personalPlanBaseChapter, pace, personalPlanTotalDays, personalElapsed, isGenesisStart]);

  // True only for Genesis-start plans once the full Bible is passed.
  // Non-Genesis plans never exhaust; they cycle automatically.
  const personalPlanExhausted = useMemo(() => {
    if (planType !== 'personal' || !isAuthenticated || personalPlanTotalDays <= 0) return false;
    if (!isGenesisStart) return false;
    const startDateStr = userSettings?.personalPlanStartDate;
    if (!startDateStr) return false;
    return (personalElapsed + 1) > personalPlanTotalDays;
  }, [planType, isAuthenticated, userSettings?.personalPlanStartDate, personalPlanTotalDays, isGenesisStart, personalElapsed]);

  // True on the first day of each new cycle for non-Genesis plans.
  // Fires on day cycleTotalDays + 1, 2*cycleTotalDays + 1, etc.
  const cycleJustCompleted = useMemo(() => {
    if (planType !== 'personal' || !isAuthenticated || personalPlanTotalDays <= 0) return false;
    if (isGenesisStart) return false;
    const startDateStr = userSettings?.personalPlanStartDate;
    if (!startDateStr) return false;
    return personalElapsed > 0 && personalElapsed % personalPlanTotalDays === 0;
  }, [planType, isAuthenticated, personalPlanTotalDays, isGenesisStart, personalElapsed, userSettings?.personalPlanStartDate]);

  // Display day number: today's fixed day when not browsing, browsed day otherwise.
  const personalPlanDayNum = useMemo(() => {
    if (planType !== 'personal') return 1;
    if (personalViewingBase !== null) {
      return findPersonalPlanCycleDayNumber(
        personalPlanStartBook, personalPlanStartChapter,
        personalViewingBase.bookName, personalViewingBase.chapter,
        pace
      );
    }
    return todayDayNum;
  }, [planType, pace, personalPlanStartBook, personalPlanStartChapter, personalViewingBase, todayDayNum]);

  // Both today and browse mode use the pre-computed plan keyed by day number.
  // This ensures chapter lists are always consistent with navigation.
  const personalChapters: ChapterRef[] = useMemo(() => {
    if (planType !== 'personal') return [];
    const dayNum = personalViewingBase !== null
      ? findPersonalPlanCycleDayNumber(personalPlanStartBook, personalPlanStartChapter, personalViewingBase.bookName, personalViewingBase.chapter, pace)
      : todayDayNum;
    return getPersonalPlanCycleDayChapters(personalPlanStartBook, personalPlanStartChapter, pace, dayNum);
  }, [planType, pace, personalViewingBase, personalPlanStartBook, personalPlanStartChapter, todayDayNum]);

  const personalInlineChapters: ChapterInfo[] = personalChapters.map(ch => ({
    bookName: ch.bookName,
    chapter: ch.chapter,
    title: `${t(`bibleBooks.${ch.bookName}`, ch.bookName)} ${ch.chapter}`,
  }));
  const currentPersonalInlineChapter = personalInlineChapters[currentChapterIndex] || null;

  const handleHeroPlayPersonal = () => {
    if (personalChapters.length === 0) return;
    if (isDismissed && dismissedChapterInList) {
      globalAudio.resume();
      setHasStartedPlaying(true);
    } else {
      setHasStartedPlaying(true);
      setIsAutoPlaying(true);
    }
    setTimeout(() => {
      playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
  };

  const currentDay = getCurrentReadingDay();
  const displayDay = viewingDay ?? currentDay;
  const dayCompleteKey = (planType === 'personal' && userSettings?.personalPlanStartDate)
    ? `completed_personal_${userSettings.personalPlanStartDate}_day_${displayDay}`
    : `completed_day_${displayDay}`;

  const goToNextPersonalChapter = useCallback(() => {
    if (currentChapterIndex < personalInlineChapters.length - 1) {
      setGenuineCompletedIndices(prev => { const next = new Set(prev); next.add(currentChapterIndex); return next; });
      setCurrentChapterIndex(i => i + 1);
      setIsAutoPlaying(true);
    } else if (!hasShownModalRef.current) {
      hasShownModalRef.current = true;
      if (personalViewingBase !== null) {
        // Browse mode: advance to next plan day using the pre-computed plan.
        // For non-Genesis plans, wrap modularly so finishing the last browse day
        // advances to day 1 (consistent with arrow wrap behavior).
        const browsingDayNum = findPersonalPlanCycleDayNumber(personalPlanStartBook, personalPlanStartChapter, personalViewingBase.bookName, personalViewingBase.chapter, pace);
        const cycleDays = personalPlanTotalDays;
        const nextBrowsingDayNum = !isGenesisStart && cycleDays > 0
          ? (browsingDayNum % cycleDays) + 1
          : browsingDayNum + 1;
        const next = getPersonalPlanCycleDayStart(personalPlanStartBook, personalPlanStartChapter, pace, nextBrowsingDayNum);
        if (next) setPersonalViewingBase(next);
        hasShownModalRef.current = false;
      } else if (isAuthenticated) {
        // Today's fixed assignment is complete. Record the journey day but
        // do NOT advance the cursor — tomorrow's chapters are determined by
        // the calendar date, not by a cursor stored in the database.
        apiRequest('POST', '/api/progress/journey/complete-day', { tz: userTz })
          .then(() => queryClient.invalidateQueries({ queryKey: ['/api/progress/journey'] }))
          .catch(() => {});
        hasShownModalRef.current = false;
        globalAudio.stop();
        globalAudio.clearChapterQueue();
        setIsAutoPlaying(false);
        setTodayCompleted(true);
        try { localStorage.setItem(dayCompleteKey, 'true'); } catch {}
        queryClient.refetchQueries({ queryKey: ['/api/progress'] }).catch(() => {});
      } else {
        globalAudio.stop();
        globalAudio.clearChapterQueue();
        setIsAutoPlaying(false);
        setTodayCompleted(true);
        try { localStorage.setItem(dayCompleteKey, 'true'); } catch {}
      }
    }
  }, [currentChapterIndex, personalInlineChapters.length, isAuthenticated, pace, personalViewingBase, personalPlanStartBook, personalPlanStartChapter, globalAudio, displayDay, dayCompleteKey]);

  const [cumulativeListenTime, setCumulativeListenTime] = useState(0);
  const [showSignupPill, setShowSignupPill] = useState(false);
  const [signupPillDismissed, setSignupPillDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(`signup_pill_dismissed_${localYMD()}`) === 'true';
    } catch { return false; }
  });
  const listenIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressSaveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestChapterRef = useRef(currentChapterIndex);
  const latestTimeRef = useRef(0);
  const resumeHandledRef = useRef(false);

  latestChapterRef.current = currentChapterIndex;
  latestTimeRef.current = globalAudio.currentTime;

  const isListeningMode = hasStartedPlaying && globalAudio.isPlaying && !todayCompleted;

  const dayWasCompletedInStorage = (() => {
    try { return localStorage.getItem(dayCompleteKey) === 'true'; } catch { return false; }
  })();

  const isLoading = legacyLoading || planLoading;
  const staticReading = READING_PLAN.find(r => r.day === displayDay) || null;
  const translateBook = (book: string) => t(`bibleBooks.${book}`, { defaultValue: book });
  const staticReadingTitle = staticReading ? formatReadingReference(staticReading, translateBook) : '';
  const staticChapterCount = staticReading ? getTotalChaptersForDay(staticReading) : 0;
  const canGoPrevious = displayDay > 1;
  const canGoNext = displayDay < READING_PLAN.length;
  const isViewingToday = displayDay === currentDay;
  const inlineChapters: ChapterInfo[] = staticReading
    ? staticReading.readings.flatMap(r => {
        const result: ChapterInfo[] = [];
        for (let ch = r.startChapter; ch <= r.endChapter; ch++) {
          result.push({ bookName: r.book, chapter: ch, title: `${t(`bibleBooks.${r.book}`, r.book)} ${ch}` });
        }
        return result;
      })
    : [];
  const currentInlineChapter = inlineChapters[currentChapterIndex] || null;
  const activeInlineChapter = viewMode === 'personal' ? currentPersonalInlineChapter : currentInlineChapter;
  const audioBibleLanguage = i18n.language?.split('-')[0] || 'en';
  const { data: activeChapterQueryData } = useQuery<ChapterData>({
    queryKey: ['/api/bible/chapter', activeInlineChapter?.bookName, activeInlineChapter?.chapter, audioBibleLanguage],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapter/${encodeURIComponent(activeInlineChapter!.bookName)}/${activeInlineChapter!.chapter}?language=${audioBibleLanguage}`);
      if (!res.ok) throw new Error('Failed to fetch chapter');
      return res.json();
    },
    enabled: !!activeInlineChapter && hasStartedPlaying,
    staleTime: 1000 * 60 * 60,
  });
  const textForReadAlong = activeChapterQueryData?.textContent || currentTextContent || '';

  // Pre-fetch audio data for all remaining chapters in the day's list as soon as
  // play starts. This ensures chapter URLs are in the TanStack Query cache before
  // the current chapter ends, eliminating the race condition where a chapter ends
  // before the next URL has loaded.
  useEffect(() => {
    if (!hasStartedPlaying) return;
    const chapters = viewMode === 'personal' && personalInlineChapters.length > 0
      ? personalInlineChapters : inlineChapters;
    chapters.slice(currentChapterIndex + 1).forEach(ch => {
      queryClient.prefetchQuery({
        queryKey: ['/api/bible/chapter', ch.bookName, ch.chapter, audioBibleLanguage],
        queryFn: async () => {
          const res = await fetch(`/api/bible/chapter/${encodeURIComponent(ch.bookName)}/${ch.chapter}?language=${audioBibleLanguage}`);
          if (!res.ok) throw new Error('Failed to fetch chapter');
          return res.json();
        },
        staleTime: 1000 * 60 * 60,
      });
    });
  }, [hasStartedPlaying, currentChapterIndex, viewMode, personalInlineChapters, inlineChapters, audioBibleLanguage]);

  // Seed the durable GlobalAudioContext chapter queue with all remaining chapters
  // whenever the chapter index advances. seedTodayReadingQueue lives in the global
  // context and fetches audio URLs independently, so the queue persists and advances
  // even when the user navigates away from Home (which would unmount this component).
  useEffect(() => {
    if (!hasStartedPlaying) return;
    const chapters = viewMode === 'personal' && personalInlineChapters.length > 0
      ? personalInlineChapters : inlineChapters;
    // Pass all chapters AFTER the current one. The queue is the off-Home fallback;
    // HomeAudioBiblePlayer still registers the immediately-next chapter via
    // setAutoAdvanceTrack for the iOS session-keep-alive benefit. handleEnded in
    // GlobalAudioContext prefers autoAdvanceTrackRef and syncs the queue accordingly.
    const remaining = chapters.slice(currentChapterIndex + 1).map(ch => ({
      bookName: ch.bookName,
      chapter: ch.chapter,
      title: `${t(`bibleBooks.${ch.bookName}`, ch.bookName)} ${ch.chapter}`,
    }));
    globalAudio.seedTodayReadingQueue(remaining, audioBibleLanguage);
  }, [hasStartedPlaying, currentChapterIndex, viewMode, personalInlineChapters, inlineChapters, audioBibleLanguage, globalAudio.seedTodayReadingQueue, t]);

  useEffect(() => {
    const track = globalAudio.currentTrack;
    if (!track || track.sourceRoute !== '/') return;
    const chapters = activeAllChaptersRef.current;
    if (!chapters.length) return;
    const currentCh = chapters[currentChapterIndex];
    if (currentCh?.bookName === track.bookName && currentCh?.chapter === track.chapter) return;
    const idx = chapters.findIndex(ch => ch.bookName === track.bookName && ch.chapter === track.chapter);
    if (idx < 0) return;
    console.log('[Home] Sync: track changed to', track.bookName, track.chapter, '— updating chapterIndex from', currentChapterIndex, 'to', idx);
    setCurrentChapterIndex(idx);
    setIsAutoPlaying(true);
    setHasStartedPlaying(true);
    setGenuineCompletedIndices(prev => {
      const next = new Set(prev);
      for (let i = 0; i < idx; i++) next.add(i);
      return next;
    });
  }, [globalAudio.currentTrack]);

  // When the user navigates away from Home and returns while today's reading is
  // still active (playing or paused), restore hasStartedPlaying so the in-progress
  // player is shown instead of the "tap to start" hero screen.
  // The sync effect above handles chapter-index correction but returns early when
  // the index already matches (including chapter 0), so this separate effect
  // covers that gap.
  useEffect(() => {
    const track = globalAudio.currentTrack;
    if (!track || track.sourceRoute !== '/') return;
    if (hasStartedPlaying) return;
    setHasStartedPlaying(true);
  }, [globalAudio.currentTrack]);

  useEffect(() => {
    if (globalAudio.isPlaying && !isAuthenticated) {
      listenIntervalRef.current = setInterval(() => {
        setCumulativeListenTime(prev => prev + 1);
      }, 1000);
    } else if (listenIntervalRef.current) {
      clearInterval(listenIntervalRef.current);
      listenIntervalRef.current = null;
    }
    return () => {
      if (listenIntervalRef.current) {
        clearInterval(listenIntervalRef.current);
        listenIntervalRef.current = null;
      }
    };
  }, [globalAudio.isPlaying, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated && cumulativeListenTime >= 3 && !signupPillDismissed) {
      setShowSignupPill(true);
    }
  }, [cumulativeListenTime, isAuthenticated, signupPillDismissed]);

  useEffect(() => {
    if (isAuthenticated) {
      setShowSignupPill(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !userSettings) return;
    const incoming = userSettings.planType as string;
    if (incoming === lastSyncedPlanTypeRef.current) return;
    lastSyncedPlanTypeRef.current = incoming;
    if (incoming === 'personal') {
      setViewMode('personal');
    } else {
      setViewMode('community');
    }
  }, [isAuthenticated, userSettings]);

  // Auto-fire /api/progress/new-cycle exactly once per cycle crossing for non-Genesis plans.
  // Idempotency layers: in-memory ref + localStorage (client-side), plus expectedRunNumber
  // guard on the backend. journeyData must be loaded (currentRunNumber known) before firing.
  useEffect(() => {
    if (!cycleJustCompleted || !isAuthenticated || personalPlanTotalDays <= 0) return;
    if (journeyData === undefined) return;
    const userId = user?.id ?? '';
    const startDate = userSettings?.personalPlanStartDate ?? '';
    if (!userId || !startDate) return;
    const cycleNum = Math.floor(personalElapsed / personalPlanTotalDays);
    const storageKey = `new-cycle:${userId}:${startDate}:${cycleNum}`;

    if (newCycleFiredRef.current === cycleNum) return;

    try {
      if (localStorage.getItem(storageKey)) {
        newCycleFiredRef.current = cycleNum;
        return;
      }
    } catch {}

    newCycleFiredRef.current = cycleNum;
    const expectedRunNumber = journeyData.currentRunNumber ?? 0;
    apiRequest('POST', '/api/progress/new-cycle', { expectedRunNumber })
      .then(r => r.json())
      .then((body: { ok: boolean; skipped?: boolean }) => {
        try { localStorage.setItem(storageKey, '1'); } catch {}
        if (!body.skipped) {
          queryClient.invalidateQueries({ queryKey: ['/api/progress/journey'] });
          queryClient.invalidateQueries({ queryKey: ['/api/progress/books'] });
        }
      })
      .catch(() => {
        newCycleFiredRef.current = -1;
      });
  }, [cycleJustCompleted, isAuthenticated, personalPlanTotalDays, personalElapsed, user?.id, userSettings?.personalPlanStartDate, journeyData]);

  // Reset celebration dismissed flag when a new cycle crossing event occurs.
  useEffect(() => {
    if (!cycleJustCompleted) setCycleCelebrationDismissed(false);
  }, [cycleJustCompleted]);

  // Auto-dismiss the cycle celebration card after 5 seconds so the plan continues.
  useEffect(() => {
    if (!cycleJustCompleted || cycleCelebrationDismissed) return;
    const timer = setTimeout(() => setCycleCelebrationDismissed(true), 5000);
    return () => clearTimeout(timer);
  }, [cycleJustCompleted, cycleCelebrationDismissed]);

  // Show a recovery toast if the page reloaded mid-session
  useEffect(() => {
    try {
      const flag = sessionStorage.getItem('upperRoomReloadRestored');
      if (flag) {
        sessionStorage.removeItem('upperRoomReloadRestored');
        markSessionRestored();
        setTimeout(() => {
          toast({
            description: t('home.sessionRestored', 'We restored your listening session.'),
            duration: 4000,
          });
        }, 1500);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!isAuthenticated && globalAudio.isPlaying && hasStartedPlaying) {
      const saveProgress = () => {
        saveListeningProgress({
          readingDate: localYMD(),
          chapterIndex: latestChapterRef.current,
          timeSeconds: latestTimeRef.current,
          lastUpdated: Date.now(),
        });
      };
      progressSaveIntervalRef.current = setInterval(saveProgress, 5000);
      const handleUnload = () => saveProgress();
      window.addEventListener('beforeunload', handleUnload);
      return () => {
        if (progressSaveIntervalRef.current) {
          clearInterval(progressSaveIntervalRef.current);
          progressSaveIntervalRef.current = null;
        }
        window.removeEventListener('beforeunload', handleUnload);
        saveProgress();
      };
    }
    return () => {
      if (progressSaveIntervalRef.current) {
        clearInterval(progressSaveIntervalRef.current);
        progressSaveIntervalRef.current = null;
      }
    };
  }, [isAuthenticated, globalAudio.isPlaying, hasStartedPlaying]);

  useEffect(() => {
    if (isAuthenticated && user && !resumeHandledRef.current) {
      resumeHandledRef.current = true;
      const saved = getListeningProgress();
      if (saved) {
        setCurrentChapterIndex(saved.chapterIndex);
        setHasStartedPlaying(true);
        setIsAutoPlaying(true);
        if (saved.timeSeconds > 0) {
          setTimeout(() => {
            globalAudio.seek(saved.timeSeconds);
          }, 1500);
        }
        clearListeningProgress();
        toast({
          description: t('earlySignup.resumeToast'),
          duration: 4000,
        });
      }
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    setCurrentChapterIndex(0);
    setCurrentTextContent('');
    if (isAutoAdvancingRef.current) {
      isAutoAdvancingRef.current = false;
      setIsAutoPlaying(true);
      setHasStartedPlaying(true);
      setTodayCompleted(false);
    } else {
      setIsAutoPlaying(false);
      // Guard: do NOT reset hasStartedPlaying when the user is returning to
      // Home while today's reading is still active. In that case the recovery
      // effect (declared above) sets hasStartedPlaying=true, but this effect
      // runs AFTER it (effects fire in declaration order) and would override
      // it with false. The sync and recovery effects handle restoration when
      // sourceRoute === '/'.
      // Read from ref (not closure) so we always have the latest track value.
      if (currentTrackRef.current?.sourceRoute !== '/') {
        setHasStartedPlaying(false);
      }
      try {
        setTodayCompleted(localStorage.getItem(dayCompleteKeyRef.current) === 'true');
      } catch {
        setTodayCompleted(false);
      }
    }
  }, [displayDay]);

  useEffect(() => {
    try {
      if (localStorage.getItem(dayCompleteKey) === 'true') {
        // If audio is actively playing from today's reading the user already started
        // a replay — restore that state instead of showing "Today Complete".
        if (globalAudio.isPlaying && globalAudio.currentTrack?.sourceRoute === '/') {
          setTodayCompleted(false);
          setHasStartedPlaying(true);
          hasRequestedReplayRef.current = true;
        } else {
          setTodayCompleted(true);
        }
      }
    } catch {}
    // When the day key changes (new day / plan change), clear the replay badge
    setHadCompletedBeforeReplay(false);
  }, [dayCompleteKey]);

  // When the user taps the mini player and returns to Home while audio is already
  // playing from today's reading, restore the replay state automatically.
  useEffect(() => {
    if (
      globalAudio.isPlaying &&
      globalAudio.currentTrack?.sourceRoute === '/' &&
      todayCompleted &&
      !hasStartedPlaying
    ) {
      setTodayCompleted(false);
      setHasStartedPlaying(true);
      hasRequestedReplayRef.current = true;
    }
  }, [globalAudio.isPlaying, globalAudio.currentTrack, todayCompleted, hasStartedPlaying]);

  useEffect(() => {
    if (planType === 'personal') return;
    if (hasRequestedReplayRef.current) return;
    if (!journeyData?.lastJourneyDayCompletedAt) return;
    if (todayCompleted) return;
    const lastDate = new Date(journeyData.lastJourneyDayCompletedAt);
    const completedDate = `${lastDate.getFullYear()}-${String(lastDate.getMonth() + 1).padStart(2, '0')}-${String(lastDate.getDate()).padStart(2, '0')}`;
    if (completedDate === localYMD()) setTodayCompleted(true);
  }, [planType, journeyData?.lastJourneyDayCompletedAt, todayCompleted]);

  useEffect(() => {
    if (personalViewingBase === null) return;
    setCurrentChapterIndex(0);
    setCurrentTextContent('');
    setIsAutoPlaying(false);
    setHasStartedPlaying(false);
    setTodayCompleted(false);
  }, [personalViewingBase]);

  useEffect(() => {
    setCurrentTextContent('');
    try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(12); } catch {}
  }, [currentChapterIndex]);

  useEffect(() => {
    try { localStorage.setItem('readAlong', followAlongEnabled ? 'true' : 'false'); } catch {}
  }, [followAlongEnabled]);

  useEffect(() => {
    const el = playerRef.current;
    if (!el || !followAlongEnabled || !hasStartedPlaying) {
      setPlayerOutOfView(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setPlayerOutOfView(!entry.isIntersecting);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [followAlongEnabled, hasStartedPlaying]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!chapterScrollRef.current) return;
      const container = chapterScrollRef.current;
      const active = container.querySelector<HTMLElement>('[data-chapter-active="true"]');
      if (active) {
        const offset = active.offsetLeft - container.clientWidth / 2 + active.clientWidth / 2;
        container.scrollTo({ left: Math.max(0, offset), behavior: 'smooth' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [currentChapterIndex]);

  useEffect(() => {
    if (hasRestoredRef.current) return;
    const track = globalAudio.currentTrack;
    if (!track || track.sourceRoute !== '/') return;
    if (globalAudio.suppressMiniPlayer) return;
    const chapters = viewMode === 'personal' && personalInlineChapters.length > 0
      ? personalInlineChapters
      : inlineChapters;
    if (!chapters.length) return;
    const idx = chapters.findIndex(
      ch => ch.bookName === track.bookName && ch.chapter === track.chapter
    );
    setHasStartedPlaying(true);
    if (idx >= 0) {
      hasRestoredRef.current = true;
      setCurrentChapterIndex(idx);
    }
  }, [globalAudio.currentTrack, globalAudio.suppressMiniPlayer, inlineChapters, personalInlineChapters, viewMode]);

  useEffect(() => {
    if (!globalAudio.suppressMiniPlayer || !globalAudio.currentTrack) return;
    const chapters = viewMode === 'personal' && personalInlineChapters.length > 0
      ? personalInlineChapters
      : inlineChapters;
    if (!chapters.length) return;
    const idx = chapters.findIndex(
      ch => ch.bookName === globalAudio.currentTrack!.bookName && ch.chapter === globalAudio.currentTrack!.chapter
    );
    if (idx < 0 || idx === currentChapterIndex) return;
    setCurrentChapterIndex(idx);
  }, [globalAudio.suppressMiniPlayer, globalAudio.currentTrack, inlineChapters, personalInlineChapters, viewMode, currentChapterIndex]);

  useEffect(() => {
    // This effect only restores the chapter position on initial page load before
    // the user has started playing. Once hasStartedPlaying is true, the chapter
    // index is driven exclusively by the queue system and the sync effect above.
    // Allowing this effect to run during active playback would cause the chapter
    // to jump whenever savedPlaybackState is updated (e.g. after finishing the
    // last chapter of a book and advancePlaybackToNextBook writes the next book).
    if (hasStartedPlaying) return;
    if (globalAudio.currentTrack) return;
    if (hasRestoredRef.current) return;
    if (!savedPlaybackState || savedPlaybackState.timeSeconds <= 0) return;
    if (!isViewingToday) return;
    const chapters = viewMode === 'personal' && personalInlineChapters.length > 0
      ? personalInlineChapters
      : inlineChapters;
    if (!chapters.length) return;
    const idx = chapters.findIndex(
      ch => ch.bookName === savedPlaybackState.bookName && ch.chapter === savedPlaybackState.chapter
    );
    if (idx < 0 || idx === currentChapterIndex) return;
    console.log('[Home] Restoring chapter index from savedPlaybackState:', savedPlaybackState.bookName, savedPlaybackState.chapter, 'idx:', idx);
    setCurrentChapterIndex(idx);
  }, [hasStartedPlaying, globalAudio.currentTrack, savedPlaybackState, inlineChapters, personalInlineChapters, viewMode, currentChapterIndex, isViewingToday]);

  const goToNextChapter = useCallback(() => {
    const completedChapter = inlineChapters[currentChapterIndex];
    if (currentChapterIndex < inlineChapters.length - 1) {
      const remaining = inlineChapters.length - 1 - currentChapterIndex;
      if (completedChapter) {
        toast({
          description: t('home.chapterCompleteToast', {
            name: `${translateBook(completedChapter.bookName)} ${completedChapter.chapter}`,
            remaining,
          }),
          duration: 3000,
        });
      }
      setGenuineCompletedIndices(prev => { const next = new Set(prev); next.add(currentChapterIndex); return next; });
      setCurrentChapterIndex(i => i + 1);
      setIsAutoPlaying(true);
    } else if (!hasShownModalRef.current) {
      hasShownModalRef.current = true;
      if (isAuthenticated && isViewingToday) {
        apiRequest('POST', '/api/progress/journey/complete-day', { tz: userTz })
          .then(() => queryClient.invalidateQueries({ queryKey: ['/api/progress/journey'] }))
          .catch(() => {});
      }
      const nextDay = displayDay + 1;
      if (nextDay <= READING_PLAN.length) {
        if (isViewingToday) {
          globalAudio.stop();
          globalAudio.clearChapterQueue();
          setIsAutoPlaying(false);
          setTodayCompleted(true);
          try { localStorage.setItem(dayCompleteKey, 'true'); } catch {}
          if (isAuthenticated) {
            queryClient.refetchQueries({ queryKey: ['/api/progress'] }).catch(() => {});
          }
        } else {
          isAutoAdvancingRef.current = true;
          hasShownModalRef.current = false;
          setViewingDay(nextDay);
        }
      } else {
        if (isViewingToday) {
          globalAudio.stop();
          globalAudio.clearChapterQueue();
          setIsAutoPlaying(false);
          setTodayCompleted(true);
          try { localStorage.setItem(dayCompleteKey, 'true'); } catch {}
          if (isAuthenticated) {
            queryClient.refetchQueries({ queryKey: ['/api/progress'] }).catch(() => {});
          }
        }
      }
    }
  }, [currentChapterIndex, inlineChapters, isAuthenticated, displayDay, isViewingToday, t, toast, translateBook, globalAudio, dayCompleteKey]);

  const goToPrevChapter = useCallback(() => {
    if (currentChapterIndex > 0) {
      setCurrentChapterIndex(i => i - 1);
    }
  }, [currentChapterIndex]);

  useEffect(() => {
    if (!completedChaptersData) return;
    for (const c of completedChaptersData) {
      sessionCompletedChapters.add(`${c.bookName}-${c.chapter}`);
    }
  }, [completedChaptersData]);

  useEffect(() => {
    if (activeAllChaptersRef.current.length === 0) return;
    const apiSet = new Set<string>(
      (completedChaptersData ?? []).map(c => `${c.bookName}-${c.chapter}`)
    );
    const indices = new Set<number>();
    activeAllChaptersRef.current.forEach((ch, i) => {
      const key = `${ch.bookName}-${ch.chapter}`;
      if (apiSet.has(key) || sessionCompletedChapters.has(key)) {
        indices.add(i);
      }
    });
    setGenuineCompletedIndices(indices);
  }, [displayDay, viewMode, completedChaptersData]);

  useEffect(() => {
    const handler = (e: CustomEvent<{ bookName: string; chapter: number }>) => {
      const { bookName, chapter } = e.detail;
      const idx = activeAllChaptersRef.current.findIndex(
        ch => ch.bookName === bookName && ch.chapter === chapter
      );
      if (idx >= 0) {
        setGenuineCompletedIndices(prev => { const next = new Set(prev); next.add(idx); return next; });
      }
    };
    window.addEventListener('chapter-completed', handler as EventListener);
    return () => window.removeEventListener('chapter-completed', handler as EventListener);
  }, []);

  const handleReplayStart = useCallback(() => {
    hasRequestedReplayRef.current = true;
    setTodayCompleted(false);
    setHadCompletedBeforeReplay(true);
    setCurrentChapterIndex(0);
    hasShownModalRef.current = true;
    setHasStartedPlaying(true);
    setIsAutoPlaying(true);
    setTimeout(() => {
      playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  }, [displayDay, dayCompleteKey]);

  const handleHeroPlay = () => {
    if (!staticReading) return;
    if (isDismissed && dismissedChapterInList) {
      globalAudio.resume();
      setHasStartedPlaying(true);
    } else {
      setHasStartedPlaying(true);
      setIsAutoPlaying(true);
    }
    setTimeout(() => {
      playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
  };

  // Check if chapters are actual uploaded ChapterVideo objects (with title property)
  // vs strings from the static reading plan
  const hasUploadedChapters = todayPlan?.plan && 
    todayPlan.chapters.length > 0 && 
    typeof todayPlan.chapters[0] === 'object' &&
    todayPlan.chapters[0] !== null &&
    'title' in todayPlan.chapters[0];
  // Always use client-side day calculation to respect user's local timezone
  const dayNumber = displayDay;
  const planTitle = todayPlan?.plan?.title || t('home.communityReading');
  const chapters = todayPlan?.chapters || [];

  const readingTitle = hasUploadedChapters 
    ? chapters.map(c => c.title).join(", ")
    : staticReadingTitle || legacyReading?.title || t('home.todaysReadingTitle');

  const downloadableUrls = chapters
    .filter(c => c.videoUrl && !c.videoUrl.includes('youtube'))
    .map(c => c.videoUrl);

  const cachedCount = downloadableUrls.filter(url => url && isMediaCached(url)).length;
  const allCached = downloadableUrls.length > 0 && cachedCount === downloadableUrls.length;

  const earlyEffectiveViewMode = (viewMode === 'personal' && personalChapters.length > 0) ? 'personal' : 'community';
  const earlyIsViewingCurrentContent = earlyEffectiveViewMode === 'community' ? isViewingToday : personalViewingBase === null;
  const earlyActiveAllChapters = earlyEffectiveViewMode === 'personal' ? personalInlineChapters : inlineChapters;

  todayCompletedRef.current = todayCompleted;
  isViewingTodayRef.current = earlyIsViewingCurrentContent;
  isAuthenticatedRef.current = isAuthenticated;
  displayDayRef.current = displayDay;
  dayCompleteKeyRef.current = dayCompleteKey;
  activeAllChaptersRef.current = earlyActiveAllChapters;

  const stopAudio = globalAudio.stop;
  const clearQueue = globalAudio.clearChapterQueue;

  const triggerTodayComplete = useCallback(() => {
    if (todayCompletedRef.current) return;
    if (!isViewingTodayRef.current || !isAuthenticatedRef.current) return;
    const chapters = activeAllChaptersRef.current;
    if (!chapters.length) return;
    const allDone = chapters.every(ch => sessionCompletedChapters.has(`${ch.bookName}-${ch.chapter}`));
    console.log(`[TodayComplete] Check: ${chapters.filter(ch => sessionCompletedChapters.has(`${ch.bookName}-${ch.chapter}`)).length}/${chapters.length} done`);
    if (!allDone) return;
    // The chapter-completion threshold is 90%, so all chapters can appear "done"
    // while the last one is still playing its final 10%. If audio is active, defer
    // to the goToNextChapter path (fired when hasEnded becomes true) so the last
    // chapter plays fully before the completion screen appears.
    if ((window as any).__upperRoomIsPlaying) {
      console.log('[TodayComplete] Audio still playing — deferring to hasEnded path');
      return;
    }
    console.log('[TodayComplete] All chapters done, triggering complete');
    setTodayCompleted(true);
    try { localStorage.setItem(dayCompleteKeyRef.current, 'true'); } catch {}
    if (hasShownModalRef.current) return;
    hasShownModalRef.current = true;
    stopAudio();
    clearQueue();
    setIsAutoPlaying(false);
    apiRequest('POST', '/api/progress/journey/complete-day', { tz: userTz })
      .then(() => queryClient.invalidateQueries({ queryKey: ['/api/progress/journey'] }))
      .catch(() => {});
    queryClient.refetchQueries({ queryKey: ['/api/progress'] }).catch(() => {});
  }, [stopAudio, clearQueue]);

  useEffect(() => {
    const handler = () => triggerTodayComplete();
    window.addEventListener('chapter-completed', handler);
    return () => window.removeEventListener('chapter-completed', handler);
  }, [triggerTodayComplete]);

  useEffect(() => {
    if (!isAuthenticatedRef.current || !isViewingTodayRef.current || todayCompletedRef.current) return;
    if (!activeAllChaptersRef.current.length) return;
    triggerTodayComplete();
  }, [isAuthenticated, earlyIsViewingCurrentContent, earlyActiveAllChapters, todayCompleted, triggerTodayComplete]);

  const handleDownloadChapters = async () => {
    if (!isServiceWorkerReady || downloadableUrls.length === 0) {
      toast({
        title: t('home.noDownloadableContent'),
        description: t('home.youtubeNoDownload'),
        variant: "destructive"
      });
      return;
    }

    setIsDownloading(true);
    setDownloadedCount(0);

    try {
      for (const url of downloadableUrls) {
        if (url && !isMediaCached(url)) {
          const success = await cacheMedia(url);
          if (success) {
            setDownloadedCount(c => c + 1);
          }
        } else {
          setDownloadedCount(c => c + 1);
        }
      }
      toast({
        title: t('home.downloadComplete'),
        description: t('home.chaptersReadyOffline', { count: downloadableUrls.length })
      });
    } catch (error) {
      toast({
        title: t('home.downloadFailed'),
        description: t('home.someChaptersNotDownloaded'),
        variant: "destructive"
      });
    } finally {
      setIsDownloading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse">{t('home2.retrievingWord')}</p>
      </div>
    );
  }

  if (!staticReading && !legacyReading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh] text-center p-6">
        <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
          <Book className="w-8 h-8 text-destructive/60" />
        </div>
        <h2 className="text-2xl font-display font-bold text-foreground mb-2">{t('home2.readingUnavailable')}</h2>
        <p className="text-muted-foreground max-w-md">{t('home2.readingUnavailableDesc')}</p>
      </div>
    );
  }

  const readingRef = staticReading ? formatReadingReference(staticReading, translateBook) : '';

  const effectiveViewMode = (viewMode === 'personal' && personalChapters.length > 0) ? 'personal' : 'community';

  const activeBookName = effectiveViewMode === 'personal'
    ? (personalChapters[currentChapterIndex]?.bookName || personalChapters[0]?.bookName || '')
    : (staticReading?.readings[0]?.book || '');
  const activeBookImage = getBookImage(activeBookName);
  const activeBookImagePosition = getBookImagePosition(activeBookName);

  const activeTitleText = effectiveViewMode === 'personal'
    ? formatChapterRange(personalChapters)
    : (staticReadingTitle || t('home.todaysReading'));

  const activeGoToNext = effectiveViewMode === 'personal' ? goToNextPersonalChapter : goToNextChapter;
  const activeFullRef = effectiveViewMode === 'personal' ? formatChapterRange(personalChapters) : readingRef;
  const activeAllChapters = effectiveViewMode === 'personal' ? personalInlineChapters : inlineChapters;

  const isDismissed = globalAudio.suppressMiniPlayer && !!globalAudio.currentTrack;
  const dismissedChapterInList = isDismissed && activeAllChapters.some(
    ch => ch.bookName === globalAudio.currentTrack!.bookName && ch.chapter === globalAudio.currentTrack!.chapter
  );
  const dbSavedChapterInList = !globalAudio.currentTrack && !!savedPlaybackState &&
    savedPlaybackState.timeSeconds > 5 &&
    activeAllChapters.some(ch => ch.bookName === savedPlaybackState.bookName && ch.chapter === savedPlaybackState.chapter);

  const hasSavedPosition = isAuthenticated && (dismissedChapterInList || dbSavedChapterInList);

  const continueFromTime = isDismissed
    ? globalAudio.currentTime
    : (savedPlaybackState?.timeSeconds || 0);

  const resolvedResumeTime = (!hasRequestedReplayRef.current &&
    savedPlaybackState && !globalAudio.currentTrack &&
    activeInlineChapter?.bookName === savedPlaybackState.bookName &&
    activeInlineChapter?.chapter === savedPlaybackState.chapter)
    ? savedPlaybackState.timeSeconds
    : undefined;

  const formatSavedTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const displayPlanChapters = (planType === 'personal' && isAuthenticated)
    ? (personalChapters.length > 0 ? personalChapters.length : pace)
    : (staticChapterCount || 5);
  const unifiedDayNum = effectiveViewMode === 'personal' ? personalPlanDayNum : dayNumber;
  const unifiedTotalDays = effectiveViewMode === 'personal' ? personalPlanTotalDays : READING_PLAN.length;
  const todayDateStr = format(new Date(), "EEEE, MMMM d, yyyy", { locale: getDateFnsLocale(i18n.language || 'en') });

  const personalStillLoading = viewMode === 'personal' && savedPlaybackStateLoading && personalChapters.length === 0;

  const isViewingCurrentContent = effectiveViewMode === 'community' ? isViewingToday : personalViewingBase === null;

  // For non-Genesis plans, browse can wrap so day 233 (last) is just "yesterday"
  // relative to day 1. Use shortest-path diff around the cycle to get correct labels.
  const personalDayDiff = (() => {
    const raw = personalPlanDayNum - todayDayNum;
    if (!isGenesisStart && personalPlanTotalDays > 0) {
      if (raw > personalPlanTotalDays / 2) return raw - personalPlanTotalDays;
      if (raw < -personalPlanTotalDays / 2) return raw + personalPlanTotalDays;
    }
    return raw;
  })();
  const personalViewingDateStr = format(addDays(new Date(), personalDayDiff), "EEEE, MMMM d, yyyy", { locale: getDateFnsLocale(i18n.language || 'en') });
  const isViewingTodayContent = effectiveViewMode === 'community' ? isViewingToday : personalDayDiff === 0;

  // Non-Genesis plans wrap modularly at cycle boundaries (prev from day 1 goes to last
  // cycle day; next from last day goes to day 1). Genesis-start plans keep the original
  // non-wrapping behavior so the hard-end exhausted-state UX is unchanged.
  const prevBrowseDayNum = !isGenesisStart && personalPlanTotalDays > 0
    ? ((personalPlanDayNum - 2 + personalPlanTotalDays) % personalPlanTotalDays) + 1
    : personalPlanDayNum - 1;
  const nextBrowseDayNum = !isGenesisStart && personalPlanTotalDays > 0
    ? (personalPlanDayNum % personalPlanTotalDays) + 1
    : personalPlanDayNum + 1;

  const prevPersonalBase = effectiveViewMode === 'personal'
    ? getPersonalPlanCycleDayStart(personalPlanStartBook, personalPlanStartChapter, pace, prevBrowseDayNum)
    : null;
  const nextPersonalBase = effectiveViewMode === 'personal'
    ? getPersonalPlanCycleDayStart(personalPlanStartBook, personalPlanStartChapter, pace, nextBrowseDayNum)
    : null;

  const canNavigatePrev = effectiveViewMode === 'community' ? displayDay > 1 : prevPersonalBase !== null;
  const canNavigateNext = effectiveViewMode === 'community' ? displayDay < READING_PLAN.length : nextPersonalBase !== null;

  const handlePrevDay = () => {
    if (effectiveViewMode === 'community') {
      if (displayDay > 1) {
        setViewingDay(displayDay - 1);
        setTodayCompleted(false);
      }
    } else if (prevPersonalBase) {
      setPersonalViewingBase(prevPersonalBase);
    }
  };

  const handleNextDay = () => {
    if (effectiveViewMode === 'community') {
      if (displayDay < READING_PLAN.length) {
        setViewingDay(displayDay + 1);
        setTodayCompleted(false);
      }
    } else if (nextPersonalBase) {
      setPersonalViewingBase(nextPersonalBase);
    }
  };

  const dayViewLabel = (() => {
    if (effectiveViewMode === 'personal') {
      if (personalDayDiff === 0) return t('home.todaySession', "Today's reading");
      if (personalDayDiff === -1) return t('home.yesterday', 'Yesterday');
      if (personalDayDiff === 1) return t('home.tomorrow', 'Tomorrow');
      return t('home.dayNumber', { day: personalPlanDayNum });
    }
    if (isViewingToday) return t('home.todaySession', "Today's reading");
    const diff = displayDay - currentDay;
    if (diff === -1) return t('home.yesterday', 'Yesterday');
    if (diff === 1) return t('home.tomorrow', 'Tomorrow');
    return t('home.dayNumber', { day: displayDay });
  })();

  const handleRestartPersonalPlan = async (startBook: string) => {
    setCompletionLoading(true);
    try {
      await apiRequest('POST', '/api/progress/new-cycle', {});
      await apiRequest('PATCH', '/api/settings', {
        planType: 'personal',
        personalPlanStartBook: startBook,
        personalPlanStartChapter: 1,
        dailyGoalChapters: completionNewPace,
        localDate: localYMD(),
      });
      queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/progress/books'] });
      queryClient.invalidateQueries({ queryKey: ['/api/progress/journey'] });
      setCompletionStep('choose');
      setCompletionChoice(null);
      setPersonalViewingBase(null);
    } finally {
      setCompletionLoading(false);
    }
  };

  const handleSwitchToCommunity = async () => {
    setCompletionLoading(true);
    try {
      await apiRequest('PATCH', '/api/settings', { planType: 'community' });
      queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
      setCompletionStep('choose');
      setCompletionChoice(null);
    } finally {
      setCompletionLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-7">
      {/* Participant banner — shown when user has joined someone else's session */}
      {sessionRole === 'participant' && sessionCode && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-2xl mx-1"
          style={{ background: 'hsl(var(--primary) / 0.07)', border: '1px solid hsl(var(--primary) / 0.18)' }}
          data-testid="banner-session-participant"
        >
          <Radio className="w-4 h-4 text-primary flex-shrink-0 animate-pulse" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              Listening with {sessionHostDisplayName || 'someone'}
            </p>
            <p className="text-xs text-muted-foreground">{sessionParticipantCount} listening together</p>
          </div>
          <button
            onClick={leaveSession}
            className="text-xs text-muted-foreground hover:text-red-400 transition-colors underline underline-offset-2 flex-shrink-0"
            data-testid="button-leave-session-home"
          >
            Leave
          </button>
        </div>
      )}

      {/*
        Pre-hero header — always occupies its natural height so the hero card below
        never shifts position when listening mode starts.  We fade opacity instead of
        mounting/unmounting so the vertical space is permanently reserved.
      */}
      <div
        className={`transition-opacity duration-300 ${isListeningMode || (isViewingCurrentContent && todayCompleted) ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'}`}
        aria-hidden={isListeningMode || (isViewingCurrentContent && todayCompleted)}
      >
        {globalStats && globalStats.listenersToday > 0 && (
          <p className="text-xs text-muted-foreground/50 text-center pt-2" data-testid="text-social-stats">
            {globalStats.listenersToday.toLocaleString()} {t('home.listenersToday')}
          </p>
        )}

        {!modeLoading && !personalStillLoading && (
          <div className="text-center space-y-2 pt-2">
            <div className="flex items-center justify-center gap-2 text-muted-foreground/50">
              <Calendar className="w-3 h-3" />
              <span className="text-[11px] font-medium tracking-widest uppercase">
                {effectiveViewMode === 'community'
                  ? format(addDays(READING_PLAN_START_DATE, displayDay - 1), "EEEE, MMMM d, yyyy", { locale: getDateFnsLocale(i18n.language || 'en') })
                  : personalViewingDateStr}
              </span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={handlePrevDay}
                disabled={!canNavigatePrev}
                className="p-1 rounded-full text-muted-foreground/50 hover:text-foreground disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                data-testid="button-prev-day"
                aria-label={t('home.previousDay', 'Previous')}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex flex-col items-center gap-0.5">
                <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 text-xs">
                  {dayViewLabel}
                </Badge>
                <span className="text-[10px] text-muted-foreground/40">
                  {effectiveViewMode === 'personal' ? t('home.personalPlan', 'Personal Plan') : t('home.communityReading')}
                </span>
                {effectiveViewMode === 'community' && !isViewingToday && (
                  <button
                    onClick={() => setViewingDay(null)}
                    className="text-[9px] text-primary/60 hover:text-primary transition-colors mt-0.5"
                    data-testid="button-go-to-today"
                  >
                    {t('home.goToToday', 'Go to Today')}
                  </button>
                )}
                {effectiveViewMode === 'personal' && personalDayDiff !== 0 && (
                  <button
                    onClick={() => setPersonalViewingBase(null)}
                    className="text-[9px] text-primary/60 hover:text-primary transition-colors mt-0.5"
                    data-testid="button-go-to-current-day"
                  >
                    {t('home.currentDay', 'Current Day')}
                  </button>
                )}
              </div>
              <button
                onClick={handleNextDay}
                disabled={!canNavigateNext}
                className="p-1 rounded-full text-muted-foreground/50 hover:text-foreground disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                data-testid="button-next-day"
                aria-label={t('home.nextDay', 'Next')}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {(modeLoading || personalStillLoading) && (
        <div
          className="relative rounded-2xl overflow-hidden bg-card border border-border h-64 sm:h-72 flex items-center justify-center"
          data-testid="card-loading-player"
        >
          <Loader2 className="w-8 h-8 text-primary/40 animate-spin" />
        </div>
      )}

      {(() => {
        const showExhausted = !modeLoading && !personalStillLoading && personalPlanExhausted && personalViewingBase === null && viewMode === 'personal' && isAuthenticated;
        const showCycleCard = !modeLoading && !personalStillLoading && cycleJustCompleted && !cycleCelebrationDismissed && personalViewingBase === null && viewMode === 'personal' && isAuthenticated;
        if (!showExhausted && !showCycleCard) return null;
        return (
          <div className="relative rounded-2xl overflow-hidden bg-card border border-primary/20 text-center animate-in fade-in slide-in-from-bottom-1 duration-500" data-testid="card-plan-complete">
            <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-transparent pointer-events-none" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-primary/8 rounded-full blur-3xl pointer-events-none" />

            <div className="relative px-8 pt-10 pb-8 space-y-6">
              <div className="flex flex-col items-center gap-4">
                <div className="relative">
                  <div className="absolute inset-0 rounded-full bg-primary/20 blur-lg scale-150" />
                  <div className="relative w-16 h-16 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center">
                    <CheckCircle className="w-9 h-9 text-primary" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h2 className="text-2xl font-display font-bold text-foreground" data-testid="text-cycle-complete-title">
                    {t('home.youFinishedTheWord', 'You Finished the Word')}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {t('home.fromBeginningToEnd', 'From beginning to end.')}
                  </p>
                </div>
              </div>

              {(journeyData?.bibleCompletions ?? 0) > 0 && (
                <div className="flex justify-center gap-3 flex-wrap">
                  {(progress?.totalScriptureTime ?? 0) > 0 && (
                    <div className="bg-background/40 border border-primary/15 rounded-xl px-4 py-3 space-y-0.5" data-testid="stat-total-time">
                      <p className="text-lg font-bold text-primary">{formatTime(progress!.totalScriptureTime)}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{t('home.timeInWord', 'time in the Word')}</p>
                    </div>
                  )}
                  {(journeyData?.journeyDaysCompleted ?? 0) > 0 && (
                    <div className="bg-background/40 border border-primary/15 rounded-xl px-4 py-3 space-y-0.5" data-testid="stat-active-days">
                      <p className="text-lg font-bold text-primary">{journeyData!.journeyDaysCompleted}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{t('home.activeDays', 'active days')}</p>
                    </div>
                  )}
                  <div className="bg-background/40 border border-primary/15 rounded-xl px-4 py-3 space-y-0.5" data-testid="stat-completions">
                    <p className="text-lg font-bold text-primary">{journeyData!.bibleCompletions}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{(journeyData!.bibleCompletions ?? 0) === 1 ? t('home.completion', 'completion') : t('home.completions', 'completions')}</p>
                  </div>
                </div>
              )}

              {showCycleCard ? (
                <button
                  onClick={() => setCycleCelebrationDismissed(true)}
                  data-testid="button-continue-reading"
                  className="w-full py-3 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity"
                >
                  {t('home.continueReading', 'Continue reading')}
                </button>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground/60 uppercase tracking-widest font-medium pt-1">{t('home.whatWouldYouLikeNext', 'What would you like to do next?')}</p>

                  {completionStep === 'choose' && (
                    <div className="space-y-3">
                      <button
                        onClick={() => { setCompletionChoice('same'); setCompletionStep('pace'); }}
                        disabled={completionLoading}
                        data-testid="button-restart-same-book"
                        className="w-full py-3 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                      >
                        {t('home.restartSameBook', 'Restart from {{book}}', { book: personalPlanStartBook })}
                      </button>
                      <button
                        onClick={() => { setCompletionChoice('genesis'); setCompletionStep('pace'); }}
                        disabled={completionLoading}
                        data-testid="button-restart-genesis"
                        className="w-full py-3 px-4 rounded-xl bg-card border border-primary/30 text-foreground text-sm font-semibold hover:border-primary/60 transition-colors disabled:opacity-50"
                      >
                        {t('home.restartFromGenesis', 'Start fresh from Genesis')}
                      </button>
                      <button
                        onClick={handleSwitchToCommunity}
                        disabled={completionLoading}
                        data-testid="button-switch-community"
                        className="w-full py-3 px-4 rounded-xl bg-card border border-border text-muted-foreground text-sm font-semibold hover:text-foreground hover:border-primary/30 transition-colors disabled:opacity-50"
                      >
                        {completionLoading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : t('home.joinCommunityPlan', 'Follow the Community Plan')}
                      </button>
                    </div>
                  )}

                  {completionStep === 'pace' && (
                    <div className="space-y-4">
                      <p className="text-xs text-muted-foreground/60 uppercase tracking-widest font-medium">{t('home.selectPace', 'Chapters per day for new cycle')}</p>
                      <div className="grid grid-cols-4 gap-2">
                        {[1, 3, 5, 10, 15, 20, 25].map(p => (
                          <button
                            key={p}
                            onClick={() => setCompletionNewPace(p)}
                            data-testid={`button-pace-${p}`}
                            className={`py-2 rounded-lg text-sm font-semibold transition-all ${completionNewPace === p ? 'bg-primary text-primary-foreground shadow-md' : 'bg-card border border-primary/20 text-muted-foreground hover:border-primary/50'}`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setCompletionStep('choose')}
                          disabled={completionLoading}
                          data-testid="button-back-to-choose"
                          className="flex-1 py-3 rounded-xl bg-card border border-border text-muted-foreground text-sm font-semibold hover:text-foreground transition-colors disabled:opacity-50"
                        >
                          {t('home.back', 'Back')}
                        </button>
                        <button
                          onClick={() => handleRestartPersonalPlan(completionChoice === 'genesis' ? 'Genesis' : personalPlanStartBook)}
                          disabled={completionLoading}
                          data-testid="button-confirm-restart"
                          className="flex-2 flex-1 py-3 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          {completionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : t('home.startNewCycle', 'Begin New Cycle')}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })()}

      {!modeLoading && !personalStillLoading && !((personalPlanExhausted || (cycleJustCompleted && !cycleCelebrationDismissed)) && personalViewingBase === null && viewMode === 'personal' && isAuthenticated) && (
        <div
          ref={playerRef}
          className="animate-in fade-in slide-in-from-bottom-1 duration-500"
          data-testid="card-todays-reading"
        >
          {/* Cinematic hero image — full-width, no overlay when idle */}
          <div
            className={`relative overflow-hidden h-52${!hasStartedPlaying && !(todayCompleted && isViewingCurrentContent) ? ' cursor-pointer' : ''}`}
            style={{ margin: '0 16px', width: 'calc(100% - 32px)', borderRadius: '18px' }}
            onClick={!hasStartedPlaying && !(todayCompleted && isViewingCurrentContent)
              ? (effectiveViewMode === 'personal' ? handleHeroPlayPersonal : handleHeroPlay)
              : undefined}
            data-testid="img-book-hero"
          >
            <img
              src={activeBookImage}
              alt={activeTitleText}
              className="w-full h-full object-cover"
              style={{ objectPosition: activeBookImagePosition }}
            />

            {/* Gradient only when a content overlay needs it */}
            {(hasStartedPlaying || (todayCompleted && isViewingCurrentContent)) && (
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
            )}

            {/* Breathing beam glow + rising particles during playback */}
            {hasStartedPlaying && globalAudio.isPlaying && !todayCompleted && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-36 h-36 rounded-full bg-primary/30 blur-3xl animate-beam-breathe" />
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="absolute w-1 h-1 rounded-full bg-primary/65"
                    style={{
                      bottom: '18%',
                      left: `${28 + idx * 11}%`,
                      animation: `particle-drift ${2.2 + idx * 0.35}s ease-in-out ${idx * 0.55}s infinite`,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Completed overlay */}
            {todayCompleted && isViewingCurrentContent ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 animate-in fade-in duration-300">
                <CheckCircle className="w-14 h-14 text-primary mb-4 drop-shadow-lg" />
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-2 drop-shadow-lg text-center">
                  {t('home.todayComplete', 'Today Complete')}
                </h2>
                <p className="text-white/60 text-sm drop-shadow-md text-center">
                  {t('home.finishedTodaysReading', 'You finished today\u2019s reading.')}
                </p>
              </div>
            ) : hasStartedPlaying && activeInlineChapter ? (
              <div key={`playing-${currentChapterIndex}`} className="absolute inset-0 flex flex-col items-center justify-center px-6 animate-in fade-in duration-300">
                <HomeAudioBiblePlayer
                  bookName={activeInlineChapter.bookName}
                  chapter={activeInlineChapter.chapter}
                  title={activeInlineChapter.title}
                  fullReference={activeFullRef}
                  onEnded={activeGoToNext}
                  onTextLoaded={setCurrentTextContent}
                  autoPlay={isAutoPlaying}
                  onPlayStarted={() => setIsAutoPlaying(true)}
                  resumeTime={resolvedResumeTime}
                  nextChapterPreloadInfo={activeAllChapters[currentChapterIndex + 1] ?? null}
                />
              </div>
            ) : null}
          </div>

          {/* Replay button — shown when today is complete and audio is not actively playing */}
          {!globalAudio.isPlaying && todayCompleted && isViewingCurrentContent && (
            <div style={{ margin: '16px 16px 0 16px', display: 'flex', gap: 8 }}>
              <button
                onClick={handleReplayStart}
                className="font-medium text-sm transition-all active:bg-[rgba(212,175,55,0.08)] active:border-[#D4AF37]"
                style={{
                  flex: 1,
                  padding: '14px 16px',
                  borderRadius: '16px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(212,175,55,0.25)',
                  color: 'rgba(212,175,55,0.75)',
                  textAlign: 'center',
                }}
                data-testid="button-replay-reading"
              >
                {t('home.replayTodaysReading', 'Replay Today\u2019s Reading')}
              </button>
              {ENABLE_ROOMS && isAuthenticated && (
                <button
                  onClick={() => setShowOpenMyRoom(true)}
                  className="font-medium text-sm flex items-center justify-center gap-1.5 transition-all active:bg-[rgba(212,175,55,0.08)]"
                  style={{
                    padding: '14px 14px',
                    borderRadius: '16px',
                    background: 'rgba(255,255,255,0.02)',
                    border: sessionRole === 'host' ? '1px solid rgba(74,222,128,0.35)' : '1px solid rgba(212,175,55,0.15)',
                    color: sessionRole === 'host' ? 'rgba(74,222,128,0.85)' : 'rgba(212,175,55,0.85)',
                    flexShrink: 0,
                  }}
                  data-testid="button-open-my-room-replay"
                >
                  {sessionRole === 'host'
                    ? <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    : <Radio className="w-4 h-4" />
                  }
                </button>
              )}
            </div>
          )}

          {/* Now-playing label — shown during playback below the artwork */}
          {hasStartedPlaying && activeInlineChapter && !(todayCompleted && isViewingCurrentContent) && (
            <div style={{ margin: '14px 16px 0 16px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <h2
                  className="text-foreground"
                  style={{ fontSize: '19px', fontWeight: 600, lineHeight: 1.2, margin: 0 }}
                  data-testid="text-now-playing-title"
                >
                  {translateBook(activeInlineChapter.bookName)} {activeInlineChapter.chapter}
                </h2>
                {/* Follow Along toggle — moved here from below */}
                <button
                  onClick={() => setFollowAlongEnabled(v => !v)}
                  title={t('home.followAlong', 'Follow Along')}
                  data-testid="button-follow-along-toggle"
                  style={{
                    flexShrink: 0,
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    border: followAlongEnabled ? '1px solid hsl(var(--primary) / 0.45)' : '1px solid rgba(255,255,255,0.08)',
                    background: followAlongEnabled ? 'hsl(var(--primary) / 0.1)' : 'rgba(255,255,255,0.03)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <BookOpen
                    style={{
                      width: '14px',
                      height: '14px',
                      color: followAlongEnabled ? 'hsl(var(--primary))' : 'rgba(255,255,255,0.35)',
                      transition: 'color 0.2s',
                    }}
                  />
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px', flexWrap: 'wrap' }}>
                <p
                  className="text-foreground"
                  style={{ fontSize: '13px', fontWeight: 400, opacity: 0.6, margin: 0 }}
                  data-testid="text-now-playing-meta"
                >
                  {t('home.chapterOf', { current: currentChapterIndex + 1, total: activeAllChapters.length })}
                </p>
                {dayWasCompletedInStorage && isViewingCurrentContent && !todayCompleted && (
                  <span
                    data-testid="badge-day-completed"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'hsl(142 71% 55%)',
                      background: 'hsl(142 71% 55% / 0.12)',
                      border: '1px solid hsl(142 71% 55% / 0.3)',
                      borderRadius: '999px',
                      padding: '2px 8px',
                      letterSpacing: '0.02em',
                    }}
                  >
                    <CheckCircle style={{ width: '10px', height: '10px', flexShrink: 0 }} />
                    {t('home.dayComplete', 'Day complete')}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Below-image hierarchy — only shown before playback starts */}
          {!hasStartedPlaying && !(todayCompleted && isViewingCurrentContent) && (
            <div style={{ margin: '16px 16px 0 16px' }}>
              <h2
                className="text-foreground"
                style={{ fontSize: '20px', fontWeight: 600, lineHeight: 1.2, margin: 0 }}
                data-testid="text-reading-title"
              >
                {activeTitleText}
              </h2>
              <p
                className="text-foreground"
                style={{ fontSize: '14px', fontWeight: 400, opacity: 0.75, marginTop: '6px', marginBottom: '16px' }}
                data-testid="text-reading-meta"
              >
                {displayPlanChapters} {displayPlanChapters === 1 ? t('home2.chapter', 'chapter') : t('home2.chapters', 'chapters')}
                {hasSavedPosition && continueFromTime > 0 && (
                  <span className="ml-2">
                    {t('home.continueFrom', { time: formatSavedTime(continueFromTime), defaultValue: `· Continue from ${formatSavedTime(continueFromTime)}` })}
                  </span>
                )}
              </p>
              <button
                onClick={effectiveViewMode === 'personal' ? handleHeroPlayPersonal : handleHeroPlay}
                className="w-full font-medium text-sm transition-all active:bg-[rgba(212,175,55,0.08)] active:border-[#D4AF37]"
                style={{
                  padding: '14px 16px',
                  borderRadius: '16px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(212,175,55,0.35)',
                  color: '#D4AF37',
                  textAlign: 'center',
                }}
                data-testid="button-start-listening"
              >
                {hasSavedPosition ? t('home2.continueListening', 'Continue Listening') : t('home2.startListening', 'Start Listening')}
              </button>
              {ENABLE_ROOMS && isAuthenticated && (
                <button
                  onClick={() => setShowOpenMyRoom(true)}
                  className="w-full font-medium text-sm flex items-center justify-center gap-2 transition-all active:bg-[rgba(212,175,55,0.08)] active:border-[#D4AF37]"
                  style={{
                    padding: '11px 16px',
                    borderRadius: '16px',
                    background: 'rgba(255,255,255,0.02)',
                    border: sessionRole === 'host' ? '1px solid rgba(74,222,128,0.30)' : '1px solid rgba(212,175,55,0.15)',
                    color: sessionRole === 'host' ? 'rgba(74,222,128,0.85)' : 'rgba(212,175,55,0.85)',
                    textAlign: 'center',
                    marginTop: 8,
                  }}
                  data-testid="button-open-my-room-home"
                >
                  {sessionRole === 'host' ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                      {t('room.listeningNow', 'Listening now')}
                    </>
                  ) : (
                    <>
                      <Radio className="w-3.5 h-3.5" />
                      {t('room.openMyRoom', 'Open My Room')}
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {hasStartedPlaying && activeAllChapters.length > 1 && !todayCompleted && (
        <div
          className="overflow-x-auto flex justify-center scrollbar-none"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          <div
            ref={chapterScrollRef}
            className="flex gap-2 pb-1 px-3 shrink-0"
            data-testid="row-chapter-scroll"
          >
          {activeAllChapters.map((ch, i) => {
            const isActive = i === currentChapterIndex;
            const isDone = genuineCompletedIndices.has(i);
            const prevCh = activeAllChapters[i - 1];
            const showBook = i === 0 || prevCh?.bookName !== ch.bookName;
            const label = showBook ? `${translateBook(ch.bookName)} ${ch.chapter}` : `${ch.chapter}`;
            return (
              <button
                key={`${ch.bookName}-${ch.chapter}`}
                data-chapter-active={isActive ? 'true' : 'false'}
                onClick={() => { setCurrentChapterIndex(i); setIsAutoPlaying(true); }}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : isDone
                    ? 'bg-primary/15 text-primary/50'
                    : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                data-testid={`button-chapter-pill-${i}`}
              >
                {label}
              </button>
            );
          })}
          </div>
        </div>
      )}

      {isAuthenticated && progress && !todayCompleted && (
        <div className="flex items-center justify-center gap-6" data-testid="row-progress-stats">
          <div className="flex items-center gap-1.5 text-muted-foreground/45">
            <Flame className="w-3 h-3 text-primary/40" />
            <span className="text-xs">{progress.streak}</span>
          </div>
          {progress.todayScriptureTime > 0 && (
            <div className="flex items-center gap-1.5 text-muted-foreground/45">
              <Clock className="w-3 h-3 text-primary/40" />
              <span className="text-xs">{formatTime(progress.todayScriptureTime)}</span>
            </div>
          )}
        </div>
      )}



      {hasStartedPlaying && activeInlineChapter && !todayCompleted && followAlongEnabled && textForReadAlong && (
        <div key={`scripture-${currentChapterIndex}`} className="animate-scripture-in">
          <FollowAlongText
            textContent={textForReadAlong}
            title={`${translateBook(activeInlineChapter.bookName)} ${activeInlineChapter.chapter}`}
            bookName={activeInlineChapter.bookName}
            chapter={activeInlineChapter.chapter}
          />
        </div>
      )}

      {/* Floating playback controls — visible when player card scrolls out of view during read-along */}
      {(() => {
        const isThisPlaying = globalAudio.currentTrack?.type === 'scripture' &&
          globalAudio.currentTrack?.bookName === activeInlineChapter?.bookName &&
          globalAudio.currentTrack?.chapter === activeInlineChapter?.chapter;
        const isPlayingNow = isThisPlaying && globalAudio.isPlaying;
        const floatCurrentTime = isThisPlaying ? globalAudio.currentTime : 0;
        const floatDuration = isThisPlaying ? globalAudio.duration : 0;
        const floatProgress = floatDuration > 0 ? (floatCurrentTime / floatDuration) * 100 : 0;
        const floatIsLoading = isThisPlaying && globalAudio.isLoading;
        const isParticipant = sessionRole === 'participant';
        if (!playerOutOfView || !hasStartedPlaying || !followAlongEnabled || !activeInlineChapter || todayCompleted) return null;
        return (
          <div
            className="fixed z-20 left-0 right-0 flex items-center gap-3 px-4"
            style={{
              bottom: 'calc(var(--mobile-nav-height, 56px) + env(safe-area-inset-bottom, 0px) + 72px)',
            }}
            data-testid="bar-floating-playback-controls-home"
          >
            <div
              className="flex-1 flex items-center gap-3 px-3 py-2.5 rounded-2xl backdrop-blur-xl"
              style={{
                background: 'hsl(var(--card) / 0.92)',
                border: '1px solid hsl(var(--border) / 0.40)',
                boxShadow: '0 4px 24px hsl(220 50% 5% / 0.35)',
              }}
            >
              <button
                onClick={() => globalAudio.seekRelative(-15)}
                disabled={!isThisPlaying || isParticipant}
                className="w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-40 flex-shrink-0"
                aria-label="Rewind 15 seconds"
                data-testid="button-floating-home-rewind-15"
              >
                <Undo2 className="w-4 h-4" />
              </button>

              <button
                onClick={isParticipant ? undefined : () => {
                  if (isPlayingNow) {
                    globalAudio.pause();
                  } else if (isThisPlaying) {
                    globalAudio.resume();
                  }
                }}
                disabled={isParticipant}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-primary flex-shrink-0 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
                style={{ boxShadow: '0 2px 12px hsl(var(--primary) / 0.40)' }}
                aria-label={isPlayingNow ? 'Pause' : 'Play'}
                data-testid="button-floating-home-play"
              >
                {floatIsLoading ? (
                  <Loader2 className="w-4 h-4 text-primary-foreground animate-spin" />
                ) : isPlayingNow ? (
                  <Pause className="w-4 h-4 text-primary-foreground" />
                ) : (
                  <Play className="w-4 h-4 text-primary-foreground ml-0.5" />
                )}
              </button>

              <button
                onClick={() => globalAudio.seekRelative(15)}
                disabled={!isThisPlaying || isParticipant}
                className="w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-40 flex-shrink-0"
                aria-label="Forward 15 seconds"
                data-testid="button-floating-home-forward-15"
              >
                <Redo2 className="w-4 h-4" />
              </button>

              <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                <Slider
                  value={[floatProgress]}
                  onValueChange={isParticipant || !isThisPlaying ? undefined : (v) => {
                    if (floatDuration > 0) globalAudio.seek((v[0] / 100) * floatDuration);
                  }}
                  max={100}
                  step={0.1}
                  className={`transition-opacity duration-300 ${isParticipant || !isThisPlaying ? 'opacity-40 pointer-events-none' : 'cursor-pointer opacity-100'}`}
                  data-testid="slider-floating-home-audio-progress"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground/50 tabular-nums px-0.5">
                  <span>{(() => { const m = Math.floor(floatCurrentTime / 60); const s = Math.floor(floatCurrentTime % 60); return `${m}:${s.toString().padStart(2, '0')}`; })()}</span>
                  <span>{(() => { const m = Math.floor(floatDuration / 60); const s = Math.floor(floatDuration % 60); return `${m}:${s.toString().padStart(2, '0')}`; })()}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {showSignupPill && !isAuthenticated && (
        <div className="fixed bottom-20 left-4 right-4 z-40 animate-in fade-in slide-in-from-bottom-2 duration-500 max-w-sm mx-auto" data-testid="pill-early-signup">
          <div className="bg-card/97 border border-primary/20 rounded-2xl px-4 pt-3.5 pb-4 shadow-xl backdrop-blur-sm">
            <div className="flex items-start justify-between gap-3 mb-3">
              <p className="text-xs text-muted-foreground/70 leading-snug" data-testid="text-signup-progress-warning">
                {t('earlySignup.progressWarning')}
              </p>
              <button
                onClick={() => {
                  setSignupPillDismissed(true);
                  setShowSignupPill(false);
                  try {
                    sessionStorage.setItem(`signup_pill_dismissed_${localYMD()}`, 'true');
                  } catch {}
                }}
                className="flex-shrink-0 p-0.5 text-muted-foreground/30 hover:text-muted-foreground/60 transition-colors"
                data-testid="button-dismiss-signup-pill"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <a href={getLoginUrl()} className="block">
              <button
                className="w-full px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-md shadow-primary/20 hover:bg-primary/90 transition-colors"
                data-testid="button-early-signup"
              >
                {t('earlySignup.createAccount')}
              </button>
            </a>
            <p className="text-center text-[11px] text-muted-foreground/40 mt-2.5" data-testid="text-signup-track-time">
              {t('earlySignup.trackTime')}
            </p>
          </div>
        </div>
      )}

      {ENABLE_ROOMS && (
        <ListenTogetherModal
          isOpen={showListenTogetherModal}
          onClose={() => setShowListenTogetherModal(false)}
        />
      )}

      {ENABLE_ROOMS && (
        <OpenMyRoomModal
          isOpen={showOpenMyRoom}
          onClose={() => setShowOpenMyRoom(false)}
        />
      )}
    </div>
  );
}
