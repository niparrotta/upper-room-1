import { useMeditationScripts } from "@/hooks/use-meditations";
import { useLogProgress } from "@/hooks/use-progress";
import { Sparkles, Mic, Loader2, Play, CheckCircle, Info, ChevronDown, ChevronUp, ListMusic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useOffline } from "@/hooks/use-offline";
import { MeditationPlayer } from "@/components/MeditationPlayer";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface SelectedMeditation {
  id: number;
  title: string;
  script: string;
  audioUrl?: string;
}

export default function Meditations() {
  const { data: meditations, isLoading } = useMeditationScripts();
  const logProgress = useLogProgress();
  const { toast } = useToast();
  const { isMediaCached } = useOffline();
  const { t } = useTranslation();
  const [selectedMeditation, setSelectedMeditation] = useState<SelectedMeditation | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaylist, setIsPlaylist] = useState(false);
  const [isLoopingPlaylist, setIsLoopingPlaylist] = useState(true); // Default to loop all

  const handlePlay = (meditation: { id: number; title: string; script: string; audioUrl?: string | null }, index?: number) => {
    setCurrentIndex(index ?? 0);
    setSelectedMeditation({
      id: meditation.id,
      title: meditation.title,
      script: meditation.script,
      audioUrl: meditation.audioUrl || undefined
    });
  };
  
  const handlePlayAll = () => {
    if (meditations && meditations.length > 0) {
      setIsPlaylist(true);
      setCurrentIndex(0);
      const first = meditations[0];
      setSelectedMeditation({
        id: first.id,
        title: first.title,
        script: first.script,
        audioUrl: first.audioUrl || undefined
      });
    }
  };
  
  const handleNext = () => {
    if (!meditations) return;
    
    let nextIndex = currentIndex + 1;
    
    // If we're at the end and looping is enabled, wrap to the beginning
    if (nextIndex >= meditations.length) {
      if (isLoopingPlaylist) {
        nextIndex = 0;
      } else {
        return; // Stop at the end
      }
    }
    
    const next = meditations[nextIndex];
    setCurrentIndex(nextIndex);
    setSelectedMeditation({
      id: next.id,
      title: next.title,
      script: next.script,
      audioUrl: next.audioUrl || undefined
    });
  };
  
  const handlePrevious = () => {
    if (meditations && currentIndex > 0) {
      const prevIndex = currentIndex - 1;
      const prev = meditations[prevIndex];
      setCurrentIndex(prevIndex);
      setSelectedMeditation({
        id: prev.id,
        title: prev.title,
        script: prev.script,
        audioUrl: prev.audioUrl || undefined
      });
    }
  };

  const handleClosePlayer = () => {
    setSelectedMeditation(null);
    setIsPlaylist(false);
  };

  const handleTimeLogged = (seconds: number) => {
    if (selectedMeditation && seconds > 5) {
      logProgress.mutate({
        type: "meditation",
        durationSeconds: seconds,
        meditationId: selectedMeditation.id,
      });
      toast({ title: `Logged ${Math.floor(seconds / 60)}m ${seconds % 60}s of meditation time` });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">{t('meditations.title')}</h1>
          <p className="text-muted-foreground font-serif text-lg">{t('meditations.subtitle')}</p>
        </div>

        {meditations && meditations.length > 0 && (
          <Button 
            size="lg" 
            className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 rounded-full px-6"
            onClick={handlePlayAll}
            data-testid="button-play-all-meditations"
          >
            <ListMusic className="w-5 h-5 mr-2" />
            Play All ({meditations.length})
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
             <div key={i} className="h-40 bg-white/50 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : meditations?.length === 0 ? (
        <div className="text-center py-20 bg-white/30 rounded-3xl border border-dashed border-primary/20">
          <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <Mic className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-serif font-bold mb-2">No meditations available</h3>
          <p className="text-muted-foreground max-w-sm mx-auto">Meditation scripts are coming soon. Check back later for personalized content.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {meditations?.map((meditation, index) => (
            <div key={meditation.id} className="bg-white p-6 rounded-2xl shadow-sm border border-border/60 hover:shadow-md hover:border-primary/30 transition-all group">
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                  <Sparkles className="w-5 h-5" />
                </div>
                {meditation.createdAt && (
                   <span className="text-xs text-muted-foreground font-medium bg-secondary px-2 py-1 rounded-full">
                     {formatDistanceToNow(new Date(meditation.createdAt), { addSuffix: true })}
                   </span>
                )}
              </div>
              
              <h3 className="text-lg font-bold font-serif mb-2 line-clamp-1">{meditation.title}</h3>
              <p className="text-sm text-muted-foreground line-clamp-3 mb-6 leading-relaxed">
                {meditation.description || meditation.script.slice(0, 120)}...
              </p>

              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  className="flex-1 border-primary/20 text-primary hover:bg-primary/5 group/btn"
                  onClick={() => handlePlay(meditation, index)}
                  data-testid={`button-play-meditation-${meditation.id}`}
                >
                  <Play className="w-4 h-4 mr-2 fill-current" />
                  Play
                </Button>
                {meditation.audioUrl && isMediaCached(meditation.audioUrl) && (
                  <div className="flex items-center justify-center w-10 text-green-500">
                    <CheckCircle className="w-4 h-4" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Info Button at Bottom */}
      <Collapsible open={showInfo} onOpenChange={setShowInfo}>
        <CollapsibleTrigger asChild>
          <Button 
            variant="ghost" 
            className="w-full text-muted-foreground"
            data-testid="button-meditation-info"
          >
            <Info className="w-4 h-4 mr-2" />
            {showInfo ? t('home.goBack') : t('info.whyTitle')}
            {showInfo ? <ChevronUp className="w-4 h-4 ml-2" /> : <ChevronDown className="w-4 h-4 ml-2" />}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Card className="bg-muted/30 border-border mt-2">
            <CardContent className="p-4 space-y-3">
              <div>
                <h4 className="font-medium text-primary text-sm mb-1">{t('info.whyTitle')}</h4>
                <p className="text-muted-foreground text-xs leading-relaxed">{t('info.meditationWhy')}</p>
              </div>
              <div>
                <h4 className="font-medium text-primary text-sm mb-1">{t('info.howTitle')}</h4>
                <p className="text-muted-foreground text-xs leading-relaxed">{t('info.meditationHow')}</p>
              </div>
            </CardContent>
          </Card>
        </CollapsibleContent>
      </Collapsible>

      {selectedMeditation && (
        <MeditationPlayer
          title={selectedMeditation.title}
          audioUrl={selectedMeditation.audioUrl}
          script={selectedMeditation.script}
          onClose={handleClosePlayer}
          onTimeLogged={handleTimeLogged}
          isPlaylist={isPlaylist}
          currentIndex={currentIndex}
          totalItems={meditations?.length || 0}
          hasNext={meditations ? (isLoopingPlaylist || currentIndex < meditations.length - 1) : false}
          hasPrevious={currentIndex > 0}
          onNext={handleNext}
          onPrevious={handlePrevious}
          isLoopingPlaylist={isLoopingPlaylist}
          onToggleLoopPlaylist={() => setIsLoopingPlaylist(!isLoopingPlaylist)}
        />
      )}
    </div>
  );
}
