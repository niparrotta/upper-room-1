import { useState, useEffect, useRef, useCallback } from "react";
import { useDailyReading, useTodayReadingPlan } from "@/hooks/use-readings";
import { useProgress, useLogProgress } from "@/hooks/use-progress";
import { useOffline } from "@/hooks/use-offline";
import { useTranslation } from "react-i18next";
import { Book, Calendar, Loader2, Play, Library, ChevronRight, ChevronDown, ChevronUp, ArrowLeft, Clock, Sparkles, BookOpen, SkipForward, SkipBack, Pause, Download, CheckCircle, WifiOff, Users, BookMarked } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Link, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { ChapterVideo } from "@shared/schema";

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

function YouTubeEmbed({ 
  videoId, 
  title, 
  onEnded,
  autoPlay = false 
}: { 
  videoId: string; 
  title: string;
  onEnded?: () => void;
  autoPlay?: boolean;
}) {
  return (
    <div className="aspect-video w-full rounded-xl overflow-hidden shadow-lg">
      <iframe
        width="100%"
        height="100%"
        src={`https://www.youtube.com/embed/${videoId}?autoplay=${autoPlay ? 1 : 0}&enablejsapi=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="border-0"
      />
    </div>
  );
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

interface AutoPlayChapterPlayerProps {
  chapters: ChapterVideo[];
  dayNumber: number;
  planTitle: string;
  onBack: () => void;
}

function AutoPlayChapterPlayer({ chapters, dayNumber, planTitle, onBack }: AutoPlayChapterPlayerProps) {
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const logProgress = useLogProgress();
  const startTimeRef = useRef<number>(Date.now());
  const { t } = useTranslation();
  
  const currentChapter = chapters[currentChapterIndex];
  const videoId = currentChapter?.videoUrl ? extractYouTubeId(currentChapter.videoUrl) : null;

  useEffect(() => {
    startTimeRef.current = Date.now();
    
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

  if (!currentChapter) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh] text-center p-6">
        <BookOpen className="w-16 h-16 text-muted-foreground mb-4" />
        <h2 className="text-2xl font-display font-bold text-foreground mb-2">{t('home.noChaptersAvailable')}</h2>
        <p className="text-muted-foreground">{t('home.noChaptersUploaded')}</p>
        <Button onClick={onBack} className="mt-4" data-testid="button-back-no-chapters">
          {t('home.goBack')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-home"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('home.backToOptions')}
      </button>

      <header>
        <div className="flex items-center gap-2 text-primary font-medium mb-2">
          <Calendar className="w-4 h-4" />
          <span className="text-sm tracking-wide uppercase">{format(new Date(), "MMMM do, yyyy")}</span>
          <Badge variant="secondary" className="ml-2">{t('home.day', { day: dayNumber })}</Badge>
        </div>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-2">
          {planTitle}
        </h1>
        <p className="text-lg text-muted-foreground">{t('home.todays5Chapters')}</p>
      </header>

      {/* Video Player */}
      <Card className="bg-card border-border overflow-hidden">
        <CardContent className="p-0">
          {videoId ? (
            <YouTubeEmbed 
              videoId={videoId} 
              title={currentChapter.title}
              autoPlay={isPlaying}
            />
          ) : (
            <div className="aspect-video w-full bg-muted flex items-center justify-center">
              <div className="text-center">
                <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-2" />
                <p className="text-muted-foreground">{t('home.videoNotAvailable', { title: currentChapter.title })}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Current Chapter Info */}
      <div className="text-center py-4">
        <p className="text-sm text-muted-foreground mb-1">{t('home.nowPlaying')}</p>
        <h2 className="text-2xl font-display font-bold text-primary">{currentChapter.title}</h2>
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
          <span>{t('home.progress')}</span>
          <span>{t('home.chaptersProgress', { current: currentChapterIndex + 1, total: chapters.length })}</span>
        </div>
      </div>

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
          size="icon"
          className="w-14 h-14"
          onClick={() => setIsPlaying(!isPlaying)}
          data-testid="button-play-pause"
        >
          {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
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

      {/* Read-Along Text */}
      {currentChapter.textContent && (
        <ReadAlongText textContent={currentChapter.textContent} title={currentChapter.title} />
      )}

      {/* Chapter List */}
      <div className="space-y-2">
        <h3 className="font-display font-bold text-foreground text-center">{t('home.allChapters')}</h3>
        <div className="flex flex-wrap justify-center gap-2">
          {chapters.map((chapter, i) => (
            <Button
              key={chapter.id}
              variant={i === currentChapterIndex ? "default" : "outline"}
              size="sm"
              onClick={() => setCurrentChapterIndex(i)}
              className="min-w-[100px]"
              data-testid={`button-chapter-${i}`}
            >
              {i < currentChapterIndex && <span className="mr-1">✓</span>}
              {chapter.title}
            </Button>
          ))}
        </div>
      </div>

      {/* Community Message */}
      <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 text-center mt-8">
        <h3 className="text-xl font-display font-bold text-primary mb-2">{t('home.communityJourney')}</h3>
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
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const [showPlayer, setShowPlayer] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadedCount, setDownloadedCount] = useState(0);

  const isLoading = legacyLoading || planLoading;

  const hasReadingPlan = todayPlan?.plan && todayPlan.chapters.length > 0;
  const dayNumber = todayPlan?.dayNumber || 0;
  const planTitle = todayPlan?.plan?.title || t('home.communityReading');
  const chapters = todayPlan?.chapters || [];

  const readingTitle = hasReadingPlan 
    ? chapters.map(c => c.title).join(", ")
    : legacyReading?.title || t('home.todaysReadingTitle');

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

  if (!hasReadingPlan && !legacyReading) {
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

  if (showPlayer && hasReadingPlan) {
    return (
      <AutoPlayChapterPlayer 
        chapters={chapters}
        dayNumber={dayNumber}
        planTitle={planTitle}
        onBack={() => setShowPlayer(false)}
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
          className="w-24 h-24 mx-auto rounded-2xl shadow-lg mb-6 object-cover"
        />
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
          {hasReadingPlan ? (
            <>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="secondary">{t('home.dayNumber', { day: dayNumber })}</Badge>
                <span className="text-sm text-muted-foreground">{planTitle}</span>
              </div>
              <h2 className="text-xl font-display font-bold text-foreground mb-2">
                {t('home.chaptersToday', { count: chapters.length })}
              </h2>
              <p className="text-muted-foreground text-sm">
                {chapters.map(c => c.title).join(" • ")}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-1">{t('home.todaysReading')}</p>
              <h2 className="text-xl font-display font-bold text-foreground mb-2">{legacyReading?.title}</h2>
              <p className="text-muted-foreground text-sm">{legacyReading?.chapters?.length || 5} chapters</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Main Options */}
      <div className="space-y-4">
        {/* Today's Reading with Everyone */}
        <button
          onClick={() => {
            if (hasReadingPlan) {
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
                  {t('home.todaysReadingEveryone')}
                </h3>
                <p className="text-sm opacity-80">
                  {hasReadingPlan 
                    ? `${t('home.dayNumber', { day: dayNumber })} • ${t('home.chaptersToday', { count: chapters.length })}` 
                    : t('home.todaysReadingEveryoneDesc')
                  }
                </p>
              </div>
              <ChevronRight className="w-6 h-6 opacity-60" />
            </CardContent>
          </Card>
        </button>

        {/* 5 Chapter Library */}
        <Link href="/library" data-testid="link-5-chapter-library">
          <Card className="bg-card border-border hover-elevate cursor-pointer">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Library className="w-7 h-7 text-primary" />
              </div>
              <div className="flex-1 text-left">
                <h3 className="text-xl font-display font-bold text-foreground mb-1">{t('home.chapterLibrary5')}</h3>
                <p className="text-sm text-muted-foreground">{t('home.chapterLibrary5Desc')}</p>
              </div>
              <ChevronRight className="w-6 h-6 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>

        {/* Digital Bible (1 Chapter Library) */}
        <Link href="/reading-library" data-testid="link-1-chapter-library">
          <Card className="bg-card border-border hover-elevate cursor-pointer">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <BookMarked className="w-7 h-7 text-primary" />
              </div>
              <div className="flex-1 text-left">
                <h3 className="text-xl font-display font-bold text-foreground mb-1">{t('home.digitalBible')}</h3>
                <p className="text-sm text-muted-foreground">{t('home.digitalBibleDesc')}</p>
              </div>
              <ChevronRight className="w-6 h-6 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>

        {/* Download for Offline */}
        {hasReadingPlan && downloadableUrls.length > 0 && (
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
      </div>

      {/* Time Dedicated to God - Progress Section */}
      <Card className="bg-card border-border">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-5 h-5 text-primary" />
            <h3 className="font-display font-bold text-foreground">{t('home.timeDedicatedToGod')}</h3>
          </div>
          
          {/* Scripture Progress - Chapters based */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{t('home.todaysChapters')}</span>
              <span className="text-foreground font-medium">{progress?.todayBooksCount || 0} / 5 {t('home.completed')}</span>
            </div>
            <Progress value={Math.min(((progress?.todayBooksCount || 0) / 5) * 100, 100)} className="h-3" />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
              <BookOpen className="w-6 h-6 text-primary mx-auto mb-1" />
              <p className="text-lg font-bold text-foreground">{progress?.todayBooksCount || 0}/5</p>
              <p className="text-xs text-muted-foreground">{t('home.chaptersToday2')}</p>
            </div>
            <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
              <Sparkles className="w-6 h-6 text-primary mx-auto mb-1" />
              <p className="text-lg font-bold text-foreground">{formatTime(progress?.todayMeditationTime || 0)}</p>
              <p className="text-xs text-muted-foreground">{t('home.amplificationTools')}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
