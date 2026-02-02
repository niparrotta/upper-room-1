import { useState, useEffect, useRef, useCallback } from "react";
import { useDailyReading, useTodayReadingPlan } from "@/hooks/use-readings";
import { useProgress, useLogProgress } from "@/hooks/use-progress";
import { useOffline } from "@/hooks/use-offline";
import { useTranslation } from "react-i18next";
import { Book, Calendar, Loader2, Play, Library, ChevronRight, ChevronDown, ChevronUp, ArrowLeft, Clock, Sparkles, BookOpen, SkipForward, SkipBack, Pause, Download, CheckCircle, WifiOff, Users, BookMarked, Info, Volume2, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Link, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { ChapterVideo } from "@shared/schema";
import { getCurrentReadingDay, getTodaysReading, formatReadingReference, getTotalChaptersForDay, DayReading, READING_PLAN } from "@/lib/readingPlan";
import { getVersesForReading, getVerseText, EncouragingVerse } from "@/lib/encouragingVerses";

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
  onEnded,
  onTextLoaded
}: { 
  bookName: string; 
  chapter: number;
  title: string;
  onEnded?: () => void;
  onTextLoaded?: (text: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  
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

  // Notify parent when text is loaded
  useEffect(() => {
    if (chapterData?.textContent && onTextLoaded) {
      onTextLoaded(chapterData.textContent);
    }
  }, [chapterData?.textContent, onTextLoaded]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [bookName, chapter]);

  const formatTimeDisplay = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const togglePlay = async () => {
    if (!audioRef.current || !chapterData?.audioUrl) return;
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      setIsLoadingAudio(true);
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (err) {
        console.error('Playback failed:', err);
      }
      setIsLoadingAudio(false);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (onEnded) {
      onEnded();
    }
  };

  const handleSeek = (value: number[]) => {
    if (audioRef.current && duration > 0) {
      const newTime = (value[0] / 100) * duration;
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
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
    <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl p-6">
      <audio
        ref={audioRef}
        src={chapterData.audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        preload="metadata"
      />
      
      <div className="text-center mb-6">
        <Volume2 className="w-12 h-12 text-primary mx-auto mb-3" />
        <h3 className="font-display font-bold text-lg text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{t('bible.audioNarration', 'Audio Bible - KJV')}</p>
      </div>

      <div className="flex items-center justify-center mb-4">
        <Button 
          size="icon" 
          variant="default"
          onClick={togglePlay}
          disabled={isLoadingAudio}
          data-testid="button-home-play-audio"
        >
          {isLoadingAudio ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-5 h-5" />
          ) : (
            <Play className="w-5 h-5 ml-0.5" />
          )}
        </Button>
      </div>

      <div className="space-y-2">
        <Slider
          value={[progress]}
          onValueChange={handleSeek}
          max={100}
          step={0.1}
          className="cursor-pointer"
          data-testid="slider-home-audio-progress"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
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
  const logProgress = useLogProgress();
  const startTimeRef = useRef<number>(Date.now());
  const [currentTextContent, setCurrentTextContent] = useState<string>('');
  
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
  const currentChapter = chapters[currentChapterIndex];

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
          <span className="text-sm tracking-wide uppercase">{format(new Date(), "MMMM do, yyyy")}</span>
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
            onEnded={goToNext}
            onTextLoaded={setCurrentTextContent}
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
  const [showPlayer, setShowPlayer] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadedCount, setDownloadedCount] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [viewingDay, setViewingDay] = useState<number | null>(null);

  const isLoading = legacyLoading || planLoading;

  const currentDay = getCurrentReadingDay();
  const displayDay = viewingDay ?? currentDay;
  const staticReading = READING_PLAN.find(r => r.day === displayDay) || null;
  const translateBook = (book: string) => t(`bibleBooks.${book}`, { defaultValue: book });
  const staticReadingTitle = staticReading ? formatReadingReference(staticReading, translateBook) : '';
  const staticChapterCount = staticReading ? getTotalChaptersForDay(staticReading) : 0;
  
  const todaysVerses = staticReading ? getVersesForReading(staticReading.readings) : [];
  
  const canGoPrevious = displayDay > 1;
  const canGoNext = displayDay < READING_PLAN.length;
  const isViewingToday = displayDay === currentDay;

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
        <p className="text-muted-foreground animate-pulse">Retrieving today's word...</p>
      </div>
    );
  }

  if (!staticReading && !legacyReading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh] text-center p-6">
        <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
          <Book className="w-8 h-8 text-destructive/60" />
        </div>
        <h2 className="text-2xl font-display font-bold text-foreground mb-2">Reading Unavailable</h2>
        <p className="text-muted-foreground max-w-md">We couldn't load today's reading. Please check back later.</p>
      </div>
    );
  }

  if (showPlayer && staticReading) {
    return (
      <DailyReadingPlayer 
        reading={staticReading}
        dayNumber={displayDay}
        planTitle={staticReadingTitle}
        onBack={() => setShowPlayer(false)}
        onPreviousDay={() => setViewingDay(prev => Math.max(1, (prev ?? currentDay) - 1))}
        onNextDay={() => setViewingDay(prev => Math.min(READING_PLAN.length, (prev ?? currentDay) + 1))}
        canGoPreviousDay={canGoPrevious}
        canGoNextDay={canGoNext}
        isViewingToday={isViewingToday}
        onGoToToday={() => setViewingDay(null)}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center pt-4">
        <img 
          src={logoImage} 
          alt={t('common.appName')} 
          className="w-24 h-24 mx-auto rounded-2xl shadow-lg mb-4 object-cover"
        />
        <h2 className="text-lg font-display font-semibold text-foreground mb-1">
          Jack of All Master of One
        </h2>
        <p className="text-sm text-muted-foreground mb-6">
          discovering the word of God in the 21st century
        </p>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-2">
          {t('home.todaysReading')}
        </h1>
        <div className="flex items-center justify-center gap-2 text-primary">
          <Calendar className="w-4 h-4" />
          <span className="text-sm font-medium">{format(new Date(), "MMMM do, yyyy")}</span>
        </div>
      </div>

      {/* Today's Reading Preview */}
      <Card className="bg-card border-border">
        <CardContent className="p-6">
          {/* Day Navigation */}
          <div className="flex items-center justify-between gap-4 mb-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewingDay(displayDay - 1)}
              disabled={!canGoPrevious}
              data-testid="button-previous-day"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <div className="flex flex-col items-center gap-1">
              <Badge variant="secondary">{t('home.dayNumber', { day: dayNumber })}</Badge>
              <span className="text-xs text-muted-foreground">{planTitle}</span>
              {!isViewingToday && (
                <Button 
                  variant="ghost"
                  size="sm"
                  className="text-xs h-auto py-1 px-2"
                  onClick={() => setViewingDay(null)}
                  data-testid="button-go-to-today"
                >
                  {t('home.goToToday', 'Go to Today')}
                </Button>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewingDay(displayDay + 1)}
              disabled={!canGoNext}
              data-testid="button-next-day"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <h2 className="text-xl font-display font-bold text-foreground mb-2 text-center">
            {staticReadingTitle}
          </h2>
          <p className="text-muted-foreground text-sm text-center">
            {t('home.chaptersToday', { count: staticChapterCount })}
          </p>
        </CardContent>
      </Card>

      {/* Encouraging Verses from Today's Reading */}
      {todaysVerses.length > 0 && (
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-display font-bold text-foreground">
                {t('home.encouragement', { defaultValue: 'Words of Encouragement' })}
              </h3>
            </div>
            <div className="space-y-4">
              {todaysVerses.map((verse, index) => (
                <div key={index} className="border-l-2 border-primary/30 pl-4">
                  <p className="text-foreground text-sm leading-relaxed italic mb-1">
                    "{getVerseText(verse, currentLanguage)}"
                  </p>
                  <p className="text-muted-foreground text-xs font-medium">
                    — {verse.reference}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Options */}
      <div className="space-y-4">
        {/* Today's Reading with Everyone */}
        <button
          onClick={() => {
            if (staticReading) {
              setShowPlayer(true);
            } else {
              navigate("/library");
            }
          }}
          className="w-full"
          data-testid="button-todays-reading-everyone"
        >
          <Card className="bg-primary text-primary-foreground hover-elevate">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <Users className="w-7 h-7" />
              </div>
              <div className="flex-1 text-left">
                <h3 className="text-xl font-display font-bold mb-1">
                  {t('home.joinCommunityReading')}
                </h3>
                <p className="text-sm opacity-80">
                  {t('home.dayNumber', { day: dayNumber })} - {staticReadingTitle}
                </p>
              </div>
              <ChevronRight className="w-6 h-6 opacity-60" />
            </CardContent>
          </Card>
        </button>

        {/* Download for Offline */}
        {hasUploadedChapters && downloadableUrls.length > 0 && (
          <button
            onClick={handleDownloadChapters}
            className="w-full"
            disabled={isDownloading || allCached}
            data-testid="button-download-chapters"
          >
            <Card className={`border-border hover-elevate ${allCached ? 'bg-green-500/10 border-green-500/30' : 'bg-card'}`}>
              <CardContent className="p-6 flex items-center gap-4">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center flex-shrink-0 ${allCached ? 'bg-green-500/20' : 'bg-muted'}`}>
                  {isDownloading ? (
                    <Loader2 className="w-7 h-7 text-primary animate-spin" />
                  ) : allCached ? (
                    <CheckCircle className="w-7 h-7 text-green-500" />
                  ) : (
                    <Download className="w-7 h-7 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 text-left">
                  <h3 className="text-xl font-display font-bold text-foreground mb-1">
                    {allCached ? t('home.downloaded') : isDownloading ? t('home.downloading') : t('home.downloadForOffline')}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {isDownloading 
                      ? `${downloadedCount}/${downloadableUrls.length} chapters`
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

        {/* Info Button */}
        <Collapsible open={showInfo} onOpenChange={setShowInfo}>
          <CollapsibleTrigger asChild>
            <button className="w-full" data-testid="button-scripture-info">
              <Card className="bg-card border-border hover-elevate">
                <CardContent className="p-6 flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                    <Info className="w-7 h-7 text-muted-foreground" />
                  </div>
                  <div className="flex-1 text-left">
                    <h3 className="text-xl font-display font-bold text-foreground mb-1">
                      {t('info.whyTitle')}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {t('home.learnMore', { defaultValue: 'Learn about scripture reading' })}
                    </p>
                  </div>
                  {showInfo ? <ChevronUp className="w-6 h-6 text-muted-foreground" /> : <ChevronDown className="w-6 h-6 text-muted-foreground" />}
                </CardContent>
              </Card>
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Card className="bg-muted/30 border-border mt-2">
              <CardContent className="p-6 space-y-6">
                {/* Scripture Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-primary" />
                    <h3 className="font-display font-bold text-foreground">{t('info.whyTitle')}</h3>
                  </div>
                  
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {t('info.scriptureWhy')}
                  </p>
                  
                  {/* Quote Block 1 */}
                  <div className="border-l-2 border-primary/40 pl-4 py-2 bg-primary/5 rounded-r-md">
                    <p className="text-foreground text-sm italic">"{t('info.scriptureQuote1')}"</p>
                    <p className="text-muted-foreground text-xs mt-1">— {t('info.scriptureQuote1Ref')}</p>
                  </div>
                  
                  {/* Quote Block 2 */}
                  <div className="border-l-2 border-primary/40 pl-4 py-2 bg-primary/5 rounded-r-md">
                    <p className="text-foreground text-sm italic">"{t('info.scriptureQuote2')}"</p>
                    <p className="text-muted-foreground text-xs mt-1">— {t('info.scriptureQuote2Ref')}</p>
                  </div>
                  
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {t('info.scriptureWhy2')}
                  </p>
                </div>

                {/* Divider */}
                <div className="border-t border-border" />

                {/* How Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-5 h-5 text-primary" />
                    <h3 className="font-display font-bold text-foreground">{t('info.howTitle')}</h3>
                  </div>
                  
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {t('info.scriptureHow')}
                  </p>
                  
                  {/* Quote Block 3 */}
                  <div className="border-l-2 border-primary/40 pl-4 py-2 bg-primary/5 rounded-r-md">
                    <p className="text-foreground text-sm italic">"{t('info.scriptureQuote3')}"</p>
                    <p className="text-muted-foreground text-xs mt-1">— {t('info.scriptureQuote3Ref')}</p>
                  </div>
                  
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {t('info.scriptureHow2')}
                  </p>
                  
                  {/* Quote Block 4 */}
                  <div className="border-l-2 border-primary/40 pl-4 py-2 bg-primary/5 rounded-r-md">
                    <p className="text-foreground text-sm italic">"{t('info.scriptureQuote4')}"</p>
                    <p className="text-muted-foreground text-xs mt-1">— {t('info.scriptureQuote4Ref')}</p>
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-border" />

                {/* Meditation Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    <h3 className="font-display font-bold text-foreground">{t('info.meditationTitle')}</h3>
                  </div>
                  
                  {/* Point 1 */}
                  <div className="space-y-2">
                    <h4 className="font-medium text-foreground text-sm">{t('info.meditationPoint1Title')}</h4>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {t('info.meditationPoint1')}
                    </p>
                  </div>
                  
                  {/* Point 2 */}
                  <div className="space-y-2">
                    <h4 className="font-medium text-foreground text-sm">{t('info.meditationPoint2Title')}</h4>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {t('info.meditationPoint2')}
                    </p>
                  </div>
                  
                  {/* Point 3 */}
                  <div className="space-y-2">
                    <h4 className="font-medium text-foreground text-sm">{t('info.meditationPoint3Title')}</h4>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {t('info.meditationPoint3')}
                    </p>
                  </div>
                  
                  {/* Meditation Quote */}
                  <div className="border-l-2 border-primary/40 pl-4 py-2 bg-primary/5 rounded-r-md">
                    <p className="text-foreground text-sm italic">"{t('info.meditationQuote1')}"</p>
                    <p className="text-muted-foreground text-xs mt-1">— {t('info.meditationQuote1Ref')}</p>
                  </div>
                  
                  {/* Point 4 */}
                  <div className="space-y-2">
                    <h4 className="font-medium text-foreground text-sm">{t('info.meditationPoint4Title')}</h4>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {t('info.meditationPoint4')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}
