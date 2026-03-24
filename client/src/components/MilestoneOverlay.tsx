import { motion, AnimatePresence } from "framer-motion";
import { useMilestone, type MilestoneType } from "@/contexts/MilestoneContext";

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

  return { title: "", sub: "" };
}

export function MilestoneOverlay() {
  const { currentMilestone, dismissCurrent } = useMilestone();

  return (
    <AnimatePresence>
      {currentMilestone && (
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

            <MilestoneIcon kind={currentMilestone.kind} />

            <MilestoneText milestone={currentMilestone} />

            <div
              className="mt-16 text-xs tracking-widest uppercase"
              style={{ color: "rgba(255,255,255,0.2)" }}
            >
              tap to continue
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MilestoneIcon({ kind }: { kind: MilestoneType["kind"] }) {
  if (kind === "bible_complete" || kind === "completions") {
    return (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
        className="mb-8"
      >
        <svg width="36" height="44" viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M18 2 L18 42 M6 14 L30 14"
            stroke="rgba(212,175,55,0.8)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </motion.div>
    );
  }

  if (kind === "books") {
    return (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
        className="mb-8"
      >
        <svg width="38" height="32" viewBox="0 0 38 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M2 28 L2 4 Q2 2 4 2 L18 2 L18 28 L4 28 Q2 28 2 26 Z"
            stroke="rgba(212,175,55,0.8)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M36 28 L36 4 Q36 2 34 2 L18 2 L18 28 L34 28 Q36 28 36 26 Z"
            stroke="rgba(212,175,55,0.8)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            fill="none"
          />
          <line x1="18" y1="2" x2="18" y2="28" stroke="rgba(212,175,55,0.5)" strokeWidth="1" />
        </svg>
      </motion.div>
    );
  }

  if (kind === "days") {
    return (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
        className="mb-8"
      >
        <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="18" cy="18" r="14" stroke="rgba(212,175,55,0.7)" strokeWidth="1.5" />
          <circle cx="18" cy="18" r="3" fill="rgba(212,175,55,0.8)" />
        </svg>
      </motion.div>
    );
  }

  if (kind === "encouragement") {
    return (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
        className="mb-8"
      >
        <svg width="36" height="32" viewBox="0 0 36 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M18 28 C18 28 3 19 3 11 C3 6.5 6.5 3 11 3 C14 3 16.5 4.5 18 7 C19.5 4.5 22 3 25 3 C29.5 3 33 6.5 33 11 C33 19 18 28 18 28 Z"
            stroke="rgba(212,175,55,0.8)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </motion.div>
    );
  }

  if (kind === "invite") {
    return (
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
        className="mb-8"
      >
        <svg width="40" height="32" viewBox="0 0 40 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="15" cy="11" r="6" stroke="rgba(212,175,55,0.8)" strokeWidth="1.5" fill="none" />
          <path
            d="M2 30 C2 22 8 18 15 18 C22 18 28 22 28 30"
            stroke="rgba(212,175,55,0.8)"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
          <line x1="32" y1="8" x2="32" y2="20" stroke="rgba(212,175,55,0.6)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="26" y1="14" x2="38" y2="14" stroke="rgba(212,175,55,0.6)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
      className="mb-8"
    >
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M18 4 L20.9 13.1 H30.5 L22.8 18.9 L25.7 28 L18 22.2 L10.3 28 L13.2 18.9 L5.5 13.1 H15.1 Z"
          stroke="rgba(212,175,55,0.7)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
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
