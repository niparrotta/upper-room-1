import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMilestone, type MilestoneType } from "@/contexts/MilestoneContext";
import { getMilestoneImagePath } from "@/components/BadgePng";
import { Share2 } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";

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

function getMilestoneShareData(m: MilestoneType): { title: string; subtext: string; hours?: string } {
  const { title } = getMilestoneContent(m);
  const subtext = "Consistency over intensity";

  if (m.kind === "days") {
    return { title: `${m.days} Day Path`, subtext };
  }
  if (m.kind === "time") {
    return { title, subtext, hours: `${m.hours} hours in the Word` };
  }
  return { title, subtext };
}

export function MilestoneOverlay() {
  const { currentMilestone, dismissCurrent } = useMilestone();
  const [showShare, setShowShare] = useState(false);

  const shareData = currentMilestone ? getMilestoneShareData(currentMilestone) : null;

  return (
    <>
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

              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 1.0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowShare(true);
                }}
                className="mt-8 flex items-center gap-2 px-5 py-2.5 rounded-full transition-all"
                style={{
                  background: "rgba(212,175,55,0.12)",
                  border: "1px solid rgba(212,175,55,0.3)",
                  color: "rgba(212,175,55,0.85)",
                  fontSize: 13,
                  letterSpacing: 1,
                }}
                data-testid="button-share-milestone"
              >
                <Share2 style={{ width: 14, height: 14 }} />
                Share
              </motion.button>

              <div
                className="mt-6 text-xs tracking-widest uppercase cursor-pointer"
                style={{ color: "rgba(255,255,255,0.2)" }}
                onClick={dismissCurrent}
              >
                tap to continue
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {shareData && (
        <ShareCard
          open={showShare}
          onOpenChange={setShowShare}
          cardType="milestone"
          milestoneTitle={shareData.title}
          milestoneSubtext={shareData.subtext}
          milestoneHours={shareData.hours}
        />
      )}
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
