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

// ─── TITLE SYSTEM ─────────────────────────────────────────────────────────────

export interface TitleDef {
  key: string;
  name: string;
  minPct: number;
  minActiveDays: number;
  requiresCompletion: boolean;
}

export const TITLES: TitleDef[] = [
  { key: "overcomer", name: "Overcomer",  minPct: 100, minActiveDays:  0, requiresCompletion: true  },
  { key: "shepherd",  name: "Shepherd",   minPct:  60, minActiveDays: 30, requiresCompletion: false },
  { key: "builder",   name: "Builder",    minPct:  30, minActiveDays: 14, requiresCompletion: false },
  { key: "disciple",  name: "Disciple",   minPct:  15, minActiveDays:  7, requiresCompletion: false },
  { key: "listener",  name: "Listener",   minPct:   5, minActiveDays:  3, requiresCompletion: false },
  { key: "seeker",    name: "Seeker",     minPct:   0, minActiveDays:  0, requiresCompletion: false },
];

export function computeTitle(params: {
  chaptersInCycle: number;
  activeDays: number;
  bibleCompletions: number;
}): string {
  const { chaptersInCycle, activeDays, bibleCompletions } = params;
  if (bibleCompletions >= 1) return "Overcomer";
  const pct = (chaptersInCycle / TOTAL_BIBLE_CHAPTERS) * 100;
  for (const t of TITLES) {
    if (t.requiresCompletion) continue;
    if (pct >= t.minPct && activeDays >= t.minActiveDays) return t.name;
  }
  return "Seeker";
}

export function getTitleByName(name: string): TitleDef {
  return TITLES.find(t => t.name === name) ?? TITLES[TITLES.length - 1];
}

// ─── BADGE SYSTEM ─────────────────────────────────────────────────────────────

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  category: "consistency" | "time" | "progress" | "rhythm" | "community" | "completion" | "action";
  icon: string;
}

export const BADGE_DEFINITIONS: BadgeDef[] = [
  // Consistency
  { id: "streak_3",        name: "3 Day Streak",           description: "Active 3 days in a row",            category: "consistency", icon: "flame" },
  { id: "streak_7",        name: "7 Day Streak",            description: "Active 7 days in a row",            category: "consistency", icon: "flame" },
  { id: "streak_14",       name: "14 Day Streak",           description: "Active 14 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_33",       name: "33 Day Streak",           description: "Active 33 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_100",      name: "100 Day Streak",          description: "Active 100 days in a row",          category: "consistency", icon: "flame" },
  // Legacy streak badges kept for backward compatibility
  { id: "streak_30",       name: "30-Day Streak",           description: "Active 30 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_60",       name: "60-Day Streak",           description: "Active 60 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_90",       name: "90-Day Streak",           description: "Active 90 days in a row",           category: "consistency", icon: "flame" },
  // Time in Word
  { id: "minutes_33",      name: "33 Minutes",              description: "Listened for 33 minutes total",     category: "time", icon: "clock" },
  { id: "minutes_100",     name: "100 Minutes",             description: "Listened for 100 minutes total",    category: "time", icon: "clock" },
  { id: "minutes_300",     name: "300 Minutes",             description: "Listened for 300 minutes total",    category: "time", icon: "clock" },
  { id: "minutes_1000",    name: "1,000 Minutes",           description: "Listened for 1,000 minutes total",  category: "time", icon: "clock" },
  { id: "minutes_10000",   name: "10,000 Minutes",          description: "Listened for 10,000 minutes total", category: "time", icon: "clock" },
  // Completion (Books)
  { id: "books_1",         name: "First Book",              description: "Completed 1 book of the Bible",     category: "progress", icon: "book" },
  { id: "books_10",        name: "10 Books",                description: "Completed 10 books of the Bible",   category: "progress", icon: "book" },
  { id: "books_33",        name: "33 Books",                description: "Completed 33 books of the Bible",   category: "progress", icon: "book" },
  { id: "books_66",        name: "66 Books",                description: "Completed all 66 books",            category: "progress", icon: "book" },
  // Legacy rhythm badges kept for backward compatibility
  { id: "chapters_33",     name: "33 Chapters",             description: "33 chapters heard",                 category: "rhythm", icon: "headphones" },
  { id: "chapters_333",    name: "333 Chapters",            description: "333 chapters heard",                category: "rhythm", icon: "headphones" },
  // Action
  { id: "encouraged_1",    name: "First Encouragement",     description: "Encouraged someone",                category: "action", icon: "heart" },
  { id: "encouraged_10",   name: "10 Encouragements",       description: "Encouraged 10 people",              category: "action", icon: "heart" },
  { id: "action_returned", name: "Returned After Absence",  description: "Came back after 7+ days away",      category: "action", icon: "heart" },
  { id: "action_invited",  name: "Invited a Friend",        description: "Connected with a friend",           category: "action", icon: "heart" },
  // Legacy community/completion badges kept for backward compatibility
  { id: "encouraged_33",   name: "33 Encouragements",       description: "Encouraged 33 people",              category: "community", icon: "heart" },
  { id: "completion_1",    name: "Bible Complete",          description: "Completed the full Bible once",     category: "completion", icon: "crown" },
  { id: "completion_3",    name: "3x Bible",                description: "Completed the full Bible 3 times",  category: "completion", icon: "crown" },
  { id: "completion_5",    name: "5x Bible",                description: "Completed the full Bible 5 times",  category: "completion", icon: "crown" },
  { id: "completion_10",   name: "10x Bible",               description: "Completed the full Bible 10 times", category: "completion", icon: "crown" },
  { id: "completion_33",   name: "33x Bible",               description: "Completed the full Bible 33 times", category: "completion", icon: "crown" },
];

