import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from "react";

export type MilestoneType =
  | { kind: "bible_complete"; count: number }
  | { kind: "completions"; count: number }
  | { kind: "books"; count: number }
  | { kind: "days"; days: number }
  | { kind: "time"; hours: number }
  | { kind: "encouragement"; count: number }
  | { kind: "invite"; count: number };

interface MilestoneContextValue {
  currentMilestone: MilestoneType | null;
  dismissCurrent: () => void;
  notifyBibleCompleted: (completionCount: number) => void;
  checkJourneyMilestones: (journeyDaysCompleted: number, totalSeconds: number) => void;
  checkBookMilestones: (booksInCurrentCycle: number, cycleNumber: number) => void;
  checkActionMilestones: (encouragementsSent: number, acceptedFriendsCount: number) => void;
}

const MILESTONE_UNLOCKED_KEY = "milestone_unlocked_v1";
const MILESTONE_LAST_BIBLE_KEY = "milestone_last_bible_completions_v1";

// Completion milestones: tracks full Bible cycle completions (66 books = 1 cycle).
//
// Tier structure:
//   Early:       1 (First Completion), 3, 5, 10, 33
//   Mid:         66, 100
//   Long-term:   150, 222, 333
//   Deep:        500, 777, 1000
//   Infinite:    1500, 2000, 2500, ... (+500 every step after 1000)
//
// 5 completions is tracked and permanently marked as seen so it does not
// appear out of order later, but intentionally excluded from triggering a popup.
// All other milestones trigger normally.
//
// This list must not include 1 — the "First Completion" fires via a dedicated
// bible_complete screen, not through this threshold array.
//
// IMPORTANT: Do not modify this logic to affect consistency, time, or streak systems.
const COMPLETION_FIXED_THRESHOLDS = [3, 5, 10, 33, 66, 100, 150, 222, 333, 500, 777, 1000];
const COMPLETION_NO_TRIGGER = new Set([5]);

/**
 * Returns all completion milestone thresholds up to and including `upTo`.
 * Fixed thresholds cover early through deep stages.
 * After 1000 the system scales indefinitely in +500 increments (1500, 2000, ...).
 * Does not affect streak, consistency, or time milestone systems.
 */
function getCompletionThresholds(upTo: number): number[] {
  const result = [...COMPLETION_FIXED_THRESHOLDS];
  // Infinite scaling: +500 after 1000
  let next = 1500;
  while (next <= upTo) {
    result.push(next);
    next += 500;
  }
  return result;
}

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

// Book milestones: based on distinct books fully completed in the CURRENT Bible cycle.
// Uses cycle-aware localStorage keys (e.g. "books_2_10") so milestones re-trigger on
// each new cycle. 66 books is intentionally excluded — completing all 66 books belongs
// exclusively to the full Bible completion system, not this book milestone system.
// IMPORTANT: Do not modify this to affect consistency, time, or full-Bible-completion systems.
const BOOK_MILESTONE_THRESHOLDS = [1, 10, 33];

// Consistency milestones: fixed early/mid/long-term set, then +500 indefinitely after 2000.
// A "consistency day" only counts when all required chapters for that day are fully completed.
const CONSISTENCY_FIXED_THRESHOLDS = [
  3, 7, 14, 21, 33, 66, 100,
  150, 222, 300, 365,
  500, 777, 1000, 1500, 2000,
];

// Encouragement milestones: based on total encouragements sent to friends.
// Celebrates outward generosity. After 1000 scales in +500 increments.
const ENCOURAGEMENT_FIXED_THRESHOLDS = [1, 10, 33, 66, 100, 150, 222, 333, 500, 777, 1000];

// Invite milestones: based on total accepted friend connections.
// Celebrates community growth. After 100 scales in +100 increments.
const INVITE_FIXED_THRESHOLDS = [1, 3, 10, 33, 66, 100];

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
 * Returns all encouragement milestone thresholds up to and including `upTo`.
 * Fixed thresholds cover the main encouragement milestones.
 * After 1000 the system scales indefinitely in +500 increments.
 */
function getEncouragementThresholds(upTo: number): number[] {
  const result = [...ENCOURAGEMENT_FIXED_THRESHOLDS];
  let next = 1500;
  while (next <= upTo) {
    result.push(next);
    next += 500;
  }
  return result;
}

/**
 * Returns all invite milestone thresholds up to and including `upTo`.
 * Fixed thresholds cover the main friend-connection milestones.
 * After 100 the system scales indefinitely in +100 increments.
 */
