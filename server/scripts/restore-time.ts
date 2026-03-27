/**
 * ONE-TIME listening-time restoration script (Task #22).
 *
 * Inserts synthetic "Time Restoration" rows to compensate for time deleted
 * by the now-removed per-minute deduplication step.
 *
 * CHUNK SIZE: all inserted rows use at most MAX_CHUNK_SECONDS (60s). The
 * dedup step that runs at startup (a) caps rows > 120s to 120, and (b) deletes
 * exact duplicates partitioned by (user_id, chapter, DATE_TRUNC('second', completed_at)).
 * Using 60s chunks AND spacing each row 60 seconds apart means every row has a
 * unique timestamp, so neither safeguard removes restoration data.
 *
 * GUARD: a global sentinel row (userId = '__restore_v3_done__') is written
 * at the very end. On every subsequent startup the sentinel is found first
 * and the function returns immediately without touching any data.
 *
 * NOTE: Once the operator has confirmed the restoration succeeded in production,
 * the call to restoreListeningTime() in server/routes.ts startup chain should be
 * removed to eliminate the startup overhead of the sentinel check.
 */
import { db } from "../db";
import { storage } from "../storage";
import { scriptureProgress, chapterCompletions, users } from "@shared/schema";
import { sql, eq, and, count as drizzleCount, max } from "drizzle-orm";
import { checkAndUpdateAchievements } from "../achievements";

const MAX_CHUNK_SECONDS = 60;  // matches heartbeat interval; stays well below the 120s dedup cap
const TARGET_SECONDS_PER_CHAPTER = 330;
const KYLE_USER_ID = "40774829";
const GLOBAL_SENTINEL_USER_ID = "__restore_v3_done__";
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

async function globalSentinelExists(): Promise<boolean> {
  const rows = await db
    .select({ id: scriptureProgress.id })
    .from(scriptureProgress)
    .where(eq(scriptureProgress.userId, GLOBAL_SENTINEL_USER_ID))
    .limit(1);
  return rows.length > 0;
}

async function writeGlobalSentinel(): Promise<void> {
  await db.insert(scriptureProgress).values({
    userId: GLOBAL_SENTINEL_USER_ID,
    chapter: SENTINEL_CHAPTER,
    durationSeconds: MAX_CHUNK_SECONDS,
  });
}

/**
 * Insert restoration rows at most MAX_CHUNK_SECONDS each.
 * Each row is spaced 60 seconds later than the previous so that the dedup's
 * exact-duplicate check (PARTITION BY user_id, chapter, DATE_TRUNC('second', completed_at))
 * never sees two rows with the same timestamp and collapses them.
 *
 * Returns the timestamp immediately after the last inserted row, so callers
 * can chain multiple calls without timestamp collisions.
 */
async function insertChunks(
  userId: string,
  totalSeconds: number,
  startAt: Date
): Promise<{ rowsInserted: number; nextAt: Date }> {
  let remaining = totalSeconds;
  let rowsInserted = 0;
  let currentAt = new Date(startAt);
  while (remaining > 0) {
    const chunk = Math.min(remaining, MAX_CHUNK_SECONDS);
    await db.insert(scriptureProgress).values({
      userId,
      chapter: "Time Restoration",
      durationSeconds: chunk,
      completedAt: new Date(currentAt),
    });
    remaining -= chunk;
    rowsInserted++;
    currentAt = new Date(currentAt.getTime() + 60_000);
  }
  return { rowsInserted, nextAt: currentAt };
}

async function backdateTodayRestorationRows(): Promise<void> {
  const todayStr = new Date().toISOString().split('T')[0];
  const updated = await db
    .update(scriptureProgress)
    .set({ completedAt: sql`completed_at - INTERVAL '1 day'` })
    .where(
      and(
        eq(scriptureProgress.chapter, "Time Restoration"),
        sql`DATE(completed_at AT TIME ZONE 'UTC') = ${todayStr}`
      )
    )
    .returning({ id: scriptureProgress.id });
  if (updated.length > 0) {
    console.log(`[restore] Backdated ${updated.length} 'Time Restoration' row(s) from today to yesterday.`);
  }
}

export async function restoreListeningTime(): Promise<void> {
  if (await globalSentinelExists()) {
    return;
  }

  await backdateTodayRestorationRows();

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

    const { rowsInserted } = await insertChunks(userId, gap, backdatedAt);
    affectedUserIds.push(userId);

    const gapMin = Math.round(gap / 60);
    console.log(
      `[restore] user ${userId}: restored ${gapMin} min` +
      ` (${chaptersCompleted} chapters × ${TARGET_SECONDS_PER_CHAPTER}s` +
      ` − ${recordedSeconds}s recorded = ${rowsInserted} rows of ≤${MAX_CHUNK_SECONDS}s)`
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
      try { await checkAndUpdateAchievements(uid); } catch { /* non-fatal */ }
    }
    console.log("[restore] Backfills complete.");
  } else {
    console.log("[restore] No gaps found — nothing to restore.");
  }

  await writeGlobalSentinel();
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

  const sessionStart = new Date(Date.now() - 86400000);
  let nextAt = new Date(sessionStart);
  for (const ch of KYLE_EXTRA_CHAPTERS) {
    await db.insert(chapterCompletions).values({
      userId: KYLE_USER_ID,
      bookName: ch.bookName,
      chapter: ch.chapter,
      runNumber: 1,
      completedAt: nextAt,
    });
    const result = await insertChunks(KYLE_USER_ID, TARGET_SECONDS_PER_CHAPTER, nextAt);
    nextAt = result.nextAt;
  }

  const addedMin = Math.round((KYLE_EXTRA_CHAPTERS.length * TARGET_SECONDS_PER_CHAPTER) / 60);
  console.log(
    `[restore] Kyle: inserted ${KYLE_EXTRA_CHAPTERS.length} chapter completions` +
    ` + ${addedMin} min for Isaiah 61-66 + Jeremiah 1-15`
  );
  return true;
}
