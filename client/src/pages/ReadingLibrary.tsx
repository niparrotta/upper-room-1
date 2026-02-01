import { useState } from "react";
import { ArrowLeft, Book, Search, BookOpen, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { ScriptureChapter } from "@shared/schema";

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

function ChapterReadingView({ book, chapter, chapterId, onBack }: { book: string; chapter: number; chapterId?: string; onBack: () => void }) {
  const { i18n } = useTranslation();
  const language = i18n.language || 'en';
  
  const { data: bibleChapter, isLoading: bibleLoading } = useQuery<ChapterContent>({
    queryKey: ['/api/bible/chapters', chapterId, language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapters/${chapterId}?language=${language}`);
      if (!res.ok) throw new Error("Failed to fetch chapter from Bible API");
      return res.json();
    },
    enabled: !!chapterId,
  });

  const { data: localChapter, isLoading: localLoading } = useQuery<ScriptureChapter | null>({
    queryKey: ['/api/scripture-chapters', book, chapter],
    queryFn: async () => {
      const res = await fetch(`/api/scripture-chapters/${encodeURIComponent(book)}/${chapter}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !chapterId,
  });

  const isLoading = bibleLoading || localLoading;
  const content = bibleChapter?.content || localChapter?.textContent;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button
        variant="ghost"
        onClick={onBack}
        className="mb-4"
        data-testid="button-back-from-reading"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Library
      </Button>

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
              <p className="text-lg mb-2">Scripture text not yet available</p>
              <p className="text-sm">This chapter hasn't been added to the reading library yet.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function BookView({ book, bookId, onBack, onSelectChapter }: { 
  book: string; 
  bookId?: string;
  onBack: () => void;
  onSelectChapter: (chapter: number, chapterId: string) => void;
}) {
  const { i18n } = useTranslation();
  const language = i18n.language || 'en';

  const { data: chapters, isLoading } = useQuery<BibleChapter[]>({
    queryKey: ['/api/bible/books', bookId, 'chapters', language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/books/${bookId}/chapters?language=${language}`);
      if (!res.ok) throw new Error("Failed to fetch chapters");
      return res.json();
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
        Back to Books
      </Button>

      <h1 className="text-2xl font-display font-bold text-foreground">{book}</h1>
      <p className="text-muted-foreground">{chapters?.length || 0} chapters</p>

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
  const { i18n, t } = useTranslation();
  const language = i18n.language || 'en';
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<{ name: string; bookId?: string } | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<{ chapter: number; chapterId: string } | null>(null);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");

  const { data: bibleBooks, isLoading: booksLoading } = useQuery<BibleBook[]>({
    queryKey: ['/api/bible/books', language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/books?language=${language}`);
      if (!res.ok) throw new Error("Failed to fetch Bible books");
      return res.json();
    },
  });

  const filterBooks = (books: { name: string; bookId?: string }[]) => {
    if (!searchQuery) return books;
    return books.filter((book) =>
      book.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  if (selectedBook && selectedChapter !== null) {
    return (
      <ChapterReadingView
        book={selectedBook.name}
        chapter={selectedChapter.chapter}
        chapterId={selectedChapter.chapterId}
        onBack={() => setSelectedChapter(null)}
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
      />
    );
  }

  const getBooksByTestament = () => {
    if (bibleBooks && bibleBooks.length > 0) {
      const filteredApiBooks = bibleBooks.filter(book => {
        const isOT = OLD_TESTAMENT_BOOKS.includes(book.id);
        return activeTestament === "Old Testament" ? isOT : !isOT;
      });
      return filteredApiBooks.map(book => ({
        name: book.name,
        bookId: book.id
      }));
    }
    return BIBLE_BOOKS[activeTestament].map(b => ({ name: b.name, bookId: undefined }));
  };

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
          <h1 className="text-2xl font-display font-bold text-foreground">Digital Bible</h1>
          <p className="text-muted-foreground text-sm">Read scripture as text</p>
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
          Old Testament
        </Button>
        <Button
          variant={activeTestament === "New Testament" ? "default" : "outline"}
          onClick={() => setActiveTestament("New Testament")}
          className="flex-1"
          data-testid="button-new-testament"
        >
          <Book className="w-4 h-4 mr-2" />
          New Testament
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search books..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
          data-testid="input-search-books"
        />
      </div>

      <div>
        <h2 className="text-lg font-display font-bold text-primary mb-3">
          {activeTestament} ({filteredBooks.length} books)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredBooks.map((book) => (
            <button
              key={book.name}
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
      </div>
    </div>
  );
}
