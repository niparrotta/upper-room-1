import { useState, useEffect, useRef, useMemo } from "react";
import { ArrowLeft, Book, Play, Pause, Search, Loader2, BookOpen, ChevronUp, ChevronDown, Volume2, ChevronLeft, ChevronRight, Undo2, Redo2, BookMarked, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Link, useSearch } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { BIBLE_CURRICULUM, BookCurriculum } from "@/lib/bibleCurriculum";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { useAuth } from "@/hooks/use-auth";
import { Slider } from "@/components/ui/slider";
import type { BookProgress as BookProgressType } from "@shared/schema";

function ReadAlongText({ textContent, title }: { textContent: string; title: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="w-full">
      <Card className="bg-card/70 backdrop-blur-sm border-primary/15 shadow-md">
        <CollapsibleTrigger asChild>
          <button className="w-full" data-testid="button-toggle-read-along">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <h3 className="font-display font-bold text-foreground">{t('home.readAlong', 'Read Along')}</h3>
                  <p className="text-sm text-muted-foreground">{t('home.readAlongDesc', 'Read scripture while listening')}</p>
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

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function SingleChapterPlayer({ 
  bookName, 
  chapter,
  totalChapters,
  onSelectChapter,
  onBack,
  completedChapters
}: { 
  bookName: string; 
  chapter: number;
  totalChapters: number;
  onSelectChapter: (chapter: number) => void;
  onBack: () => void;
  completedChapters: Set<number>;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const { isAuthenticated } = useAuth();
  const globalAudio = useGlobalAudio();
  const [currentTextContent, setCurrentTextContent] = useState<string>('');
  const [continuousPlay, setContinuousPlay] = useState(true);
  const pendingAutoPlay = useRef(false);
  const pendingResumeTime = useRef<number | undefined>(undefined);
  const chapterKey = `${bookName}-${chapter}`;
  const lastPlayedChapter = useRef<string>('');

  const { data: savedPlaybackState } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (savedPlaybackState?.bookName === bookName && savedPlaybackState?.chapter === chapter) {
      pendingResumeTime.current = savedPlaybackState.timeSeconds;
    } else {
      pendingResumeTime.current = undefined;
    }
  }, [savedPlaybackState, bookName, chapter]);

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
  const isLoading = isThisChapterPlaying && globalAudio.isLoading;

  useEffect(() => {
    if (chapterData?.textContent) {
      setCurrentTextContent(chapterData.textContent);
    }
  }, [chapterData?.textContent]);

  useEffect(() => {
    pendingAutoPlay.current = false;
    lastPlayedChapter.current = '';
  }, [bookName]);

  useEffect(() => {
    if (isThisChapterPlaying && globalAudio.hasEnded && continuousPlay && chapter < totalChapters) {
      globalAudio.clearEnded();
      pendingAutoPlay.current = true;
      lastPlayedChapter.current = '';
      onSelectChapter(chapter + 1);
    } else if (isThisChapterPlaying && globalAudio.hasEnded) {
      globalAudio.clearEnded();
    }
  }, [isThisChapterPlaying, globalAudio.hasEnded, continuousPlay, chapter, totalChapters, onSelectChapter]);

  useEffect(() => {
    if (pendingAutoPlay.current && chapterData?.audioUrl && !isFetching && !isThisChapterPlaying) {
      pendingAutoPlay.current = false;
      lastPlayedChapter.current = chapterKey;
      globalAudio.play({
        type: 'scripture',
        audioUrl: chapterData.audioUrl,
        title: `${t(`bibleBooks.${bookName}`, bookName)} ${chapter}`,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName: bookName,
        chapter: chapter,
        sourceRoute: window.location.pathname,
      });
    }
  }, [chapterData?.audioUrl, isFetching, chapterKey, isThisChapterPlaying, globalAudio, bookName, chapter, t]);

  const { data: nextChapterData } = useQuery<ChapterData>({
    queryKey: ['/api/bible/chapter', bookName, chapter + 1, language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapter/${encodeURIComponent(bookName)}/${chapter + 1}?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch next chapter');
      return res.json();
    },
    enabled: chapter < totalChapters && continuousPlay,
    staleTime: 1000 * 60 * 60,
  });

  useEffect(() => {
    if (isPlaying && continuousPlay && chapter < totalChapters && nextChapterData?.audioUrl) {
      globalAudio.setAutoAdvanceTrack({
        type: 'scripture',
        audioUrl: nextChapterData.audioUrl,
        title: `${t(`bibleBooks.${bookName}`, bookName)} ${chapter + 1}`,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName,
        chapter: chapter + 1,
        sourceRoute: window.location.pathname,
      });
    } else if (!isPlaying || !continuousPlay) {
      globalAudio.setAutoAdvanceTrack(null);
    }
  }, [isPlaying, continuousPlay, chapter, totalChapters, nextChapterData?.audioUrl, bookName, globalAudio, t]);

  const togglePlay = async () => {
    if (!chapterData?.audioUrl) return;
    
    if (isPlaying) {
      globalAudio.pause();
    } else if (isThisChapterPlaying) {
      globalAudio.resume();
    } else {
      lastPlayedChapter.current = chapterKey;
      globalAudio.play({
        type: 'scripture',
        audioUrl: chapterData.audioUrl,
        title: `${t(`bibleBooks.${bookName}`, bookName)} ${chapter}`,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName: bookName,
        chapter: chapter,
        sourceRoute: window.location.pathname,
      });
      if (pendingResumeTime.current && pendingResumeTime.current > 0) {
        const seekTo = pendingResumeTime.current;
        pendingResumeTime.current = undefined;
        setTimeout(() => globalAudio.seek(seekTo), 500);
      }
    }
  };

  const handleSeek = (value: number[]) => {
    if (isThisChapterPlaying && duration > 0) {
      const newTime = (value[0] / 100) * duration;
      globalAudio.seek(newTime);
    }
  };

  const translatedBook = t(`bibleBooks.${bookName}`, bookName);
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-book"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('bible.backToChapters', 'Back to Chapters')}
      </button>

      <header className="text-center">
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">{translatedBook}</h1>
        <p className="text-xl text-primary mt-2">{t('bible.chapter', 'Chapter')} {chapter}</p>
      </header>

      {/* Audio Player */}
      {isFetching ? (
        <Card className="bg-card/70 backdrop-blur-sm border-primary/15">
          <CardContent className="p-8 flex flex-col items-center justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
            <p className="font-medium text-foreground">{t('bible.loadingAudio', 'Loading audio...')}</p>
            <p className="text-sm text-muted-foreground">{t('bible.loadingAudioDesc', 'This may take a few moments')}</p>
          </CardContent>
        </Card>
      ) : error || !chapterData?.audioUrl ? (
        <Card className="bg-card/70 backdrop-blur-sm border-primary/15">
          <CardContent className="p-8 flex flex-col items-center justify-center">
            <BookOpen className="w-12 h-12 text-muted-foreground mb-4" />
            {chapterData?.audioComingSoon ? (
              <>
                <p className="text-foreground font-medium">{t('bible.audioComingSoon', 'Audio Coming Soon')}</p>
                <p className="text-sm text-muted-foreground mt-1">{t('bible.readTextBelow', 'Read the scripture text below')}</p>
              </>
            ) : (
              <p className="text-muted-foreground">{t('bible.audioNotAvailable', 'Audio not available')}</p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-card/80 backdrop-blur-sm border-primary/20 overflow-hidden shadow-xl">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Button 
                size="icon" 
                variant="ghost"
                onClick={() => globalAudio.seekRelative(-15)}
                disabled={isLoading}
                data-testid="button-rewind-15"
                title={t('bible.rewind15', 'Rewind 15 seconds')}
              >
                <Undo2 className="w-5 h-5" />
              </Button>
              
              <Button 
                size="icon" 
                variant="default"
                onClick={togglePlay}
                disabled={isLoading}
                data-testid="button-play-audio"
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5" />
                ) : (
                  <Play className="w-5 h-5 ml-0.5" />
                )}
              </Button>
              
              <Button 
                size="icon" 
                variant="ghost"
                onClick={() => globalAudio.seekRelative(15)}
                disabled={isLoading}
                data-testid="button-forward-15"
                title={t('bible.forward15', 'Forward 15 seconds')}
              >
                <Redo2 className="w-5 h-5" />
              </Button>

              <div className="flex-1 space-y-2">
                <Slider
                  value={[progress]}
                  onValueChange={handleSeek}
                  max={100}
                  step={0.1}
                  className="cursor-pointer"
                  data-testid="slider-audio-progress"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            </div>
            
            <div className="mt-4 flex items-center justify-between gap-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4" />
                <span>{t('bible.audioNarration', 'Audio Bible - KJV')}</span>
              </div>
              <Button
                variant={continuousPlay ? "default" : "outline"}
                size="sm"
                onClick={() => setContinuousPlay(!continuousPlay)}
                data-testid="button-toggle-continuous-play"
                title={t('bible.continuousPlay', 'Continuous Play')}
              >
                <ChevronRight className="w-3 h-3 mr-1" />
                {t('bible.autoPlay', 'Auto')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Chapter Navigation Buttons */}
      <div className="flex items-center justify-between gap-4">
        <Button
          variant="outline"
          onClick={() => onSelectChapter(chapter - 1)}
          disabled={chapter <= 1}
          className="flex-1 bg-card/70 backdrop-blur-sm"
          data-testid="button-previous-chapter"
        >
          <ChevronLeft className="w-4 h-4 mr-2" />
          {t('bible.previousChapter', 'Previous')}
        </Button>
        <div className="text-center text-sm text-muted-foreground">
          {chapter} / {totalChapters}
        </div>
        <Button
          variant="outline"
          onClick={() => onSelectChapter(chapter + 1)}
          disabled={chapter >= totalChapters}
          className="flex-1 bg-card/70 backdrop-blur-sm"
          data-testid="button-next-chapter"
        >
          {t('bible.nextChapter', 'Next')}
          <ChevronRight className="w-4 h-4 ml-2" />
        </Button>
      </div>

      {/* Read Along Text */}
      {currentTextContent && (
        <ReadAlongText 
          textContent={currentTextContent} 
          title={`${translatedBook} ${chapter}`} 
        />
      )}

      {/* Chapter Navigation */}
      <Card className="bg-card/70 backdrop-blur-sm border-primary/15 shadow-md">
        <CardContent className="p-4">
          <h3 className="font-display font-bold text-foreground mb-3">{t('bible.selectChapter', 'Select Chapter')}</h3>
          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
            {Array.from({ length: totalChapters }, (_, i) => i + 1).map((ch) => {
              const isComplete = completedChapters.has(ch);
              const isCurrent = ch === chapter;
              return (
                <Button
                  key={ch}
                  variant={isCurrent ? "default" : "outline"}
                  size="sm"
                  onClick={() => onSelectChapter(ch)}
                  className={isCurrent
                    ? ""
                    : isComplete
                      ? "bg-primary/15 border-primary/40 text-primary hover:bg-primary/25"
                      : "bg-card/50 backdrop-blur-sm border-primary/15 hover:border-primary/40"
                  }
                  data-testid={`button-chapter-${ch}`}
                >
                  {isComplete && !isCurrent ? (
                    <span className="flex items-center gap-0.5">
                      {ch}
                      <CheckCircle2 className="w-3 h-3 ml-0.5" />
                    </span>
                  ) : ch}
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function BookView({ book, totalChapters, onBack, onSelectChapter, completedChapters }: { 
  book: string; 
  totalChapters: number; 
  onBack: () => void;
  onSelectChapter: (chapter: number) => void;
  completedChapters: Set<number>;
}) {
  const { t } = useTranslation();
  const completedCount = completedChapters.size;
  const progressPercent = totalChapters > 0 ? Math.round((completedCount / totalChapters) * 100) : 0;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-library"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('bible.backToBooks')}
      </button>

      <header>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">{t(`bibleBooks.${book}`, book)}</h1>
        <p className="text-muted-foreground mt-2">{totalChapters} {t('bible.chapters')} • {t('bible.selectChapter', 'Select a chapter')}</p>
        {completedCount > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">{completedCount} / {totalChapters}</span>
              <span className="text-xs font-medium text-primary">{progressPercent}%</span>
            </div>
            <Progress value={progressPercent} className="h-1.5" />
          </div>
        )}
      </header>

      <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
        {Array.from({ length: totalChapters }, (_, i) => i + 1).map((chapter) => {
          const isComplete = completedChapters.has(chapter);
          return (
            <Button
              key={chapter}
              variant="outline"
              onClick={() => onSelectChapter(chapter)}
              className={isComplete
                ? "bg-primary/15 border-primary/40 text-primary hover:bg-primary/25"
                : "bg-card/50 backdrop-blur-sm border-primary/15 hover:border-primary/40"
              }
              data-testid={`button-chapter-${chapter}`}
            >
              {isComplete ? (
                <span className="flex items-center gap-0.5">
                  {chapter}
                  <CheckCircle2 className="w-3 h-3 ml-0.5" />
                </span>
              ) : chapter}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

type Testament = "Old Testament" | "New Testament";

export default function Library() {
  const { t } = useTranslation();
  const searchString = useSearch();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookCurriculum | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");
  const globalAudio = useGlobalAudio();
  const userNavigatedBack = useRef(false);
  const { isAuthenticated } = useAuth();

  const { data: bookProgressData } = useQuery<BookProgressType[]>({
    queryKey: ['/api/progress/books'],
    enabled: isAuthenticated,
  });

  const { data: savedPlaybackState } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });

  const bookProgressMap = useMemo(() => {
    const map = new Map<string, BookProgressType>();
    if (bookProgressData) {
      for (const bp of bookProgressData) {
        map.set(bp.bookName, bp);
      }
    }
    return map;
  }, [bookProgressData]);

  const getCompletedChaptersSet = (bookName: string): Set<number> => {
    const bp = bookProgressMap.get(bookName);
    return bp ? new Set(bp.completedChapters) : new Set();
  };

  const getLastChapterForBook = (book: BookCurriculum): number | null => {
    if (savedPlaybackState?.bookName === book.name) return savedPlaybackState.chapter;
    const bp = bookProgressMap.get(book.name);
    if (!bp || bp.completedChapters.length === 0) return null;
    const maxCompleted = Math.max(...bp.completedChapters);
    return Math.min(maxCompleted + 1, book.totalChapters);
  };

  const continueListeningBook = useMemo(() => {
    if (!savedPlaybackState?.bookName) return null;
    const allBooks = [...BIBLE_CURRICULUM["Old Testament"], ...BIBLE_CURRICULUM["New Testament"]];
    return allBooks.find(b => b.name === savedPlaybackState.bookName) ?? null;
  }, [savedPlaybackState]);

  const currentPlayingScripture = globalAudio.currentTrack?.type === 'scripture' 
    ? { bookName: globalAudio.currentTrack.bookName, chapter: globalAudio.currentTrack.chapter }
    : null;

  useEffect(() => {
    if (userNavigatedBack.current) return;
    if (currentPlayingScripture?.bookName && currentPlayingScripture?.chapter && !selectedBook && !selectedChapter) {
      const allBooks = [...BIBLE_CURRICULUM["Old Testament"], ...BIBLE_CURRICULUM["New Testament"]];
      const book = allBooks.find(b => b.name === currentPlayingScripture.bookName);
      if (book) {
        setSelectedBook(book);
        setSelectedChapter(currentPlayingScripture.chapter);
      }
    }
  }, [currentPlayingScripture?.bookName, currentPlayingScripture?.chapter, selectedBook, selectedChapter]);

  useEffect(() => {
    if (!currentPlayingScripture?.chapter || !selectedBook || !selectedChapter) return;
    if (selectedBook.name !== currentPlayingScripture.bookName) return;
    if (userNavigatedBack.current) return;
    if (currentPlayingScripture.chapter !== selectedChapter) {
      setSelectedChapter(currentPlayingScripture.chapter);
    }
  }, [currentPlayingScripture?.chapter]);

  useEffect(() => {
    if (searchString) {
      const params = new URLSearchParams(searchString);
      const bookName = params.get('book');
      const chapterParam = params.get('chapter');
      const startParam = params.get('start');
      
      if (bookName) {
        const allBooks = [...BIBLE_CURRICULUM["Old Testament"], ...BIBLE_CURRICULUM["New Testament"]];
        const book = allBooks.find(b => b.name === bookName);
        
        if (book) {
          setSelectedBook(book);
          const chapter = chapterParam ? parseInt(chapterParam) : (startParam ? parseInt(startParam) : null);
          if (chapter && chapter >= 1 && chapter <= book.totalChapters) {
            setSelectedChapter(chapter);
          }
        }
      }
    }
  }, [searchString]);

  const filteredBooks = (testament: string) => {
    const books = BIBLE_CURRICULUM[testament as keyof typeof BIBLE_CURRICULUM];
    if (!searchQuery) return books;
    return books.filter(book => 
      book.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  if (selectedBook && selectedChapter) {
    return (
      <SingleChapterPlayer 
        bookName={selectedBook.name}
        chapter={selectedChapter}
        totalChapters={selectedBook.totalChapters}
        onSelectChapter={(ch) => { userNavigatedBack.current = false; setSelectedChapter(ch); }}
        onBack={() => { userNavigatedBack.current = true; setSelectedChapter(null); }}
        completedChapters={getCompletedChaptersSet(selectedBook.name)}
      />
    );
  }

  if (selectedBook) {
    return (
      <BookView 
        book={selectedBook.name} 
        totalChapters={selectedBook.totalChapters}
        onBack={() => { userNavigatedBack.current = true; setSelectedBook(null); }}
        onSelectChapter={(ch) => { userNavigatedBack.current = false; setSelectedChapter(ch); }}
        completedChapters={getCompletedChaptersSet(selectedBook.name)}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <header>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">{t('bible.audioBible')}</h1>
            <p className="text-muted-foreground mt-1">{t('bible.listenToScripture')}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link href="/" data-testid="link-back-home">
              <Button variant="default" size="sm">
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                {t('nav.todaysReading')}
              </Button>
            </Link>
            <Link href="/reading-library" data-testid="link-digital-bible">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
                <BookMarked className="w-4 h-4 mr-1.5" />
                {t('nav.digitalBible', 'Digital Bible')}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Continue Listening Card */}
      {continueListeningBook && savedPlaybackState && (
        <button
          className="w-full text-left"
          onClick={() => {
            userNavigatedBack.current = false;
            setSelectedBook(continueListeningBook);
            setSelectedChapter(savedPlaybackState.chapter);
          }}
          data-testid="button-continue-listening"
        >
          <Card className="bg-primary/10 border-primary/40 hover:border-primary/70 transition-all shadow-md hover:shadow-lg">
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <Play className="w-5 h-5 text-primary ml-0.5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-primary uppercase tracking-wider mb-0.5">Continue Listening</p>
                    <p className="font-semibold text-foreground">
                      {t(`bibleBooks.${savedPlaybackState.bookName}`, savedPlaybackState.bookName)} {savedPlaybackState.chapter}
                    </p>
                    {savedPlaybackState.timeSeconds > 0 && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Resume at {Math.floor(savedPlaybackState.timeSeconds / 60)}:{String(savedPlaybackState.timeSeconds % 60).padStart(2, '0')}
                      </p>
                    )}
                  </div>
                </div>
                <Volume2 className="w-5 h-5 text-primary/60 flex-shrink-0" />
              </div>
            </CardContent>
          </Card>
        </button>
      )}

      {/* Testament Toggle */}
      <div className="flex gap-2">
        <Button
          variant={activeTestament === "Old Testament" ? "default" : "outline"}
          onClick={() => setActiveTestament("Old Testament")}
          className="flex-1 shadow-md"
          data-testid="button-old-testament"
        >
          <Book className="w-4 h-4 mr-2" />
          {t('bible.oldTestament')}
        </Button>
        <Button
          variant={activeTestament === "New Testament" ? "default" : "outline"}
          onClick={() => setActiveTestament("New Testament")}
          className="flex-1 shadow-md"
          data-testid="button-new-testament"
        >
          <Book className="w-4 h-4 mr-2" />
          {t('bible.newTestament')}
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          type="text"
          placeholder={t('bible.searchBooks')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 h-12 text-base bg-card/70 backdrop-blur-sm border-primary/15"
          data-testid="input-search-books"
        />
      </div>

      {/* Books Grid */}
      <section>
        <h2 className="text-lg font-display font-bold text-foreground mb-4 flex items-center gap-2 drop-shadow-sm">
          <Book className="w-5 h-5 text-primary" />
          {activeTestament === "Old Testament" ? t('bible.oldTestament') : t('bible.newTestament')} ({filteredBooks(activeTestament).length} {t('bible.books')})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filteredBooks(activeTestament).map((book) => {
            const bp = bookProgressMap.get(book.name);
            const completed = bp ? bp.completedChapters.length : 0;
            const pct = bp ? bp.percentComplete : 0;
            const isComplete = completed >= book.totalChapters && completed > 0;
            const inProgress = completed > 0 && !isComplete;
            const lastCh = getLastChapterForBook(book);
            return (
              <button
                key={book.name}
                onClick={() => {
                  userNavigatedBack.current = false;
                  setSelectedBook(book);
                  if (lastCh !== null) setSelectedChapter(lastCh);
                }}
                className="text-left"
                data-testid={`button-book-${book.name.toLowerCase().replace(/\s/g, '-')}`}
              >
                <Card className={`backdrop-blur-sm transition-all shadow-md hover:shadow-lg h-full ${
                  isComplete
                    ? "bg-primary/10 border-primary/50 shadow-primary/10"
                    : inProgress
                      ? "bg-card/70 border-primary/25 hover:border-primary/50"
                      : "bg-card/70 border-primary/15 hover:border-primary/40"
                }`}>
                  <CardContent className="p-4 flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-1">
                      <h3 className="font-medium text-foreground truncate leading-snug">{t(`bibleBooks.${book.name}`, book.name)}</h3>
                      {isComplete && <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {book.totalChapters} {t('bible.chapters')}
                    </p>
                    {inProgress && <Progress value={pct} className="h-1 mt-0.5" />}
                    <p className={`text-[11px] font-semibold mt-0.5 ${
                      isComplete ? 'text-primary' : inProgress ? 'text-primary/80' : 'text-muted-foreground/60'
                    }`}>
                      {isComplete
                        ? t('bible.completed', 'Completed')
                        : inProgress
                          ? `Continue \u00B7 Ch.\u00A0${lastCh}`
                          : 'Start'}
                    </p>
                  </CardContent>
                </Card>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
