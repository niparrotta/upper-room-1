import { motion, AnimatePresence } from "framer-motion";
import { useMilestone, type MilestoneType } from "@/contexts/MilestoneContext";
import { getMilestoneImagePath } from "@/components/BadgePng";

function getMilestoneContent(m: MilestoneType): { title: string; sub: string } {
  if (m.kind === "bible_complete") {
    return {
      title: "You completed the Bible",
      sub: "Begin again.",
    };
  }

  if (m.kind === "completions") {
    const map: Record<number, { title: string; sub: string }> = {
      3:  { title: "Three times through",        sub: "The Word is taking root." },
      10: { title: "Ten times through",           sub: "Deep waters." },
      33: { title: "Thirty-three times through",  sub: "His Word has made its home in you." },
    };
    return map[m.count] ?? { title: `${m.count} times through`, sub: "Faithfulness compounding." };
  }

  if (m.kind === "books") {
    const map: Record<number, { title: string; sub: string }> = {
      1:  { title: "First book complete",       sub: "You have begun." },
      10: { title: "Ten books complete",         sub: "The Word is becoming familiar." },
      33: { title: "Thirty-three books",         sub: "Halfway through the whole Bible." },
    };
    return map[m.count] ?? { title: `${m.count} books complete`, sub: "A faithful reader." };
  }

  if (m.kind === "days") {
    const map: Record<number, { title: string; sub: string }> = {
      7:   { title: "Seven days",         sub: "A week of faithfulness." },
      14:  { title: "Fourteen days",      sub: "You keep returning." },
      21:  { title: "Twenty-one days",    sub: "A habit is forming." },
      33:  { title: "Thirty-three days",  sub: "Roots are growing." },
      66:  { title: "Sixty-six days",     sub: "You have stayed." },
      100: { title: "One hundred days",   sub: "A life marked by consistency." },
    };
    if (map[m.days]) return map[m.days];
    return { title: `${m.days} days`, sub: "Still returning." };
  }

  if (m.kind === "time") {
    const map: Record<number, { title: string; sub: string }> = {
      1:   { title: "One hour",            sub: "The first hour." },
      5:   { title: "Five hours",          sub: "You keep showing up." },
      10:  { title: "Ten hours",           sub: "Time well spent." },
      25:  { title: "Twenty-five hours",   sub: "A growing devotion." },
      50:  { title: "Fifty hours",         sub: "Half a hundred hours in His presence." },
      100: { title: "One hundred hours",   sub: "A life marked by time with FATHER." },
    };
    return map[m.hours] ?? { title: `${m.hours} hours`, sub: "Deep time in the Word." };
  }

  if (m.kind === "encouragement") {
    const map: Record<number, { title: string; sub: string }> = {
      1:   { title: "First encouragement sent",       sub: "You reached out." },
      10:  { title: "Ten encouragements sent",        sub: "A generous spirit." },
      33:  { title: "Thirty-three encouragements",    sub: "You lift others." },
      66:  { title: "Sixty-six encouragements",       sub: "Faithfulness in giving." },
      100: { title: "One hundred encouragements",     sub: "A servant heart." },
    };
    return map[m.count] ?? { title: `${m.count} encouragements sent`, sub: "Generosity compounding." };
  }

  if (m.kind === "invite") {
    const map: Record<number, { title: string; sub: string }> = {
      1:   { title: "First friend connected",  sub: "The journey is better together." },
      3:   { title: "Three friends",           sub: "A small circle of faithfulness." },
      10:  { title: "Ten friends",             sub: "A growing community." },
      33:  { title: "Thirty-three friends",    sub: "You are building something." },
      66:  { title: "Sixty-six friends",       sub: "A people gathered." },
      100: { title: "One hundred friends",     sub: "Community takes root." },
    };
    return map[m.count] ?? { title: `${m.count} friends connected`, sub: "Community deepening." };
  }

  if (m.kind === "level_up") {
    return {
      title: `You are now a ${m.levelName}`,
      sub: "You've reached a new level on your journey.",
    };
  }

  return { title: "", sub: "" };
}

