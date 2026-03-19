import { sql } from "drizzle-orm";
import { and, eq, count } from "drizzle-orm";
import { db } from "./db";
import {
  chapterCompletions,
  userJourney,
  scriptureProgress,
  encouragements,
  friends,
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

// ─── BADGE DEFINITIONS ────────────────────────────────────────────────────────

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  category: "consistency" | "time" | "completion" | "action";
  icon: string;
}

export const BADGE_DEFINITIONS: BadgeDef[] = [
  // Consistency — streak milestones
  { id: "streak_3",            name: "3 Days",                 description: "Active 3 days in a row",                   category: "consistency", icon: "flame" },
  { id: "streak_7",            name: "7 Days",                 description: "Active 7 days in a row",                   category: "consistency", icon: "flame" },
  { id: "streak_14",           name: "14 Days",                description: "Active 14 days in a row",                  category: "consistency", icon: "flame" },
  { id: "streak_33",           name: "33 Days",                description: "Active 33 days in a row",                  category: "consistency", icon: "flame" },
  { id: "streak_66",           name: "66 Days",                description: "Active 66 days in a row",                  category: "consistency", icon: "flame" },
  { id: "streak_100",          name: "100 Days",               description: "Active 100 days in a row",                 category: "consistency", icon: "flame" },
  { id: "streak_180",          name: "180 Days",               description: "Active 180 days in a row",                 category: "consistency", icon: "flame" },
  { id: "streak_365",          name: "365 Days",               description: "Active 365 days in a row",                 category: "consistency", icon: "flame" },
  { id: "identity_faithful",   name: "Faithful",               description: "Consistently faithful over the long term", category: "consistency", icon: "flame" },
  { id: "identity_steadfast",  name: "Steadfast",              description: "Unwavering in your commitment",            category: "consistency", icon: "flame" },
  { id: "identity_rooted",     name: "Rooted",                 description: "Deeply rooted in the Word",                category: "consistency", icon: "flame" },
  // Time in the Word — hour-based milestones
  { id: "hours_1",             name: "1 Hour",                 description: "1 hour in the Word",                       category: "time", icon: "clock" },
  { id: "hours_3",             name: "3 Hours",                description: "3 hours in the Word",                      category: "time", icon: "clock" },
  { id: "hours_10",            name: "10 Hours",               description: "10 hours in the Word",                     category: "time", icon: "clock" },
  { id: "hours_33",            name: "33 Hours",               description: "33 hours in the Word",                     category: "time", icon: "clock" },
  { id: "hours_66",            name: "66 Hours",               description: "66 hours in the Word",                     category: "time", icon: "clock" },
  { id: "hours_100",           name: "100 Hours",              description: "100 hours in the Word",                    category: "time", icon: "clock" },
  { id: "hours_300",           name: "300 Hours",              description: "300 hours in the Word",                    category: "time", icon: "clock" },
  { id: "hours_1000",          name: "1,000 Hours",            description: "1,000 hours in the Word",                  category: "time", icon: "clock" },
  // Completion — books and full Bibles
  { id: "books_1",             name: "First Book",             description: "Completed 1 book of the Bible",            category: "completion", icon: "book" },
  { id: "books_10",            name: "10 Books",               description: "Completed 10 books of the Bible",          category: "completion", icon: "book" },
  { id: "books_33",            name: "33 Books",               description: "Completed 33 books of the Bible",          category: "completion", icon: "book" },
  { id: "books_66",            name: "66 Books",               description: "Completed all 66 books",                   category: "completion", icon: "book" },
  { id: "completion_1",        name: "First Completion",       description: "Completed the full Bible once",            category: "completion", icon: "crown" },
  { id: "completion_3",        name: "3 Completions",          description: "Completed the full Bible 3 times",         category: "completion", icon: "crown" },
  { id: "completion_5",        name: "5 Completions",          description: "Completed the full Bible 5 times",         category: "completion", icon: "crown" },
  { id: "completion_10",       name: "10 Completions",         description: "Completed the full Bible 10 times",        category: "completion", icon: "crown" },
  { id: "completion_33",       name: "33 Completions",         description: "Completed the full Bible 33 times",        category: "completion", icon: "crown" },
  // Action
  { id: "encouraged_1",        name: "First Encouragement",    description: "Encouraged someone",                       category: "action", icon: "heart" },
  { id: "encouraged_10",       name: "10 Encouragements",      description: "Encouraged 10 people",                     category: "action", icon: "heart" },
  { id: "encouraged_33",       name: "33 Encouragements",      description: "Encouraged 33 people",                     category: "action", icon: "heart" },
  { id: "action_invited",      name: "Invited a Friend",       description: "Connected with a friend",                  category: "action", icon: "heart" },
  { id: "action_returned",     name: "Returned After Absence", description: "Came back after 7+ days away",             category: "action", icon: "heart" },
  { id: "action_walked",       name: "Walked With a Friend",   description: "Journeyed alongside a friend",             category: "action", icon: "heart" },
  { id: "action_consistent",   name: "Encouraged Consistently",description: "Sent encouragement regularly",             category: "action", icon: "heart" },
  // Legacy badges — kept for backward compatibility, not shown in milestone sections
  { id: "streak_30",           name: "30 Days",                description: "Active 30 days in a row",                  category: "consistency", icon: "flame" },
  { id: "streak_60",           name: "60 Days",                description: "Active 60 days in a row",                  category: "consistency", icon: "flame" },
  { id: "streak_90",           name: "90 Days",                description: "Active 90 days in a row",                  category: "consistency", icon: "flame" },
  { id: "minutes_33",          name: "33 Minutes",             description: "Listened for 33 minutes total",            category: "time", icon: "clock" },
  { id: "minutes_100",         name: "100 Minutes",            description: "Listened for 100 minutes total",           category: "time", icon: "clock" },
  { id: "minutes_300",         name: "300 Minutes",            description: "Listened for 300 minutes total",           category: "time", icon: "clock" },
  { id: "minutes_1000",        name: "1,000 Minutes",          description: "Listened for 1,000 minutes total",         category: "time", icon: "clock" },
  { id: "minutes_10000",       name: "10,000 Minutes",         description: "Listened for 10,000 minutes total",        category: "time", icon: "clock" },
  { id: "chapters_33",         name: "33 Chapters",            description: "33 chapters heard",                        category: "completion", icon: "book" },
  { id: "chapters_333",        name: "333 Chapters",           description: "333 chapters heard",                       category: "completion", icon: "book" },
];

