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
const PROGRESS_SNAPSHOT_KEY = "milestone_progress_snapshot_v2";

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

  // Read snapshot ONCE at first render only, then freeze it in a ref so that
  // re-renders (triggered when the bootstrap writes the snapshot to localStorage
  // and calls setQueue) do NOT recompute hadSnapshotAtMount from the now-populated
  // localStorage. Without this freeze, hadSnapshotAtMount flips from false → true
  // mid-session, recreates the useCallback functions, causes the MilestoneDetector
  // useEffect to re-run, and skips the fresh-storage guard — firing replays.
  const _mountSnapshotRef = useRef<{ snapshot: ProgressSnapshot | null; had: boolean } | null>(null);
  if (_mountSnapshotRef.current === null) {
    const snap = getProgressSnapshot();
    _mountSnapshotRef.current = { snapshot: snap, had: snap !== null };
  }
  const hadSnapshotAtMount = _mountSnapshotRef.current.had;

  const snapshotRef = useRef<ProgressSnapshot | null>(_mountSnapshotRef.current.snapshot);
  const lastBibleRef = useRef<number>(
    Math.max(
      parseInt(localStorage.getItem(MILESTONE_LAST_BIBLE_KEY) || '0', 10),
      _mountSnapshotRef.current.snapshot?.bibleCompletions ?? 0,
    ),
  );

  const journeyCheckedRef = useRef<{ days: number; seconds: number }>({ days: -1, seconds: -1 });
  const actionCheckedRef = useRef<{ encouragements: number; invites: number }>({ encouragements: -1, invites: -1 });
  const booksCheckedRef = useRef<{ books: number; cycle: number }>({ books: -1, cycle: -1 });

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
  //
  // Bootstrap protection: if localStorage was purged (no snapshot at mount),
  // silently seed the current completion count on the first call so past
  // completions do not replay as a storm of popups. Save the count in the
  // snapshot so future sessions can also seed correctly via lastBibleRef init.
  //
  // If localStorage IS intact, lastBibleRef is already initialized from
  // MILESTONE_LAST_BIBLE_KEY (or snapshot.bibleCompletions if higher), so
  // only genuinely new completions (above lastBibleRef) will fire.
  // -------------------------------------------------------------------------
  const notifyBibleCompleted = useCallback(
    (completionCount: number) => {
      if (!biblesBootstrappedRef.current) {
        biblesBootstrappedRef.current = true;

        if (!hadSnapshotAtMount) {
          // Fresh localStorage (iOS purge or first-ever run). Silently seed
          // the current completion count so no replay storm occurs.
          lastBibleRef.current = completionCount;
          localStorage.setItem(MILESTONE_LAST_BIBLE_KEY, String(completionCount));
          silentlySeedUpTo(completionCount, getCompletionThresholds(completionCount), "completions");
          const baseSnap = snapshotRef.current;
          const newSnap: ProgressSnapshot = {
            days: baseSnap?.days ?? 0,
            hours: baseSnap?.hours ?? 0,
            encouragements: baseSnap?.encouragements ?? 0,
            invites: baseSnap?.invites ?? 0,
            bibleCompletions: completionCount,
          };
          saveProgressSnapshot(newSnap);
          snapshotRef.current = newSnap;
          return;
        }
        // Snapshot was intact: lastBibleRef already initialized correctly.
        // Fall through to normal flow.
      }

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

      // Keep snapshot in sync so future sessions can initialize lastBibleRef correctly.
      const baseSnap = snapshotRef.current;
      const updatedSnap: ProgressSnapshot = {
        days: baseSnap?.days ?? 0,
        hours: baseSnap?.hours ?? 0,
        encouragements: baseSnap?.encouragements ?? 0,
        invites: baseSnap?.invites ?? 0,
        bibleCompletions: completionCount,
      };
      saveProgressSnapshot(updatedSnap);
      snapshotRef.current = updatedSnap;

      enqueue(toQueue);
    },
    [enqueue, hadSnapshotAtMount],
  );

  // -------------------------------------------------------------------------
  // Journey milestones: Consistency days + Time
  //
  // On the first call of each session (bootstrap phase):
  //   - If a progress snapshot exists, silently seed all milestones up to the
  //     snapshot baseline into localStorage WITHOUT triggering popups.
  //     This prevents replays when localStorage was cleared or the user is on
  //     a fresh device. Any progress ABOVE the baseline then triggers normally.
  //   - If no snapshot exists (first time on this device), silently seed all
  //     currently-earned milestones and save the snapshot. No popups this
  //     session. Next session, only newly earned milestones will appear.
  //
  // After the bootstrap phase, normal milestone detection resumes:
  //   - Only the highest newly crossed threshold shows a popup.
  //   - All newly crossed thresholds are marked seen (no future replays).
  // -------------------------------------------------------------------------
  const checkJourneyMilestones = useCallback(
    (journeyDaysCompleted: number, totalSeconds: number) => {
      const totalHours = totalSeconds / 3600;

      if (!journeyBootstrappedRef.current) {
        journeyBootstrappedRef.current = true;

        if (!hadSnapshotAtMount) {
          // Fresh localStorage (iOS purge or first run). Use hadSnapshotAtMount —
          // NOT snapshotRef.current — because another bootstrap (e.g. notifyBibleCompleted)
          // may have already written snapshotRef with days:0/hours:0, causing this branch
          // to incorrectly seed nothing and then fire all journey milestones as "new".
          silentlySeedUpTo(journeyDaysCompleted, getConsistencyThresholds(journeyDaysCompleted), "days");
          silentlySeedUpTo(totalHours, getTimeThresholds(totalHours), "time");
          const newSnap: ProgressSnapshot = {
            days: journeyDaysCompleted,
            hours: totalHours,
            encouragements: snapshotRef.current?.encouragements ?? 0,
            invites: snapshotRef.current?.invites ?? 0,
            bibleCompletions: snapshotRef.current?.bibleCompletions ?? 0,
          };
          saveProgressSnapshot(newSnap);
          snapshotRef.current = newSnap;
          journeyCheckedRef.current = { days: journeyDaysCompleted, seconds: totalSeconds };
          return;
        }

        // Snapshot was intact at mount. Seed from the snapshot baseline so that
        // only progress genuinely earned above that baseline triggers a popup.
        const snap = snapshotRef.current;
        silentlySeedUpTo(snap?.days ?? 0, getConsistencyThresholds(snap?.days ?? 0), "days");
        silentlySeedUpTo(snap?.hours ?? 0, getTimeThresholds(snap?.hours ?? 0), "time");
        // Fall through to normal check.
      }

      // Normal check — only runs when values actually change.
      const prev = journeyCheckedRef.current;
      if (prev.days === journeyDaysCompleted && prev.seconds === totalSeconds) return;
      journeyCheckedRef.current = { days: journeyDaysCompleted, seconds: totalSeconds };

      const toQueue: MilestoneType[] = [];

      const dayThresholds = getConsistencyThresholds(journeyDaysCompleted);
      const highestDay = getHighestReachedMilestone(journeyDaysCompleted, dayThresholds, "days");
      if (highestDay !== null) {
        toQueue.push({ kind: "days", days: highestDay });
      }

      const timeThresholds = getTimeThresholds(totalHours);
      const highestTime = getHighestReachedMilestone(totalHours, timeThresholds, "time");
      if (highestTime !== null) {
        toQueue.push({ kind: "time", hours: highestTime });
      }

      // Update snapshot so the next session knows the current baseline.
      const updatedSnap: ProgressSnapshot = {
        days: journeyDaysCompleted,
        hours: totalHours,
        encouragements: snapshotRef.current?.encouragements ?? 0,
        invites: snapshotRef.current?.invites ?? 0,
        bibleCompletions: snapshotRef.current?.bibleCompletions ?? 0,
      };
      saveProgressSnapshot(updatedSnap);
      snapshotRef.current = updatedSnap;

      enqueue(toQueue);
    },
    [enqueue, hadSnapshotAtMount],
  );

  // -------------------------------------------------------------------------
  // Book milestones: 1 book, 10 books, 33 books in the current Bible cycle.
  //
  // Bootstrap protection: if localStorage was purged (no snapshot at mount),
  // silently seed all book milestones up to the current book count on the
  // first call, preventing a replay storm. On subsequent calls normal
  // detection applies — only the highest newly crossed threshold shows a popup.
  //
  // Cycle-aware key prefix ("books_${cycleNumber}") ensures these milestones
  // re-trigger on each new Bible cycle when currentRunNumber increments.
  // 66 books is intentionally excluded — that moment is owned by the full
  // Bible completion system (bible_complete + completions kinds).
  // -------------------------------------------------------------------------
  const checkBookMilestones = useCallback(
    (booksInCurrentCycle: number, cycleNumber: number) => {
      const keyPrefix = `books_${cycleNumber}`;

      if (!booksBootstrappedRef.current) {
        booksBootstrappedRef.current = true;

        if (!hadSnapshotAtMount) {
          // Fresh localStorage: silently seed all current book milestones so
          // they do not replay as popups on this first session.
          silentlySeedUpTo(booksInCurrentCycle, BOOK_MILESTONE_THRESHOLDS, keyPrefix);
          booksCheckedRef.current = { books: booksInCurrentCycle, cycle: cycleNumber };
          return;
        }
        // Snapshot was intact: MILESTONE_UNLOCKED_KEY also intact.
        // Fall through to normal check — previously seen milestones are already
        // in the unlocked set, so getHighestReachedMilestone will return null
        // unless the user genuinely crossed a new threshold this session.
      }

      // Normal check — only runs when values actually change.
      const prev = booksCheckedRef.current;
      if (prev.books === booksInCurrentCycle && prev.cycle === cycleNumber) return;
      booksCheckedRef.current = { books: booksInCurrentCycle, cycle: cycleNumber };

      const highest = getHighestReachedMilestone(booksInCurrentCycle, BOOK_MILESTONE_THRESHOLDS, keyPrefix);
      if (highest !== null) {
        enqueue([{ kind: "books", count: highest }]);
      }
    },
    [enqueue, hadSnapshotAtMount],
  );

  // -------------------------------------------------------------------------
  // Action milestones: Encouragements sent + Accepted friend connections.
  //
  // Same bootstrap pattern as checkJourneyMilestones: on the first call of
  // each session, silently seed the snapshot baseline into localStorage before
  // running the normal check. This prevents replays on fresh devices.
  // -------------------------------------------------------------------------
  const checkActionMilestones = useCallback(
    (encouragementsSent: number, acceptedFriendsCount: number) => {
      if (!actionBootstrappedRef.current) {
        actionBootstrappedRef.current = true;

        if (!hadSnapshotAtMount) {
          // Same as checkJourneyMilestones: use hadSnapshotAtMount, not snapshotRef.current,
          // because another bootstrap may have already written snapshotRef with
          // encouragements:0/invites:0, causing this to seed nothing and fire replays.
          silentlySeedUpTo(encouragementsSent, getEncouragementThresholds(encouragementsSent), "encouragement");
          silentlySeedUpTo(acceptedFriendsCount, getInviteThresholds(acceptedFriendsCount), "invite");
          const newSnap: ProgressSnapshot = {
            days: snapshotRef.current?.days ?? 0,
            hours: snapshotRef.current?.hours ?? 0,
            encouragements: encouragementsSent,
            invites: acceptedFriendsCount,
            bibleCompletions: snapshotRef.current?.bibleCompletions ?? 0,
          };
          saveProgressSnapshot(newSnap);
          snapshotRef.current = newSnap;
          actionCheckedRef.current = { encouragements: encouragementsSent, invites: acceptedFriendsCount };
          return;
        }

        // Snapshot was intact at mount. Seed from snapshot baseline.
        const snap = snapshotRef.current;
        silentlySeedUpTo(snap?.encouragements ?? 0, getEncouragementThresholds(snap?.encouragements ?? 0), "encouragement");
        silentlySeedUpTo(snap?.invites ?? 0, getInviteThresholds(snap?.invites ?? 0), "invite");
        // Fall through to normal check.
      }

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

      const updatedSnap: ProgressSnapshot = {
        days: snapshotRef.current?.days ?? 0,
        hours: snapshotRef.current?.hours ?? 0,
        encouragements: encouragementsSent,
        invites: acceptedFriendsCount,
        bibleCompletions: snapshotRef.current?.bibleCompletions ?? 0,
      };
      saveProgressSnapshot(updatedSnap);
      snapshotRef.current = updatedSnap;

      enqueue(toQueue);
    },
    [enqueue, hadSnapshotAtMount],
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