export function MilestoneOverlay() {
  const { currentMilestone, dismissCurrent } = useMilestone();

  return (
    <>
      <AnimatePresence>
        {currentMilestone && (
          currentMilestone.kind === "level_up"
            ? <LevelUpOverlay milestone={currentMilestone} onDismiss={dismissCurrent} />
            : (
              <motion.div
                key={`${currentMilestone.kind}-${JSON.stringify(currentMilestone)}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: "easeInOut" }}
                className="fixed inset-0 z-[200] flex items-center justify-center cursor-pointer"
                style={{ background: "rgba(8, 12, 24, 0.97)" }}
                onClick={dismissCurrent}
                data-testid="milestone-overlay"
              >
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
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
                        background: "linear-gradient(to bottom, transparent, rgba(212, 175, 55, 0.5))",
                      }}
                    />
                  </div>

                  <MilestoneIcon milestone={currentMilestone} />

                  <MilestoneText milestone={currentMilestone} />

                  <div
                    className="mt-6 text-xs tracking-widest uppercase cursor-pointer"
                    style={{ color: "rgba(255,255,255,0.2)" }}
                    onClick={dismissCurrent}
                  >
                    tap to continue
                  </div>
                </motion.div>
              </motion.div>
            )
        )}
      </AnimatePresence>

    </>
  );
}

function MilestoneIcon({ milestone }: { milestone: MilestoneType }) {
  const count = 'count' in milestone ? milestone.count : undefined;
  const days  = 'days'  in milestone ? milestone.days  : undefined;
  const hours = 'hours' in milestone ? milestone.hours : undefined;
  const imgSrc = getMilestoneImagePath(milestone.kind, count, days, hours);

  return (
    <motion.div
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.7, delay: 0.35, ease: "easeOut" }}
      className="mb-8 flex items-center justify-center relative"
      style={{ width: 120, height: 120 }}
    >
      {/* Soft diffused radial glow */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, delay: 0.5, ease: "easeOut" }}
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at 50% 50%, rgba(212,175,55,0.32) 0%, rgba(212,175,55,0.08) 45%, transparent 72%)',
          transform: 'scale(1.7)',
          pointerEvents: 'none',
        }}
      />
      <img
        src={imgSrc}
        alt=""
        draggable={false}
        style={{
          width: 112,
          height: 112,
          objectFit: 'contain',
          display: 'block',
          opacity: 1,
          position: 'relative',
        }}
      />
    </motion.div>
  );
}

function MilestoneText({ milestone }: { milestone: MilestoneType }) {
  const { title, sub } = getMilestoneContent(milestone);
  return (
    <>
      <motion.h1
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.5 }}
        className="text-2xl font-light tracking-wide leading-snug"
        style={{ color: "rgba(255,255,255,0.95)" }}
      >
        {title}
      </motion.h1>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.75 }}
        className="mt-4 text-sm font-light tracking-wider"
        style={{ color: "rgba(212,175,55,0.7)" }}
      >
        {sub}
      </motion.p>
    </>
  );
}

// Map Tailwind text-color classes to actual CSS color values for inline styles.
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

// Ordered title names matching the real title progression (server/achievements.ts).
// These are the same keys used as levelKey in checkLevelMilestone.
const TITLE_ORDER = [
  "Seeker",
  "Listener",
  "Disciple",
  "Builder",
  "Shepherd",
  "Steward",
  "Elder",
  "Overcomer",
];

function LevelUpOverlay({
  milestone,
  onDismiss,
}: {
  milestone: Extract<MilestoneType, { kind: "level_up" }>;
  onDismiss: () => void;
}) {
  const accentColor = getLevelCssColor(milestone.levelColor);
  const levelIndex = TITLE_ORDER.indexOf(milestone.levelKey);

  return (
    <motion.div
      key={`level_up-${milestone.levelKey}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, ease: "easeInOut" }}
      className="fixed inset-0 z-[200] flex items-center justify-center cursor-pointer"
      style={{ background: "rgba(8, 12, 24, 0.97)" }}
      onClick={onDismiss}
      data-testid="milestone-overlay"
    >
      {/* Radial glow behind the whole panel */}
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
        {/* Top line */}
        <div className="mb-10">
          <div
            className="w-px mx-auto"
            style={{
              height: "60px",
              background: `linear-gradient(to bottom, transparent, ${accentColor}80)`,
            }}
          />
        </div>

        {/* Animated badge circle */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.35, ease: "easeOut" }}
          className="mb-8 flex items-center justify-center relative"
          style={{ width: 120, height: 120 }}
        >
          {/* Glow */}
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
          {/* Circle badge */}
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
            {/* Level number inside badge */}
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

        {/* Label above title */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.45 }}
          className="text-xs tracking-widest uppercase mb-3"
          style={{ color: `${accentColor}99` }}
        >
          New Level
        </motion.p>

        {/* Title — level name */}
        <motion.h1
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.55 }}
          className="text-3xl font-light tracking-wide leading-snug"
          style={{ color: "rgba(255,255,255,0.95)" }}
        >
          {milestone.levelName}
        </motion.h1>

        {/* Sub */}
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
          onClick={onDismiss}
        >
          tap to continue
        </div>
      </motion.div>
    </motion.div>
  );
}