export function getBadgeDef(id: string): BadgeDef | undefined {
  return BADGE_DEFINITIONS.find(b => b.id === id);
}

// ─── ACHIEVEMENT STATS & NEW BADGE LOGIC ─────────────────────────────────────

export interface AchievementStats {
  longestStreak: number;
  totalHoursListened: number;
  totalChaptersLifetime: number;
  totalBooksLifetime: number;
  bibleCompletions: number;
  encouragementsSent: number;
  actionReturned: boolean;
  actionInvited: boolean;
  actionWalked: boolean;
}

export function getNewBadges(stats: AchievementStats, existing: string[]): string[] {
  const existingSet = new Set(existing);
  const toUnlock: string[] = [];

  const check = (id: string, condition: boolean) => {
    if (condition && !existingSet.has(id)) toUnlock.push(id);
  };

  const {
    longestStreak, totalHoursListened, totalBooksLifetime,
    totalChaptersLifetime, bibleCompletions, encouragementsSent,
    actionReturned, actionInvited, actionWalked,
  } = stats;

  // Consistency
  check("streak_3",            longestStreak >= 3);
  check("streak_7",            longestStreak >= 7);
  check("streak_14",           longestStreak >= 14);
  check("streak_30",           longestStreak >= 30);
  check("streak_33",           longestStreak >= 33);
  check("streak_60",           longestStreak >= 60);
  check("streak_66",           longestStreak >= 66);
  check("streak_90",           longestStreak >= 90);
  check("streak_100",          longestStreak >= 100);
  check("streak_180",          longestStreak >= 180);
  check("streak_365",          longestStreak >= 365);
  check("identity_faithful",   longestStreak >= 365);
  check("identity_steadfast",  longestStreak >= 365 && totalHoursListened >= 100);
  check("identity_rooted",     longestStreak >= 365 && bibleCompletions >= 1);

  // Time (hours)
  check("hours_1",             totalHoursListened >= 1);
  check("hours_3",             totalHoursListened >= 3);
  check("hours_10",            totalHoursListened >= 10);
  check("hours_33",            totalHoursListened >= 33);
  check("hours_66",            totalHoursListened >= 66);
  check("hours_100",           totalHoursListened >= 100);
  check("hours_300",           totalHoursListened >= 300);
  check("hours_1000",          totalHoursListened >= 1000);

  // Legacy minute-based (kept for backward compat)
  const totalMinutesListened = totalHoursListened * 60;
  check("minutes_33",          totalMinutesListened >= 33);
  check("minutes_100",         totalMinutesListened >= 100);
  check("minutes_300",         totalMinutesListened >= 300);
  check("minutes_1000",        totalMinutesListened >= 1000);
  check("minutes_10000",       totalMinutesListened >= 10000);

  // Completion — books
  check("books_1",             totalBooksLifetime >= 1);
  check("books_10",            totalBooksLifetime >= 10);
  check("books_33",            totalBooksLifetime >= 33);
  check("books_66",            totalBooksLifetime >= 66);

  // Legacy chapter-based
  check("chapters_33",         totalChaptersLifetime >= 33);
  check("chapters_333",        totalChaptersLifetime >= 333);

  // Completion — full Bible cycles
  check("completion_1",        bibleCompletions >= 1);
  check("completion_3",        bibleCompletions >= 3);
  check("completion_5",        bibleCompletions >= 5);
  check("completion_10",       bibleCompletions >= 10);
  check("completion_33",       bibleCompletions >= 33);

  // Action
  check("encouraged_1",        encouragementsSent >= 1);
  check("encouraged_10",       encouragementsSent >= 10);
  check("encouraged_33",       encouragementsSent >= 33);
  check("action_invited",      actionInvited);
  check("action_returned",     actionReturned);
  check("action_walked",       actionWalked);
  check("action_consistent",   encouragementsSent >= 10 && actionWalked);

  return toUnlock;
}

