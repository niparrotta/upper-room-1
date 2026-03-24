import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from "react";

export type MilestoneType =
  | { kind: "bible_complete"; count: number }
  | { kind: "completions"; count: number }
  | { kind: "days"; days: number }
  | { kind: "time"; hours: number };

interface MilestoneContextValue {
  currentMilestone: MilestoneType | null;
  dismissCurrent: () => void;
  notifyBibleCompleted: (completionCount: number) => void;
  checkJourneyMilestones: (journeyDaysCompleted: number, totalSeconds: number) => void;
}

const MILESTONE_UNLOCKED_KEY = "milestone_unlocked_v1";
const MILESTONE_LAST_BIBLE_KEY = "milestone_last_bible_completions_v1";

const COMPLETION_THRESHOLDS = [3, 10, 33];

// Time milestones: based on total lifetime scripture listening time in hours.
// Only counts time when audio is actively playing and scripture is progressing.
// Paused audio, idle states, and forward scrubbing do not count.
// After 2000 hours the system scales indefinitely in +500 increments.
const TIME_FIXED_THRESHOLDS_HOURS = [
  1, 3, 10, 24,
  33, 72, 100,
  222, 300, 365,
  500, 777, 1000, 1500, 2000,
];

// Consistency milestones: fixed early/mid/long-term set, then +500 indefinitely after 2000.
// A "consistency day" only counts when all required chapters for that day are fully completed.
const CONSISTENCY_FIXED_THRESHOLDS = [
  3, 7, 14, 21, 33, 66, 100,
  150, 222, 300, 365,
  500, 777, 1000, 1500, 2000,
];

// ---------------------------------------------------------------------------
// Shared milestone helpers (reusable for Time, Completion, Action milestones)
// ---------------------------------------------------------------------------

function getUnlockedSet(): Set<string> {
  try {
    const stored = localStorage.getItem(MILESTONE_UNLOCKED_KEY);
    if (stored) return new Set(JSON.parse(stored));
  } catch {}
  return new Set();
}

function markUnlocked(key: string): void {
  const set = getUnlockedSet();
  set.add(key);
  localStorage.setItem(MILESTONE_UNLOCKED_KEY, JSON.stringify([...set]));
}

function isUnlocked(key: string): boolean {
  return getUnlockedSet().has(key);
}

function unlockMilestone(key: string): boolean {
  if (isUnlocked(key)) return false;
  markUnlocked(key);
  return true;
}

/**
 * Returns all time milestone thresholds (in hours) up to and including `upTo`.
 * Fixed thresholds cover early/mid/deep/long-term listening stages.
 * After 2000 hours the system scales indefinitely in +500 increments.
 * Does not affect streak, consistency, or completion milestone systems.
 */
function getTimeThresholds(upTo: number): number[] {
  const result = [...TIME_FIXED_THRESHOLDS_HOURS];
  // Infinite scaling: +500 after 2000 hours
  let next = 2500;
  while (next <= upTo) {
    result.push(next);
    next += 500;
  }
  return result;
}

/**
 * Returns all consistency milestone thresholds up to and including `upTo`.
 * Fixed thresholds cover early/mid/long-term stages.
 * After 2000 the system scales indefinitely in +500 increments.
 */
function getConsistencyThresholds(upTo: number): number[] {
  const result = [...CONSISTENCY_FIXED_THRESHOLDS];
  // Infinite scaling: +500 after 2000
  let next = 2500;
  while (next <= upTo) {
    result.push(next);
    next += 500;
  }
  return result;
}

/**
 * Core reusable helper: given a current value and a sorted list of thresholds,
 * returns the single highest threshold the user has newly crossed.
 *
 * Rule: if the user crosses multiple thresholds at once (e.g. from a data sync
 * or a jump in value), only the highest is surfaced. All crossed thresholds are
 * still marked as seen so they do not repeat later.
 *
 * @param currentValue  The user's current count/days/hours.
 * @param thresholds    Ordered list of milestone values to check.
 * @param keyPrefix     Namespace prefix for localStorage deduplication keys.
 * @returns The highest newly-crossed threshold, or null if none.
 */
