/**
 * ONE-TIME listening-time restoration script (Task #22).
 *
 * Inserts synthetic "Time Restoration" rows to compensate for time deleted
 * by the now-removed per-minute deduplication step.
 *
 * Guard: inserts a sentinel row (userId = '__restore_v1_done__') at the end.
 * On every subsequent startup the sentinel is detected first and the function
 * returns immediately without touching any data.
 */
import { db } from "../db";
import { storage } from "../storage";
import { scriptureProgress, chapterCompletions, users } from "@shared/schema";
import { sql, eq, and, count as drizzleCount, sum, max } from "drizzle-orm";
import { checkAndUpdateAchievements } from "../achievements";

const TARGET_SECONDS_PER_CHAPTER = 330;
const KYLE_USER_ID = "40774829";
const SENTINEL_USER_ID = "__restore_v1_done__";
const SENTINEL_CHAPTER = "__sentinel__";

const KYLE_EXTRA_CHAPTERS: Array<{ bookName: string; chapter: number }> = [
  { bookName: "Isaiah", chapter: 61 },
  { bookName: "Isaiah", chapter: 62 },
  { bookName: "Isaiah", chapter: 63 },
  { bookName: "Isaiah", chapter: 64 },
  { bookName: "Isaiah", chapter: 65 },
  { bookName: "Isaiah", chapter: 66 },
  { bookName: "Jeremiah", chapter: 1 },
  { bookName: "Jeremiah", chapter: 2 },
  { bookName: "Jeremiah", chapter: 3 },
  { bookName: "Jeremiah", chapter: 4 },
  { bookName: "Jeremiah", chapter: 5 },
  { bookName: "Jeremiah", chapter: 6 },
  { bookName: "Jeremiah", chapter: 7 },
  { bookName: "Jeremiah", chapter: 8 },
  { bookName: "Jeremiah", chapter: 9 },
  { bookName: "Jeremiah", chapter: 10 },
  { bookName: "Jeremiah", chapter: 11 },
  { bookName: "Jeremiah", chapter: 12 },
  { bookName: "Jeremiah", chapter: 13 },
  { bookName: "Jeremiah", chapter: 14 },
  { bookName: "Jeremiah", chapter: 15 },
];

export async function restoreListeningTime(): Promise<void> {
  const sentinelRows = await db
    .select({ id: scriptureProgress.id })
    .from(scriptureProgress)
    .where(eq(scriptureProgress.userId, SENTINEL_USER_ID))
    .limit(1);

  if (sentinelRows.length > 0) {
    return;
  }

  console.log("[restore] Starting one-time listening time restoration...");

  const affectedUserIds: string[] = [];

  const allUsers = await db.select({ id: users.id }).from(users);

  for (const user of allUsers) {
    const userId = user.id;

    const [chapterCountRow] = await db
      .select({ count: drizzleCount() })
      .from(chapterCompletions)
      .where(eq(chapterCompletions.userId, userId));
    const chaptersCompleted = Number(chapterCountRow?.count ?? 0);
    if (chaptersCompleted === 0) continue;

    const [timeRow] = await db
      .select({
        total: sql<string>`COALESCE(SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)), 0)`,
      })
      .from(scriptureProgress)
      .where(eq(scriptureProgress.userId, userId));
    const recordedSeconds = Number(timeRow?.total ?? 0);

    const expectedSeconds = chaptersCompleted * TARGET_SECONDS_PER_CHAPTER;
    const gap = Math.max(0, expectedSeconds - recordedSeconds);
    if (gap === 0) continue;

    const [lastRow] = await db
      .select({ completedAt: max(scriptureProgress.completedAt) })
      .from(scriptureProgress)
      .where(eq(scriptureProgress.userId, userId));
    const lastDate = lastRow?.completedAt ? new Date(lastRow.completedAt) : new Date();
    const backdatedAt = new Date(lastDate.getTime() - 86400000);

    let remaining = gap;
    let rowsInserted = 0;
    while (remaining > 0) {
      const chunk = Math.min(remaining, 3600);
      await db.insert(scriptureProgress).values({
        userId,
        chapter: "Time Restoration",
        durationSeconds: chunk,
        completedAt: backdatedAt,
      });
      remaining -= chunk;
      rowsInserted++;
    }

    affectedUserIds.push(userId);
    const gapMin = Math.round(gap / 60);
    console.log(
      `[restore] user ${userId}: restored ${gapMin} min` +
      ` (${chaptersCompleted} chapters × ${TARGET_SECONDS_PER_CHAPTER}s` +
      ` − ${recordedSeconds}s recorded = ${rowsInserted} rows)`
    );
  }

  const kyleChanged = await restoreKyleSession();
  if (kyleChanged && !affectedUserIds.includes(KYLE_USER_ID)) {
    affectedUserIds.push(KYLE_USER_ID);
  }

  if (affectedUserIds.length > 0) {
    console.log(`[restore] Running backfills for ${affectedUserIds.length} affected users...`);
    await storage.backfillChapterCompletionsFromProgress();
    await storage.backfillAllUserJourneys();
    await storage.backfillJourneyScores();
    for (const uid of affectedUserIds) {
      try { await checkAndUpdateAchievements(uid); } catch { }
    }
    console.log("[restore] Backfills complete.");
  } else {
    console.log("[restore] No gaps found — nothing to restore.");
  }

  await db.insert(scriptureProgress).values({
    userId: SENTINEL_USER_ID,
    chapter: SENTINEL_CHAPTER,
    durationSeconds: 1,
  });

  console.log("[restore] One-time restoration finished and sentinel written.");
}

async function restoreKyleSession(): Promise<boolean> {
  const existing = await db
    .select({ id: chapterCompletions.id })
    .from(chapterCompletions)
    .where(
      and(
        eq(chapterCompletions.userId, KYLE_USER_ID),
        eq(chapterCompletions.bookName, "Isaiah"),
        eq(chapterCompletions.chapter, 61)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return false;
  }

  const now = new Date();
  for (const ch of KYLE_EXTRA_CHAPTERS) {
    await db.insert(chapterCompletions).values({
      userId: KYLE_USER_ID,
      bookName: ch.bookName,
      chapter: ch.chapter,
      runNumber: 1,
      completedAt: now,
    });
    await db.insert(scriptureProgress).values({
      userId: KYLE_USER_ID,
      chapter: "Time Restoration",
      durationSeconds: TARGET_SECONDS_PER_CHAPTER,
      completedAt: now,
    });
  }

  const addedMin = Math.round((KYLE_EXTRA_CHAPTERS.length * TARGET_SECONDS_PER_CHAPTER) / 60);
  console.log(
    `[restore] Kyle: inserted ${KYLE_EXTRA_CHAPTERS.length} chapter completions` +
    ` + ${addedMin} min for Isaiah 61-66 + Jeremiah 1-15`
  );
  return true;
}
