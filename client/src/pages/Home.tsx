import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useDailyReading, useTodayReadingPlan } from "@/hooks/use-readings";
import { useProgress, useLogProgress } from "@/hooks/use-progress";
import { useOffline } from "@/hooks/use-offline";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { useTranslation } from "react-i18next";
import { Book, Calendar, Loader2, Play, Library, ChevronRight, ChevronDown, ChevronUp, ArrowLeft, Clock, BookOpen, SkipForward, SkipBack, Pause, CheckCircle, ChevronLeft, Globe, Flame, X } from "lucide-react";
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
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import type { GlobalListenerStats } from "@shared/schema";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";
import type { ChapterVideo } from "@shared/schema";
import { getCurrentReadingDay, getTodaysReading, formatReadingReference, getTotalChaptersForDay, DayReading, READING_PLAN, READING_PLAN_START_DATE } from "@/lib/readingPlan";
import { formatChapterRange, ChapterRef, buildPersonalPlanDay, getNextPersonalPlanStart, getPrevPersonalPlanStart, findPersonalPlanDayNumber, getPersonalPlanTotalDays } from "@/lib/bibleOrder";
import { addDays } from "date-fns";
import { getBookImage } from "@/lib/bookImages";
import { useAuth } from "@/hooks/use-auth";
import { ListeningCompleteModal } from "@/components/ListeningCompleteModal";
import PresenceExplanationBlock from "@/components/PresenceExplanationBlock";
import { saveListeningProgress, getListeningProgress, clearListeningProgress } from "@/lib/listeningProgress";
import { getLoginUrl } from "@/lib/auth-utils";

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


function FollowAlongText({ textContent, title }: { textContent: string; title: string }) {
  return (
    <div className="max-h-[420px] overflow-y-auto px-1">
      <h4 className="text-xs font-semibold text-primary/70 uppercase tracking-wider mb-3">{title}</h4>
      <div>
        {textContent.split('\n').map((paragraph, i) =>
          paragraph.trim() ? (
            <p key={i} className="text-foreground/90 leading-8 mb-4 text-sm">
              {paragraph}
            </p>
          ) : null
        )}
      </div>
    </div>
  );
}

