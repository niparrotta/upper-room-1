import { useState } from "react";
import { ArrowLeft, Book, Search, BookOpen, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import type { ScriptureChapter } from "@shared/schema";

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

function ChapterReadingView({ book, chapter, onBack }: { book: string; chapter: number; onBack: () => void }) {
  const { data: chapterData, isLoading } = useQuery<ScriptureChapter | null>({
    queryKey: ['/api/scripture-chapters', book, chapter],
    queryFn: async () => {
      const res = await fetch(`/api/scripture-chapters/${encodeURIComponent(book)}/${chapter}`);
      if (!res.ok) throw new Error("Failed to fetch chapter");
      return res.json();
    },
  });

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
            {book} {chapter}
          </h1>
          
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : chapterData?.textContent ? (
            <div className="prose prose-lg dark:prose-invert max-w-none">
              <div 
                className="text-foreground leading-relaxed whitespace-pre-wrap font-serif text-lg"
                style={{ lineHeight: '1.8' }}
              >
                {chapterData.textContent}
              </div>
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

function BookView({ book, totalChapters, onBack, onSelectChapter }: { 
  book: string; 
  totalChapters: number; 
  onBack: () => void;
  onSelectChapter: (chapter: number) => void;
}) {
  const [selectedGroup, setSelectedGroup] = useState<number | null>(null);
  
  const chapterGroups: { start: number; end: number }[] = [];
  for (let i = 0; i < totalChapters; i += 5) {
    chapterGroups.push({
      start: i + 1,
      end: Math.min(i + 5, totalChapters)
    });
  }

  if (selectedGroup !== null) {
    const group = chapterGroups[selectedGroup];
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <Button
          variant="ghost"
          onClick={() => setSelectedGroup(null)}
          className="mb-4"
          data-testid="button-back-to-groups"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Chapter Groups
        </Button>

        <h1 className="text-2xl font-display font-bold text-foreground">{book}</h1>
        <p className="text-muted-foreground">Chapters {group.start}-{group.end}</p>

        <div className="grid grid-cols-5 gap-3">
          {Array.from({ length: group.end - group.start + 1 }, (_, i) => group.start + i).map((chapter) => (
            <Button
              key={chapter}
              variant="outline"
              className="h-14 text-lg font-medium"
              onClick={() => onSelectChapter(chapter)}
              data-testid={`button-chapter-${chapter}`}
            >
              {chapter}
            </Button>
          ))}
        </div>
      </div>
    );
  }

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
      <p className="text-muted-foreground">{totalChapters} chapters - Select a group of 5</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {chapterGroups.map((group, index) => (
          <Button
            key={index}
            variant="outline"
            className="h-14"
            onClick={() => setSelectedGroup(index)}
            data-testid={`button-group-${group.start}-${group.end}`}
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              <span>{group.start}-{group.end}</span>
            </div>
          </Button>
        ))}
      </div>
    </div>
  );
}

type Testament = "Old Testament" | "New Testament";

export default function ReadingLibrary() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<{ name: string; chapters: number } | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");

  const filterBooks = (books: { name: string; chapters: number }[]) => {
    if (!searchQuery) return books;
    return books.filter((book) =>
      book.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  if (selectedBook && selectedChapter !== null) {
    return (
      <ChapterReadingView
        book={selectedBook.name}
        chapter={selectedChapter}
        onBack={() => setSelectedChapter(null)}
      />
    );
  }

  if (selectedBook) {
    return (
      <BookView
        book={selectedBook.name}
        totalChapters={selectedBook.chapters}
        onBack={() => setSelectedBook(null)}
        onSelectChapter={(chapter) => setSelectedChapter(chapter)}
      />
    );
  }

  const activeBooks = BIBLE_BOOKS[activeTestament];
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
                    <p className="text-xs text-muted-foreground">{book.chapters} chapters</p>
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
