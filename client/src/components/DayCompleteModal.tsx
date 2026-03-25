import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { CheckCircle } from "lucide-react";
import { motion } from "framer-motion";
import sunriseImg from "@assets/bible-sunrise.jpg";

interface DayCompleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReplayToday: () => void;
}

export function DayCompleteModal({
  open,
  onOpenChange,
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
        className="max-w-sm p-0 overflow-hidden border-primary/20 bg-card"
        data-testid="modal-day-complete"
      >
        {/* Full image with checkmark overlay — no text */}
        <div className="relative">
          <img
            src={sunriseImg}
            alt=""
            className="w-full h-64 object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent to-black/50 pointer-events-none" />

          {/* Centered gold checkmark */}
          <div className="absolute inset-0 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, ease: "easeOut", delay: 0.15 }}
              className="relative"
            >
              <div className="absolute inset-0 rounded-full bg-primary/60 blur-2xl scale-[2.5] animate-pulse" />
              <CheckCircle
                className="relative w-16 h-16 text-primary"
                strokeWidth={1.5}
              />
            </motion.div>
          </div>
        </div>

        {/* Minimal text */}
        <div className="px-8 pt-6 pb-2 text-center space-y-1">
          <h2
            className="text-xl font-display font-bold text-foreground"
            data-testid="text-day-complete-title"
          >
            {t("dayComplete.title", "Today complete")}
          </h2>
          <p
            className="text-sm text-muted-foreground"
            data-testid="text-day-complete-subtitle"
          >
            {t("dayComplete.youShowedUp", "You showed up")}
          </p>
        </div>

        {/* Single calm CTA */}
        <div className="px-8 pb-8 pt-4">
          <Button
            onClick={handleReplay}
            variant="outline"
            className="w-full border-primary/30 text-foreground/60 hover:bg-primary/5 hover:text-foreground/80 hover:border-primary/50 font-normal py-4 text-sm rounded-xl transition-colors"
            data-testid="button-day-complete-replay"
          >
            {t("dayComplete.replayToday", "Replay today")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