export interface AchievementStats {
  longestStreak: number;
  totalMinutesListened: number;
  totalChaptersLifetime: number;
  totalBooksLifetime: number;
  bibleCompletions: number;
  encouragementsSent: number;
  actionReturned: boolean;
  actionInvited: boolean;
}

export function getNewBadges(stats: AchievementStats, existing: string[]): string[] {
  const existingSet = new Set(existing);
  const toUnlock: string[] = [];

  const check = (id: string, condition: boolean) => {
    if (condition && !existingSet.has(id)) toUnlock.push(id);
  };

  const {
    longestStreak, totalMinutesListened, totalChaptersLifetime, totalBooksLifetime,
    bibleCompletions, encouragementsSent, actionReturned, actionInvited,
  } = stats;

  check("streak_3",        longestStreak >= 3);
  check("streak_7",        longestStreak >= 7);
  check("streak_14",       longestStreak >= 14);
  check("streak_30",       longestStreak >= 30);
  check("streak_33",       longestStreak >= 33);
  check("streak_60",       longestStreak >= 60);
  check("streak_90",       longestStreak >= 90);
  check("streak_100",      longestStreak >= 100);

  check("minutes_33",      totalMinutesListened >= 33);
  check("minutes_100",     totalMinutesListened >= 100);
  check("minutes_300",     totalMinutesListened >= 300);
  check("minutes_1000",    totalMinutesListened >= 1000);
  check("minutes_10000",   totalMinutesListened >= 10000);

  check("books_1",         totalBooksLifetime >= 1);
  check("books_10",        totalBooksLifetime >= 10);
  check("books_33",        totalBooksLifetime >= 33);
  check("books_66",        totalBooksLifetime >= 66);

  check("chapters_33",     totalChaptersLifetime >= 33);
  check("chapters_333",    totalChaptersLifetime >= 333);

  check("encouraged_1",    encouragementsSent >= 1);
  check("encouraged_10",   encouragementsSent >= 10);
  check("encouraged_33",   encouragementsSent >= 33);

  check("action_returned", actionReturned);
  check("action_invited",  actionInvited);

  check("completion_1",    bibleCompletions >= 1);
  check("completion_3",    bibleCompletions >= 3);
  check("completion_5",    bibleCompletions >= 5);
  check("completion_10",   bibleCompletions >= 10);
  check("completion_33",   bibleCompletions >= 33);

  return toUnlock;
}

// ─── STORED BADGE TYPE ────────────────────────────────────────────────────────

export interface StoredBadge {
  id: string;
  unlockedAt: string;
}

