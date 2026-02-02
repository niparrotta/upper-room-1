import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Book, Play, Pause, Search, Loader2, BookOpen, ExternalLink, ChevronUp, ChevronDown, Volume2, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Link, useSearch } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { BIBLE_CURRICULUM, BookCurriculum, ChapterGroup } from "@/lib/bibleCurriculum";
import type { ChapterVideo } from "@shared/schema";
import { Slider } from "@/components/ui/slider";

function useLibraryVideos() {
  return useQuery<ChapterVideo[]>({
    queryKey: ["/api/library/videos"],
  });
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/watch\?.*v=([^&\n?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function YouTubeEmbed({ videoId, title }: { videoId: string; title: string }) {
  const { t } = useTranslation();
  
  if (!videoId) {
    return (
      <div className="aspect-video w-full rounded-xl overflow-hidden shadow-lg bg-muted flex items-center justify-center">
        <p className="text-muted-foreground">Video not available</p>
      </div>
    );
  }
  
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1&enablejsapi=1`;
  
  return (
    <div className="space-y-2">
      <div className="aspect-video w-full rounded-xl overflow-hidden shadow-lg">
        <iframe
          width="100%"
          height="100%"
          src={embedUrl}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="border-0"
        />
      </div>
      <a
        href={`https://www.youtube.com/watch?v=${videoId}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 text-sm text-primary hover:underline py-2"
        data-testid="link-watch-on-youtube"
      >
        <ExternalLink className="w-4 h-4" />
        {t('home.watchOnYoutube', 'Watch on YouTube')}
      </a>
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

function AudioBiblePlayer({ 
  bookName, 
  chapter, 
  onChapterComplete,
  onPreviousChapter,
  hasNextChapter,
  hasPreviousChapter
}: { 
  bookName: string; 
  chapter: number;
  onChapterComplete?: () => void;
  onPreviousChapter?: () => void;
  hasNextChapter?: boolean;
  hasPreviousChapter?: boolean;
}) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  
  const { data: audioData, isLoading: isFetching, error } = useQuery<{ audioUrl: string }>({
    queryKey: [`/api/bible/audio/${encodeURIComponent(bookName)}/${chapter}`],
    staleTime: 1000 * 60 * 60,
    retry: false,
  });

  useEffect(() => {
    // Reset player when chapter changes
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [bookName, chapter]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const togglePlay = async () => {
    if (!audioRef.current || !audioData?.audioUrl) return;
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      setIsLoading(true);
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (err) {
        console.error('Playback failed:', err);
      }
      setIsLoading(false);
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
    if (onChapterComplete) {
      onChapterComplete();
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
      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center py-4 gap-3">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <div className="text-center">
              <p className="font-medium text-foreground">{t('bible.loadingAudio', 'Loading audio...')}</p>
              <p className="text-sm text-muted-foreground mt-1">{t('bible.loadingAudioDesc', 'This may take a few moments')}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !audioData?.audioUrl) {
    return (
      <Card className="bg-muted/30 border-border">
        <CardContent className="p-6 text-center">
          <Volume2 className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
          <p className="text-muted-foreground text-sm">{t('bible.audioNotAvailable', 'Audio narration not available for this chapter')}</p>
        </CardContent>
      </Card>
    );
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <Card className="bg-card border-border overflow-hidden">
      <CardContent className="p-6">
        <audio
          ref={audioRef}
          src={audioData.audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          preload="metadata"
        />
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {hasPreviousChapter && onPreviousChapter && (
              <Button 
                size="icon" 
                variant="ghost"
                onClick={onPreviousChapter}
                data-testid="button-prev-chapter-audio"
              >
                <SkipBack className="w-5 h-5" />
              </Button>
            )}
            
            <Button 
              size="lg" 
              variant="default"
              onClick={togglePlay}
              disabled={isLoading}
              className="rounded-full aspect-square px-3"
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

            {hasNextChapter && onChapterComplete && (
              <Button 
                size="icon" 
                variant="ghost"
                onClick={onChapterComplete}
                data-testid="button-next-chapter-audio"
              >
                <SkipForward className="w-5 h-5" />
              </Button>
            )}
          </div>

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
        
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Volume2 className="w-4 h-4" />
          <span>{t('bible.audioNarration', 'Audio Bible - KJV')}</span>
        </div>
      </CardContent>
    </Card>
  );
}

function ChapterGroupPlayer({ 
  book, 
  startChapter, 
  endChapter, 
  videos,
  allGroups,
  onBack,
  onSelectGroup
}: { 
  book: string; 
  startChapter: number; 
  endChapter: number; 
  videos: ChapterVideo[];
  allGroups: ChapterGroup[];
  onBack: () => void;
  onSelectGroup: (start: number, end: number) => void;
}) {
  const { t } = useTranslation();
  const translatedBook = t(`bibleBooks.${book}`, book);
  
  // Get all videos for this book (flexible matching)
  const bookVideos = videos.filter(v => v.bookName === book);
  
  // Find video for this chapter range - flexible matching
  // First try exact match, then find any video whose chapter falls in range
  let matchingVideo = bookVideos.find(v => v.chapterNumber === startChapter);
  
  // If no exact match, find a video whose chapter number falls within this range
  if (!matchingVideo) {
    matchingVideo = bookVideos.find(v => 
      v.chapterNumber >= startChapter && v.chapterNumber <= endChapter
    );
  }
  
  const videoId = matchingVideo?.videoUrl ? extractYouTubeId(matchingVideo.videoUrl) : null;

  // Find current group index for navigation
  // Try exact match first, then find closest group
  let currentGroupIndex = allGroups.findIndex(g => g.start === startChapter && g.end === endChapter);
  
  // If no exact match, find the group that contains the start chapter or is closest
  if (currentGroupIndex < 0) {
    currentGroupIndex = allGroups.findIndex(g => 
      startChapter >= g.start && startChapter <= g.end
    );
    // Still no match? Use the first group as fallback
    if (currentGroupIndex < 0 && allGroups.length > 0) {
      currentGroupIndex = 0;
    }
  }
  
  const hasPrevGroup = currentGroupIndex > 0;
  const hasNextGroup = currentGroupIndex >= 0 && currentGroupIndex < allGroups.length - 1;

  const goToNextGroup = () => {
    if (hasNextGroup) {
      const nextGroup = allGroups[currentGroupIndex + 1];
      onSelectGroup(nextGroup.start, nextGroup.end);
    }
  };

  const goToPrevGroup = () => {
    if (hasPrevGroup) {
      const prevGroup = allGroups[currentGroupIndex - 1];
      onSelectGroup(prevGroup.start, prevGroup.end);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-book"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('bible.backToChapterGroups')}
      </button>

      <header>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">
          {translatedBook}
        </h1>
        <p className="text-muted-foreground mt-2">{t('bible.chaptersRange', { start: startChapter, end: endChapter })}</p>
      </header>

      {/* Now Playing - Navigate between video segments */}
      <div className="flex items-center justify-between bg-primary/10 rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Play className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="font-medium text-foreground">{book} {startChapter}-{endChapter}</p>
            <p className="text-sm text-muted-foreground">
              {currentGroupIndex + 1} / {allGroups.length} {t('bible.segments', 'segments')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            size="icon" 
            variant="ghost" 
            onClick={goToPrevGroup}
            disabled={!hasPrevGroup}
            data-testid="button-prev-segment"
            title={hasPrevGroup ? `${book} ${allGroups[currentGroupIndex - 1].start}-${allGroups[currentGroupIndex - 1].end}` : ''}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <Button 
            size="icon" 
            variant="ghost" 
            onClick={goToNextGroup}
            disabled={!hasNextGroup}
            data-testid="button-next-segment"
            title={hasNextGroup ? `${book} ${allGroups[currentGroupIndex + 1].start}-${allGroups[currentGroupIndex + 1].end}` : ''}
          >
            <ArrowLeft className="w-5 h-5 rotate-180" />
          </Button>
        </div>
      </div>

      {videoId ? (
        <Card className="bg-card border-border overflow-hidden">
          <CardContent className="p-0">
            <YouTubeEmbed videoId={videoId} title={matchingVideo?.title || `${book} ${startChapter}-${endChapter}`} />
          </CardContent>
        </Card>
      ) : (
        <AudioBiblePlayer
          bookName={book}
          chapter={startChapter}
          onChapterComplete={hasNextGroup ? goToNextGroup : undefined}
          onPreviousChapter={hasPrevGroup ? goToPrevGroup : undefined}
          hasNextChapter={hasNextGroup}
          hasPreviousChapter={hasPrevGroup}
        />
      )}

      {/* Read Along - Inline collapsible text if available, otherwise link to Digital Bible */}
      {matchingVideo?.textContent ? (
        <ReadAlongText 
          textContent={matchingVideo.textContent} 
          title={`${translatedBook} ${startChapter}${startChapter !== endChapter ? `-${endChapter}` : ''}`} 
        />
      ) : (
        <div className="flex justify-center">
          <Link href={`/reading-library?book=${encodeURIComponent(book)}&chapter=${startChapter}`}>
            <Button 
              variant="outline" 
              className="gap-2"
              data-testid="button-read-along"
            >
              <BookOpen className="w-4 h-4" />
              {t('bible.readAlong', 'Read Along (Text)')}
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}

function BookView({ book, totalChapters, groups, onBack, onSelectGroup }: { 
  book: string; 
  totalChapters: number; 
  groups: ChapterGroup[];
  onBack: () => void;
  onSelectGroup: (start: number, end: number) => void;
}) {
  const { t } = useTranslation();
  
  const chapterGroups = groups.length > 0 ? groups : [{ start: 1, end: totalChapters }];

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
        <p className="text-muted-foreground mt-2">{totalChapters} {t('bible.chapters')} • {t('bible.selectChapterGroup')}</p>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {chapterGroups.map((group, index) => (
          <Button
            key={index}
            variant="outline"
            size="lg"
            onClick={() => onSelectGroup(group.start, group.end)}
            data-testid={`button-group-${group.start}-${group.end}`}
          >
            <div className="flex items-center gap-2">
              <Play className="w-4 h-4" />
              <span>{group.start}-{group.end}</span>
            </div>
          </Button>
        ))}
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
  const [selectedGroup, setSelectedGroup] = useState<{ start: number; end: number } | null>(null);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");
  const { data: libraryVideos = [] } = useLibraryVideos();

  // Get chapter groups for the selected book - prioritize video-based groups, then curriculum, then auto-generate
  const getBookGroups = (book: BookCurriculum): ChapterGroup[] => {
    // First check if we have videos for this book - create groups based on actual videos
    const bookVideos = libraryVideos.filter(v => v.bookName === book.name);
    
    if (bookVideos.length > 0) {
      // Create groups from actual uploaded videos (ensures all videos are navigable)
      const videoGroups: ChapterGroup[] = bookVideos
        .sort((a, b) => a.chapterNumber - b.chapterNumber)
        .map(v => {
          // Parse chapter range from title or default to 5-chapter segments
          const titleMatch = v.title?.match(/(\d+)[–-](\d+)/);
          if (titleMatch) {
            return { start: parseInt(titleMatch[1]), end: parseInt(titleMatch[2]) };
          }
          // Default: assume 5 chapters per video starting from chapterNumber
          return { start: v.chapterNumber, end: Math.min(v.chapterNumber + 4, book.totalChapters) };
        });
      
      // Merge with curriculum groups to ensure all chapters are covered
      if (book.groups.length > 0) {
        // Add any curriculum groups that don't have a video yet
        const videoStarts = new Set(videoGroups.map(g => g.start));
        const curriculumOnly = book.groups.filter(g => !videoStarts.has(g.start));
        return [...videoGroups, ...curriculumOnly].sort((a, b) => a.start - b.start);
      }
      
      return videoGroups;
    }
    
    // Use curriculum groups if no videos
    if (book.groups.length > 0) {
      return book.groups;
    }
    
    // Fallback: create default 5-chapter groups if no curriculum groups
    const groups: ChapterGroup[] = [];
    for (let i = 1; i <= book.totalChapters; i += 5) {
      groups.push({ start: i, end: Math.min(i + 4, book.totalChapters) });
    }
    return groups;
  };

  useEffect(() => {
    if (searchString && libraryVideos.length >= 0) {
      const params = new URLSearchParams(searchString);
      const bookName = params.get('book');
      // Support both 'chapter' (single chapter) and 'start'/'end' (range) params
      const chapterParam = params.get('chapter');
      const start = params.get('start');
      const end = params.get('end');
      
      if (bookName) {
        const allBooks = [...BIBLE_CURRICULUM["Old Testament"], ...BIBLE_CURRICULUM["New Testament"]];
        const book = allBooks.find(b => b.name === bookName);
        
        if (book) {
          setSelectedBook(book);
          
          // Determine which chapter to find a group for
          const targetChapter = chapterParam ? parseInt(chapterParam) : (start ? parseInt(start) : null);
          
          if (targetChapter) {
            // Find the group that contains this chapter
            const bookGroups = getBookGroups(book);
            const matchingGroup = bookGroups.find(g => 
              targetChapter >= g.start && targetChapter <= g.end
            ) || bookGroups[0];
            
            if (matchingGroup) {
              setSelectedGroup(matchingGroup);
            } else if (start && end) {
              // Fallback to explicit range if provided
              setSelectedGroup({ start: parseInt(start), end: Math.min(parseInt(end), book.totalChapters) });
            }
          }
        }
      }
    }
  }, [searchString, libraryVideos]);

  const filteredBooks = (testament: string) => {
    const books = BIBLE_CURRICULUM[testament as keyof typeof BIBLE_CURRICULUM];
    if (!searchQuery) return books;
    return books.filter(book => 
      book.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  if (selectedBook && selectedGroup) {
    const bookGroups = getBookGroups(selectedBook);
    return (
      <ChapterGroupPlayer 
        book={selectedBook.name} 
        startChapter={selectedGroup.start}
        endChapter={selectedGroup.end}
        videos={libraryVideos}
        allGroups={bookGroups}
        onBack={() => setSelectedGroup(null)}
        onSelectGroup={(start, end) => setSelectedGroup({ start, end })}
      />
    );
  }

  if (selectedBook) {
    const bookGroups = getBookGroups(selectedBook);
    return (
      <BookView 
        book={selectedBook.name} 
        totalChapters={selectedBook.totalChapters}
        groups={bookGroups}
        onBack={() => setSelectedBook(null)}
        onSelectGroup={(start, end) => setSelectedGroup({ start, end })}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">{t('bible.audioBible')}</h1>
          <p className="text-muted-foreground mt-1">{t('bible.listenToScripture')}</p>
        </div>
        <Link href="/" data-testid="link-back-home">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('nav.todaysReading')}
          </Button>
        </Link>
      </header>

      {/* Testament Toggle */}
      <div className="flex gap-2">
        <Button
          variant={activeTestament === "Old Testament" ? "default" : "outline"}
          onClick={() => setActiveTestament("Old Testament")}
          className="flex-1"
          data-testid="button-old-testament"
        >
          <Book className="w-4 h-4 mr-2" />
          {t('bible.oldTestament')}
        </Button>
        <Button
          variant={activeTestament === "New Testament" ? "default" : "outline"}
          onClick={() => setActiveTestament("New Testament")}
          className="flex-1"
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
          className="pl-10 h-12 text-base"
          data-testid="input-search-books"
        />
      </div>

      {/* Books Grid */}
      <section>
        <h2 className="text-lg font-display font-bold text-foreground mb-4 flex items-center gap-2">
          <Book className="w-5 h-5 text-primary" />
          {activeTestament === "Old Testament" ? t('bible.oldTestament') : t('bible.newTestament')} ({filteredBooks(activeTestament).length} {t('bible.books')})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filteredBooks(activeTestament).map((book) => (
            <button
              key={book.name}
              onClick={() => setSelectedBook(book)}
              className="text-left"
              data-testid={`button-book-${book.name.toLowerCase().replace(/\s/g, '-')}`}
            >
              <Card className="bg-card border-border hover-elevate h-full">
                <CardContent className="p-4">
                  <h3 className="font-medium text-foreground truncate">{t(`bibleBooks.${book.name}`, book.name)}</h3>
                  <p className="text-xs text-muted-foreground">{book.totalChapters} {t('bible.chapters')}</p>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
