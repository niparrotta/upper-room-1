import { useDailyReading } from "@/hooks/use-readings";
import { AudioPlayer } from "@/components/AudioPlayer";
import { Book, Calendar, Loader2 } from "lucide-react";
import { format } from "date-fns";

export default function Home() {
  const { data: reading, isLoading, error } = useDailyReading();

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
        <p className="text-muted-foreground font-serif animate-pulse">Retrieving today's word...</p>
      </div>
    );
  }

  if (error || !reading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh] text-center p-6">
        <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
           <Book className="w-8 h-8 text-destructive/60" />
        </div>
        <h2 className="text-2xl font-serif font-bold text-foreground mb-2">Reading Unavailable</h2>
        <p className="text-muted-foreground max-w-md">We couldn't load today's reading. Please check back later or verify your connection.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <header>
        <div className="flex items-center gap-2 text-primary font-medium mb-2">
          <Calendar className="w-4 h-4" />
          <span className="text-sm tracking-wide uppercase">{format(new Date(), "MMMM do, yyyy")}</span>
        </div>
        <h1 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-4 leading-tight">
          {reading.title}
        </h1>
        <p className="text-lg text-muted-foreground font-serif italic max-w-2xl border-l-4 border-primary/30 pl-4 py-1">
          {reading.description}
        </p>
      </header>

      {/* Main Content Card */}
      <div className="bg-white rounded-3xl shadow-xl shadow-stone-200/50 border border-white/50 overflow-hidden">
        {/* Placeholder image for reading context - nature/bible */}
        <div className="relative h-48 md:h-64 bg-stone-100 w-full">
            <img 
               src="https://images.unsplash.com/photo-1510936111840-65e151ad71bb?auto=format&fit=crop&q=80" 
               alt="Bible Study" 
               className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-6 md:p-8">
               <div className="text-white">
                  <h3 className="text-lg font-medium opacity-90">Daily Audio Bible</h3>
                  <p className="text-sm opacity-75">Listen to the chapters for today</p>
               </div>
            </div>
        </div>

        <div className="p-6 md:p-8 space-y-8">
           {/* Audio Player Section */}
           {reading.audioUrl ? (
             <div className="space-y-4">
                <AudioPlayer url={reading.audioUrl} title={reading.title} />
             </div>
           ) : (
             <div className="p-4 bg-secondary/50 rounded-xl text-center text-muted-foreground text-sm italic">
                Audio coming soon for this reading.
             </div>
           )}

           {/* Chapter Chips */}
           <div>
             <h3 className="text-lg font-serif font-bold mb-4 flex items-center gap-2">
               <Book className="w-5 h-5 text-primary" />
               Chapters included
             </h3>
             <div className="flex flex-wrap gap-3">
               {reading.chapters?.map((chapter, i) => (
                 <div key={i} className="px-4 py-2 bg-background border border-border rounded-lg text-sm font-medium text-foreground hover:border-primary/50 transition-colors cursor-default">
                   {chapter}
                 </div>
               ))}
             </div>
           </div>
        </div>
      </div>
      
      {/* Reflection Prompt */}
      <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 md:p-8 text-center">
        <h3 className="text-xl font-serif font-bold text-primary mb-2">Reflection</h3>
        <p className="text-muted-foreground mb-4">"How does this passage speak to your current season of life?"</p>
        <button className="text-sm font-bold text-primary hover:underline">
           Write a private note
        </button>
      </div>
    </div>
  );
}
