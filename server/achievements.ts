import { sql } from "drizzle-orm";
import { eq, count } from "drizzle-orm";
import { db } from "./db";
import {
  chapterCompletions,
  userJourney,
  scriptureProgress,
} from "../shared/schema";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

export const TOTAL_BIBLE_CHAPTERS = 1189;

// ─── TITLE LADDER (8 titles, forward-only, never resets) ─────────────────────

export const TITLE_ORDER = [
  "Seeker",
  "Listener",
  "Disciple",
  "Builder",
  "Shepherd",
  "Steward",
  "Elder",
  "Overcomer",
] as const;

export type TitleName = typeof TITLE_ORDER[number];

// ─── STAGE THRESHOLDS ─────────────────────────────────────────────────────────
// Each title has 5 stages. Stage 1 always auto-unlocks when entering a title.
// Thresholds apply to stages 2-5 (index 1-4 in the array).
// For pre-completion titles (Seeker-Shepherd): books = booksInCurrentCycle,
//   hours = totalHoursListened, activeDays = journeyDaysCompleted.
// For post-completion titles (Steward-Overcomer): completions = bibleCompletions.

interface PreStageThreshold {
  books: number;
  hours: number;
  activeDays: number;
  requiresCompletion?: boolean;
}

interface PostStageThreshold {
  completions: number;
}

type StageThreshold = PreStageThreshold | PostStageThreshold | null;

function isPost(t: StageThreshold): t is PostStageThreshold {
  return t !== null && "completions" in t;
}

// Array of 5 entries (index 0 = Stage 1, always null = auto)
const STAGE_THRESHOLDS: Record<TitleName, [null, StageThreshold, StageThreshold, StageThreshold, StageThreshold]> = {
  Seeker: [
    null,
    { books: 3,  hours: 3,   activeDays: 3  },
    { books: 5,  hours: 5,   activeDays: 7  },
    { books: 7,  hours: 8,   activeDays: 10 },
    { books: 10, hours: 12,  activeDays: 14 },
  ],
  Listener: [
    null,
    { books: 13, hours: 16,  activeDays: 18 },
    { books: 16, hours: 20,  activeDays: 22 },
    { books: 20, hours: 24,  activeDays: 26 },
    { books: 24, hours: 28,  activeDays: 30 },
  ],
  Disciple: [
    null,
    { books: 28, hours: 33,  activeDays: 36 },
    { books: 33, hours: 40,  activeDays: 42 },
    { books: 38, hours: 48,  activeDays: 48 },
    { books: 43, hours: 56,  activeDays: 54 },
  ],
  Builder: [
    null,
    { books: 48, hours: 64,  activeDays: 60 },
    { books: 53, hours: 72,  activeDays: 66 },
    { books: 58, hours: 80,  activeDays: 72 },
    { books: 62, hours: 88,  activeDays: 78 },
  ],
  Shepherd: [
    null,
    { books: 64, hours: 94,  activeDays: 82 },
    { books: 65, hours: 98,  activeDays: 86 },
    { books: 66, hours: 100, activeDays: 90 },
    { books: 66, hours: 100, activeDays: 90, requiresCompletion: true },
  ],
  // Post-completion titles: stages based on bible completions
  Steward: [
    null,
    { completions: 2  },
    { completions: 3  },
    { completions: 5  },
    { completions: 8  },
  ],
  Elder: [
    null,
    { completions: 10 },
    { completions: 12 },
    { completions: 15 },
    { completions: 20 },
  ],
  Overcomer: [
    null,
    { completions: 22 },
    { completions: 25 },
    { completions: 28 },
    { completions: 33 },
  ],
};

// ─── TITLE + STAGE COMPUTATION ────────────────────────────────────────────────

export interface TitleAndStage {
  title: TitleName;
  stage: number; // 1-5
}

export function computeTitleAndStage(params: {
  booksInCycle: number;
  totalHours: number;
  activeDays: number;
  bibleCompletions: number;
}): TitleAndStage {
  const { booksInCycle, totalHours, activeDays, bibleCompletions } = params;

  const preCompletionTitles: TitleName[] = ["Seeker", "Listener", "Disciple", "Builder", "Shepherd"];
  const postCompletionTitles: TitleName[] = ["Steward", "Elder", "Overcomer"];

  // Walk pre-completion titles
  for (let ti = 0; ti < preCompletionTitles.length; ti++) {
    const title = preCompletionTitles[ti];
    const thresholds = STAGE_THRESHOLDS[title];
    let highestStage = 1;

    for (let si = 1; si <= 4; si++) {
      const thresh = thresholds[si] as PreStageThreshold | null;
      if (thresh === null) break;

      const met =
        booksInCycle >= thresh.books &&
        totalHours >= thresh.hours &&
        activeDays >= thresh.activeDays &&
        (!thresh.requiresCompletion || bibleCompletions >= 1);

      if (met) {
        highestStage = si + 1;
      } else {
        break;
      }
    }

    // All 5 stages met → advance to next title (or post-completion)
    if (highestStage === 5 && ti < preCompletionTitles.length - 1) {
      continue;
    }

    // Shepherd Stage 5 met (first completion) → move to Steward Stage 1
    if (highestStage === 5 && title === "Shepherd" && bibleCompletions >= 1) {
      break; // Fall through to post-completion logic below
    }

    return { title, stage: highestStage };
  }

  // Post-completion: walk Steward → Elder → Overcomer
  for (let ti = 0; ti < postCompletionTitles.length; ti++) {
    const title = postCompletionTitles[ti];
    const thresholds = STAGE_THRESHOLDS[title];
    let highestStage = 1;

    for (let si = 1; si <= 4; si++) {
      const thresh = thresholds[si] as PostStageThreshold | null;
      if (!thresh || !isPost(thresh)) break;
      if (bibleCompletions >= thresh.completions) {
        highestStage = si + 1;
      } else {
        break;
      }
    }

    // All 5 stages met → advance to next post-completion title
    if (highestStage === 5 && ti < postCompletionTitles.length - 1) {
      continue;
    }

    return { title, stage: highestStage };
  }

  return { title: "Overcomer", stage: 5 };
}

