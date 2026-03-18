import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useDailyReading, useTodayReadingPlan } from "@/hooks/use-readings";
import { useProgress, useLogProgress } from "@/hooks/use-progress";
import { useOffline } from "@/hooks/use-offline";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { useTranslation } from "react-i18next";
import { Book, Calendar, Loader2, Play, Library, ChevronRight, ChevronDown, ChevronUp, ArrowLeft, Clock, Sparkles, BookOpen, SkipForward, SkipBack, Pause, Download, CheckCircle, WifiOff, Users, ChevronLeft, Globe, Share2, Flame, X, ListMusic, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { Link, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useLiveStats, userTz } from "@/hooks/use-live-stats";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import type { GlobalListenerStats } from "@shared/schema";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { ChapterVideo } from "@shared/schema";
import { getCurrentReadingDay, getTodaysReading, formatReadingReference, getTotalChaptersForDay, DayReading, READING_PLAN, READING_PLAN_START_DATE } from "@/lib/readingPlan";
import { formatChapterRange, ChapterRef, getNextChapters, findPersonalPlanDayNumber, getPersonalPlanTotalDays, getPersonalPlanDayChapters } from "@/lib/bibleOrder";
import { addDays } from "date-fns";
import { getVersesForReading, getVerseText, EncouragingVerse } from "@/lib/encouragingVerses";
import { getBookImage } from "@/lib/bookImages";
import { useAuth } from "@/hooks/use-auth";
import { ListeningCompleteModal } from "@/components/ListeningCompleteModal";
import PresenceExplanationBlock from "@/components/PresenceExplanationBlock";
import { saveListeningProgress, getListeningProgress, clearListeningProgress } from "@/lib/listeningProgress";
import { getLoginUrl } from "@/lib/auth-utils";

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}