function getInviteThresholds(upTo: number): number[] {
  const result = [...INVITE_FIXED_THRESHOLDS];
  let next = 200;
  while (next <= upTo) {
    result.push(next);
    next += 100;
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
  const actionCheckedRef = useRef<{ encouragements: number; invites: number }>({ encouragements: -1, invites: -1 });

  const enqueue = useCallback((items: MilestoneType[]) => {
    if (items.length === 0) return;
    setQueue((q) => [...q, ...items]);
  }, []);

  const dismissCurrent = useCallback(() => {
    setQueue((q) => q.slice(1));
  }, []);

  // -------------------------------------------------------------------------
  // Bible completion milestones
  //
  // Every new Bible completion queues a "bible_complete" screen — count=1 is
  // the "First Completion" moment. No 66-books logic exists here.
  //
  // Completion-count milestones are checked using the shared
  // getHighestReachedMilestone helper via getCompletionThresholds(completionCount),
  // which generates the full threshold list including +500 infinite scaling after
  // 1000. Rules:
  //   - All newly crossed thresholds are marked seen in one pass.
  //   - Only the single highest crossed threshold can show a popup.
  //   - 5 completions is in COMPLETION_NO_TRIGGER: it is marked seen but
  //     intentionally produces no popup screen.
  // -------------------------------------------------------------------------
  const notifyBibleCompleted = useCallback(
    (completionCount: number) => {
      const lastSeen = lastBibleRef.current;
      if (completionCount <= lastSeen) return;

      const toQueue: MilestoneType[] = [];

      // Queue a bible_complete screen for each newly finished cycle.
      for (let i = lastSeen + 1; i <= completionCount; i++) {
        toQueue.push({ kind: "bible_complete", count: i });
      }

      // Determine the highest newly crossed completion milestone.
      // getCompletionThresholds dynamically generates the full list including
      // +500 scaling after 1000, so users with any completion count are covered.
      // getHighestReachedMilestone marks all crossed thresholds as seen and
      // returns only the highest one. If that highest is in COMPLETION_NO_TRIGGER
      // (currently: 5), no popup is shown but it is still permanently marked seen.
      const highestCompletion = getHighestReachedMilestone(
        completionCount,
        getCompletionThresholds(completionCount),
        "completions",
      );
      if (highestCompletion !== null && !COMPLETION_NO_TRIGGER.has(highestCompletion)) {
        toQueue.push({ kind: "completions", count: highestCompletion });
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

  // -------------------------------------------------------------------------
  // Book milestones: 1 book, 10 books, 33 books in the current Bible cycle.
  //
  // Cycle-aware key prefix ("books_${cycleNumber}") ensures these milestones
  // re-trigger on each new Bible cycle when currentRunNumber increments.
  // 66 books is intentionally excluded — that moment is owned by the full
  // Bible completion system (bible_complete + completions kinds).
  // This function does not affect consistency, time, or full-Bible-completion logic.
  // -------------------------------------------------------------------------
  const checkBookMilestones = useCallback(
    (booksInCurrentCycle: number, cycleNumber: number) => {
      const keyPrefix = `books_${cycleNumber}`;
      const highest = getHighestReachedMilestone(booksInCurrentCycle, BOOK_MILESTONE_THRESHOLDS, keyPrefix);
      if (highest !== null) {
        enqueue([{ kind: "books", count: highest }]);
      }
    },
    [enqueue],
  );

  // -------------------------------------------------------------------------
  // Action milestones: Encouragements sent + Accepted friend connections.
  //
  // Encouragements: uses ENCOURAGEMENT_FIXED_THRESHOLDS (1, 10, 33, ..., 1000)
  // with +500 infinite scaling. Celebrates outward generosity.
  //
  // Invites: uses INVITE_FIXED_THRESHOLDS (1, 3, 10, ..., 100) with +100
  // infinite scaling. Celebrates community growth via accepted connections.
  //
  // Both use getHighestReachedMilestone so only the highest newly crossed
  // threshold surfaces — all crossed thresholds are still marked seen.
  // This function does not affect consistency, time, or book milestone systems.
  // -------------------------------------------------------------------------
  const checkActionMilestones = useCallback(
    (encouragementsSent: number, acceptedFriendsCount: number) => {
      const prev = actionCheckedRef.current;
      if (prev.encouragements === encouragementsSent && prev.invites === acceptedFriendsCount) return;
      actionCheckedRef.current = { encouragements: encouragementsSent, invites: acceptedFriendsCount };

      const toQueue: MilestoneType[] = [];

      const highestEncouragement = getHighestReachedMilestone(
        encouragementsSent,
        getEncouragementThresholds(encouragementsSent),
        "encouragement",
      );
      if (highestEncouragement !== null) {
        toQueue.push({ kind: "encouragement", count: highestEncouragement });
      }

      const highestInvite = getHighestReachedMilestone(
        acceptedFriendsCount,
        getInviteThresholds(acceptedFriendsCount),
        "invite",
      );
      if (highestInvite !== null) {
        toQueue.push({ kind: "invite", count: highestInvite });
      }

      enqueue(toQueue);
    },
    [enqueue],
  );

  const currentMilestone = queue[0] ?? null;

  return (
    <MilestoneContext.Provider
      value={{ currentMilestone, dismissCurrent, notifyBibleCompleted, checkJourneyMilestones, checkBookMilestones, checkActionMilestones }}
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
