import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { BookOpen, CheckCircle2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { BookProgress as BookProgressType } from "@shared/schema";

const BIBLE_ORDER = [
  "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy",
  "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel",
  "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles",
  "Ezra", "Nehemiah", "Esther", "Job", "Psalms",
  "Proverbs", "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah",
  "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel",
  "Amos", "Obadiah", "Jonah", "Micah", "Nahum",
  "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi",
  "Matthew", "Mark", "Luke", "John", "Acts",
  "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians",
  "Philippians", "Colossians", "1 Thessalonians", "2 Thessalonians",
  "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews",
  "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation",
];

const OT_COUNT = 39;

export function BookProgressSection() {
  const { t } = useTranslation();
  const { data: books, isLoading } = useQuery<BookProgressType[]>({
    queryKey: ['/api/progress/books'],
  });

  if (isLoading) {
    return (
      <Card className="bg-card border-border">
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!books || books.length === 0) return null;

  const bookMap = new Map(books.map(b => [b.bookName, b]));
  const sortedBooks = BIBLE_ORDER.map(name => bookMap.get(name)).filter(Boolean) as BookProgressType[];
  const booksWithProgress = sortedBooks.filter(b => b.completedChapters.length > 0);
  const totalCompleted = sortedBooks.reduce((sum, b) => sum + b.completedChapters.length, 0);
  const totalChapters = sortedBooks.reduce((sum, b) => sum + b.totalChapters, 0);
  const overallPercent = totalChapters > 0 ? Math.round((totalCompleted / totalChapters) * 100) : 0;

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="text-lg text-foreground flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-primary" />
          </div>
          {t('profile.bibleProgress', 'Bible Progress')}
        </CardTitle>
        <div className="flex items-center justify-between mt-2">
          <p className="text-sm text-muted-foreground">
            {totalCompleted} / {totalChapters} {t('profile.chaptersListened', 'chapters')}
          </p>
          <p className="text-sm font-medium text-primary">{overallPercent}%</p>
        </div>
        <Progress value={overallPercent} className="h-2 mt-1" />
      </CardHeader>
      <CardContent>
        {booksWithProgress.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            {t('profile.noChaptersYet', 'Start listening to track your progress')}
          </p>
        ) : (
          <div className="space-y-3">
            {booksWithProgress.map(book => {
              const isComplete = book.completedChapters.length >= book.totalChapters;
              return (
                <div key={book.bookName} className="flex items-center gap-3" data-testid={`book-progress-${book.bookName}`}>
                  {isComplete ? (
                    <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
                  ) : (
                    <div className="w-5 h-5 rounded-full border border-primary/30 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-foreground truncate">{book.bookName}</span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {book.completedChapters.length}/{book.totalChapters}
                      </span>
                    </div>
                    <Progress
                      value={book.percentComplete}
                      className="h-1.5 mt-1"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
