import { useState, useEffect } from "react";
import { ArrowLeft, ArrowRight, Book, Search, BookOpen, Loader2, ChevronLeft, ChevronRight, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Link, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

const STATIC_BIBLE_BOOKS = {
  "Old Testament": [
    { id: "GEN", name: "Genesis", chapters: 50 },
    { id: "EXO", name: "Exodus", chapters: 40 },
    { id: "LEV", name: "Leviticus", chapters: 27 },
    { id: "NUM", name: "Numbers", chapters: 36 },
    { id: "DEU", name: "Deuteronomy", chapters: 34 },
    { id: "JOS", name: "Joshua", chapters: 24 },
    { id: "JDG", name: "Judges", chapters: 21 },
    { id: "RUT", name: "Ruth", chapters: 4 },
    { id: "1SA", name: "1 Samuel", chapters: 31 },
    { id: "2SA", name: "2 Samuel", chapters: 24 },
    { id: "1KI", name: "1 Kings", chapters: 22 },
    { id: "2KI", name: "2 Kings", chapters: 25 },
    { id: "1CH", name: "1 Chronicles", chapters: 29 },
    { id: "2CH", name: "2 Chronicles", chapters: 36 },
    { id: "EZR", name: "Ezra", chapters: 10 },
    { id: "NEH", name: "Nehemiah", chapters: 13 },
    { id: "EST", name: "Esther", chapters: 10 },
    { id: "JOB", name: "Job", chapters: 42 },
    { id: "PSA", name: "Psalms", chapters: 150 },
    { id: "PRO", name: "Proverbs", chapters: 31 },
    { id: "ECC", name: "Ecclesiastes", chapters: 12 },
    { id: "SNG", name: "Song of Solomon", chapters: 8 },
    { id: "ISA", name: "Isaiah", chapters: 66 },
    { id: "JER", name: "Jeremiah", chapters: 52 },
    { id: "LAM", name: "Lamentations", chapters: 5 },
    { id: "EZK", name: "Ezekiel", chapters: 48 },
    { id: "DAN", name: "Daniel", chapters: 12 },
    { id: "HOS", name: "Hosea", chapters: 14 },
    { id: "JOL", name: "Joel", chapters: 3 },
    { id: "AMO", name: "Amos", chapters: 9 },
    { id: "OBA", name: "Obadiah", chapters: 1 },
    { id: "JON", name: "Jonah", chapters: 4 },
    { id: "MIC", name: "Micah", chapters: 7 },
    { id: "NAM", name: "Nahum", chapters: 3 },
    { id: "HAB", name: "Habakkuk", chapters: 3 },
    { id: "ZEP", name: "Zephaniah", chapters: 3 },
    { id: "HAG", name: "Haggai", chapters: 2 },
    { id: "ZEC", name: "Zechariah", chapters: 14 },
    { id: "MAL", name: "Malachi", chapters: 4 },
  ],
  "New Testament": [
    { id: "MAT", name: "Matthew", chapters: 28 },
    { id: "MRK", name: "Mark", chapters: 16 },
    { id: "LUK", name: "Luke", chapters: 24 },
    { id: "JHN", name: "John", chapters: 21 },
    { id: "ACT", name: "Acts", chapters: 28 },
    { id: "ROM", name: "Romans", chapters: 16 },
    { id: "1CO", name: "1 Corinthians", chapters: 16 },
    { id: "2CO", name: "2 Corinthians", chapters: 13 },
    { id: "GAL", name: "Galatians", chapters: 6 },
    { id: "EPH", name: "Ephesians", chapters: 6 },
    { id: "PHP", name: "Philippians", chapters: 4 },
    { id: "COL", name: "Colossians", chapters: 4 },
    { id: "1TH", name: "1 Thessalonians", chapters: 5 },
    { id: "2TH", name: "2 Thessalonians", chapters: 3 },
    { id: "1TI", name: "1 Timothy", chapters: 6 },
    { id: "2TI", name: "2 Timothy", chapters: 4 },
    { id: "TIT", name: "Titus", chapters: 3 },
    { id: "PHM", name: "Philemon", chapters: 1 },
    { id: "HEB", name: "Hebrews", chapters: 13 },
    { id: "JAS", name: "James", chapters: 5 },
    { id: "1PE", name: "1 Peter", chapters: 5 },
    { id: "2PE", name: "2 Peter", chapters: 3 },
    { id: "1JN", name: "1 John", chapters: 5 },
    { id: "2JN", name: "2 John", chapters: 1 },
    { id: "3JN", name: "3 John", chapters: 1 },
    { id: "JUD", name: "Jude", chapters: 1 },
    { id: "REV", name: "Revelation", chapters: 22 },
  ],
};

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
  const language = i18n.language?.split('-')[0] || 'en';

  // YouVersion API automatically selects the right Bible version based on language:
  // English: ASV, Spanish: RVES, Italian: DB1885
  const { data: bibleChapter, isLoading, error } = useQuery<ChapterContent>({
    queryKey: ['/api/bible/chapters', chapterId, language],
    queryFn: async () => {
      const url = `/api/bible/chapters/${chapterId}?language=${language}`;
      const res = await fetch(url);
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
            className="bg-card/70 backdrop-blur-sm"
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
            className="bg-card/70 backdrop-blur-sm"
            onClick={onNext}
            disabled={!hasNext}
            data-testid="button-next-chapter"
          >
            {t('bible.next')}
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>

      <Card className="bg-card/80 backdrop-blur-sm border-primary/20 shadow-xl">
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

      {/* Listen to Audio Link - Library will auto-select the group containing this chapter */}
      <div className="flex justify-center">
        <Link href={`/library?book=${encodeURIComponent(book)}&chapter=${chapter}`}>
          <Button 
            variant="outline" 
            className="gap-2 bg-card/70 backdrop-blur-sm shadow-md"
            data-testid="button-listen-audio"
          >
            <Headphones className="w-4 h-4" />
            {t('bible.listenToAudio', 'Listen to Audio Bible')}
          </Button>
        </Link>
      </div>

      {/* Bottom Navigation */}
      <div className="flex items-center justify-between pt-4">
        <Button
          variant="outline"
          className="bg-card/70 backdrop-blur-sm"
          onClick={onPrevious}
          disabled={!hasPrevious}
          data-testid="button-previous-chapter-bottom"
        >
          <ChevronLeft className="w-4 h-4 mr-2" />
          {t('bible.previousChapter')}
        </Button>
        <Button
          className="bg-card/70 backdrop-blur-sm"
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

function BookView({ book, bookId, totalChapters, onBack, onSelectChapter, setChaptersList }: { 
  book: string; 
  bookId: string;
  totalChapters: number;
  onBack: () => void;
  onSelectChapter: (chapter: number, chapterId: string) => void;
  setChaptersList: (chapters: BibleChapter[]) => void;
}) {
  const { t } = useTranslation();
  const translatedBook = t(`bibleBooks.${book}`, book);
  
  const chapters = Array.from({ length: totalChapters }, (_, i) => ({
    number: i + 1,
    id: `${bookId}.${i + 1}`
  }));

  const handleSelectChapter = (chapter: number, chapterId: string) => {
    const chapterList: BibleChapter[] = chapters.map(ch => ({
      id: ch.id,
      number: String(ch.number),
      reference: `${book} ${ch.number}`
    }));
    setChaptersList(chapterList);
    onSelectChapter(chapter, chapterId);
  };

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

      <h1 className="text-2xl font-display font-bold text-foreground">{translatedBook}</h1>
      <p className="text-muted-foreground">{totalChapters} {t('bible.chapters')}</p>

      <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
        {chapters.map((chapter) => (
          <Button
            key={chapter.id}
            variant="outline"
            size="lg"
            className="bg-card/50 backdrop-blur-sm border-primary/15 hover:border-primary/40"
            onClick={() => handleSelectChapter(chapter.number, chapter.id)}
            data-testid={`button-chapter-${chapter.number}`}
          >
            {chapter.number}
          </Button>
        ))}
      </div>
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
  const { t, i18n } = useTranslation();
  const language = i18n.language?.split('-')[0] || 'en';
  const searchString = useSearch();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<{ name: string; bookId: string; chapters: number } | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<{ chapter: number; chapterId: string } | null>(null);
  const [chaptersList, setChaptersList] = useState<BibleChapter[]>([]);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");

  // Handle deep linking from Audio Bible
  useEffect(() => {
    if (searchString) {
      const params = new URLSearchParams(searchString);
      const bookName = params.get('book');
      const chapterParam = params.get('chapter');
      
      if (bookName) {
        // Find the book in our static list
        const allBooks = [...STATIC_BIBLE_BOOKS["Old Testament"], ...STATIC_BIBLE_BOOKS["New Testament"]];
        const book = allBooks.find(b => b.name === bookName);
        
        if (book) {
          // Set testament based on book
          const isOldTestament = OLD_TESTAMENT_BOOKS.includes(book.id);
          setActiveTestament(isOldTestament ? "Old Testament" : "New Testament");
          
          setSelectedBook({ name: book.name, bookId: book.id, chapters: book.chapters });
          
          // Build chapters list for navigation
          const chapters: BibleChapter[] = Array.from({ length: book.chapters }, (_, i) => ({
            id: `${book.id}.${i + 1}`,
            number: String(i + 1),
            reference: `${book.name} ${i + 1}`
          }));
          setChaptersList(chapters);
          
          if (chapterParam) {
            const chapterNum = parseInt(chapterParam);
            if (chapterNum >= 1 && chapterNum <= book.chapters) {
              setSelectedChapter({ 
                chapter: chapterNum, 
                chapterId: `${book.id}.${chapterNum}` 
              });
            }
          }
        }
      }
    }
  }, [searchString]);

  const getBooksByTestament = () => {
    const books = STATIC_BIBLE_BOOKS[activeTestament];
    return books.map(book => ({
      name: book.name,
      bookId: book.id,
      chapters: book.chapters,
      translatedName: t(`bibleBooks.${book.name}`, book.name)
    }));
  };

  const filterBooks = (books: { name: string; bookId: string; chapters: number; translatedName: string }[]) => {
    if (!searchQuery) return books;
    return books.filter((book) =>
      book.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      book.translatedName.toLowerCase().includes(searchQuery.toLowerCase())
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
        totalChapters={selectedBook.chapters}
        onBack={() => setSelectedBook(null)}
        onSelectChapter={(chapter, chapterId) => setSelectedChapter({ chapter, chapterId })}
        setChaptersList={setChaptersList}
      />
    );
  }

  const activeBooks = getBooksByTestament();
  const filteredBooks = filterBooks(activeBooks);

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

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder={t('bible.searchBooks')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 bg-card/70 backdrop-blur-sm border-primary/15"
          data-testid="input-search-books"
        />
      </div>

      <div>
        <h2 className="text-lg font-display font-bold text-primary mb-3">
          {activeTestament === "Old Testament" ? t('bible.oldTestament') : t('bible.newTestament')} ({filteredBooks.length} {t('bible.books')})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredBooks.map((book) => (
            <button
              key={book.bookId}
              onClick={() => setSelectedBook(book)}
              className="w-full text-left"
              data-testid={`button-book-${book.name.replace(/\s+/g, '-').toLowerCase()}`}
            >
              <Card className="bg-card/70 backdrop-blur-sm border-primary/15 hover:border-primary/40 transition-all shadow-md hover:shadow-lg cursor-pointer">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center flex-shrink-0">
                    <Book className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate">{book.translatedName}</p>
                    <p className="text-xs text-muted-foreground">{book.chapters} {t('bible.chapters')}</p>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