// ─── MAIN CHECK FUNCTION ──────────────────────────────────────────────────────

export async function checkAndUpdateAchievements(userId: string): Promise<void> {
  try {
    const journey = await db.select().from(userJourney).where(eq(userJourney.userId, userId)).limit(1);
    if (!journey.length) return;
    const j = journey[0];

    // 1. Compute chapters in current cycle
    const [cycleRow] = await db
      .select({ c: count() })
      .from(chapterCompletions)
      .where(and(eq(chapterCompletions.userId, userId), eq(chapterCompletions.runNumber, j.currentRunNumber)));
    const chaptersInCycle = Number(cycleRow?.c ?? 0);

    // 2. Compute total chapters lifetime
    const [lifeRow] = await db
      .select({ c: count() })
      .from(chapterCompletions)
      .where(eq(chapterCompletions.userId, userId));
    const totalChaptersLifetime = Number(lifeRow?.c ?? 0);

    // 3. Compute total minutes listened
    const [minRow] = await db
      .select({ s: sql<number>`COALESCE(SUM(${scriptureProgress.durationSeconds}), 0)` })
      .from(scriptureProgress)
      .where(eq(scriptureProgress.userId, userId));
    const totalMinutesListened = Math.floor(Number(minRow?.s ?? 0) / 60);

    // 4. Compute books completed — sum across all runs
    const completionsByBook = await db
      .select({
        bookName: chapterCompletions.bookName,
        runNumber: chapterCompletions.runNumber,
        c: count(),
      })
      .from(chapterCompletions)
      .where(eq(chapterCompletions.userId, userId))
      .groupBy(chapterCompletions.bookName, chapterCompletions.runNumber);

    const BOOK_TOTALS: Record<string, number> = {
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

    let totalBooksLifetime = 0;
    for (const row of completionsByBook) {
      const total = BOOK_TOTALS[row.bookName] ?? 0;
      if (total > 0 && Number(row.c) >= total) totalBooksLifetime++;
    }

    // 5. Encouragements sent
    const [encRow] = await db
      .select({ c: count() })
      .from(encouragements)
      .where(eq(encouragements.fromUserId, userId));
    const encouragementsSent = Number(encRow?.c ?? 0);

    // 6. Check action_returned: user had a gap of 7+ days between consecutive active days
    const returnedRows = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 FROM (
          SELECT
            d,
            LEAD(d) OVER (ORDER BY d) AS next_d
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

    // 7. Check action_invited: user has at least one accepted friend connection
    const [friendRow] = await db
      .select({ c: count() })
      .from(friends)
      .where(and(eq(friends.userId, userId), eq(friends.status, 'accepted')));
    const actionInvited = Number(friendRow?.c ?? 0) > 0;

    // 8. Compute new title
    const newTitle = computeTitle({
      chaptersInCycle,
      activeDays: j.journeyDaysCompleted,
      bibleCompletions: j.bibleCompletions,
    });

    // 9. Compute new badges
    const existingBadges: StoredBadge[] = (j.badges as StoredBadge[]) ?? [];
    const existingIds = existingBadges.map(b => b.id);
    const stats: AchievementStats = {
      longestStreak: j.longestStreak,
      totalMinutesListened,
      totalChaptersLifetime,
      totalBooksLifetime,
      bibleCompletions: j.bibleCompletions,
      encouragementsSent,
      actionReturned,
      actionInvited,
    };
    const newIds = getNewBadges(stats, existingIds);
    const now = new Date().toISOString();
    const updatedBadges: StoredBadge[] = [
      ...existingBadges,
      ...newIds.map(id => ({ id, unlockedAt: now })),
    ];

    // 8. Persist only if something changed
    const titleChanged = newTitle !== j.currentTitle;
    const badgesChanged = newIds.length > 0;
    if (titleChanged || badgesChanged) {
      await db
        .update(userJourney)
        .set({
          ...(titleChanged ? { currentTitle: newTitle } : {}),
          ...(badgesChanged ? { badges: updatedBadges } : {}),
        })
        .where(eq(userJourney.userId, userId));
    }
  } catch (err) {
    console.error("[achievements] checkAndUpdateAchievements error:", err);
  }
}