function getHighestReachedMilestone(
  currentValue: number,
  thresholds: number[],
  keyPrefix: string,
): number | null {
  const newlyReached: number[] = thresholds.filter(
    (t) => currentValue >= t && !isUnlocked(`${keyPrefix}_${t}`),
  );

  if (newlyReached.length === 0) return null;

  // Mark every newly crossed threshold as seen so they never repeat.
  for (const t of newlyReached) {
    markUnlocked(`${keyPrefix}_${t}`);
  }

  // Surface only the highest one.
  return Math.max(...newlyReached);
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const MilestoneContext = createContext<MilestoneContextValue | null>(null);

export function MilestoneProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<MilestoneType[]>([]);
  const lastBibleRef = useRef<number>(
    parseInt(localStorage.getItem(MILESTONE_LAST_BIBLE_KEY) || "0", 10),
  );
  const journeyCheckedRef = useRef<{ days: number; seconds: number }>({ days: -1, seconds: -1 });

  const enqueue = useCallback((items: MilestoneType[]) => {
    if (items.length === 0) return;
    setQueue((q) => [...q, ...items]);
  }, []);

  const dismissCurrent = useCallback(() => {
    setQueue((q) => q.slice(1));
  }, []);

  // -------------------------------------------------------------------------
  // Bible completion milestones
  // Each completion always shows a "bible_complete" screen.
  // Multi-completion milestones (3, 10, 33 cycles) are one-time only.
  // -------------------------------------------------------------------------
  const notifyBibleCompleted = useCallback(
    (completionCount: number) => {
      const lastSeen = lastBibleRef.current;
      if (completionCount <= lastSeen) return;

      const toQueue: MilestoneType[] = [];

      for (let i = lastSeen + 1; i <= completionCount; i++) {
        toQueue.push({ kind: "bible_complete", count: i });
        if (COMPLETION_THRESHOLDS.includes(i)) {
          const key = `completions_${i}`;
          if (unlockMilestone(key)) {
            toQueue.push({ kind: "completions", count: i });
          }
        }
      }

      lastBibleRef.current = completionCount;
      localStorage.setItem(MILESTONE_LAST_BIBLE_KEY, String(completionCount));
      enqueue(toQueue);
    },
    [enqueue],
  );

  // -------------------------------------------------------------------------
  // Journey milestones: Consistency days + Time
  //
  // Consistency: only the highest newly crossed threshold is shown. If the
  // user jumps across multiple thresholds (e.g. from a sync), all are marked
  // seen but only the highest surfaces.
  //
  // Time: same one-time unlock approach via unlockMilestone.
  // -------------------------------------------------------------------------
  const checkJourneyMilestones = useCallback(
    (journeyDaysCompleted: number, totalSeconds: number) => {
      const prev = journeyCheckedRef.current;
      if (prev.days === journeyDaysCompleted && prev.seconds === totalSeconds) return;
      journeyCheckedRef.current = { days: journeyDaysCompleted, seconds: totalSeconds };

      const toQueue: MilestoneType[] = [];
      const totalHours = totalSeconds / 3600;

      // Consistency milestone: compute the full threshold list for this value,
      // then surface only the single highest newly crossed threshold.
      const dayThresholds = getConsistencyThresholds(journeyDaysCompleted);
      const highestDay = getHighestReachedMilestone(journeyDaysCompleted, dayThresholds, "days");
      if (highestDay !== null) {
        toQueue.push({ kind: "days", days: highestDay });
      }

      // Time milestones: based on total lifetime scripture listening hours.
      // If multiple thresholds are newly crossed at once (e.g. from a sync),
      // only the highest is shown — lower ones are still marked seen so they
      // never surface out of order. Uses the same reusable helper as consistency.
      // This block does not affect streaks or any other milestone system.
      const timeThresholds = getTimeThresholds(totalHours);
      const highestTime = getHighestReachedMilestone(totalHours, timeThresholds, "time");
      if (highestTime !== null) {
        toQueue.push({ kind: "time", hours: highestTime });
      }

      enqueue(toQueue);
    },
    [enqueue],
  );

  const currentMilestone = queue[0] ?? null;

  return (
    <MilestoneContext.Provider
      value={{ currentMilestone, dismissCurrent, notifyBibleCompleted, checkJourneyMilestones }}
    >
      {children}
    </MilestoneContext.Provider>
  );
}

export function useMilestone() {
  const ctx = useContext(MilestoneContext);
  if (!ctx) throw new Error("useMilestone must be used within MilestoneProvider");
  return ctx;
}
