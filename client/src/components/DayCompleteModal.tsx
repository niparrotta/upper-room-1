import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { CheckCircle, Clock, BookOpen, Flame } from "lucide-react";

interface DayCompleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listenTimeSeconds: number;
  chaptersCount: number;
  streak: number;
  onContinueTomorrow: () => void;
  onReplayToday: () => void;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  if (h > 0) {
    const rem = m % 60;
    return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
  }
  return `${m}m`;
}

export function DayCompleteModal({
  open,
  onOpenChange,
  listenTimeSeconds,
  chaptersCount,
  streak,
  onContinueTomorrow,
  onReplayToday,
}: DayCompleteModalProps) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();

  const handleContinue = () => {
    onContinueTomorrow();
    onOpenChange(false);
  };

  const handleCommunity = () => {
    onOpenChange(false);
    navigate("/leaderboard");
  };

  const handleReplay = () => {
    onReplayToday();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-sm border-primary/20 bg-card p-0 overflow-hidden backdrop-blur-xl"
        data-testid="modal-day-complete"
      >
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-transparent pointer-events-none" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-primary/8 rounded-full blur-3xl pointer-events-none" />

          <div className="relative px-8 pt-10 pb-8 text-center space-y-6">
            <div className="flex justify-center">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-primary/20 blur-lg scale-125" />
                <div className="relative w-16 h-16 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center">
                  <CheckCircle className="w-9 h-9 text-primary" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-display font-bold text-foreground" data-testid="text-day-complete-title">
                {t("dayComplete.title", "Today Complete")}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-day-complete-subtitle">
                {t("dayComplete.subtitle", "You finished today\u2019s reading.")}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-background/50 border border-primary/15 rounded-xl p-3 space-y-1" data-testid="stat-listen-time">
                <Clock className="w-4 h-4 text-primary/70 mx-auto" />
                <p className="text-base font-bold text-foreground">{formatDuration(listenTimeSeconds)}</p>
                <p className="text-[10px] text-muted-foreground leading-tight">{t("dayComplete.listened", "listened")}</p>
              </div>
              <div className="bg-background/50 border border-primary/15 rounded-xl p-3 space-y-1" data-testid="stat-chapters-today">
                <BookOpen className="w-4 h-4 text-primary/70 mx-auto" />
                <p className="text-base font-bold text-foreground">{chaptersCount}</p>
                <p className="text-[10px] text-muted-foreground leading-tight">{chaptersCount === 1 ? t("dayComplete.chapter", "chapter") : t("dayComplete.chapters", "chapters")}</p>
              </div>
              <div className="bg-background/50 border border-primary/15 rounded-xl p-3 space-y-1" data-testid="stat-streak-today">
                <Flame className="w-4 h-4 text-primary/70 mx-auto" />
                <p className="text-base font-bold text-foreground">{streak}</p>
                <p className="text-[10px] text-muted-foreground leading-tight">{t("dayComplete.dayStreak", "day streak")}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <Button
                onClick={handleContinue}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-5 text-base rounded-xl shadow-lg shadow-primary/20"
                data-testid="button-day-complete-continue"
              >
                {t("dayComplete.continueTomorrow", "Continue Tomorrow")}
              </Button>
              <Button
                onClick={handleCommunity}
                variant="ghost"
                className="w-full text-sm text-muted-foreground hover:text-foreground"
                data-testid="button-day-complete-community"
              >
                {t("dayComplete.goCommunity", "Go to Community")}
              </Button>
              <Button
                onClick={handleReplay}
                variant="ghost"
                className="w-full text-sm text-muted-foreground/60 hover:text-muted-foreground"
                data-testid="button-day-complete-replay"
              >
                {t("dayComplete.replayToday", "Replay Today")}
              </Button>
            </div>

            <p className="text-[11px] text-muted-foreground/50 italic leading-snug" data-testid="text-day-complete-verse">
              {t("dayComplete.verse", '"Faith cometh by hearing." Romans 10:17')}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
