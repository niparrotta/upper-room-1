import { useState } from "react";
import { useDailyReading } from "@/hooks/use-readings";
import { Book, Calendar, Loader2, Play, Library, ChevronRight, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";
import { Link } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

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

function ChapterPlayer({ reading, onBack }: { reading: any; onBack: () => void }) {
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const chapters = reading.chapters || [];
  const currentChapter = chapters[currentChapterIndex];
  
  const sampleVideoId = "dQw4w9WgXcQ";

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-home"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to options
      </button>

      <header>
        <div className="flex items-center gap-2 text-primary font-medium mb-2">
          <Calendar className="w-4 h-4" />
          <span className="text-sm tracking-wide uppercase">{format(new Date(), "MMMM do, yyyy")}</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-2">
          Today's Reading
        </h1>
        <p className="text-lg text-muted-foreground">{reading.title}</p>
      </header>

      {/* Video Player */}
      <Card className="bg-card border-border overflow-hidden">
        <CardContent className="p-0">
          <YouTubeEmbed videoId={sampleVideoId} title={currentChapter || reading.title} />
        </CardContent>
      </Card>

      {/* Current Chapter */}
      <div className="text-center py-4">
        <p className="text-sm text-muted-foreground mb-1">Now Playing</p>
        <h2 className="text-2xl font-display font-bold text-primary">{currentChapter}</h2>
        <p className="text-sm text-muted-foreground mt-2">
          Chapter {currentChapterIndex + 1} of {chapters.length}
        </p>
      </div>

      {/* Chapter Navigation */}
      <div className="flex flex-wrap justify-center gap-2">
        {chapters.map((chapter: string, i: number) => (
          <Button
            key={i}
            variant={i === currentChapterIndex ? "default" : "outline"}
            size="sm"
            onClick={() => setCurrentChapterIndex(i)}
            className="min-w-[100px]"
            data-testid={`button-chapter-${i}`}
          >
            {chapter}
          </Button>
        ))}
      </div>

      {/* Navigation Buttons */}
      <div className="flex justify-between pt-4">
        <Button
          variant="outline"
          disabled={currentChapterIndex === 0}
          onClick={() => setCurrentChapterIndex(i => i - 1)}
          data-testid="button-prev-chapter"
        >
          Previous Chapter
        </Button>
        <Button
          disabled={currentChapterIndex === chapters.length - 1}
          onClick={() => setCurrentChapterIndex(i => i + 1)}
          data-testid="button-next-chapter"
        >
          Next Chapter
        </Button>
      </div>

      {/* Reflection */}
      <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 text-center mt-8">
        <h3 className="text-xl font-display font-bold text-primary mb-2">Reflection</h3>
        <p className="text-muted-foreground italic">"{reading.description}"</p>
      </div>
    </div>
  );
}

export default function Home() {
  const { data: reading, isLoading, error } = useDailyReading();
  const [showPlayer, setShowPlayer] = useState(false);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse">Retrieving today's word...</p>
      </div>
    );
  }

  if (error || !reading) {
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

  if (showPlayer) {
    return <ChapterPlayer reading={reading} onBack={() => setShowPlayer(false)} />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center pt-4">
        <img 
          src={logoImage} 
          alt="The Upper Room" 
          className="w-24 h-24 mx-auto rounded-2xl shadow-lg mb-6 object-cover"
        />
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-2">
          Daily Scripture
        </h1>
        <div className="flex items-center justify-center gap-2 text-primary">
          <Calendar className="w-4 h-4" />
          <span className="text-sm font-medium">{format(new Date(), "MMMM do, yyyy")}</span>
        </div>
      </div>

      {/* Today's Reading Preview */}
      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <p className="text-sm text-muted-foreground mb-1">Today's Reading</p>
          <h2 className="text-xl font-display font-bold text-foreground mb-2">{reading.title}</h2>
          <p className="text-muted-foreground text-sm">{reading.chapters?.length || 5} chapters</p>
        </CardContent>
      </Card>

      {/* Main Options */}
      <div className="space-y-4">
        {/* Start Today's Chapters */}
        <button
          onClick={() => setShowPlayer(true)}
          className="w-full"
          data-testid="button-start-todays-chapters"
        >
          <Card className="bg-primary text-primary-foreground hover-elevate">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <Play className="w-7 h-7 fill-current" />
              </div>
              <div className="flex-1 text-left">
                <h3 className="text-xl font-display font-bold mb-1">Start Today's Chapters</h3>
                <p className="text-sm opacity-80">Listen to {reading.title}</p>
              </div>
              <ChevronRight className="w-6 h-6 opacity-60" />
            </CardContent>
          </Card>
        </button>

        {/* Browse Library */}
        <Link href="/library" data-testid="link-browse-library">
          <Card className="bg-card border-border hover-elevate cursor-pointer">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Library className="w-7 h-7 text-primary" />
              </div>
              <div className="flex-1 text-left">
                <h3 className="text-xl font-display font-bold text-foreground mb-1">Browse Library</h3>
                <p className="text-sm text-muted-foreground">Explore any book of the Bible</p>
              </div>
              <ChevronRight className="w-6 h-6 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Reading Streak / Progress (placeholder) */}
      <div className="bg-sidebar-accent/50 rounded-2xl p-6 text-center">
        <p className="text-sm text-muted-foreground mb-1">Your Progress</p>
        <p className="text-2xl font-display font-bold text-primary">Day 1</p>
        <p className="text-xs text-muted-foreground mt-1">Keep going!</p>
      </div>
    </div>
  );
}
