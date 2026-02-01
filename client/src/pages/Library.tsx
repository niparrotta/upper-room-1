import { useState, useEffect } from "react";
import { ArrowLeft, Book, Play, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Link, useSearch } from "wouter";
import { useTranslation } from "react-i18next";

const BIBLE_BOOKS = {
  "Old Testament": [
    { name: "Genesis", chapters: 50 },
    { name: "Exodus", chapters: 40 },
    { name: "Leviticus", chapters: 27 },
    { name: "Numbers", chapters: 36 },
    { name: "Deuteronomy", chapters: 34 },
    { name: "Joshua", chapters: 24 },
    { name: "Judges", chapters: 21 },
    { name: "Ruth", chapters: 4 },
    { name: "1 Samuel", chapters: 31 },
    { name: "2 Samuel", chapters: 24 },
    { name: "1 Kings", chapters: 22 },
    { name: "2 Kings", chapters: 25 },
    { name: "1 Chronicles", chapters: 29 },
    { name: "2 Chronicles", chapters: 36 },
    { name: "Ezra", chapters: 10 },
    { name: "Nehemiah", chapters: 13 },
    { name: "Esther", chapters: 10 },
    { name: "Job", chapters: 42 },
    { name: "Psalms", chapters: 150 },
    { name: "Proverbs", chapters: 31 },
    { name: "Ecclesiastes", chapters: 12 },
    { name: "Song of Solomon", chapters: 8 },
    { name: "Isaiah", chapters: 66 },
    { name: "Jeremiah", chapters: 52 },
    { name: "Lamentations", chapters: 5 },
    { name: "Ezekiel", chapters: 48 },
    { name: "Daniel", chapters: 12 },
    { name: "Hosea", chapters: 14 },
    { name: "Joel", chapters: 3 },
    { name: "Amos", chapters: 9 },
    { name: "Obadiah", chapters: 1 },
    { name: "Jonah", chapters: 4 },
    { name: "Micah", chapters: 7 },
    { name: "Nahum", chapters: 3 },
    { name: "Habakkuk", chapters: 3 },
    { name: "Zephaniah", chapters: 3 },
    { name: "Haggai", chapters: 2 },
    { name: "Zechariah", chapters: 14 },
    { name: "Malachi", chapters: 4 },
  ],
  "New Testament": [
    { name: "Matthew", chapters: 28 },
    { name: "Mark", chapters: 16 },
    { name: "Luke", chapters: 24 },
    { name: "John", chapters: 21 },
    { name: "Acts", chapters: 28 },
    { name: "Romans", chapters: 16 },
    { name: "1 Corinthians", chapters: 16 },
    { name: "2 Corinthians", chapters: 13 },
    { name: "Galatians", chapters: 6 },
    { name: "Ephesians", chapters: 6 },
    { name: "Philippians", chapters: 4 },
    { name: "Colossians", chapters: 4 },
    { name: "1 Thessalonians", chapters: 5 },
    { name: "2 Thessalonians", chapters: 3 },
    { name: "1 Timothy", chapters: 6 },
    { name: "2 Timothy", chapters: 4 },
    { name: "Titus", chapters: 3 },
    { name: "Philemon", chapters: 1 },
    { name: "Hebrews", chapters: 13 },
    { name: "James", chapters: 5 },
    { name: "1 Peter", chapters: 5 },
    { name: "2 Peter", chapters: 3 },
    { name: "1 John", chapters: 5 },
    { name: "2 John", chapters: 1 },
    { name: "3 John", chapters: 1 },
    { name: "Jude", chapters: 1 },
    { name: "Revelation", chapters: 22 },
  ],
};

function YouTubeEmbed({ videoId, title }: { videoId: string; title: string }) {
  return (
    <div className="aspect-video w-full rounded-xl overflow-hidden shadow-lg">
      <iframe
        width="100%"
        height="100%"
        src={`https://www.youtube.com/embed/${videoId}`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="border-0"
      />
    </div>
  );
}

function ChapterGroupPlayer({ 
  book, 
  startChapter, 
  endChapter, 
  onBack 
}: { 
  book: string; 
  startChapter: number; 
  endChapter: number; 
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [currentChapter, setCurrentChapter] = useState(startChapter);
  const chapters = Array.from({ length: endChapter - startChapter + 1 }, (_, i) => startChapter + i);
  const sampleVideoId = "dQw4w9WgXcQ";
  const translatedBook = t(`bibleBooks.${book}`, book);

  const goToNext = () => {
    if (currentChapter < endChapter) {
      setCurrentChapter(c => c + 1);
    }
  };

  const goToPrev = () => {
    if (currentChapter > startChapter) {
      setCurrentChapter(c => c - 1);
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

      {/* Now Playing */}
      <div className="flex items-center justify-between bg-primary/10 rounded-xl p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Play className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="font-medium text-foreground">{book} {currentChapter}</p>
            <p className="text-sm text-muted-foreground">
              {currentChapter - startChapter + 1} / {chapters.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            size="icon" 
            variant="ghost" 
            onClick={goToPrev}
            disabled={currentChapter === startChapter}
            data-testid="button-prev-chapter"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <Button 
            size="icon" 
            variant="ghost" 
            onClick={goToNext}
            disabled={currentChapter === endChapter}
            data-testid="button-next-chapter"
          >
            <ArrowLeft className="w-5 h-5 rotate-180" />
          </Button>
        </div>
      </div>

      <Card className="bg-card border-border overflow-hidden">
        <CardContent className="p-0">
          <YouTubeEmbed videoId={sampleVideoId} title={`${book} ${currentChapter}`} />
        </CardContent>
      </Card>

      <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {t('bible.addYouTubeLinks')}
        </p>
      </div>
    </div>
  );
}

function BookView({ book, totalChapters, onBack, onSelectGroup }: { 
  book: string; 
  totalChapters: number; 
  onBack: () => void;
  onSelectGroup: (start: number, end: number) => void;
}) {
  const { t } = useTranslation();
  
  const chapterGroups: { start: number; end: number }[] = [];
  for (let i = 0; i < totalChapters; i += 5) {
    chapterGroups.push({
      start: i + 1,
      end: Math.min(i + 5, totalChapters)
    });
  }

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
  const [selectedBook, setSelectedBook] = useState<{ name: string; chapters: number } | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<{ start: number; end: number } | null>(null);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");

  useEffect(() => {
    if (searchString) {
      const params = new URLSearchParams(searchString);
      const bookName = params.get('book');
      const start = params.get('start');
      const end = params.get('end');
      
      if (bookName) {
        const allBooks = [...BIBLE_BOOKS["Old Testament"], ...BIBLE_BOOKS["New Testament"]];
        const book = allBooks.find(b => b.name === bookName);
        
        if (book) {
          setSelectedBook(book);
          if (start && end) {
            setSelectedGroup({ start: parseInt(start), end: parseInt(end) });
          }
        }
      }
    }
  }, [searchString]);

  const filteredBooks = (testament: string) => {
    const books = BIBLE_BOOKS[testament as keyof typeof BIBLE_BOOKS];
    if (!searchQuery) return books;
    return books.filter(book => 
      book.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  if (selectedBook && selectedGroup) {
    return (
      <ChapterGroupPlayer 
        book={selectedBook.name} 
        startChapter={selectedGroup.start}
        endChapter={selectedGroup.end}
        onBack={() => setSelectedGroup(null)} 
      />
    );
  }

  if (selectedBook) {
    return (
      <BookView 
        book={selectedBook.name} 
        totalChapters={selectedBook.chapters}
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
                  <p className="text-xs text-muted-foreground">{book.chapters} {t('bible.chapters')}</p>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
