import { db } from "../db";
import { storage } from "../storage";
import { scriptureProgress, chapterCompletions, users } from "@shared/schema";
import { sql } from "drizzle-orm";
import { checkAndUpdateAchievements } from "../achievements";

const TARGET_SECONDS_PER_CHAPTER = 330;
const KYLE_USER_ID = "40774829";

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
  let anyChanges = false;

  const allUsers = await db.select({ id: users.id }).from(users);

  for (const user of allUsers) {
    const userId = user.id;

    const chaptersResult = await db.execute(sql`
      SELECT COUNT(*) AS count FROM chapter_completions WHERE user_id = ${userId}
    `);
    const chaptersCompleted = Number((chaptersResult.rows[0] as any)?.count ?? 0);
    if (chaptersCompleted === 0) continue;

    const timeResult = await db.execute(sql`
      SELECT COALESCE(SUM(LEAST(duration_seconds, 3600)), 0) AS total
      FROM scripture_progress WHERE user_id = ${userId}
    `);
    const recordedSeconds = Number((timeResult.rows[0] as any)?.total ?? 0);

    const expectedSeconds = chaptersCompleted * TARGET_SECONDS_PER_CHAPTER;
    const gap = Math.max(0, expectedSeconds - recordedSeconds);
    if (gap === 0) continue;

    const lastResult = await db.execute(sql`
      SELECT completed_at FROM scripture_progress
      WHERE user_id = ${userId}
      ORDER BY completed_at DESC LIMIT 1
    `);
    const lastDate = lastResult.rows[0]
      ? new Date((lastResult.rows[0] as any).completed_at)
      : new Date();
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

    anyChanges = true;
    const gapMin = Math.round(gap / 60);
    console.log(`[restore] user ${userId}: restored ${gapMin} min (${chaptersCompleted} chapters × ${TARGET_SECONDS_PER_CHAPTER}s − ${recordedSeconds}s recorded = ${rowsInserted} rows)`);
  }

  const kyleChanged = await restoreKyleSession();
  if (kyleChanged) anyChanges = true;

  if (anyChanges) {
    console.log("[restore] Running post-restoration backfills...");
    await storage.backfillChapterCompletionsFromProgress();
    await storage.backfillAllUserJourneys();
    await storage.backfillJourneyScores();
    const allUserIds = await storage.getAllUserIds();
    for (const uid of allUserIds) {
      try { await checkAndUpdateAchievements(uid); } catch { }
    }
    console.log("[restore] Post-restoration backfills complete.");
  } else {
    console.log("[restore] No time gaps found — restoration already complete.");
  }
}

async function restoreKyleSession(): Promise<boolean> {
  const existing = await db.execute(sql`
    SELECT id FROM chapter_completions
    WHERE user_id = ${KYLE_USER_ID} AND book_name = 'Isaiah' AND chapter = 61
    LIMIT 1
  `);
  if (existing.rows.length > 0) {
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
  console.log(`[restore] Kyle: inserted ${KYLE_EXTRA_CHAPTERS.length} chapter completions + ${addedMin} min for Isaiah 61-66 + Jeremiah 1-15`);
  return true;
}
