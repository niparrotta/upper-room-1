import { useMeditationScripts, useVoiceMeditations } from "@/hooks/use-meditations";
import { useLogProgress } from "@/hooks/use-progress";
import { useVoiceProfile } from "@/hooks/use-voice-profile";
import { Sparkles, Loader2, Play, CheckCircle, ListMusic, Moon, ChevronDown, ChevronUp, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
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
  personalizedAudioUrl?: string;
}

export default function Meditations() {
  const { data: meditations, isLoading } = useMeditationScripts();
  const { data: voiceProfile } = useVoiceProfile();
  const { data: voiceMeditations } = useVoiceMeditations();
  const logProgress = useLogProgress();
  const { toast } = useToast();
  const { isMediaCached } = useOffline();
  const { t } = useTranslation();
  const [selectedMeditation, setSelectedMeditation] = useState<SelectedMeditation | null>(null);
  const [showLoopGuide, setShowLoopGuide] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaylist, setIsPlaylist] = useState(false);

  const hasActiveVoice = voiceProfile?.status === 'ready';

  const getUserVoiceMeditation = (scriptId: number) => {
    return voiceMeditations?.find((vm: any) => vm.scriptId === scriptId && vm.status === 'ready');
  };

  const handlePlay = (meditation: { id: number; title: string; script: string; audioUrl?: string | null }, index?: number) => {
    setCurrentIndex(index ?? 0);
    setIsPlaylist(false);
    const userVoiceMeditation = hasActiveVoice ? getUserVoiceMeditation(meditation.id) : null;
    setSelectedMeditation({
      id: meditation.id,
      title: meditation.title,
      script: meditation.script,
      audioUrl: meditation.audioUrl || undefined,
      personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
    });
  };
  
  const handlePlayAll = () => {
    if (meditations && meditations.length > 0) {
      setIsPlaylist(true);
      setCurrentIndex(0);
      const first = meditations[0];
      const userVoiceMeditation = hasActiveVoice ? getUserVoiceMeditation(first.id) : null;
      setSelectedMeditation({
        id: first.id,
        title: first.title,
        script: first.script,
        audioUrl: first.audioUrl || undefined,
        personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
      });
    }
  };
  
  const handleNext = () => {
    if (!meditations) return;
    
    let nextIndex = currentIndex + 1;
    if (nextIndex >= meditations.length) {
      nextIndex = 0;
    }
    
    const next = meditations[nextIndex];
    const userVoiceMeditation = hasActiveVoice ? getUserVoiceMeditation(next.id) : null;
    setCurrentIndex(nextIndex);
    setSelectedMeditation({
      id: next.id,
      title: next.title,
      script: next.script,
      audioUrl: next.audioUrl || undefined,
      personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
    });
  };
  
  const handlePrevious = () => {
    if (meditations && currentIndex > 0) {
      const prevIndex = currentIndex - 1;
      const prev = meditations[prevIndex];
      const userVoiceMeditation = hasActiveVoice ? getUserVoiceMeditation(prev.id) : null;
      setCurrentIndex(prevIndex);
      setSelectedMeditation({
        id: prev.id,
        title: prev.title,
        script: prev.script,
        audioUrl: prev.audioUrl || undefined,
        personalizedAudioUrl: userVoiceMeditation?.audioUrl || undefined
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
    <div className="space-y-6">
      {/* Header */}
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

      {/* Loop Meditation Guide - Collapsible */}
      <Collapsible open={showLoopGuide} onOpenChange={setShowLoopGuide}>
        <Card className="bg-card border-border">
          <CardContent className="p-0">
            <CollapsibleTrigger asChild>
              <Button 
                variant="ghost" 
                className="w-full flex items-center justify-between p-4 hover:bg-muted/50"
                data-testid="button-loop-guide-toggle"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Moon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-foreground">{t('meditations.loopGuideTitle', 'How to Use Loop Meditations')}</h3>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideSubtitle', 'Let scripture transform your sleep')}</p>
                  </div>
                </div>
                {showLoopGuide ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-4 pt-2 space-y-4">
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="bg-muted/50 rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-2">{t('meditations.loopGuideStep1Title', '1. Choose Your Meditation')}</h4>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideStep1', 'Select any meditation or tap "Play All" to create a playlist. Each meditation plays 3 times before moving to the next.')}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-2">{t('meditations.loopGuideStep2Title', '2. Prepare for Sleep')}</h4>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideStep2', 'Place your phone on your nightstand with the screen facing down. Connect to a speaker or use earbuds for comfort.')}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <h4 className="font-medium text-foreground mb-2">{t('meditations.loopGuideStep3Title', '3. Let It Play All Night')}</h4>
                    <p className="text-sm text-muted-foreground">{t('meditations.loopGuideStep3', 'The playlist loops continuously. Your subconscious absorbs the truth while you rest. No action needed until morning.')}</p>
                  </div>
                </div>
                <div className="bg-primary/10 rounded-lg p-3 flex items-start gap-3">
                  <Info className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-foreground">{t('meditations.loopGuideTip', 'For best results, use this practice consistently. Science shows repeated exposure during sleep strengthens neural pathways for peace and stability.')}</p>
                </div>
              </div>
            </CollapsibleContent>
          </CardContent>
        </Card>
      </Collapsible>

      {/* Meditation List */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 bg-muted/50 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : meditations?.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-semibold mb-2">No meditations available</h3>
            <p className="text-muted-foreground">Check back soon for new content.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {meditations?.map((meditation, index) => {
            const userVoiceMeditation = hasActiveVoice ? getUserVoiceMeditation(meditation.id) : null;
            const audioUrl = userVoiceMeditation?.audioUrl || meditation.audioUrl;
            const hasAudio = !!audioUrl;

            return (
              <Card 
                key={meditation.id} 
                className="hover:shadow-md hover:border-primary/30 transition-all group cursor-pointer"
                onClick={() => hasAudio && handlePlay(meditation, index)}
                data-testid={`card-meditation-${meditation.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 group-hover:bg-primary group-hover:text-white transition-colors">
                      {hasAudio ? (
                        <Play className="w-5 h-5 fill-current" />
                      ) : (
                        <Sparkles className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground line-clamp-1 mb-1">{meditation.title}</h3>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {meditation.description || meditation.script.slice(0, 80)}...
                      </p>
                    </div>
                  </div>
                  
                  {/* Status indicators */}
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/50">
                    {hasAudio ? (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlay(meditation, index);
                        }}
                        data-testid={`button-play-meditation-${meditation.id}`}
                      >
                        <Play className="w-4 h-4 mr-1 fill-current" />
                        {t('meditations.play', 'Play')}
                      </Button>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {t('meditations.textOnly', 'Text only')}
                      </span>
                    )}
                    
                    {meditation.audioUrl && isMediaCached(meditation.audioUrl) && (
                      <div className="flex items-center gap-1 text-green-600 text-sm ml-auto">
                        <CheckCircle className="w-4 h-4" />
                        <span className="hidden sm:inline">{t('meditations.offline', 'Offline')}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Meditation Player Modal */}
      {selectedMeditation && (
        <MeditationPlayer
          title={selectedMeditation.title}
          audioUrl={selectedMeditation.audioUrl}
          personalizedAudioUrl={selectedMeditation.personalizedAudioUrl}
          script={selectedMeditation.script}
          onClose={handleClosePlayer}
          onTimeLogged={handleTimeLogged}
          isPlaylist={isPlaylist}
          currentIndex={currentIndex}
          totalItems={meditations?.length || 0}
          hasNext={meditations ? true : false}
          hasPrevious={currentIndex > 0}
          onNext={handleNext}
          onPrevious={handlePrevious}
        />
      )}
    </div>
  );
}
