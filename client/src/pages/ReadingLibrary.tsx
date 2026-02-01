import { useState } from "react";
import { ArrowLeft, ArrowRight, Book, Search, BookOpen, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

interface BibleBook {
  id: string;
  abbreviation: string;
  name: string;
  nameLong: string;
}

interface BibleChapter {
  id: string;
  number: string;
  reference: string;
}

interface ChapterContent {
  id: string;
  content: string;
  reference: string;
  copyright: string;
}

function ChapterReadingView({ 
  book, 
  chapter, 
  chapterId, 
  onBack,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext
}: { 
  book: string; 
  chapter: number; 
  chapterId?: string; 
  onBack: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  hasPrevious?: boolean;
  hasNext?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';

  const { data: bibleChapter, isLoading, error } = useQuery<ChapterContent>({
    queryKey: ['/api/bible/chapters', chapterId, language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapters/${chapterId}?language=${language}`);
      if (!res.ok) throw new Error("Failed to fetch chapter");
      return res.json();
    },
    enabled: !!chapterId,
  });

  const content = bibleChapter?.content;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={onBack}
          data-testid="button-back-from-reading"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          {t('bible.backToChapters')}
        </Button>

        {/* Previous/Next Navigation */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onPrevious}
            disabled={!hasPrevious}
            data-testid="button-previous-chapter"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            {t('bible.previous')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onNext}
            disabled={!hasNext}
            data-testid="button-next-chapter"
          >
            {t('bible.next')}
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <h1 className="text-2xl font-display font-bold text-foreground mb-6">
            {bibleChapter?.reference || `${book} ${chapter}`}
          </h1>
          
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : content ? (
            <div className="prose prose-lg dark:prose-invert max-w-none">
              <div 
                className="text-foreground leading-relaxed whitespace-pre-wrap font-serif text-lg"
                style={{ lineHeight: '1.8' }}
                dangerouslySetInnerHTML={{ __html: content }}
              />
              {bibleChapter?.copyright && (
                <p className="text-xs text-muted-foreground mt-6 pt-4 border-t border-border">
                  {bibleChapter.copyright}
                </p>
              )}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg mb-2">{t('bible.textNotAvailable')}</p>
              <p className="text-sm">{t('bible.chapterCouldntLoad')}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Navigation */}
      <div className="flex items-center justify-between pt-4">
        <Button
          variant="outline"
          onClick={onPrevious}
          disabled={!hasPrevious}
          data-testid="button-previous-chapter-bottom"
        >
          <ChevronLeft className="w-4 h-4 mr-2" />
          {t('bible.previousChapter')}
        </Button>
        <Button
          onClick={onNext}
          disabled={!hasNext}
          data-testid="button-next-chapter-bottom"
        >
          {t('bible.nextChapter')}
          <ChevronRight className="w-4 h-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}

function BookView({ book, bookId, onBack, onSelectChapter, onChaptersLoaded }: { 
  book: string; 
  bookId: string;
  onBack: () => void;
  onSelectChapter: (chapter: number, chapterId: string) => void;
  onChaptersLoaded: (chapters: BibleChapter[]) => void;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';

  const { data: chapters, isLoading } = useQuery<BibleChapter[]>({
    queryKey: ['/api/bible/books', bookId, 'chapters', language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/books/${bookId}/chapters?language=${language}`);
      if (!res.ok) throw new Error("Failed to fetch chapters");
      const data = await res.json();
      onChaptersLoaded(data);
      return data;
    },
    enabled: !!bookId,
  });

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Button
        variant="ghost"
        onClick={onBack}
        className="mb-4"
        data-testid="button-back-from-book"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        {t('bible.backToBooks')}
      </Button>

      <h1 className="text-2xl font-display font-bold text-foreground">{book}</h1>
      <p className="text-muted-foreground">{chapters?.length || 0} {t('bible.chapters')}</p>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
          {chapters?.map((chapter) => (
            <Button
              key={chapter.id}
              variant="outline"
              size="lg"
              onClick={() => onSelectChapter(parseInt(chapter.number), chapter.id)}
              data-testid={`button-chapter-${chapter.number}`}
            >
              {chapter.number}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

type Testament = "Old Testament" | "New Testament";

const OLD_TESTAMENT_BOOKS = [
  "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA",
  "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO",
  "ECC", "SNG", "ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO",
  "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL"
];

export default function ReadingLibrary() {
  const { i18n } = useTranslation();
  const language = i18n.language || 'en';
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<{ name: string; bookId: string } | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<{ chapter: number; chapterId: string } | null>(null);
  const [chaptersList, setChaptersList] = useState<BibleChapter[]>([]);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");

  const { data: bibleBooks, isLoading: booksLoading } = useQuery<BibleBook[]>({
    queryKey: ['/api/bible/books', language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/books?language=${language}`);
      if (!res.ok) throw new Error("Failed to fetch Bible books");
      return res.json();
    },
  });

  const getBooksByTestament = () => {
    if (!bibleBooks) return [];
    return bibleBooks.filter(book => {
      const isOT = OLD_TESTAMENT_BOOKS.includes(book.id);
      return activeTestament === "Old Testament" ? isOT : !isOT;
    }).map(book => ({
      name: book.name,
      bookId: book.id
    }));
  };

  const filterBooks = (books: { name: string; bookId: string }[]) => {
    if (!searchQuery) return books;
    return books.filter((book) =>
      book.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const getCurrentChapterIndex = () => {
    if (!selectedChapter) return -1;
    return chaptersList.findIndex(ch => ch.id === selectedChapter.chapterId);
  };

  const goToPreviousChapter = () => {
    const currentIndex = getCurrentChapterIndex();
    if (currentIndex > 0) {
      const prevChapter = chaptersList[currentIndex - 1];
      setSelectedChapter({ 
        chapter: parseInt(prevChapter.number), 
        chapterId: prevChapter.id 
      });
    }
  };

  const goToNextChapter = () => {
    const currentIndex = getCurrentChapterIndex();
    if (currentIndex < chaptersList.length - 1) {
      const nextChapter = chaptersList[currentIndex + 1];
      setSelectedChapter({ 
        chapter: parseInt(nextChapter.number), 
        chapterId: nextChapter.id 
      });
    }
  };

  if (selectedBook && selectedChapter !== null) {
    const currentIndex = getCurrentChapterIndex();
    return (
      <ChapterReadingView
        book={selectedBook.name}
        chapter={selectedChapter.chapter}
        chapterId={selectedChapter.chapterId}
        onBack={() => setSelectedChapter(null)}
        onPrevious={goToPreviousChapter}
        onNext={goToNextChapter}
        hasPrevious={currentIndex > 0}
        hasNext={currentIndex < chaptersList.length - 1}
      />
    );
  }

  if (selectedBook) {
    return (
      <BookView
        book={selectedBook.name}
        bookId={selectedBook.bookId}
        onBack={() => setSelectedBook(null)}
        onSelectChapter={(chapter, chapterId) => setSelectedChapter({ chapter, chapterId })}
        onChaptersLoaded={setChaptersList}
      />
    );
  }

  const activeBooks = getBooksByTestament();
  const filteredBooks = filterBooks(activeBooks);

  const { t } = useTranslation();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/">
          <Button variant="ghost" size="icon" data-testid="button-back-home">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">{t('bible.digitalBible')}</h1>
          <p className="text-muted-foreground text-sm">{t('bible.readScriptureText')}</p>
        </div>
      </div>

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

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder={t('bible.searchBooks')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
          data-testid="input-search-books"
        />
      </div>

      <div>
        <h2 className="text-lg font-display font-bold text-primary mb-3">
          {activeTestament === "Old Testament" ? t('bible.oldTestament') : t('bible.newTestament')} ({filteredBooks.length} {t('bible.books')})
        </h2>
        {booksLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {filteredBooks.map((book) => (
              <button
                key={book.bookId}
                onClick={() => setSelectedBook(book)}
                className="w-full text-left"
                data-testid={`button-book-${book.name.replace(/\s+/g, '-').toLowerCase()}`}
              >
                <Card className="bg-card border-border hover-elevate cursor-pointer">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Book className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{book.name}</p>
                    </div>
                  </CardContent>
                </Card>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
