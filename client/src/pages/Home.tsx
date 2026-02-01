import { useState, useEffect, useRef } from "react";
import { useDailyReading } from "@/hooks/use-readings";
import { useProgress, useLogProgress } from "@/hooks/use-progress";
import { Book, Calendar, Loader2, Play, Library, ChevronRight, ArrowLeft, Clock, Sparkles, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { Link } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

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
  const logProgress = useLogProgress();
  const startTimeRef = useRef<number>(Date.now());
  
  const sampleVideoId = "dQw4w9WgXcQ";

  useEffect(() => {
    startTimeRef.current = Date.now();
    
    return () => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (elapsed > 5) {
        logProgress.mutate({
          type: "scripture",
          durationSeconds: elapsed,
          chapter: currentChapter,
        });
      }
    };
  }, [currentChapter]);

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
  const { data: progress } = useProgress();
  const [showPlayer, setShowPlayer] = useState(false);

  const weeklyGoalMinutes = 60;
  const weeklyTotalSeconds = (progress?.weeklyMeditationTime || 0) + (progress?.weeklyScriptureTime || 0);
  const weeklyTotalMinutes = weeklyTotalSeconds / 60;
  const weeklyProgressPercent = Math.min((weeklyTotalMinutes / weeklyGoalMinutes) * 100, 100);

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

      {/* Time Dedicated to God - Progress Section */}
      <Card className="bg-card border-border">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-5 h-5 text-primary" />
            <h3 className="font-display font-bold text-foreground">Time Dedicated to God</h3>
          </div>
          
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Weekly Goal</span>
              <span className="text-foreground font-medium">{formatTime(weeklyTotalSeconds)} / 1h</span>
            </div>
            <Progress value={weeklyProgressPercent} className="h-3" />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
              <Sparkles className="w-6 h-6 text-primary mx-auto mb-1" />
              <p className="text-lg font-bold text-foreground">{formatTime(progress?.todayMeditationTime || 0)}</p>
              <p className="text-xs text-muted-foreground">Meditation Today</p>
            </div>
            <div className="p-4 bg-sidebar-accent/50 rounded-xl text-center">
              <BookOpen className="w-6 h-6 text-primary mx-auto mb-1" />
              <p className="text-lg font-bold text-foreground">{formatTime(progress?.todayScriptureTime || 0)}</p>
              <p className="text-xs text-muted-foreground">Scripture Today</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
