import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { Check, Flame, Clock } from "lucide-react";
import { motion } from "framer-motion";

interface DayCompleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReplayToday: () => void;
  bookName?: string;
  bookImage?: string;
  bookImagePosition?: string;
  dayNumber?: number;
  streak?: number;
  minutesToday?: number;
}

const PARTICLE_COUNT = 10;

const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
  id: i,
  angle: (i / PARTICLE_COUNT) * 360,
  distance: 36 + Math.random() * 28,
  delay: 0.65 + i * 0.045,
  size: 3 + Math.random() * 3,
}));

export function DayCompleteModal({
  open,
  onOpenChange,
  onReplayToday,
  bookName,
  bookImage,
  bookImagePosition = "center center",
  dayNumber,
  streak,
  minutesToday,
}: DayCompleteModalProps) {
  const { t } = useTranslation();

  const handleReplay = () => {
    onReplayToday();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-sm p-0 overflow-hidden border-primary/20 bg-[hsl(220,35%,8%)]"
        data-testid="modal-day-complete"
      >
        {/* Book image with layered dark overlay */}
        <div className="relative h-60 overflow-hidden">
          {bookImage ? (
            <img
              src={bookImage}
              alt={bookName ?? ""}
              className="w-full h-full object-cover"
              style={{ objectPosition: bookImagePosition }}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-b from-primary/20 to-[hsl(220,35%,8%)]" />
          )}

          {/* Dark cinematic gradient */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-[hsl(220,35%,8%)]" />

          {/* Gold checkmark */}
          <div className="absolute inset-0 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1], delay: 0.1 }}
              className="relative flex items-center justify-center"
            >
              {/* Particle burst — fires after checkmark settles */}
              {particles.map((p) => {
                const rad = (p.angle * Math.PI) / 180;
                const tx = Math.cos(rad) * p.distance;
                const ty = Math.sin(rad) * p.distance;
                return (
                  <motion.span
                    key={p.id}
                    initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
                    animate={{ opacity: [0, 0.85, 0], x: tx, y: ty, scale: [0, 1, 0.3] }}
                    transition={{ duration: 0.7, delay: p.delay, ease: "easeOut" }}
                    style={{
                      position: 'absolute',
                      width: p.size,
                      height: p.size,
                      borderRadius: '50%',
                      background: 'hsl(44 65% 55%)',
                      pointerEvents: 'none',
                    }}
                  />
                );
              })}

              <div className="absolute w-20 h-20 rounded-full bg-primary/20 blur-2xl animate-pulse" />
              <div className="relative w-16 h-16 rounded-full border-2 border-primary/80 flex items-center justify-center bg-black/30 backdrop-blur-sm">
                <Check className="w-8 h-8 text-primary" strokeWidth={2.5} />
              </div>
            </motion.div>
          </div>

          {/* Book name badge bottom-left */}
          {bookName && (
            <div className="absolute bottom-3 left-4">
              <span className="text-xs text-white/50 uppercase tracking-widest font-medium">
                {bookName}
              </span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="px-7 pt-5 pb-7 space-y-5">
          {/* Title + day */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.25 }}
            className="text-center space-y-1"
          >
            <h2
              className="text-2xl font-display font-bold text-foreground tracking-tight"
              data-testid="text-day-complete-title"
            >
              {dayNumber
                ? t("dayComplete.dayNumberComplete", { day: dayNumber, defaultValue: `Day ${dayNumber} complete` })
                : t("dayComplete.title", "Today complete")}
            </h2>
            <p
              className="text-sm text-muted-foreground"
              data-testid="text-day-complete-subtitle"
            >
              {t("dayComplete.youShowedUp", "You showed up")}
            </p>
          </motion.div>

          {/* Streak badge */}
          {streak && streak > 1 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.4 }}
              className="flex justify-center"
            >
              <div className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/25">
                <Flame className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-semibold text-primary">
                  {t("dayComplete.streakDays", { count: streak, defaultValue: `${streak} day streak` })}
                </span>
              </div>
            </motion.div>
          )}

          {/* Minutes today */}
          {minutesToday && minutesToday > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.55 }}
              className="flex justify-center"
            >
              <div className="flex items-center gap-1.5 text-muted-foreground/60">
                <Clock className="w-3 h-3 text-primary/40" />
                <span className="text-xs">
                  {t("dayComplete.minutesToday", { count: minutesToday, defaultValue: `${minutesToday} min in the Word today` })}
                </span>
              </div>
            </motion.div>
          )}

          {/* Replay button */}
          <Button
            onClick={handleReplay}
            variant="outline"
            className="w-full border-primary/25 text-muted-foreground hover:bg-primary/8 hover:text-foreground hover:border-primary/50 font-normal py-5 text-sm rounded-xl transition-colors"
            data-testid="button-day-complete-replay"
          >
            {t("dayComplete.replayToday", "Replay today")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
