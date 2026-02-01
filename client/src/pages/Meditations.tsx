import { useMeditations, useCreateMeditation } from "@/hooks/use-meditations";
import { useLogProgress } from "@/hooks/use-progress";
import { Plus, Sparkles, Mic, Loader2, Play, Download, CheckCircle, Info, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
  const { data: meditations, isLoading } = useMeditations();
  const createMutation = useCreateMeditation();
  const logProgress = useLogProgress();
  const { toast } = useToast();
  const { isMediaCached } = useOffline();
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [selectedMeditation, setSelectedMeditation] = useState<SelectedMeditation | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const handlePlay = (meditation: { id: number; topic: string; script: string; audioUrl?: string | null }) => {
    setSelectedMeditation({
      id: meditation.id,
      title: meditation.topic,
      script: meditation.script,
      audioUrl: meditation.audioUrl || undefined
    });
  };

  const handleClosePlayer = () => {
    setSelectedMeditation(null);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createMutation.mutateAsync({ topic });
      setIsOpen(false);
      setTopic("");
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">{t('meditations.title')}</h1>
          <p className="text-muted-foreground font-serif text-lg">{t('meditations.subtitle')}</p>
        </div>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 rounded-full px-6">
              <Plus className="w-5 h-5 mr-2" />
              New Meditation
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-primary">Create New Meditation</DialogTitle>
              <DialogDescription className="font-serif text-base">
                What is on your heart today? Enter a topic, prayer request, or scripture, and we will generate a guided meditation for you.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Input
                  placeholder="e.g., Anxiety about work, Psalm 23, Finding peace..."
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="bg-secondary/30 border-primary/20 focus:border-primary h-12 text-lg"
                  disabled={createMutation.isPending}
                />
              </div>
              <Button 
                type="submit" 
                className="w-full bg-primary hover:bg-primary/90 h-12 text-lg font-serif"
                disabled={!topic || createMutation.isPending}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Generate Meditation
                  </>
                )}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Info Section */}
      <Collapsible open={showInfo} onOpenChange={setShowInfo}>
        <Card className="bg-card border-border">
          <CollapsibleTrigger asChild>
            <button className="w-full" data-testid="button-meditation-info">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Info className="w-5 h-5 text-primary" />
                  </div>
                  <span className="font-display font-bold text-foreground">{t('info.whyTitle')} & {t('info.howTitle')}</span>
                </div>
                {showInfo ? (
                  <ChevronUp className="w-5 h-5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-muted-foreground" />
                )}
              </CardContent>
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="px-4 pb-4 space-y-4">
              <div className="bg-muted/50 rounded-xl p-4">
                <h4 className="font-display font-bold text-primary mb-2">{t('info.whyTitle')}</h4>
                <p className="text-foreground text-sm leading-relaxed">{t('info.meditationWhy')}</p>
              </div>
              <div className="bg-muted/50 rounded-xl p-4">
                <h4 className="font-display font-bold text-primary mb-2">{t('info.howTitle')}</h4>
                <p className="text-foreground text-sm leading-relaxed">{t('info.meditationHow')}</p>
              </div>
            </div>
          </CollapsibleContent>
        </Card>
      </Collapsible>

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
          <h3 className="text-xl font-serif font-bold mb-2">No meditations yet</h3>
          <p className="text-muted-foreground max-w-sm mx-auto">Create your first personalized meditation to start building your library of peace.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {meditations?.map((meditation) => (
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
              
              <h3 className="text-lg font-bold font-serif mb-2 line-clamp-1">{meditation.topic}</h3>
              <p className="text-sm text-muted-foreground line-clamp-3 mb-6 leading-relaxed">
                {meditation.script}
              </p>

              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  className="flex-1 border-primary/20 text-primary hover:bg-primary/5 group/btn"
                  onClick={() => handlePlay(meditation)}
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

      {selectedMeditation && (
        <MeditationPlayer
          title={selectedMeditation.title}
          audioUrl={selectedMeditation.audioUrl}
          script={selectedMeditation.script}
          onClose={handleClosePlayer}
          onTimeLogged={handleTimeLogged}
        />
      )}
    </div>
  );
}
