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
const TIME_THRESHOLDS_HOURS = [1, 5, 10, 25, 50, 100];

function getUnlockedSet(): Set<string> {
  try {
    const stored = localStorage.getItem(MILESTONE_UNLOCKED_KEY);
    if (stored) return new Set(JSON.parse(stored));
  } catch {}
  return new Set();
}

function unlockMilestone(key: string): boolean {
  const set = getUnlockedSet();
  if (set.has(key)) return false;
  set.add(key);
  localStorage.setItem(MILESTONE_UNLOCKED_KEY, JSON.stringify([...set]));
  return true;
}

function getConsistencyThresholds(upTo: number): number[] {
  const fixed = [7, 14, 21, 33, 66, 100];
  const result = [...fixed];
  let next = 133;
  while (next <= upTo + 32) {
    result.push(next);
    next += 33;
  }
  return result;
}

const MilestoneContext = createContext<MilestoneContextValue | null>(null);

export function MilestoneProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<MilestoneType[]>([]);
  const lastBibleRef = useRef<number>(
    parseInt(localStorage.getItem(MILESTONE_LAST_BIBLE_KEY) || "0", 10)
  );
  const journeyCheckedRef = useRef<{ days: number; seconds: number }>({ days: -1, seconds: -1 });

  const enqueue = useCallback((items: MilestoneType[]) => {
    if (items.length === 0) return;
    setQueue(q => [...q, ...items]);
  }, []);

  const dismissCurrent = useCallback(() => {
    setQueue(q => q.slice(1));
  }, []);

  const notifyBibleCompleted = useCallback((completionCount: number) => {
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
  }, [enqueue]);

  const checkJourneyMilestones = useCallback((journeyDaysCompleted: number, totalSeconds: number) => {
    const prev = journeyCheckedRef.current;
    if (prev.days === journeyDaysCompleted && prev.seconds === totalSeconds) return;
    journeyCheckedRef.current = { days: journeyDaysCompleted, seconds: totalSeconds };

    const toQueue: MilestoneType[] = [];
    const totalHours = totalSeconds / 3600;

    const dayThresholds = getConsistencyThresholds(journeyDaysCompleted);
    for (const threshold of dayThresholds) {
      if (journeyDaysCompleted >= threshold) {
        const key = `days_${threshold}`;
        if (unlockMilestone(key)) {
          toQueue.push({ kind: "days", days: threshold });
        }
      }
    }

    for (const hours of TIME_THRESHOLDS_HOURS) {
      if (totalHours >= hours) {
        const key = `time_${hours}h`;
        if (unlockMilestone(key)) {
          toQueue.push({ kind: "time", hours });
        }
      }
    }

    enqueue(toQueue);
  }, [enqueue]);

  const currentMilestone = queue[0] ?? null;

  return (
    <MilestoneContext.Provider value={{ currentMilestone, dismissCurrent, notifyBibleCompleted, checkJourneyMilestones }}>
      {children}
    </MilestoneContext.Provider>
  );
}

export function useMilestone() {
  const ctx = useContext(MilestoneContext);
  if (!ctx) throw new Error("useMilestone must be used within MilestoneProvider");
  return ctx;
}