// ─── LEGACY COMPAT: single-value title string ─────────────────────────────────

export function computeTitle(params: {
  chaptersInCycle: number;
  activeDays: number;
  bibleCompletions: number;
}): string {
  // Not used for stage; kept for any call sites that only need the title name
  if (params.bibleCompletions >= 1) return "Steward";
  const pct = (params.chaptersInCycle / TOTAL_BIBLE_CHAPTERS) * 100;
  if (pct >= 100 && params.activeDays >= 0) return "Shepherd";
  if (pct >= 60  && params.activeDays >= 30) return "Shepherd";
  if (pct >= 30  && params.activeDays >= 14) return "Builder";
  if (pct >= 15  && params.activeDays >= 7)  return "Disciple";
  if (pct >= 5   && params.activeDays >= 3)  return "Listener";
  return "Seeker";
}

// ─── BOOK CHAPTER TOTALS ──────────────────────────────────────────────────────

export const BOOK_TOTALS: Record<string, number> = {
  "Genesis": 50, "Exodus": 40, "Leviticus": 27, "Numbers": 36, "Deuteronomy": 34,
  "Joshua": 24, "Judges": 21, "Ruth": 4, "1 Samuel": 31, "2 Samuel": 24,
  "1 Kings": 22, "2 Kings": 25, "1 Chronicles": 29, "2 Chronicles": 36,
  "Ezra": 10, "Nehemiah": 13, "Esther": 10, "Job": 42, "Psalms": 150,
  "Proverbs": 31, "Ecclesiastes": 12, "Song of Solomon": 8, "Isaiah": 66,
  "Jeremiah": 52, "Lamentations": 5, "Ezekiel": 48, "Daniel": 12, "Hosea": 14,
  "Joel": 3, "Amos": 9, "Obadiah": 1, "Jonah": 4, "Micah": 7, "Nahum": 3,
  "Habakkuk": 3, "Zephaniah": 3, "Haggai": 2, "Zechariah": 14, "Malachi": 4,
  "Matthew": 28, "Mark": 16, "Luke": 24, "John": 21, "Acts": 28, "Romans": 16,
  "1 Corinthians": 16, "2 Corinthians": 13, "Galatians": 6, "Ephesians": 6,
  "Philippians": 4, "Colossians": 4, "1 Thessalonians": 5, "2 Thessalonians": 3,
  "1 Timothy": 6, "2 Timothy": 4, "Titus": 3, "Philemon": 1, "Hebrews": 13,
  "James": 5, "1 Peter": 5, "2 Peter": 3, "1 John": 5, "2 John": 1,
  "3 John": 1, "Jude": 1, "Revelation": 22,
};

// ─── MAIN CHECK FUNCTION ──────────────────────────────────────────────────────

export async function checkAndUpdateAchievements(userId: string): Promise<void> {
  try {
    const journey = await db.select().from(userJourney).where(eq(userJourney.userId, userId)).limit(1);
    if (!journey.length) return;
    const j = journey[0];

    // 1. Books completed in current cycle
    const completionsByBook = await db
      .select({
        bookName: chapterCompletions.bookName,
        runNumber: chapterCompletions.runNumber,
        c: count(),
      })
      .from(chapterCompletions)
      .where(eq(chapterCompletions.userId, userId))
      .groupBy(chapterCompletions.bookName, chapterCompletions.runNumber);

    let booksInCurrentCycle = 0;
    for (const row of completionsByBook) {
      const total = BOOK_TOTALS[row.bookName] ?? 0;
      if (total > 0 && Number(row.c) >= total) {
        if (Number(row.runNumber) === j.currentRunNumber) booksInCurrentCycle++;
      }
    }

    // 2. Total time listened (seconds → hours)
    const [secRow] = await db
      .select({ s: sql<number>`COALESCE(SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)), 0)` })
      .from(scriptureProgress)
      .where(eq(scriptureProgress.userId, userId));
    const totalSeconds = Number(secRow?.s ?? 0);
    const totalHoursListened = totalSeconds / 3600;

    // 3. Compute title + stage for "Your Journey"
    const { title: newTitle, stage: newStage } = computeTitleAndStage({
      booksInCycle:     booksInCurrentCycle,
      totalHours:       totalHoursListened,
      activeDays:       j.journeyDaysCompleted,
      bibleCompletions: j.bibleCompletions,
    });

    // 4. Persist if title or stage changed
    const titleChanged = newTitle !== j.currentTitle;
    const stageChanged = newStage !== j.currentStage;

    if (titleChanged || stageChanged) {
      await db
        .update(userJourney)
        .set({
          ...(titleChanged ? { currentTitle: newTitle } : {}),
          ...(stageChanged ? { currentStage: newStage } : {}),
        })
        .where(eq(userJourney.userId, userId));
    }
  } catch (err) {
    console.error("[achievements] checkAndUpdateAchievements error:", err);
  }
}