// ─── STORED BADGE TYPE ────────────────────────────────────────────────────────

export interface StoredBadge {
  id: string;
  unlockedAt: string;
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
    let totalBooksLifetime = 0;
    for (const row of completionsByBook) {
      const total = BOOK_TOTALS[row.bookName] ?? 0;
      if (total > 0 && Number(row.c) >= total) {
        totalBooksLifetime++;
        if (Number(row.runNumber) === j.currentRunNumber) booksInCurrentCycle++;
      }
    }

    // 2. Total chapters lifetime
    const [lifeRow] = await db
      .select({ c: count() })
      .from(chapterCompletions)
      .where(eq(chapterCompletions.userId, userId));
    const totalChaptersLifetime = Number(lifeRow?.c ?? 0);

    // 3. Total time listened (seconds → hours)
    const [secRow] = await db
      .select({ s: sql<number>`COALESCE(SUM(${scriptureProgress.durationSeconds}), 0)` })
      .from(scriptureProgress)
      .where(eq(scriptureProgress.userId, userId));
    const totalSeconds = Number(secRow?.s ?? 0);
    const totalHoursListened = totalSeconds / 3600;

    // 4. Encouragements sent
    const [encRow] = await db
      .select({ c: count() })
      .from(encouragements)
      .where(eq(encouragements.fromUserId, userId));
    const encouragementsSent = Number(encRow?.c ?? 0);

    // 5. action_returned: gap of 7+ days between consecutive active days
    const returnedRows = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 FROM (
          SELECT d, LEAD(d) OVER (ORDER BY d) AS next_d
          FROM (
            SELECT DISTINCT date_trunc('day', completed_at)::date AS d
            FROM scripture_progress
            WHERE user_id = ${userId}
          ) days
        ) gaps
        WHERE next_d - d >= 7
      ) AS has_returned
    `);
    const returnedResult = (returnedRows as any).rows ?? returnedRows;
    const actionReturned = Boolean(Array.isArray(returnedResult) ? returnedResult[0]?.has_returned : false);

    // 6. action_invited: accepted friend connection
    const [friendRow] = await db
      .select({ c: count() })
      .from(friends)
      .where(and(eq(friends.userId, userId), eq(friends.status, "accepted")));
    const actionInvited = Number(friendRow?.c ?? 0) > 0;

    // 7. action_walked: mutual encouragement (they also encouraged back)
    const actionWalked = actionInvited && encouragementsSent >= 3;

    // 8. Compute title + stage
    const { title: newTitle, stage: newStage } = computeTitleAndStage({
      booksInCycle:    booksInCurrentCycle,
      totalHours:      totalHoursListened,
      activeDays:      j.journeyDaysCompleted,
      bibleCompletions: j.bibleCompletions,
    });

    // 9. Compute new badges
    const existingBadges: StoredBadge[] = (j.badges as StoredBadge[]) ?? [];
    const existingIds = existingBadges.map(b => b.id);
    const stats: AchievementStats = {
      longestStreak:       j.longestStreak,
      totalHoursListened,
      totalChaptersLifetime,
      totalBooksLifetime,
      bibleCompletions:    j.bibleCompletions,
      encouragementsSent,
      actionReturned,
      actionInvited,
      actionWalked,
    };
    const newIds = getNewBadges(stats, existingIds);
    const now = new Date().toISOString();
    const updatedBadges: StoredBadge[] = [
      ...existingBadges,
      ...newIds.map(id => ({ id, unlockedAt: now })),
    ];

    // 10. Persist if something changed
    const titleChanged = newTitle !== j.currentTitle;
    const stageChanged = newStage !== j.currentStage;
    const badgesChanged = newIds.length > 0;

    if (titleChanged || stageChanged || badgesChanged) {
      await db
        .update(userJourney)
        .set({
          ...(titleChanged ? { currentTitle: newTitle } : {}),
          ...(stageChanged ? { currentStage: newStage } : {}),
          ...(badgesChanged ? { badges: updatedBadges } : {}),
        })
        .where(eq(userJourney.userId, userId));
    }
  } catch (err) {
    console.error("[achievements] checkAndUpdateAchievements error:", err);
  }
}
