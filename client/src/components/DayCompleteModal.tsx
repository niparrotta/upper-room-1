import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { CheckCircle } from "lucide-react";

interface DayCompleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listenTimeSeconds: number;
  chaptersCount: number;
  streak: number;
  onContinueTomorrow: () => void;
  onReplayToday: () => void;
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

          <div className="relative px-8 pt-10 pb-10 text-center">

            {/* Top: artwork check icon */}
            <div className="flex justify-center mb-5">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-primary/20 blur-lg scale-125" />
                <div className="relative w-16 h-16 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center">
                  <CheckCircle className="w-9 h-9 text-primary" />
                </div>
              </div>
            </div>

            {/* Top: title + subtitle */}
            <div className="space-y-1.5 mb-10">
              <h2 className="text-2xl font-display font-bold text-foreground" data-testid="text-day-complete-title">
                {t("dayComplete.title", "Today Complete")}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-day-complete-subtitle">
                {t("dayComplete.subtitle", "You finished today\u2019s reading.")}
              </p>
            </div>

            {/* Single action */}
            <Button
              onClick={handleReplay}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-5 text-base rounded-xl shadow-lg shadow-primary/20"
              data-testid="button-day-complete-replay"
            >
              {t("dayComplete.replayTodaysChapters", "Replay Today\u2019s Chapters")}
            </Button>

          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