function WhyWeDoThis() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(() => {
    try {
      return localStorage.getItem('whyWeDoThis_open') === 'true';
    } catch { return false; }
  });

  const handleToggle = (open: boolean) => {
    setIsOpen(open);
    try {
      localStorage.setItem('whyWeDoThis_open', String(open));
    } catch {}
  };

  return (
    <Collapsible open={isOpen} onOpenChange={handleToggle}>
      <CollapsibleTrigger asChild>
        <button
          className="w-full text-center space-y-1.5 py-3 group"
          data-testid="button-why-we-do-this"
        >
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground/60 group-hover:text-muted-foreground transition-colors">
            <span className="font-medium">{t('home.whyWeDoThis', 'Why we do this')}</span>
            {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </div>
          {!isOpen && (
            <p className="text-[11px] text-muted-foreground/40 italic leading-relaxed max-w-xs mx-auto">
              {t('presence.line1')}
            </p>
          )}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="space-y-4 pt-2">
          <PresenceExplanationBlock />
        </div>
      </CollapsibleContent>
    </Collapsible>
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
  resumeTime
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
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const globalAudio = useGlobalAudio();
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

  useEffect(() => {
    if (autoPlay && chapterKey !== lastPlayedChapter.current && !isThisChapterPlaying) {
      pendingAutoPlay.current = true;
    }
  }, [autoPlay, chapterKey, isThisChapterPlaying]);

  useEffect(() => {
    if (pendingAutoPlay.current && chapterData?.audioUrl && !isFetching && chapterKey !== lastPlayedChapter.current && !isThisChapterPlaying) {
      pendingAutoPlay.current = false;
      lastPlayedChapter.current = chapterKey;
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
      <div
        className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary flex items-center justify-center cursor-pointer transition-all duration-300 mb-4 ${
          isPlaying
            ? 'shadow-2xl shadow-primary/60 ring-4 ring-primary/30 scale-105 hover:scale-110'
            : 'shadow-2xl shadow-primary/40 hover:scale-110'
        }`}
        onClick={togglePlay}
        data-testid="button-home-play-audio"
      >
        {isLoadingAudio ? (
          <Loader2 className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground animate-spin" />
        ) : isPlaying ? (
          <Pause className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground" />
        ) : (
          <Play className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground ml-1" />
        )}
      </div>
      <div className="w-full max-w-xs px-2">
        <Slider
          value={[dragProgress !== null ? dragProgress : progress]}
          onValueChange={handleSeekDrag}
          onValueCommit={handleSeekCommit}
          max={100}
          step={0.1}
          className={`cursor-pointer transition-opacity duration-300 ${isPlaying ? 'opacity-100' : 'opacity-70'}`}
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

interface DailyReadingPlayerProps {
  reading: DayReading;
  dayNumber: number;
  planTitle: string;
  onBack: () => void;
  onPreviousDay?: () => void;
  onNextDay?: () => void;
  canGoPreviousDay?: boolean;
  canGoNextDay?: boolean;
  isViewingToday?: boolean;
  onGoToToday?: () => void;
}

function DailyReadingPlayer({ 
  reading, 
  dayNumber, 
  planTitle, 
  onBack,
  onPreviousDay,
  onNextDay,
  canGoPreviousDay = false,
  canGoNextDay = false,
  isViewingToday = true,
  onGoToToday
}: DailyReadingPlayerProps) {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const logProgress = useLogProgress();
  const globalAudioCtx = useGlobalAudio();
  const startTimeRef = useRef<number>(Date.now());
  const chapterStartedWithAudioRef = useRef(false);
  const [currentTextContent, setCurrentTextContent] = useState<string>('');

  const { data: savedPlaybackState } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });
  
  // Guard for empty readings
  if (!reading.readings || reading.readings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh] text-center p-6">
        <BookOpen className="w-16 h-16 text-muted-foreground mb-4" />
        <h2 className="text-2xl font-display font-bold text-foreground mb-2">{t('home.noChaptersAvailable', 'No Chapters Available')}</h2>
        <p className="text-muted-foreground">{t('home.noReadingToday', 'No reading available for today.')}</p>
        <Button onClick={onBack} className="mt-4" data-testid="button-back-no-reading">
          {t('home.goBack', 'Go Back')}
        </Button>
      </div>
    );
  }
  
  // Build list of individual chapters from the reading plan
  const chapters: ChapterInfo[] = reading.readings.flatMap(r => {
    const result: ChapterInfo[] = [];
    for (let ch = r.startChapter; ch <= r.endChapter; ch++) {
      result.push({
        bookName: r.book,
        chapter: ch,
        title: `${r.book} ${ch}`
      });
    }
    return result;
  });
  
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const currentChapter = chapters[currentChapterIndex];

  // Reset state when day changes
  useEffect(() => {
    setCurrentChapterIndex(0);
    setIsAutoPlaying(false);
  }, [dayNumber]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    chapterStartedWithAudioRef.current = globalAudioCtx.isPlaying;
    setCurrentTextContent('');
    
    return () => {
      if (chapterStartedWithAudioRef.current) return;
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (elapsed > 5 && currentChapter) {
        logProgress.mutate({
          type: "scripture",
          durationSeconds: elapsed,
          chapter: currentChapter.title,
        });
      }
    };
  }, [currentChapterIndex, currentChapter?.title]);

  const goToNext = useCallback(() => {
    if (currentChapterIndex < chapters.length - 1) {
      setCurrentChapterIndex(i => i + 1);
    }
  }, [currentChapterIndex, chapters.length]);

  const goToPrev = useCallback(() => {
    if (currentChapterIndex > 0) {
      setCurrentChapterIndex(i => i - 1);
    }
  }, [currentChapterIndex]);

  const translateBook = (book: string) => t(`bibleBooks.${book}`, { defaultValue: book });
  const readingRef = formatReadingReference(reading, translateBook);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-home"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('home.backToOptions', 'Back')}
      </button>

      <header>
        <div className="flex items-center gap-2 text-primary font-medium mb-2">
          <Calendar className="w-4 h-4" />
          <span className="text-sm tracking-wide">{format(addDays(READING_PLAN_START_DATE, dayNumber - 1), "EEEE, MMMM d, yyyy", { locale: getDateFnsLocale(i18n.language || 'en') })}</span>
        </div>
        
        <div className="flex items-center justify-between gap-4 mb-4">
          <Button
            variant="outline"
            size="sm"
            disabled={!canGoPreviousDay}
            onClick={onPreviousDay}
            className="flex items-center gap-1"
            data-testid="button-prev-day-player"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('home.previousDay', 'Previous')}</span>
          </Button>
          
          <div className="flex flex-col items-center">
            <Badge variant="secondary" className="text-sm">
              {t('home.dayNumber', { day: dayNumber })}
            </Badge>
            {!isViewingToday && onGoToToday && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onGoToToday}
                className="text-xs text-primary h-auto px-2 py-1 mt-1"
                data-testid="button-go-to-today-player"
              >
                {t('home.goToToday', 'Go to Today')}
              </Button>
            )}
          </div>
          
          <Button
            variant="outline"
            size="sm"
            disabled={!canGoNextDay}
            onClick={onNextDay}
            className="flex items-center gap-1"
            data-testid="button-next-day-player"
          >
            <span className="hidden sm:inline">{t('home.nextDay', 'Next')}</span>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-2">
          {readingRef}
        </h1>
        <p className="text-lg text-muted-foreground">{t('home.todays5Chapters', "Today's 5 Chapters")}</p>
      </header>

      {/* Audio Bible Player - IQ Bible API */}
      <Card className="bg-card border-border overflow-hidden">
        <CardContent className="p-0">
          <HomeAudioBiblePlayer
            bookName={currentChapter.bookName}
            chapter={currentChapter.chapter}
            title={currentChapter.title}
            fullReference={readingRef}
            onEnded={goToNext}
            onTextLoaded={setCurrentTextContent}
            autoPlay={isAutoPlaying}
            onPlayStarted={() => setIsAutoPlaying(true)}
            resumeTime={
              savedPlaybackState?.bookName === currentChapter.bookName &&
              savedPlaybackState?.chapter === currentChapter.chapter
                ? savedPlaybackState.timeSeconds
                : undefined
            }
          />
        </CardContent>
      </Card>

      {/* Current Chapter Info */}
      <div className="text-center py-4">
        <p className="text-sm text-muted-foreground mb-1">{t('home.nowPlaying', 'Now Playing')}</p>
        <h2 className="text-2xl font-display font-bold text-primary">
          {translateBook(currentChapter.bookName)} {currentChapter.chapter}
        </h2>
        <p className="text-sm text-muted-foreground mt-2">
          {t('home.chapterOf', { current: currentChapterIndex + 1, total: chapters.length })}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="px-4">
        <Progress 
          value={((currentChapterIndex + 1) / chapters.length) * 100} 
          className="h-2"
        />
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>{t('home.progress', 'Progress')}</span>
          <span>{currentChapterIndex + 1} / {chapters.length}</span>
        </div>
      </div>

      {/* Read Along Text */}
      {currentTextContent && (
        <FollowAlongText 
          textContent={currentTextContent} 
          title={`${translateBook(currentChapter.bookName)} ${currentChapter.chapter}`} 
        />
      )}

      {/* Playback Controls */}
      <div className="flex items-center justify-center gap-4">
        <Button
          variant="outline"
          size="icon"
          disabled={currentChapterIndex === 0}
          onClick={goToPrev}
          data-testid="button-prev-chapter"
        >
          <SkipBack className="w-5 h-5" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={currentChapterIndex === chapters.length - 1}
          onClick={goToNext}
          data-testid="button-next-chapter"
        >
          <SkipForward className="w-5 h-5" />
        </Button>
      </div>

      {/* Chapter List */}
      <div className="space-y-2">
        <h3 className="font-display font-bold text-foreground text-center">{t('home.allChapters', 'All Chapters')}</h3>
        <div className="flex flex-wrap justify-center gap-2">
          {chapters.map((chapter, i) => (
            <Button
              key={`${chapter.bookName}-${chapter.chapter}`}
              variant={i === currentChapterIndex ? "default" : "outline"}
              size="sm"
              onClick={() => setCurrentChapterIndex(i)}
              className="min-w-[100px]"
              data-testid={`button-chapter-${i}`}
            >
              {i < currentChapterIndex && <span className="mr-1 text-green-500">✓</span>}
              {translateBook(chapter.bookName)} {chapter.chapter}
            </Button>
          ))}
        </div>
      </div>

      {/* Community Message */}
      <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 text-center mt-8">
        <h3 className="text-xl font-display font-bold text-primary mb-2">{t('home.communityJourney', 'We are on this journey together')}</h3>
        <p className="text-muted-foreground italic">
          "{t('home.communityJourneyMsg', { day: dayNumber })}"
        </p>
      </div>
    </div>
  );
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
  const [showListeningModal, setShowListeningModal] = useState(false);
  const [todayCompleted, setTodayCompleted] = useState(false);
  const [followAlongEnabled, setFollowAlongEnabled] = useState(() => {
    try { return localStorage.getItem('readAlong') === 'true'; } catch { return false; }
  });
  const hasShownModalRef = useRef(false);
  const isAutoAdvancingRef = useRef(false);
  const hasRestoredRef = useRef(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const chapterScrollRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated, user } = useAuth();

  const { data: journeyData } = useQuery<{ lastPostListenModalShownAt: string | null }>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
  });

  const { data: userSettings, isLoading: userSettingsLoading } = useQuery<{
    dailyGoalChapters: number;
    planType: string;
    personalPlanStartBook: string | null;
    personalPlanStartChapter: number | null;
    personalPlanCurrentBook: string | null;
    personalPlanCurrentChapter: number | null;
  }>({
    queryKey: ['/api/settings'],
    enabled: isAuthenticated,
  });

  const { data: savedPlaybackState, isLoading: savedPlaybackStateLoading } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });

  const [viewMode, setViewMode] = useState<'personal' | 'community'>('community');
  const [personalViewingBase, setPersonalViewingBase] = useState<{ bookName: string; chapter: number } | null>(null);
  const lastSyncedPlanTypeRef = useRef<string | null>(null);
  const modeLoading = isAuthenticated && userSettingsLoading;

  const pace = userSettings?.dailyGoalChapters ?? 5;
  const planType = userSettings?.planType ?? 'community';
  const globalAudio = useGlobalAudio();

  const personalPlanStartBook = userSettings?.personalPlanStartBook || 'Genesis';
  const personalPlanStartChapter = userSettings?.personalPlanStartChapter || 1;
  const personalPlanBaseBook = userSettings?.personalPlanCurrentBook
    || personalPlanStartBook;
  const personalPlanBaseChapter = userSettings?.personalPlanCurrentChapter
    || personalPlanStartChapter;

  const effectivePersonalBase = personalViewingBase ?? { bookName: personalPlanBaseBook, chapter: personalPlanBaseChapter };

  const personalPlanDayNum = useMemo(() => {
    if (planType !== 'personal') return 1;
    return findPersonalPlanDayNumber(
      personalPlanStartBook, personalPlanStartChapter,
      effectivePersonalBase.bookName, effectivePersonalBase.chapter,
      pace
    );
  }, [planType, pace, personalPlanStartBook, personalPlanStartChapter, effectivePersonalBase.bookName, effectivePersonalBase.chapter]);

  const personalPlanTotalDays = useMemo(() => {
    if (planType !== 'personal') return 0;
    return getPersonalPlanTotalDays(personalPlanStartBook, personalPlanStartChapter, pace);
  }, [planType, pace, personalPlanStartBook, personalPlanStartChapter]);

  const personalChapters: ChapterRef[] = useMemo(() => {
    if (planType !== 'personal') return [];
    return buildPersonalPlanDay(effectivePersonalBase.bookName, effectivePersonalBase.chapter, pace);
  }, [planType, pace, effectivePersonalBase.bookName, effectivePersonalBase.chapter]);

  const personalInlineChapters: ChapterInfo[] = personalChapters.map(ch => ({
    bookName: ch.bookName,
    chapter: ch.chapter,
    title: `${ch.bookName} ${ch.chapter}`,
  }));
  const currentPersonalInlineChapter = personalInlineChapters[currentChapterIndex] || null;

  const handleHeroPlayPersonal = () => {
    if (personalChapters.length === 0) return;
    setHasStartedPlaying(true);
    setIsAutoPlaying(true);
    setTimeout(() => {
      playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
  };

  const goToNextPersonalChapter = useCallback(() => {
    if (currentChapterIndex < personalInlineChapters.length - 1) {
      setCurrentChapterIndex(i => i + 1);
    } else if (!hasShownModalRef.current) {
      hasShownModalRef.current = true;
      if (personalViewingBase !== null) {
        const next = getNextPersonalPlanStart(effectivePersonalBase.bookName, effectivePersonalBase.chapter, pace);
        setPersonalViewingBase(next);
        hasShownModalRef.current = false;
      } else if (isAuthenticated) {
        apiRequest('POST', '/api/progress/journey/complete-day', {}).catch(() => {});
        const nextDayFirst = getNextPersonalPlanStart(personalPlanBaseBook, personalPlanBaseChapter, pace);
        if (nextDayFirst) {
          apiRequest('PATCH', '/api/settings', {
            personalPlanCurrentBook: nextDayFirst.bookName,
            personalPlanCurrentChapter: nextDayFirst.chapter,
          }).then(() => {
            queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
            hasShownModalRef.current = false;
            setCurrentChapterIndex(0);
          }).catch(() => {});
        }
      } else {
        setTodayCompleted(true);
        setTimeout(() => setShowListeningModal(true), 2000);
      }
    }
  }, [currentChapterIndex, personalInlineChapters.length, isAuthenticated, pace, personalPlanBaseBook, personalPlanBaseChapter, personalViewingBase, effectivePersonalBase.bookName, effectivePersonalBase.chapter]);

  const showFullModal = (() => {
    if (!isAuthenticated) return true;
    if (!journeyData?.lastPostListenModalShownAt) return true;
    const lastShown = new Date(journeyData.lastPostListenModalShownAt);
    const daysSince = (Date.now() - lastShown.getTime()) / (1000 * 60 * 60 * 24);
    return daysSince >= 7;
  })();
  const logProgress = useLogProgress();
  const startTimeRef = useRef<number>(Date.now());
  const chapterStartedWithAudioRef = useRef(false);
  const [cumulativeListenTime, setCumulativeListenTime] = useState(0);
  const [showSignupPill, setShowSignupPill] = useState(false);
  const [signupPillDismissed, setSignupPillDismissed] = useState(() => {
    try {
      const today = new Date().toISOString().split('T')[0];
      return sessionStorage.getItem(`signup_pill_dismissed_${today}`) === 'true';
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

  useEffect(() => {
    if (!isAuthenticated && globalAudio.isPlaying && hasStartedPlaying) {
      const saveProgress = () => {
        const today = new Date().toISOString().split('T')[0];
        saveListeningProgress({
          readingDate: today,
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

  const { data: globalStats } = useQuery<GlobalListenerStats>({
    queryKey: ['/api/stats/global'],
    queryFn: () => fetch(`/api/stats/global?tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
    refetchInterval: 120000,
  });
  useLiveStats();

  const isLoading = legacyLoading || planLoading;

  const currentDay = getCurrentReadingDay();
  const displayDay = viewingDay ?? currentDay;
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
          result.push({ bookName: r.book, chapter: ch, title: `${r.book} ${ch}` });
        }
        return result;
      })
    : [];
  const currentInlineChapter = inlineChapters[currentChapterIndex] || null;
  const activeInlineChapter = viewMode === 'personal' ? currentPersonalInlineChapter : currentInlineChapter;

  useEffect(() => {
    setCurrentChapterIndex(0);
    setCurrentTextContent('');
    if (isAutoAdvancingRef.current) {
      isAutoAdvancingRef.current = false;
      setIsAutoPlaying(true);
      setHasStartedPlaying(true);
    } else {
      setIsAutoPlaying(false);
      setHasStartedPlaying(false);
    }
  }, [displayDay]);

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
    const chapters = viewMode === 'personal' && personalInlineChapters.length > 0
      ? personalInlineChapters
      : inlineChapters;
    if (!chapters.length) return;
    hasRestoredRef.current = true;
    const idx = chapters.findIndex(
      ch => ch.bookName === track.bookName && ch.chapter === track.chapter
    );
    setHasStartedPlaying(true);
    if (idx >= 0) setCurrentChapterIndex(idx);
  }, [globalAudio.currentTrack, inlineChapters, personalInlineChapters, viewMode]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    chapterStartedWithAudioRef.current = globalAudio.isPlaying;
    return () => {
      if (chapterStartedWithAudioRef.current) return;
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (elapsed > 5 && activeInlineChapter) {
        logProgress.mutate({
          type: "scripture",
          durationSeconds: elapsed,
          chapter: activeInlineChapter.title,
        });
      }
    };
  }, [currentChapterIndex, activeInlineChapter?.title]);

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
      setCurrentChapterIndex(i => i + 1);
    } else if (!hasShownModalRef.current) {
      hasShownModalRef.current = true;
      if (isAuthenticated && isViewingToday) {
        apiRequest('POST', '/api/progress/journey/complete-day', {}).catch(() => {});
      }
      const nextDay = displayDay + 1;
      if (nextDay <= READING_PLAN.length) {
        isAutoAdvancingRef.current = true;
        hasShownModalRef.current = false;
        setViewingDay(nextDay);
      } else {
        if (isViewingToday) {
          setTodayCompleted(true);
          setTimeout(() => setShowListeningModal(true), 2000);
        }
      }
    }
  }, [currentChapterIndex, inlineChapters, isAuthenticated, displayDay, isViewingToday, t, toast, translateBook]);

  const goToPrevChapter = useCallback(() => {
    if (currentChapterIndex > 0) {
      setCurrentChapterIndex(i => i - 1);
    }
  }, [currentChapterIndex]);

  const handleHeroPlay = () => {
    if (!staticReading) return;
    setHasStartedPlaying(true);
    setIsAutoPlaying(true);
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

  const activeBookImage = effectiveViewMode === 'personal'
    ? getBookImage(personalChapters[currentChapterIndex]?.bookName || personalChapters[0]?.bookName || '')
    : getBookImage(staticReading?.readings[0]?.book || '');

  const activeTitleText = effectiveViewMode === 'personal'
    ? formatChapterRange(personalChapters)
    : (staticReadingTitle || t('home.todaysReading'));

  const activeGoToNext = effectiveViewMode === 'personal' ? goToNextPersonalChapter : goToNextChapter;
  const activeFullRef = effectiveViewMode === 'personal' ? formatChapterRange(personalChapters) : readingRef;
  const activeAllChapters = effectiveViewMode === 'personal' ? personalInlineChapters : inlineChapters;

  const displayPlanChapters = (planType === 'personal' && isAuthenticated) ? pace : (staticChapterCount || 5);
  const unifiedDayNum = effectiveViewMode === 'personal' ? personalPlanDayNum : dayNumber;
  const unifiedTotalDays = effectiveViewMode === 'personal' ? personalPlanTotalDays : READING_PLAN.length;
  const todayDateStr = format(new Date(), "EEEE, MMMM d, yyyy", { locale: getDateFnsLocale(i18n.language || 'en') });

  const personalStillLoading = viewMode === 'personal' && savedPlaybackStateLoading && personalChapters.length === 0;

  const isViewingCurrentContent = effectiveViewMode === 'community' ? isViewingToday : personalViewingBase === null;

  const prevPersonalBase = effectiveViewMode === 'personal'
    ? getPrevPersonalPlanStart(effectivePersonalBase.bookName, effectivePersonalBase.chapter, pace)
    : null;

  const canNavigatePrev = effectiveViewMode === 'community' ? displayDay > 1 : prevPersonalBase !== null;
  const canNavigateNext = effectiveViewMode === 'community' ? displayDay < READING_PLAN.length : true;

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
    } else {
      const next = getNextPersonalPlanStart(effectivePersonalBase.bookName, effectivePersonalBase.chapter, pace);
      setPersonalViewingBase(next);
    }
  };

  const dayViewLabel = (() => {
    if (effectiveViewMode === 'personal') {
      if (personalViewingBase === null) return t('home.todaySession', "Today's reading");
      return t('home.dayNumber', { day: personalPlanDayNum });
    }
    if (isViewingToday) return t('home.todaySession', "Today's reading");
    const diff = displayDay - currentDay;
    if (diff === -1) return t('home.yesterday', 'Yesterday');
    if (diff === 1) return t('home.tomorrow', 'Tomorrow');
    return t('home.dayNumber', { day: displayDay });
  })();

  // Fallback auto-advance: fires when a chapter ends but the displayed ChapterCard
  // doesn't match the track (e.g. the user toggled view mode while listening).
  // The ChapterCard uses `isThisChapterPlaying` to gate onEnded, so when the
  // displayed chapter is different from what is playing, nothing advances.
  useEffect(() => {
    if (!globalAudio.hasEnded) return;
    const track = globalAudio.currentTrack;
    if (!track || track.sourceRoute !== '/') return;

    const displayed = activeAllChapters[currentChapterIndex];
    if (displayed?.bookName === track.bookName && displayed?.chapter === track.chapter) {
      return;
    }

    const pIdx = personalInlineChapters.findIndex(
      ch => ch.bookName === track.bookName && ch.chapter === track.chapter
    );
    if (pIdx !== -1) {
      globalAudio.clearEnded();
      if (pIdx < personalInlineChapters.length - 1) {
        if (viewMode !== 'personal') setViewMode('personal');
        setCurrentChapterIndex(pIdx + 1);
        setIsAutoPlaying(true);
        setHasStartedPlaying(true);
      } else {
        goToNextPersonalChapter();
      }
      return;
    }

    const cIdx = inlineChapters.findIndex(
      ch => ch.bookName === track.bookName && ch.chapter === track.chapter
    );
    if (cIdx !== -1) {
      globalAudio.clearEnded();
      if (cIdx < inlineChapters.length - 1) {
        setCurrentChapterIndex(cIdx + 1);
        setIsAutoPlaying(true);
        setHasStartedPlaying(true);
      } else {
        goToNextChapter();
      }
      return;
    }

    globalAudio.clearEnded();
  }, [
    globalAudio.hasEnded,
    globalAudio.currentTrack,
    globalAudio.clearEnded,
    activeAllChapters,
    currentChapterIndex,
    personalInlineChapters,
    inlineChapters,
    viewMode,
    setViewMode,
    setCurrentChapterIndex,
    setIsAutoPlaying,
    setHasStartedPlaying,
    goToNextPersonalChapter,
    goToNextChapter,
  ]);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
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
                  : todayDateStr}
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
                {effectiveViewMode === 'personal' && personalViewingBase !== null && (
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

      {!modeLoading && !personalStillLoading && (
        <div
          ref={playerRef}
          className="relative rounded-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-1 duration-500"
          data-testid="card-todays-reading"
        >
          <div className="relative w-full h-64 sm:h-72">
            <img
              src={activeBookImage}
              alt={activeTitleText}
              className="w-full h-full object-cover"
              data-testid="img-book-hero"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/20" />
          </div>

          {!hasStartedPlaying ? (
            <div
              key="hero-play"
              className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer group animate-in fade-in duration-300"
              onClick={effectiveViewMode === 'personal' ? handleHeroPlayPersonal : handleHeroPlay}
            >
              <p className="text-white/50 text-[10px] font-medium tracking-widest uppercase mb-5 drop-shadow-md">
                {dayViewLabel}
              </p>
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-primary shadow-2xl shadow-primary/40 flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-110 animate-play-glow" data-testid="button-play-hero">
                <Play className="w-10 h-10 sm:w-12 sm:h-12 text-primary-foreground ml-1.5" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center px-6">
                {activeTitleText}
              </h2>
              <p className="text-white/70 text-sm drop-shadow-md">
                {displayPlanChapters} {displayPlanChapters === 1 ? t('home2.chapter', 'chapter') : t('home2.chapters', 'chapters')} today
              </p>
            </div>
          ) : todayCompleted && isViewingCurrentContent && !isAuthenticated ? (
            <div key="completed" className="absolute inset-0 flex flex-col items-center justify-center px-6 animate-in fade-in duration-300">
              <CheckCircle className="w-12 h-12 text-primary mb-4 drop-shadow-lg" />
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center">
                {t('home.todaysListeningComplete')}
              </h2>
            </div>
          ) : activeInlineChapter ? (
            <div key={`playing-${currentChapterIndex}`} className="absolute inset-0 flex flex-col items-center justify-center px-6 animate-in fade-in duration-300">
              <p className="text-white/80 text-sm font-medium mb-1 drop-shadow-lg tracking-wide uppercase">{t('home.nowPlaying', 'Now Playing')}</p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center">
                {translateBook(activeInlineChapter.bookName)} {activeInlineChapter.chapter}
              </h2>
              <p className="text-white/70 text-sm mb-5 drop-shadow-lg font-medium text-center">
                {t('home.chapterOf', { current: currentChapterIndex + 1, total: activeAllChapters.length })}
              </p>
              <HomeAudioBiblePlayer
                bookName={activeInlineChapter.bookName}
                chapter={activeInlineChapter.chapter}
                title={activeInlineChapter.title}
                fullReference={activeFullRef}
                onEnded={activeGoToNext}
                onTextLoaded={setCurrentTextContent}
                autoPlay={isAutoPlaying}
                onPlayStarted={() => setIsAutoPlaying(true)}
              />
            </div>
          ) : null}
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
            const isDone = i < currentChapterIndex;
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

      {isAuthenticated && progress && !isListeningMode && !todayCompleted && (
        <div className="space-y-2" data-testid="row-progress-stats">
          <p className="text-center text-[10px] font-medium tracking-widest uppercase text-muted-foreground/35">
            {t('home.yourJourney', 'Your journey')}
          </p>
          <div className="flex items-center justify-center gap-8">
            <div className="flex items-center gap-2 text-muted-foreground/70">
              <Flame className="w-4 h-4 text-primary/60" />
              <span className="text-sm font-medium">{progress.streak}</span>
            </div>
            {progress.totalScriptureTime > 0 && (
              <div className="flex items-center gap-2 text-muted-foreground/70">
                <Clock className="w-4 h-4 text-primary/60" />
                <span className="text-sm font-medium">{formatTime(progress.totalScriptureTime)}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {todayCompleted && isViewingCurrentContent && (
        <div className="bg-card/40 backdrop-blur-sm border border-primary/20 rounded-2xl p-7 text-center animate-in fade-in duration-700 animate-completion-glow" data-testid="card-completed-today">
          <CheckCircle className="w-10 h-10 text-primary mx-auto mb-3" />
          <p className="text-xl font-display font-bold text-foreground" data-testid="text-completed-today">{t('home.completedToday')}</p>
          <p className="text-sm text-muted-foreground mt-2">{t('home.comeBackTomorrow')}</p>
        </div>
      )}

      {!isListeningMode && !todayCompleted && !hasStartedPlaying && (
        <WhyWeDoThis />
      )}

      {hasStartedPlaying && activeInlineChapter && !todayCompleted && (
        <div className="flex flex-col items-center gap-2 pt-1">
          <span className="text-xs font-medium text-muted-foreground/50 tracking-wide uppercase">
            {t('home.followAlong', 'Follow Along')}
          </span>
          <Switch
            id="follow-along-toggle"
            checked={followAlongEnabled}
            onCheckedChange={setFollowAlongEnabled}
            data-testid="switch-follow-along"
          />
        </div>
      )}

      {hasStartedPlaying && activeInlineChapter && !todayCompleted && followAlongEnabled && currentTextContent && (
        <div key={`scripture-${currentChapterIndex}`} className="animate-scripture-in">
          <FollowAlongText
            textContent={currentTextContent}
            title={`${translateBook(activeInlineChapter.bookName)} ${activeInlineChapter.chapter}`}
          />
        </div>
      )}

      <ListeningCompleteModal
        open={showListeningModal}
        onOpenChange={setShowListeningModal}
        isAuthenticated={isAuthenticated}
        showFullModal={showFullModal}
      />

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
                    const today = new Date().toISOString().split('T')[0];
                    sessionStorage.setItem(`signup_pill_dismissed_${today}`, 'true');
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
    </div>
  );
}
