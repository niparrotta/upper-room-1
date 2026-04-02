import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from "react";

export type MilestoneType =
  | { kind: "bible_complete"; count: number }
  | { kind: "completions"; count: number }
  | { kind: "books"; count: number }
  | { kind: "days"; days: number }
  | { kind: "time"; hours: number }
  | { kind: "encouragement"; count: number }
  | { kind: "invite"; count: number }
  | { kind: "level_up"; levelName: string; levelKey: string; levelColor: string };

interface MilestoneContextValue {
  currentMilestone: MilestoneType | null;
  dismissCurrent: () => void;
  notifyBibleCompleted: (completionCount: number) => void;
  checkJourneyMilestones: (journeyDaysCompleted: number, totalSeconds: number) => void;
  checkBookMilestones: (booksInCurrentCycle: number, cycleNumber: number) => void;
  checkActionMilestones: (encouragementsSent: number, acceptedFriendsCount: number) => void;
  checkLevelMilestone: (levelKey: string, levelName: string, levelColor: string) => void;
}

const MILESTONE_UNLOCKED_KEY = "milestone_unlocked_v1";
const MILESTONE_LAST_BIBLE_KEY = "milestone_last_bible_completions_v1";
const PROGRESS_SNAPSHOT_KEY = "milestone_progress_snapshot_v2";
const LEVEL_SEEN_KEY = "milestone_last_title_seen_v2";

const TITLE_ORDER = [
  "Seeker",
  "Listener",
  "Disciple",
  "Builder",
  "Shepherd",
  "Steward",
  "Elder",
  "Overcomer",
] as const;

function rankOfTitle(title: string): number {
  return (TITLE_ORDER as readonly string[]).indexOf(title);
}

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
  localStorage.setItem(MILESTONE_UNLOCKED_KEY, JSON.stringify(Array.from(set)));
}

function isUnlocked(key: string): boolean {
  return getUnlockedSet().has(key);
}

function unlockMilestone(key: string): boolean {
  if (isUnlocked(key)) return false;
  markUnlocked(key);
  return true;
}

// ---------------------------------------------------------------------------
// Progress snapshot: persists user progress values across sessions so that
// on a fresh device/browser, we know what was already earned vs newly earned.
// ---------------------------------------------------------------------------

interface ProgressSnapshot {
  days: number;
  hours: number;
  encouragements: number;
  invites: number;
  bibleCompletions?: number;
}

function getProgressSnapshot(): ProgressSnapshot | null {
  try {
    const raw = localStorage.getItem(PROGRESS_SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as ProgressSnapshot) : null;
  } catch { return null; }
}

function saveProgressSnapshot(s: ProgressSnapshot): void {
  try { localStorage.setItem(PROGRESS_SNAPSHOT_KEY, JSON.stringify(s)); } catch {}
}

/**
 * Silently marks all milestone thresholds at or below `maxValue` as seen in
 * localStorage, WITHOUT triggering any popup. Used to prevent replaying milestones
 * that the user earned in a previous session on a different device/browser.
 */
function silentlySeedUpTo(maxValue: number, thresholds: number[], keyPrefix: string): void {
  for (const t of thresholds) {
    if (t <= maxValue) markUnlocked(`${keyPrefix}_${t}`);
  }
}

/**
 * Returns all time milestone thresholds (in hours) up to and including `upTo`.
 * Fixed thresholds cover early/mid/deep/long-term listening stages.
 * After 2000 hours the system scales indefinitely in +500 increments.
 * Does not affect streak, consistency, or completion milestone systems.
 */
