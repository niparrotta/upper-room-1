import { motion, AnimatePresence } from "framer-motion";
import { useLevelUp } from "@/contexts/LevelUpContext";

const LEVEL_COLOR_MAP: Record<string, string> = {
  'text-slate-400':  '#94a3b8',
  'text-blue-400':   '#60a5fa',
  'text-green-400':  '#4ade80',
  'text-teal-400':   '#2dd4bf',
  'text-cyan-400':   '#22d3ee',
  'text-yellow-400': '#facc15',
  'text-primary':    '#d4af37',
  'text-amber-400':  '#fbbf24',
  'text-purple-400': '#c084fc',
  'text-rose-400':   '#fb7185',
};

function getLevelCssColor(tailwindClass: string): string {
  return LEVEL_COLOR_MAP[tailwindClass] ?? '#d4af37';
}

const TITLE_ORDER = [
  "Seeker","Listener","Disciple","Builder","Shepherd","Steward","Elder","Overcomer",
];

export function LevelUpOverlay() {
  const { currentLevelUp, dismissCurrent } = useLevelUp();

  if (!currentLevelUp) return null;

  const accentColor = getLevelCssColor(currentLevelUp.levelColor);
  const levelIndex = TITLE_ORDER.indexOf(currentLevelUp.levelKey);

  return (
    <AnimatePresence>
      {currentLevelUp && (
        <motion.div
          key={`level_up-${currentLevelUp.levelKey}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
          className="fixed inset-0 z-[200] flex items-center justify-center cursor-pointer"
          style={{ background: "rgba(8, 12, 24, 0.97)" }}
          onClick={dismissCurrent}
          data-testid="milestone-overlay"
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `radial-gradient(ellipse at 50% 40%, ${accentColor}18 0%, transparent 65%)`,
              pointerEvents: 'none',
            }}
          />

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.9, delay: 0.2, ease: "easeOut" }}
            className="flex flex-col items-center text-center px-10 max-w-sm select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-10">
              <div
                className="w-px mx-auto"
                style={{
                  height: "60px",
                  background: `linear-gradient(to bottom, transparent, ${accentColor}80)`,
                }}
              />
            </div>

            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.35, ease: "easeOut" }}
              className="mb-8 flex items-center justify-center relative"
              style={{ width: 120, height: 120 }}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1.2, delay: 0.5, ease: "easeOut" }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background: `radial-gradient(ellipse at 50% 50%, ${accentColor}52 0%, ${accentColor}18 45%, transparent 72%)`,
                  transform: 'scale(1.7)',
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '50%',
                  border: `2px solid ${accentColor}60`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: `radial-gradient(ellipse at 50% 40%, ${accentColor}22 0%, transparent 80%)`,
                  position: 'relative',
                }}
              >
                <span
                  style={{
                    fontFamily: 'serif',
                    fontSize: 28,
                    fontWeight: 300,
                    color: accentColor,
                    lineHeight: 1,
                    letterSpacing: '0.05em',
                  }}
                >
                  {levelIndex + 1}
                </span>
              </div>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.45 }}
              className="text-xs tracking-widest uppercase mb-3"
              style={{ color: `${accentColor}99` }}
            >
              New Level
            </motion.p>

            <motion.h1
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.55 }}
              className="text-3xl font-light tracking-wide leading-snug"
              style={{ color: "rgba(255,255,255,0.95)" }}
            >
              {currentLevelUp.levelName}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.8 }}
              className="mt-4 text-sm font-light tracking-wider"
              style={{ color: `${accentColor}b3` }}
            >
              You&apos;ve reached a new level on your journey.
            </motion.p>

            <div
              className="mt-8 text-xs tracking-widest uppercase cursor-pointer"
              style={{ color: "rgba(255,255,255,0.2)" }}
              onClick={dismissCurrent}
            >
              tap to continue
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