function ReadAlongText({ textContent, title }: { textContent: string; title: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="w-full">
      <Card className="bg-card border-border">
        <CollapsibleTrigger asChild>
          <button className="w-full" data-testid="button-toggle-read-along">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <h3 className="font-display font-bold text-foreground">{t('home.readAlong')}</h3>
                  <p className="text-sm text-muted-foreground">{t('home.readAlongDesc')}</p>
                </div>
              </div>
              {isOpen ? (
                <ChevronUp className="w-5 h-5 text-muted-foreground" />
              ) : (
                <ChevronDown className="w-5 h-5 text-muted-foreground" />
              )}
            </CardContent>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-4 pb-4">
            <div className="bg-muted/50 rounded-xl p-4 max-h-[400px] overflow-y-auto">
              <h4 className="font-display font-bold text-primary mb-3">{title}</h4>
              <div className="prose prose-sm dark:prose-invert max-w-none">
                {textContent.split('\n').map((paragraph, i) => (
                  paragraph.trim() && (
                    <p key={i} className="text-foreground leading-relaxed mb-3">
                      {paragraph}
                    </p>
                  )
                ))}
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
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
        <button className="w-full flex items-center justify-center gap-2 text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors py-2" data-testid="button-why-we-do-this">
          <span>{t('home.whyWeDoThis', 'Why we do this')}</span>
          {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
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

  const handleSeek = (value: number[]) => {
    if (isThisChapterPlaying && duration > 0) {
      const newTime = (value[0] / 100) * duration;
      globalAudio.seek(newTime);
    }
  };

  if (isFetching) {
    return (
      <div className="aspect-video w-full bg-card flex items-center justify-center rounded-xl">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <div className="text-center">
            <p className="font-medium text-foreground">{t('bible.loadingAudio', 'Loading audio...')}</p>
            <p className="text-sm text-muted-foreground">{t('bible.loadingAudioDesc', 'This may take a few moments')}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !chapterData?.audioUrl) {
    return (
      <div className="aspect-video w-full bg-muted flex items-center justify-center rounded-xl">
        <div className="text-center">
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-2" />
          {chapterData?.audioComingSoon ? (
            <>
              <p className="text-foreground font-medium">{t('bible.audioComingSoon', 'Audio Coming Soon')}</p>
              <p className="text-sm text-muted-foreground mt-1">{t('bible.readTextBelow', 'Read the scripture text below')}</p>
            </>
          ) : (
            <p className="text-muted-foreground">{t('bible.audioNotAvailable', 'Audio not available')}</p>
          )}
        </div>
      </div>
    );
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex flex-col items-center w-full">
      <div
        className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary shadow-2xl shadow-primary/40 flex items-center justify-center cursor-pointer transition-transform duration-300 hover:scale-110 mb-4"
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
          value={[progress]}
          onValueChange={handleSeek}
          max={100}
          step={0.1}
          className="cursor-pointer"
          data-testid="slider-home-audio-progress"
        />
        <div className="flex justify-between text-[11px] text-white/70 mt-1 px-0.5 drop-shadow">
          <span>{formatTimeDisplay(currentTime)}</span>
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
  const startTimeRef = useRef<number>(Date.now());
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
    setCurrentTextContent('');
    
    return () => {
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
          <span className="text-sm tracking-wide">{format(addDays(READING_PLAN_START_DATE, displayDay - 1), "EEEE, MMMM d, yyyy")}</span>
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
        <ReadAlongText 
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
  const hasShownModalRef = useRef(false);
  const playerRef = useRef<HTMLDivElement>(null);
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

  const [personalPlayLoading, setPersonalPlayLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'personal' | 'community'>('community');
  const hasAutoSwitchedRef = useRef(false);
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

  const personalPlanDayNum = useMemo(() => {
    if (planType !== 'personal') return 1;
    return findPersonalPlanDayNumber(
      personalPlanStartBook, personalPlanStartChapter,
      personalPlanBaseBook, personalPlanBaseChapter,
      pace
    );
  }, [planType, pace, personalPlanStartBook, personalPlanStartChapter, personalPlanBaseBook, personalPlanBaseChapter]);

  const personalPlanTotalDays = useMemo(() => {
    if (planType !== 'personal') return 0;
    return getPersonalPlanTotalDays(personalPlanStartBook, personalPlanStartChapter, pace);
  }, [planType, pace, personalPlanStartBook, personalPlanStartChapter]);

  const personalChapters: ChapterRef[] = useMemo(() => {
    if (planType !== 'personal') return [];
    return getNextChapters(personalPlanBaseBook, personalPlanBaseChapter, pace);
  }, [planType, pace, personalPlanBaseBook, personalPlanBaseChapter]);

  const planScheduleDays = useMemo(() => {
    if (planType !== 'personal' || personalPlanTotalDays === 0) return [];
    const BEFORE = 5;
    const AFTER = 7;
    const start = Math.max(1, personalPlanDayNum - BEFORE);
    const end = Math.min(personalPlanTotalDays, personalPlanDayNum + AFTER);
    return Array.from({ length: end - start + 1 }, (_, i) => {
      const day = start + i;
      const chapters = getPersonalPlanDayChapters(personalPlanStartBook, personalPlanStartChapter, pace, day);
      return { day, chapters };
    });
  }, [planType, pace, personalPlanDayNum, personalPlanTotalDays, personalPlanStartBook, personalPlanStartChapter]);

  const personalInlineChapters: ChapterInfo[] = personalChapters.map(ch => ({
    bookName: ch.bookName,
    chapter: ch.chapter,
    title: `${ch.bookName} ${ch.chapter}`,
  }));
  const currentPersonalInlineChapter = personalInlineChapters[currentChapterIndex] || null;

  const handlePlayPersonalReading = useCallback(async () => {
    if (personalChapters.length === 0) return;
    setPersonalPlayLoading(true);
    try {
      const audioResults = await Promise.all(
        personalChapters.map(ch =>
          fetch(`/api/bible/audio/${encodeURIComponent(ch.bookName)}/${ch.chapter}`)
            .then(r => r.json())
            .then(d => ({ ...ch, audioUrl: (d.audioUrl as string | null) }))
            .catch(() => ({ ...ch, audioUrl: null }))
        )
      );
      const validTracks = audioResults
        .filter(r => r.audioUrl)
        .map(r => ({
          type: 'scripture' as const,
          audioUrl: r.audioUrl!,
          title: `${r.bookName} ${r.chapter}`,
          bookName: r.bookName,
          chapter: r.chapter,
          subtitle: 'Personal Daily Reading',
        }));
      if (validTracks.length === 0) {
        toast({ title: 'No audio available for these chapters', variant: 'destructive' });
        return;
      }
      globalAudio.clearChapterQueue();
      globalAudio.play(validTracks[0]);
      if (validTracks.length > 1) {
        globalAudio.setChapterQueue(validTracks.slice(1));
      }
    } catch {
      toast({ title: 'Could not load audio. Please try again.', variant: 'destructive' });
    } finally {
      setPersonalPlayLoading(false);
    }
  }, [personalChapters, globalAudio, toast]);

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
      setTodayCompleted(true);
      if (isAuthenticated) {
        apiRequest('POST', '/api/progress/journey/complete-day', {}).catch(() => {});
        const nextDayFirst = getNextChapters(personalPlanBaseBook, personalPlanBaseChapter, pace + 1)[pace];
        if (nextDayFirst) {
          apiRequest('PATCH', '/api/settings', {
            personalPlanCurrentBook: nextDayFirst.bookName,
            personalPlanCurrentChapter: nextDayFirst.chapter,
          }).then(() => queryClient.invalidateQueries({ queryKey: ['/api/settings'] })).catch(() => {});
        }
      }
      setTimeout(() => setShowListeningModal(true), 2000);
    }
  }, [currentChapterIndex, personalInlineChapters.length, isAuthenticated, pace, personalPlanBaseBook, personalPlanBaseChapter]);

  const showFullModal = (() => {
    if (!isAuthenticated) return true;
    if (!journeyData?.lastPostListenModalShownAt) return true;
    const lastShown = new Date(journeyData.lastPostListenModalShownAt);
    const daysSince = (Date.now() - lastShown.getTime()) / (1000 * 60 * 60 * 24);
    return daysSince >= 7;
  })();
  const logProgress = useLogProgress();
  const startTimeRef = useRef<number>(Date.now());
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
    if (isAuthenticated && userSettings && !hasAutoSwitchedRef.current) {
      hasAutoSwitchedRef.current = true;
      if (userSettings.planType === 'personal') {
        setViewMode('personal');
      }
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
  
  const todaysVerses = staticReading ? getVersesForReading(staticReading.readings) : [];
  const personalVerses = personalChapters.length > 0
    ? getVersesForReading(personalChapters.map(ch => ({ book: ch.bookName, startChapter: ch.chapter, endChapter: ch.chapter })))
    : [];
  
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
    setIsAutoPlaying(false);
    setHasStartedPlaying(false);
    setCurrentTextContent('');
  }, [displayDay]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    setCurrentTextContent('');
    return () => {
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
      setTodayCompleted(true);
      if (isAuthenticated) {
        apiRequest('POST', '/api/progress/journey/complete-day', {}).catch(() => {});
      }
      setTimeout(() => {
        setShowListeningModal(true);
      }, 2000);
    }
  }, [currentChapterIndex, inlineChapters, isAuthenticated, t, toast, translateBook]);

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

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {!isListeningMode && !todayCompleted && globalStats && globalStats.listenersToday > 0 && (
        <p className="text-xs text-muted-foreground/50 text-center pt-2" data-testid="text-social-stats">
          {globalStats.listenersToday.toLocaleString()} {t('home.listenersToday')}
        </p>
      )}

      {!modeLoading && viewMode === 'community' && planType === 'personal' && !isListeningMode && (
        <div className="flex items-center justify-between gap-3 bg-primary/8 border border-primary/20 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-primary flex-shrink-0" />
            <p className="text-sm text-muted-foreground truncate">Viewing community reading</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="flex-shrink-0 border-primary/30 text-primary hover:bg-primary/10 text-xs gap-1.5 h-8"
            onClick={() => {
              setViewMode('personal');
              setCurrentChapterIndex(0);
              setHasStartedPlaying(false);
              setIsAutoPlaying(false);
              setCurrentTextContent('');
            }}
            data-testid="button-return-to-personal-plan"
          >
            <User className="w-3.5 h-3.5" />
            My Plan
          </Button>
        </div>
      )}

      {!modeLoading && viewMode === 'community' && !isListeningMode && (
        <div className="pt-2">
          <div className="flex items-center justify-center gap-2 text-muted-foreground/70 mb-1">
            <Calendar className="w-3.5 h-3.5" />
            <span className="text-xs font-medium tracking-wide">{format(addDays(READING_PLAN_START_DATE, displayDay - 1), "EEEE, MMMM d, yyyy")}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground text-center mb-2" data-testid="text-home-title">
            {t('home.todaysReading')}
          </h1>
          <div className="flex items-center justify-between gap-4 px-2">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full hover:bg-primary/10"
              onClick={() => setViewingDay(displayDay - 1)}
              disabled={!canGoPrevious}
              data-testid="button-previous-day"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 text-xs">{t('home.dayNumber', { day: dayNumber })}</Badge>
              <span className="text-xs text-muted-foreground/55">{t('home.ofTheJourney', 'of the journey')}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full hover:bg-primary/10"
              onClick={() => setViewingDay(displayDay + 1)}
              disabled={!canGoNext}
              data-testid="button-next-day"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          {!isViewingToday && (
            <div className="flex justify-center mt-1">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-auto py-1 px-2 text-primary"
                onClick={() => setViewingDay(null)}
                data-testid="button-go-to-today"
              >
                {t('home.goToToday', 'Go to Today')}
              </Button>
            </div>
          )}
        </div>
      )}

      {!modeLoading && viewMode === 'personal' && !isListeningMode && !todayCompleted && (
        <div className="pt-2">
          <div className="flex items-center justify-center gap-2 text-muted-foreground/70 mb-1">
            <Calendar className="w-3.5 h-3.5" />
            <span className="text-xs font-medium tracking-wide">{format(addDays(READING_PLAN_START_DATE, displayDay - 1), "EEEE, MMMM d, yyyy")}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground text-center mb-1" data-testid="text-home-title">
            {personalChapters.length > 0 ? formatChapterRange(personalChapters) : 'Today\'s Reading'}
          </h1>
          <div className="flex items-center justify-center gap-2 mb-1">
            <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 text-xs">
              Day {personalPlanDayNum}{personalPlanTotalDays > 0 ? ` of ${personalPlanTotalDays}` : ''}
            </Badge>
            <span className="text-xs text-muted-foreground/55">Your {pace}-chapter plan</span>
          </div>
        </div>
      )}

      {modeLoading && (
        <div
          className="relative rounded-2xl overflow-hidden bg-card border border-border h-64 sm:h-72 flex items-center justify-center"
          data-testid="card-loading-player"
        >
          <Loader2 className="w-8 h-8 text-primary/40 animate-spin" />
        </div>
      )}

      {!modeLoading && viewMode === 'community' && (
        <div
          ref={playerRef}
          className="relative rounded-2xl overflow-hidden"
          data-testid="card-todays-reading"
        >
          {staticReading && (
            <>
              <div className="relative w-full h-64 sm:h-72">
                <img
                  src={getBookImage(staticReading.readings[0]?.book || '')}
                  alt={staticReading.readings[0]?.book || ''}
                  className="w-full h-full object-cover"
                  data-testid="img-book-hero"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/20" />
              </div>

              {!hasStartedPlaying ? (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer group"
                  onClick={handleHeroPlay}
                >
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-primary shadow-2xl shadow-primary/40 flex items-center justify-center mb-5 transition-transform duration-300 group-hover:scale-110" data-testid="button-play-hero">
                    <Play className="w-10 h-10 sm:w-12 sm:h-12 text-primary-foreground ml-1.5" />
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center px-6">
                    {staticReadingTitle}
                  </h2>
                  <p className="text-white/70 text-sm drop-shadow-md">
                    {t('home.chaptersToday', { count: staticChapterCount })}
                  </p>
                </div>
              ) : todayCompleted && !isAuthenticated ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
                  <CheckCircle className="w-12 h-12 text-primary mb-4 drop-shadow-lg" />
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center">
                    {t('home.todaysListeningComplete')}
                  </h2>
                </div>
              ) : currentInlineChapter && (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
                  <p className="text-white/80 text-sm font-medium mb-1 drop-shadow-lg tracking-wide uppercase">{t('home.nowPlaying', 'Now Playing')}</p>
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center">
                    {translateBook(currentInlineChapter.bookName)} {currentInlineChapter.chapter}
                  </h2>
                  <p className="text-white/70 text-sm mb-5 drop-shadow-lg font-medium">
                    {t('home.chapterOf', { current: currentChapterIndex + 1, total: inlineChapters.length })}
                  </p>

                  <div className="flex items-center gap-3 w-full max-w-sm">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full text-white hover:bg-white/20 w-10 h-10 flex-shrink-0"
                      disabled={currentChapterIndex === 0}
                      onClick={goToPrevChapter}
                      data-testid="button-prev-chapter"
                    >
                      <SkipBack className="w-5 h-5" />
                    </Button>

                    <HomeAudioBiblePlayer
                      bookName={currentInlineChapter.bookName}
                      chapter={currentInlineChapter.chapter}
                      title={currentInlineChapter.title}
                      fullReference={readingRef}
                      onEnded={goToNextChapter}
                      onTextLoaded={setCurrentTextContent}
                      autoPlay={isAutoPlaying}
                      onPlayStarted={() => setIsAutoPlaying(true)}
                    />

                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full text-white hover:bg-white/20 w-10 h-10 flex-shrink-0"
                      disabled={currentChapterIndex === inlineChapters.length - 1}
                      onClick={goToNextChapter}
                      data-testid="button-next-chapter"
                    >
                      <SkipForward className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {!modeLoading && viewMode === 'personal' && (
        <div
          ref={playerRef}
          className="relative rounded-2xl overflow-hidden"
          data-testid="card-personal-reading"
        >
          {savedPlaybackStateLoading && personalChapters.length === 0 ? (
            <div className="relative rounded-2xl overflow-hidden bg-card/20 border border-border h-64 sm:h-72 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-primary/40 animate-spin" />
            </div>
          ) : personalChapters.length > 0 ? (
            <>
              <div className="relative w-full h-64 sm:h-72">
                <img
                  src={getBookImage(personalChapters[currentChapterIndex]?.bookName || personalChapters[0]?.bookName || '')}
                  alt={personalChapters[currentChapterIndex]?.bookName || ''}
                  className="w-full h-full object-cover"
                  data-testid="img-book-hero-personal"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/20" />
              </div>

              {personalPlayLoading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
                  <Loader2 className="w-12 h-12 text-white/80 animate-spin mb-3" data-testid="spinner-personal-loading" />
                  <p className="text-white/80 text-sm font-medium drop-shadow-lg">
                    Loading {pace} chapters...
                  </p>
                </div>
              ) : !hasStartedPlaying ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6 gap-0">
                  <div
                    className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-primary shadow-2xl shadow-primary/40 flex items-center justify-center mb-5 transition-transform duration-300 hover:scale-110 cursor-pointer"
                    onClick={handleHeroPlayPersonal}
                    data-testid="button-play-hero-personal"
                  >
                    <Play className="w-10 h-10 sm:w-12 sm:h-12 text-primary-foreground ml-1.5" />
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center">
                    {formatChapterRange(personalChapters)}
                  </h2>
                  <p className="text-white/70 text-sm drop-shadow-md mb-4">
                    {pace} {pace === 1 ? 'chapter' : 'chapters'} today
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={e => { e.stopPropagation(); handlePlayPersonalReading(); }}
                    className="border-white/30 text-white/80 hover:bg-white/10 hover:text-white bg-black/20 backdrop-blur-sm text-xs gap-1.5"
                    data-testid="button-play-all-background"
                  >
                    <ListMusic className="w-3.5 h-3.5" />
                    Play all in background player
                  </Button>
                </div>
              ) : currentPersonalInlineChapter && (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
                  <p className="text-white/80 text-sm font-medium mb-1 drop-shadow-lg tracking-wide uppercase">{t('home.nowPlaying', 'Now Playing')}</p>
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mb-1 drop-shadow-lg text-center">
                    {translateBook(currentPersonalInlineChapter.bookName)} {currentPersonalInlineChapter.chapter}
                  </h2>
                  <p className="text-white/70 text-sm mb-5 drop-shadow-lg font-medium">
                    {t('home.chapterOf', { current: currentChapterIndex + 1, total: personalInlineChapters.length })}
                  </p>

                  <div className="flex items-center gap-3 w-full max-w-sm">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full text-white hover:bg-white/20 w-10 h-10 flex-shrink-0"
                      disabled={currentChapterIndex === 0}
                      onClick={goToPrevChapter}
                      data-testid="button-prev-chapter-personal"
                    >
                      <SkipBack className="w-5 h-5" />
                    </Button>

                    <HomeAudioBiblePlayer
                      bookName={currentPersonalInlineChapter.bookName}
                      chapter={currentPersonalInlineChapter.chapter}
                      title={currentPersonalInlineChapter.title}
                      fullReference={formatChapterRange(personalChapters)}
                      onEnded={goToNextPersonalChapter}
                      onTextLoaded={setCurrentTextContent}
                      autoPlay={isAutoPlaying}
                      onPlayStarted={() => setIsAutoPlaying(true)}
                    />

                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full text-white hover:bg-white/20 w-10 h-10 flex-shrink-0"
                      disabled={currentChapterIndex === personalInlineChapters.length - 1}
                      onClick={goToNextPersonalChapter}
                      data-testid="button-next-chapter-personal"
                    >
                      <SkipForward className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-card border border-border rounded-2xl p-8 text-center">
              <BookOpen className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Start listening to track your place, then your personal chapters will appear here.</p>
            </div>
          )}
        </div>
      )}

      {isAuthenticated && progress && !isListeningMode && !todayCompleted && (
        <div className="flex items-center justify-center gap-6 py-1" data-testid="row-progress-stats">
          <div className="flex items-center gap-1.5 text-muted-foreground/70">
            <Flame className="w-3.5 h-3.5 text-primary/60" />
            <span className="text-xs font-medium">{progress.streak} day{progress.streak !== 1 ? 's' : ''}</span>
          </div>
          {progress.totalScriptureTime > 0 && (
            <div className="flex items-center gap-1.5 text-muted-foreground/70">
              <Clock className="w-3.5 h-3.5 text-primary/60" />
              <span className="text-xs font-medium">{formatTime(progress.totalScriptureTime)}</span>
            </div>
          )}
        </div>
      )}

      {todayCompleted && (
        <div className="bg-card/40 backdrop-blur-sm border border-primary/10 rounded-2xl p-5 text-center" data-testid="card-completed-today">
          <CheckCircle className="w-8 h-8 text-primary mx-auto mb-2" />
          <p className="text-foreground font-display font-bold" data-testid="text-completed-today">{t('home.completedToday')}</p>
          <p className="text-sm text-muted-foreground mt-1">{t('home.comeBackTomorrow')}</p>
        </div>
      )}

      {isListeningMode && (
        <p className="text-center text-xs text-muted-foreground/50" data-testid="text-part-of-listening">
          {isAuthenticated && activeInlineChapter
            ? (() => {
                const total = viewMode === 'personal' ? personalInlineChapters.length : inlineChapters.length;
                return `${translateBook(activeInlineChapter.bookName)} · ${t('home.chapterOf', { current: currentChapterIndex + 1, total })} · ${Math.round(((currentChapterIndex + 1) / total) * 100)}%`;
              })()
            : t('home.partOfListening')
          }
        </p>
      )}

      {hasStartedPlaying && !isListeningMode && !todayCompleted && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-primary gap-1.5"
            onClick={() => {
              const title = staticReadingTitle || 'Today\'s Listening';
              const text = `${title}\n#FatherFirst #TheUpperRoom #UpperRoomCommunity`;
              if (navigator.share) {
                navigator.share({ title: 'The Upper Room', text }).catch(() => {});
              } else {
                navigator.clipboard.writeText(text);
                toast({ title: t('home.shareReading'), description: 'Copied to clipboard' });
              }
            }}
            data-testid="button-share-reading"
          >
            <Share2 className="w-3.5 h-3.5" />
            {t('home.shareReading')}
          </Button>
        </div>
      )}


      {!isListeningMode && !todayCompleted && !hasStartedPlaying && (
        <WhyWeDoThis />
      )}

      {hasStartedPlaying && activeInlineChapter && !todayCompleted && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-center gap-2">
            {(viewMode === 'personal' ? personalInlineChapters : inlineChapters).map((ch, i) => (
              <Button
                key={`${ch.bookName}-${ch.chapter}`}
                variant={i === currentChapterIndex ? "default" : "outline"}
                size="sm"
                onClick={() => { setCurrentChapterIndex(i); setIsAutoPlaying(true); }}
                className="text-xs"
                data-testid={`button-chapter-${i}`}
              >
                {translateBook(ch.bookName)} {ch.chapter}
              </Button>
            ))}
          </div>

          {currentTextContent && (
            <ReadAlongText
              textContent={currentTextContent}
              title={`${translateBook(activeInlineChapter.bookName)} ${activeInlineChapter.chapter}`}
            />
          )}
        </div>
      )}

      {viewMode === 'personal' && !isListeningMode && planScheduleDays.length > 0 && (
        <div className="space-y-2" data-testid="card-plan-schedule">
          <div className="flex items-center gap-2 px-1">
            <Calendar className="w-4 h-4 text-primary/70" />
            <p className="text-sm font-medium text-foreground">Your {pace}-Chapter Plan</p>
            <span className="text-xs text-muted-foreground ml-auto">{personalPlanTotalDays} days total</span>
          </div>
          <div className="overflow-x-auto -mx-1 px-1 pb-1">
            <div className="flex gap-2" style={{ width: 'max-content' }}>
              {planScheduleDays.map(({ day, chapters }) => {
                const isToday = day === personalPlanDayNum;
                const isPast = day < personalPlanDayNum;
                const first = chapters[0];
                const last = chapters[chapters.length - 1];
                const rangeLabel = first && last
                  ? first.bookName === last.bookName
                    ? `${translateBook(first.bookName)} ${first.chapter}${chapters.length > 1 ? ` - ${last.chapter}` : ''}`
                    : `${translateBook(first.bookName)} ${first.chapter} - ${translateBook(last.bookName)} ${last.chapter}`
                  : '';
                return (
                  <div
                    key={day}
                    className={`flex-shrink-0 w-44 rounded-xl border p-3 space-y-1 ${
                      isToday
                        ? 'bg-primary/10 border-primary/40 ring-1 ring-primary/30'
                        : isPast
                        ? 'bg-muted/30 border-border/40 opacity-60'
                        : 'bg-card/60 border-border/50'
                    }`}
                    data-testid={`card-plan-day-${day}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-semibold ${isToday ? 'text-primary' : isPast ? 'text-muted-foreground' : 'text-foreground/80'}`}>
                        Day {day}
                      </span>
                      {isToday && (
                        <span className="text-xs bg-primary text-primary-foreground rounded-full px-2 py-0.5 font-medium">Today</span>
                      )}
                      {isPast && (
                        <CheckCircle className="w-3.5 h-3.5 text-muted-foreground/50" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-snug">{rangeLabel}</p>
                    <p className="text-xs text-muted-foreground/60">{chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'personal' && !isListeningMode && !todayCompleted && staticReading && (
        <div className="bg-card/40 border border-border/60 rounded-2xl p-4 space-y-3" data-testid="card-community-reading">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <p className="text-sm font-medium text-muted-foreground">Community Reading</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground/70 mb-0.5">{t('home.dayNumber', { day: dayNumber })}</p>
            <p className="text-sm font-medium text-foreground">{staticReadingTitle}</p>
          </div>
          <Button
            variant="outline"
            className="w-full gap-2 border-primary/20 text-primary hover:bg-primary/5"
            onClick={() => {
              setViewMode('community');
              setCurrentChapterIndex(0);
              setHasStartedPlaying(false);
              setIsAutoPlaying(false);
              setCurrentTextContent('');
            }}
            data-testid="button-follow-community"
          >
            <Users className="w-4 h-4" />
            Follow along with the community (5 chapters)
          </Button>
        </div>
      )}

      {!modeLoading && (() => {
        const versesToShow = viewMode === 'personal' && personalVerses.length > 0 ? personalVerses : todaysVerses;
        return versesToShow.length > 0 && !isListeningMode ? (
          <div className="bg-card/40 backdrop-blur-sm border border-primary/10 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-display font-bold text-foreground">
                {t('home.encouragement', { defaultValue: 'Words of Encouragement' })}
              </h3>
            </div>
            <div className="space-y-3">
              {versesToShow.map((verse, index) => (
                <div key={index} className="border-l-2 border-primary/30 pl-3">
                  <p className="text-foreground text-sm leading-relaxed italic mb-0.5">
                    "{getVerseText(verse, currentLanguage)}"
                  </p>
                  <p className="text-primary/60 text-xs font-semibold">
                    {verse.reference}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null;
      })()}

      {hasUploadedChapters && downloadableUrls.length > 0 && (
        <button
          onClick={handleDownloadChapters}
          className="w-full"
          disabled={isDownloading || allCached}
          data-testid="button-download-chapters"
        >
          <Card className={`border-border hover-elevate ${allCached ? 'bg-green-500/10 border-green-500/30' : 'bg-card'}`}>
            <CardContent className="p-4 flex items-center gap-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${allCached ? 'bg-green-500/20' : 'bg-muted'}`}>
                {isDownloading ? (
                  <Loader2 className="w-6 h-6 text-primary animate-spin" />
                ) : allCached ? (
                  <CheckCircle className="w-6 h-6 text-green-500" />
                ) : (
                  <Download className="w-6 h-6 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 text-left">
                <h3 className="text-base font-display font-bold text-foreground mb-0.5">
                  {allCached ? t('home.downloaded') : isDownloading ? t('home.downloading') : t('home.downloadForOffline')}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {isDownloading
                    ? `${downloadedCount}/${downloadableUrls.length} ${t('home2.chapters')}`
                    : allCached
                      ? t('home.readyOffline')
                      : t('home.chaptersSaved', { cached: cachedCount, total: downloadableUrls.length })
                  }
                </p>
              </div>
              {!isOnline && (
                <WifiOff className="w-5 h-5 text-yellow-500" />
              )}
            </CardContent>
          </Card>
        </button>
      )}

      <ListeningCompleteModal
        open={showListeningModal}
        onOpenChange={setShowListeningModal}
        isAuthenticated={isAuthenticated}
        showFullModal={showFullModal}
      />

      {showSignupPill && !isAuthenticated && (
        <div className="fixed bottom-20 right-4 z-40 flex items-center gap-1 animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="pill-early-signup">
          <a href={getLoginUrl()}>
            <button className="px-4 py-2 rounded-full bg-primary/90 text-primary-foreground text-xs font-medium shadow-lg hover:bg-primary transition-colors" data-testid="button-early-signup">
              {t('earlySignup.createAccount')}
            </button>
          </a>
          <button
            onClick={() => {
              setSignupPillDismissed(true);
              setShowSignupPill(false);
              try {
                const today = new Date().toISOString().split('T')[0];
                sessionStorage.setItem(`signup_pill_dismissed_${today}`, 'true');
              } catch {}
            }}
            className="p-1 rounded-full bg-card/80 text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-dismiss-signup-pill"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