function getTimeThresholds(upTo: number): number[] {
  const result = [...TIME_FIXED_THRESHOLDS_HOURS];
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

  for (const t of newlyReached) {
    markUnlocked(`${keyPrefix}_${t}`);
  }

  return Math.max(...newlyReached);
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const MilestoneContext = createContext<MilestoneContextValue | null>(null);

export function MilestoneProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<MilestoneType[]>([]);

  // All refs. None of these read localStorage at render time — only inside
  // useCallback bodies — so re-renders never recompute state-dependent values.
  const snapshotRef = useRef<ProgressSnapshot | null>(null);

  // lastBibleRef is initialised once from localStorage (synchronous, cheap).
  const lastBibleRef = useRef<number>(
    Math.max(
      parseInt(localStorage.getItem(MILESTONE_LAST_BIBLE_KEY) || '0', 10),
      0,
    ),
  );

  const journeyCheckedRef = useRef<{ days: number; seconds: number }>({ days: -1, seconds: -1 });
  const actionCheckedRef = useRef<{ encouragements: number; invites: number }>({ encouragements: -1, invites: -1 });
  const booksCheckedRef = useRef<{ books: number; cycle: number }>({ books: -1, cycle: -1 });

  // Bootstrap flags — one per check function.
  // Rule: on the FIRST call of each session, ALWAYS silently seed all
  // currently-earned thresholds into localStorage, then return without
  // showing any popup. Milestones only fire when a value increases
  // AFTER the baseline has been established. This is unconditional —
  // it does not depend on localStorage state, snapshot presence, or any
  // flag that could change between renders. The callbacks depend only on
  // `enqueue` (stable), so they are created once and never recreated.
  const journeyBootstrappedRef = useRef(false);
  const actionBootstrappedRef = useRef(false);
  const biblesBootstrappedRef = useRef(false);
  const booksBootstrappedRef = useRef(false);

  const enqueue = useCallback((items: MilestoneType[]) => {
    if (items.length === 0) return;
    setQueue((q) => [...q, ...items]);
  }, []);

  const dismissCurrent = useCallback(() => {
    setQueue((q) => q.slice(1));
  }, []);

  // -------------------------------------------------------------------------
  // Bible completion milestones
  // First call: silently seed up to current count. Subsequent calls: fire for
  // any increase above the seeded baseline.
  // -------------------------------------------------------------------------
  const notifyBibleCompleted = useCallback(
    (completionCount: number) => {
      if (!biblesBootstrappedRef.current) {
        biblesBootstrappedRef.current = true;
        // Always seed to current value — never fire on the first call.
        lastBibleRef.current = completionCount;
        localStorage.setItem(MILESTONE_LAST_BIBLE_KEY, String(completionCount));
        silentlySeedUpTo(completionCount, getCompletionThresholds(completionCount), "completions");
        const snap = getProgressSnapshot();
        const newSnap: ProgressSnapshot = {
          days: snap?.days ?? 0,
          hours: snap?.hours ?? 0,
          encouragements: snap?.encouragements ?? 0,
          invites: snap?.invites ?? 0,
          bibleCompletions: completionCount,
        };
        saveProgressSnapshot(newSnap);
        snapshotRef.current = newSnap;
        return;
      }

      // Only fire when count actually increases above the seeded baseline.
      const lastSeen = lastBibleRef.current;
      if (completionCount <= lastSeen) return;

      const toQueue: MilestoneType[] = [];
      for (let i = lastSeen + 1; i <= completionCount; i++) {
        toQueue.push({ kind: "bible_complete", count: i });
      }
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
      const base = snapshotRef.current;
      const updated: ProgressSnapshot = {
        days: base?.days ?? 0,
        hours: base?.hours ?? 0,
        encouragements: base?.encouragements ?? 0,
        invites: base?.invites ?? 0,
        bibleCompletions: completionCount,
      };
      saveProgressSnapshot(updated);
      snapshotRef.current = updated;
      enqueue(toQueue);
    },
    [enqueue],
  );

  // -------------------------------------------------------------------------
  // Journey milestones: Consistency days + Time
  // First call: silently seed everything up to current values, return early.
  // Subsequent calls: only fire for values that increased during this session.
  // -------------------------------------------------------------------------
  const checkJourneyMilestones = useCallback(
    (journeyDaysCompleted: number, totalSeconds: number) => {
      const totalHours = totalSeconds / 3600;

      if (!journeyBootstrappedRef.current) {
        journeyBootstrappedRef.current = true;
        // Always seed to current values — never fire on the first call.
        silentlySeedUpTo(journeyDaysCompleted, getConsistencyThresholds(journeyDaysCompleted), "days");
        silentlySeedUpTo(totalHours, getTimeThresholds(totalHours), "time");
        const snap = getProgressSnapshot();
        const newSnap: ProgressSnapshot = {
          days: journeyDaysCompleted,
          hours: totalHours,
          encouragements: snap?.encouragements ?? 0,
          invites: snap?.invites ?? 0,
          bibleCompletions: snap?.bibleCompletions ?? 0,
        };
        saveProgressSnapshot(newSnap);
        snapshotRef.current = newSnap;
        journeyCheckedRef.current = { days: journeyDaysCompleted, seconds: totalSeconds };
        return;
      }

      // Only fire when values have changed since the baseline was set.
      const prev = journeyCheckedRef.current;
      if (prev.days === journeyDaysCompleted && prev.seconds === totalSeconds) return;
      journeyCheckedRef.current = { days: journeyDaysCompleted, seconds: totalSeconds };

      const toQueue: MilestoneType[] = [];
      const highestDay = getHighestReachedMilestone(journeyDaysCompleted, getConsistencyThresholds(journeyDaysCompleted), "days");
      if (highestDay !== null) toQueue.push({ kind: "days", days: highestDay });
      const highestTime = getHighestReachedMilestone(totalHours, getTimeThresholds(totalHours), "time");
      if (highestTime !== null) toQueue.push({ kind: "time", hours: highestTime });

      const base = snapshotRef.current;
      const updated: ProgressSnapshot = {
        days: journeyDaysCompleted,
        hours: totalHours,
        encouragements: base?.encouragements ?? 0,
        invites: base?.invites ?? 0,
        bibleCompletions: base?.bibleCompletions ?? 0,
      };
      saveProgressSnapshot(updated);
      snapshotRef.current = updated;
      enqueue(toQueue);
    },
    [enqueue],
  );

  // -------------------------------------------------------------------------
  // Book milestones: 1, 10, 33 books in the current Bible cycle.
  // First call: silently seed. Subsequent calls: fire for new crossings.
  // -------------------------------------------------------------------------
  const checkBookMilestones = useCallback(
    (booksInCurrentCycle: number, cycleNumber: number) => {
      const keyPrefix = `books_${cycleNumber}`;

      if (!booksBootstrappedRef.current) {
        booksBootstrappedRef.current = true;
        // Always seed to current values — never fire on the first call.
        silentlySeedUpTo(booksInCurrentCycle, BOOK_MILESTONE_THRESHOLDS, keyPrefix);
        booksCheckedRef.current = { books: booksInCurrentCycle, cycle: cycleNumber };
        return;
      }

      const prev = booksCheckedRef.current;
      if (prev.books === booksInCurrentCycle && prev.cycle === cycleNumber) return;
      booksCheckedRef.current = { books: booksInCurrentCycle, cycle: cycleNumber };

      const highest = getHighestReachedMilestone(booksInCurrentCycle, BOOK_MILESTONE_THRESHOLDS, keyPrefix);
      if (highest !== null) enqueue([{ kind: "books", count: highest }]);
    },
    [enqueue],
  );

  // -------------------------------------------------------------------------
  // Action milestones: Encouragements sent + Accepted friend connections.
  // First call: silently seed. Subsequent calls: fire for new crossings.
  // -------------------------------------------------------------------------
  const checkActionMilestones = useCallback(
    (encouragementsSent: number, acceptedFriendsCount: number) => {
      if (!actionBootstrappedRef.current) {
        actionBootstrappedRef.current = true;
        // Always seed to current values — never fire on the first call.
        silentlySeedUpTo(encouragementsSent, getEncouragementThresholds(encouragementsSent), "encouragement");
        silentlySeedUpTo(acceptedFriendsCount, getInviteThresholds(acceptedFriendsCount), "invite");
        const snap = getProgressSnapshot();
        const newSnap: ProgressSnapshot = {
          days: snap?.days ?? 0,
          hours: snap?.hours ?? 0,
          encouragements: encouragementsSent,
          invites: acceptedFriendsCount,
          bibleCompletions: snap?.bibleCompletions ?? 0,
        };
        saveProgressSnapshot(newSnap);
        snapshotRef.current = newSnap;
        actionCheckedRef.current = { encouragements: encouragementsSent, invites: acceptedFriendsCount };
        return;
      }

      const prev = actionCheckedRef.current;
      if (prev.encouragements === encouragementsSent && prev.invites === acceptedFriendsCount) return;
      actionCheckedRef.current = { encouragements: encouragementsSent, invites: acceptedFriendsCount };

      const toQueue: MilestoneType[] = [];
      const highestEncouragement = getHighestReachedMilestone(encouragementsSent, getEncouragementThresholds(encouragementsSent), "encouragement");
      if (highestEncouragement !== null) toQueue.push({ kind: "encouragement", count: highestEncouragement });
      const highestInvite = getHighestReachedMilestone(acceptedFriendsCount, getInviteThresholds(acceptedFriendsCount), "invite");
      if (highestInvite !== null) toQueue.push({ kind: "invite", count: highestInvite });

      const base = snapshotRef.current;
      const updated: ProgressSnapshot = {
        days: base?.days ?? 0,
        hours: base?.hours ?? 0,
        encouragements: encouragementsSent,
        invites: acceptedFriendsCount,
        bibleCompletions: base?.bibleCompletions ?? 0,
      };
      saveProgressSnapshot(updated);
      snapshotRef.current = updated;
      enqueue(toQueue);
    },
    [enqueue],
  );

  // -------------------------------------------------------------------------
  // Level milestones: fires when a user's computed level increases.
  // Stores the highest seen level key in localStorage so it only fires once
  // per level-up and does not repeat on reload. Downgrades or transient lower
  // values are ignored — the stored key is never regressed to a lower level.
  // -------------------------------------------------------------------------
  const levelCheckedRef = useRef<string | null>(null);
  const levelBootstrappedRef = useRef(false);

  const checkLevelMilestone = useCallback(
    (levelKey: string, levelName: string, levelColor: string) => {
      if (!levelBootstrappedRef.current) {
        levelBootstrappedRef.current = true;

        const storedKey = localStorage.getItem(LEVEL_SEEN_KEY);
        const currentRank = rankOfTitle(levelKey);

        // Guard: if the current title is not a recognized title, do nothing.
        if (currentRank < 0) return;

        if (!storedKey || rankOfTitle(storedKey) < 0) {
          // Brand-new user or invalid/legacy stored key: seed current as baseline, no popup.
          localStorage.setItem(LEVEL_SEEN_KEY, levelKey);
          levelCheckedRef.current = levelKey;
          return;
        }

        // Returning user: compare stored (highest seen) rank vs current rank.
        // If the user has levelled up since the last stored value, fire immediately.
        const storedRank = rankOfTitle(storedKey);

        if (currentRank > storedRank) {
          // Title advanced since last stored — fire and persist new highest.
          levelCheckedRef.current = levelKey;
          localStorage.setItem(LEVEL_SEEN_KEY, levelKey);
          enqueue([{ kind: "level_up", levelName, levelKey, levelColor }]);
        } else {
          // Same or lower (data jitter / downgrade) — keep stored key as-is.
          levelCheckedRef.current = storedKey;
        }
        return;
      }

      const lastSeenKey = levelCheckedRef.current ?? localStorage.getItem(LEVEL_SEEN_KEY);
      if (!lastSeenKey) return;

      const lastRank = rankOfTitle(lastSeenKey);
      const currentRank = rankOfTitle(levelKey);

      // Guard: if either key is unrecognized, skip to avoid incorrect transitions.
      if (lastRank < 0 || currentRank < 0) return;

      // Only fire when the user has moved to a strictly higher title.
      if (currentRank <= lastRank) return;

      // Update the stored "highest seen" title and fire the celebration.
      levelCheckedRef.current = levelKey;
      localStorage.setItem(LEVEL_SEEN_KEY, levelKey);
      enqueue([{ kind: "level_up", levelName, levelKey, levelColor }]);
    },
    [enqueue],
  );

  const currentMilestone = queue[0] ?? null;

  return (
    <MilestoneContext.Provider
      value={{ currentMilestone, dismissCurrent, notifyBibleCompleted, checkJourneyMilestones, checkBookMilestones, checkActionMilestones, checkLevelMilestone }}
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
