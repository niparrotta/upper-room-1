import { db } from "./db";
import { getDefaultBibleIdForLanguage } from "./bible-api";
import { createHash } from 'crypto';
import { 
  profiles, dailyReadings, communityMessages, courses,
  scriptureProgress, videos, adminMessages, users,
  userSettings, readingPlan, chapterVideos,
  scriptureChapters, sessions, walkEvents, emailSubscribers, leaderboardSettings,
  chapterCompletions, playbackState, userJourney,
  friends, encouragements, notifications, deviceTokens,
  listeningSessions, sessionParticipants,
  verseCollections, savedVerses, verseMessages, scriptureQuestions,
  institutions, institutionMemberships, institutionRooms, institutionRoomParticipants, institutionListeningSessions,
  institutionPosts, institutionPostAmens,
  type Profile, type DailyReading, type CommunityMessage, type Course,
  type ScriptureProgress, 
  type Video, type AdminMessage, type UserProgress, type User,
  type UserSettings,
  type ReadingPlan, type ChapterVideo, type ScriptureChapter, type WalkEvent,
  type EmailSubscriber, type LeaderboardSettings, type LeaderboardEntry, type GlobalListenerStats,
  type ChapterCompletion, type UserJourney, type PlaybackState, type BookProgress,
  type Friend, type Encouragement, type Notification,
  type ListeningSession, type SessionParticipant,
  type VerseCollection, type SavedVerse, type VerseMessage,
  type ScriptureQuestion,
  type Institution, type InstitutionMembership, type InstitutionRoom, type InstitutionRoomParticipant, type InstitutionListeningSession, type InstitutionWithStats,
  type InstitutionPost,
  type SessionTrack
} from "@shared/schema";
import { eq, desc, sql, and, gte, asc, or, lt, gt, ne, inArray } from "drizzle-orm";
import { BOOK_TOTALS } from "./achievements";

function localMidnight(timezone?: string): Date {
  const now = new Date();
  if (!timezone) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(now);
    const h = parseInt(parts.find(p => p.type === 'hour')!.value);
    const m = parseInt(parts.find(p => p.type === 'minute')!.value);
    const s = parseInt(parts.find(p => p.type === 'second')!.value);
    return new Date(now.getTime() - (h * 3600 + m * 60 + s) * 1000);
  } catch {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
}

function localDateParts(timezone: string | undefined, now: Date): { dayOfMonth: number; dayOfYear: number } {
  if (!timezone) {
    const dom = now.getUTCDate();
    const yr = now.getUTCFullYear();
    const mo = now.getUTCMonth();
    const doy = Math.floor((Date.UTC(yr, mo, dom) - Date.UTC(yr, 0, 1)) / 86400000) + 1;
    return { dayOfMonth: dom, dayOfYear: doy };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: 'numeric', day: 'numeric',
    }).formatToParts(now);
    const year = parseInt(parts.find(p => p.type === 'year')!.value);
    const month = parseInt(parts.find(p => p.type === 'month')!.value);
    const day = parseInt(parts.find(p => p.type === 'day')!.value);
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const dim = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const dayOfYear = dim.slice(0, month - 1).reduce((a, b) => a + b, 0) + day;
    return { dayOfMonth: day, dayOfYear };
  } catch {
    const dom = now.getUTCDate();
    const yr = now.getUTCFullYear();
    const mo = now.getUTCMonth();
    const doy = Math.floor((Date.UTC(yr, mo, dom) - Date.UTC(yr, 0, 1)) / 86400000) + 1;
    return { dayOfMonth: dom, dayOfYear: doy };
  }
}

function localDateStr(timezone?: string): string {
  if (!timezone) return new Date().toISOString().split('T')[0];
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

function localDateOffset(offsetDays: number, timezone?: string): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  if (!timezone) return d.toISOString().split('T')[0];
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(d);
  } catch {
    return d.toISOString().split('T')[0];
  }
}

/**
 * Parse a chapter string like "Genesis 1" or "1 Corinthians 13" into its
 * components.  The last whitespace-delimited token must be the chapter
 * number; everything before it is the book name.
 *
 * Examples:
 *   "Genesis 1"          -> { bookName: "Genesis",       chapterNum: 1  }
 *   "1 Corinthians 13"   -> { bookName: "1 Corinthians", chapterNum: 13 }
 *   "Song of Solomon 3"  -> { bookName: "Song of Solomon", chapterNum: 3 }
 */
function parseChapterString(chapterStr: string): { bookName: string; chapterNum: number } {
  const lastSpace = chapterStr.lastIndexOf(' ');
  if (lastSpace === -1) return { bookName: chapterStr, chapterNum: 1 };
  const numPart = parseInt(chapterStr.slice(lastSpace + 1), 10);
  if (isNaN(numPart)) return { bookName: chapterStr, chapterNum: 1 };
  return { bookName: chapterStr.slice(0, lastSpace), chapterNum: numPart };
}

export interface IStorage {
  // Profiles
  getProfile(userId: string): Promise<Profile | undefined>;
  createProfile(userId: string): Promise<Profile>;
  updateProfile(userId: string, data: Partial<Profile>): Promise<Profile>;

  // Readings
  getReadingByDate(date: string): Promise<DailyReading | undefined>;
  getAllReadings(): Promise<DailyReading[]>;
  createReading(reading: typeof dailyReadings.$inferInsert): Promise<DailyReading>;

  // Messages
  getMessages(): Promise<CommunityMessage[]>;
  createMessage(userId: string, username: string, content: string): Promise<CommunityMessage>;

  // Courses
  getCourses(): Promise<Course[]>;
  createCourse(course: typeof courses.$inferInsert): Promise<Course>;

  // Progress Tracking
  logScriptureProgress(userId: string, chapter: string, durationSeconds: number, country?: string, city?: string, lat?: string, lng?: string): Promise<ScriptureProgress | null>;
  getUserProgress(userId: string, timezone?: string): Promise<UserProgress>;

  // Users (Admin)
  getAllUsers(): Promise<User[]>;
  getUser(userId: string): Promise<User | undefined>;
  updateUser(userId: string, data: Partial<User>): Promise<User>;
  deleteUserAccount(userId: string): Promise<void>;

  // Videos
  getVideos(): Promise<Video[]>;
  getPublishedVideos(): Promise<Video[]>;
  createVideo(data: typeof videos.$inferInsert): Promise<Video>;
  updateVideo(id: number, data: Partial<Video>): Promise<Video>;
  deleteVideo(id: number): Promise<void>;

  // Admin Messages
  sendAdminMessage(fromAdminId: string, toUserId: string, subject: string, content: string): Promise<AdminMessage>;
  getUserMessages(userId: string): Promise<AdminMessage[]>;
  markMessageRead(messageId: number): Promise<void>;

  // User Settings
  getUserSettings(userId: string): Promise<UserSettings | undefined>;
  createUserSettings(userId: string): Promise<UserSettings>;
  updateUserSettings(userId: string, data: Partial<UserSettings>): Promise<UserSettings>;

  // Reading Plan
  getActiveReadingPlan(): Promise<ReadingPlan | undefined>;
  getAllReadingPlans(): Promise<ReadingPlan[]>;
  createReadingPlan(data: typeof readingPlan.$inferInsert): Promise<ReadingPlan>;
  updateReadingPlan(id: number, data: Partial<ReadingPlan>): Promise<ReadingPlan>;

  // Chapter Videos
  getChaptersForDay(planId: number, dayNumber: number): Promise<ChapterVideo[]>;
  getAllChapterVideos(): Promise<ChapterVideo[]>;
  getChapterVideosForPlan(planId: number): Promise<ChapterVideo[]>;
  createChapterVideo(data: typeof chapterVideos.$inferInsert): Promise<ChapterVideo>;
  updateChapterVideo(id: number, data: Partial<ChapterVideo>): Promise<ChapterVideo>;
  deleteChapterVideo(id: number): Promise<void>;

  // Scripture Chapters (1 Chapter Library)
  getScriptureChapter(bookName: string, chapterNumber: number): Promise<ScriptureChapter | undefined>;
  getAllScriptureChapters(): Promise<ScriptureChapter[]>;
  createScriptureChapter(data: typeof scriptureChapters.$inferInsert): Promise<ScriptureChapter>;
  updateScriptureChapter(id: number, data: Partial<ScriptureChapter>): Promise<ScriptureChapter>;

  // Walk Events
  getActiveWalkEvents(): Promise<WalkEvent[]>;
  getAllWalkEvents(): Promise<WalkEvent[]>;
  createWalkEvent(data: typeof walkEvents.$inferInsert): Promise<WalkEvent>;
  updateWalkEvent(id: number, data: Partial<WalkEvent>): Promise<WalkEvent>;
  deleteWalkEvent(id: number): Promise<void>;

  // Email Subscribers
  createSubscriber(email: string, name?: string, phone?: string, wantsEmail?: boolean, wantsWhatsApp?: boolean, source?: string): Promise<EmailSubscriber>;
  getAllSubscribers(): Promise<EmailSubscriber[]>;
  deleteSubscriber(id: number): Promise<void>;

  // Leaderboard
  getLeaderboardSettings(userId: string): Promise<LeaderboardSettings | undefined>;
  upsertLeaderboardSettings(userId: string, data: Partial<LeaderboardSettings>): Promise<LeaderboardSettings>;
  getLeaderboard(): Promise<LeaderboardEntry[]>;
  getTimedLeaderboard(periodHours: number, timezone?: string): Promise<LeaderboardEntry[]>;
  getLeaderboardSince(cutoff: Date): Promise<LeaderboardEntry[]>;
  backfillLeaderboardSettings(): Promise<number>;

  // Chapter Completions
  markChapterComplete(userId: string, bookName: string, chapter: number): Promise<ChapterCompletion>;
  getChapterCompletions(userId: string): Promise<{ bookName: string; chapter: number }[]>;
  getBookProgress(userId: string): Promise<BookProgress[]>;

  // Backfill
  backfillChapterCompletionsFromProgress(): Promise<{ usersProcessed: number; completionsCreated: number }>;
  backfillJourneyScores(): Promise<{ usersUpdated: number }>;

  // Journey Tracking
  getOrCreateJourney(userId: string, timezone?: string): Promise<UserJourney>;
  incrementJourneyDay(userId: string, timezone?: string): Promise<UserJourney>;
  checkAndCompleteBibleRun(userId: string): Promise<{ completed: boolean; bibleCompletions: number }>;
  syncCycleStartBook(userId: string, newStartBook: string): Promise<void>;
  startNewCycle(userId: string): Promise<void>;
  getBooksCompletedCurrentCycle(userId: string): Promise<number>;
  getActionCounts(userId: string): Promise<{ encouragementsSent: number; acceptedFriendsCount: number; encouragementsReceived: number }>;
  getTotalScriptureTime(userId: string): Promise<number>;

  // Playback State
  savePlaybackState(userId: string, bookName: string, chapter: number, timeSeconds: number): Promise<PlaybackState>;
  getPlaybackState(userId: string): Promise<PlaybackState | null>;

  // Progress Recalculation
  recalculateUserProgress(userId: string): Promise<{
    chaptersCompleted: number;
    booksCompleted: number;
    totalMinutesListened: number;
  }>;

  deduplicateProgressForUser(userId: string): Promise<{ deletedCount: number; secondsBefore: number; secondsAfter: number }>;
  deduplicateProgressAllUsers(): Promise<{ usersProcessed: number; totalSecondsRemoved: number }>;
  cleanupStuckChapterRows(): Promise<{ deletedCount: number }>;

  // Global Stats
  getGlobalListenerStats(): Promise<GlobalListenerStats>;

  // Social - Friends
  sendFriendRequest(fromUserId: string, toUserId: string): Promise<Friend>;
  respondToFriendRequest(friendId: number, status: 'accepted' | 'declined'): Promise<Friend>;
  getFriends(userId: string): Promise<Friend[]>;
  getPendingFriendRequests(userId: string): Promise<Friend[]>;
  getFriendship(userId: string, friendId: string): Promise<Friend | null>;
  removeFriend(userId: string, friendId: string): Promise<void>;
  getPublicUserProfile(targetId: string, viewerId: string | null): Promise<{
    userId: string;
    displayName: string;
    username: string | null;
    profileImageUrl: string | null;
    bio: string | null;
    isOwnProfile: boolean;
    friendshipStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends';
    stats: { journeyScore: number; currentStreak: number; longestStreak: number; bibleCompletions: number; daysOnJourney: number; currentTitle: string; currentStage: number; totalScriptureTime: number; badges: { id: string; unlockedAt: string }[] } | null;
    lastListened: { bookName: string; chapter: number; updatedAt: string } | null;
  }>;
  searchUserByUsername(query: string): Promise<{ userId: string; username: string; displayName: string | null; profileImage: string | null } | null>;
  searchUsersByEmails(emails: string[], currentUserId: string): Promise<{ userId: string; displayName: string; profileImage: string | null; email: string }[]>;
  matchContactsByEmailHashes(emailHashes: string[], currentUserId: string): Promise<{ userId: string; displayName: string; profileImage: string | null }[]>;
  // Device tokens
  upsertDeviceToken(userId: string, token: string, platform: string): Promise<void>;
  removeDeviceToken(token: string): Promise<void>;
  getDeviceTokensForUser(userId: string): Promise<string[]>;
  getFriendProgressView(userId: string, friendId: string): Promise<{
    userId: string;
    username: string;
    displayName: string | null;
    profileImage: string | null;
    currentStreak: number;
    journeyScore: number;
    activeToday: boolean;
    lastListenedAt: string | null;
    bibleCompletions: number;
    currentTitle: string;
    currentStage: number;
    badges: { id: string; unlockedAt: string }[];
  } | null>;
  updateLastListenedAt(userId: string): Promise<void>;

  // Social - Encouragements
  sendEncouragement(fromUserId: string, toUserId: string, message: string): Promise<Encouragement>;
  getDailyEncouragementCount(fromUserId: string, toUserId: string): Promise<number>;
  getTotalDailyEncouragementCount(fromUserId: string): Promise<number>;

  // Social - Notifications
  createNotification(userId: string, type: string, fromUserId: string | null, message: string): Promise<Notification | null>;
  getNotifications(userId: string): Promise<Notification[]>;
  getUnreadNotificationCount(userId: string): Promise<number>;
  markNotificationsRead(userId: string): Promise<void>;
  getBasicUserInfo(userId: string): Promise<{ displayName: string; profileImage: string | null } | null>;
  getAllUserIds(): Promise<string[]>;
  getUsersEligibleForReminder(utcHHMM: string): Promise<string[]>;

  // Listening Sessions
  createListeningSession(hostUserId: string, track: any, isPlaying: boolean, positionSeconds: number): Promise<import("@shared/schema").ListeningSession>;
  getListeningSession(code: string): Promise<import("@shared/schema").ListeningSession | undefined>;
  getActiveSessionForHost(hostUserId: string): Promise<import("@shared/schema").ListeningSession | undefined>;
  updateSessionState(code: string, data: { currentTrack?: any; isPlaying?: boolean; positionSeconds?: number }): Promise<import("@shared/schema").ListeningSession | undefined>;
  deleteListeningSession(code: string): Promise<void>;
  addSessionParticipant(sessionId: number, userId: string | null, guestToken?: string): Promise<void>;
  removeSessionParticipant(sessionId: number, userId: string | null, guestToken?: string): Promise<void>;
  pingSessionParticipant(sessionId: number, userId: string | null, guestToken?: string): Promise<void>;
  getSessionParticipantCount(sessionId: number): Promise<number>;
  cleanupExpiredSessions(): Promise<void>;

  // Verse Collections & Saved Verses
  getOrCreateDefaultCollections(userId: string): Promise<VerseCollection[]>;
  migrateVerseCollectionNames(): Promise<{ renamed: number; merged: number }>;
  getVerseCollections(userId: string): Promise<VerseCollection[]>;
  saveVerse(userId: string, collectionId: number, verseText: string, bookName: string, chapter: number, verseReference: string, note?: string | null): Promise<SavedVerse>;
  getVersesByCollection(userId: string, collectionId: number): Promise<SavedVerse[]>;
  updateVerseNote(userId: string, verseId: number, note: string | null): Promise<SavedVerse | null>;
  deleteVerse(userId: string, verseId: number): Promise<void>;

  // Verse Messages
  sendVerseMessage(fromUserId: string, toUserId: string, verseText: string, bookName: string, chapter: number, verseReference: string): Promise<VerseMessage>;
  getVerseMessages(userId: string): Promise<{ messages: VerseMessage[]; unreadCount: number }>;
  getReceivedVerseMessages(userId: string): Promise<Array<VerseMessage & { senderName: string | null; senderImage: string | null }>>;
  getSentVerseMessages(userId: string): Promise<VerseMessage[]>;
  getVerseThread(userId: string, friendId: string): Promise<Array<VerseMessage & { senderName: string | null; senderImage: string | null }>>;
  markVerseThreadRead(userId: string, friendId: string): Promise<void>;
  markVerseMessagesRead(userId: string): Promise<void>;
  markSingleVerseMessageRead(userId: string, messageId: number): Promise<void>;
  deleteVerseMessage(userId: string, messageId: number): Promise<void>;

  // Scripture Questions
  getScriptureQuestions(userId: string): Promise<ScriptureQuestion[]>;
  createScriptureQuestion(userId: string, data: { scriptureReference: string; bookName: string; chapter: number; questionText: string }): Promise<ScriptureQuestion>;
  updateScriptureQuestion(userId: string, questionId: number, data: { answerText?: string; status?: string }): Promise<ScriptureQuestion | null>;
  deleteScriptureQuestion(userId: string, questionId: number): Promise<void>;

  // Institutions
  createInstitution(data: { name: string; slug: string; type: string; bio?: string; location?: string; profileImageUrl?: string; coverImageUrl?: string; createdByUserId: string }): Promise<Institution>;
  getInstitutionBySlug(slug: string, requestingUserId?: string): Promise<InstitutionWithStats | null>;
  getInstitutionById(id: number, requestingUserId?: string): Promise<InstitutionWithStats | null>;
  updateInstitution(id: number, data: Partial<Pick<Institution, 'name' | 'bio' | 'location' | 'profileImageUrl' | 'coverImageUrl' | 'type'>>): Promise<Institution>;
  listInstitutions(search?: string, limit?: number): Promise<InstitutionWithStats[]>;
  getMyInstitutions(userId: string): Promise<InstitutionWithStats[]>;
  joinInstitution(institutionId: number, userId: string): Promise<InstitutionMembership>;
  leaveInstitution(institutionId: number, userId: string): Promise<void>;
  getMembership(institutionId: number, userId: string): Promise<InstitutionMembership | null>;
  getMembers(institutionId: number): Promise<Array<InstitutionMembership & { displayName: string | null; profileImageUrl: string | null; username: string | null }>>;
  updateMemberRole(institutionId: number, userId: string, role: string): Promise<void>;

  // Institution Rooms
  startRoom(institutionId: number, startedByUserId: string, streamType: string, track?: SessionTrack | null): Promise<InstitutionRoom>;
  getActiveRoom(institutionId: number): Promise<InstitutionRoom | null>;
  updateRoomState(roomId: number, track: SessionTrack | null, isPlaying: boolean, positionSeconds: number): Promise<InstitutionRoom>;
  endRoom(roomId: number, institutionId: number): Promise<void>;
  joinRoom(roomId: number, userId: string): Promise<void>;
  leaveRoom(roomId: number, userId: string): Promise<void>;
  pingRoom(roomId: number, userId: string): Promise<void>;
  getActiveParticipants(roomId: number): Promise<InstitutionRoomParticipant[]>;

  // Institution Listening Time (separate from personal)
  logInstitutionListening(institutionId: number, roomId: number, userId: string, durationSeconds: number): Promise<void>;
  getInstitutionTotalSeconds(institutionId: number): Promise<number>;
  getInstitutionTodaySeconds(institutionId: number): Promise<number>;

  // Institution Community Board
  createInstitutionPost(data: { institutionId: number; authorUserId: string; type: string; text: string; scriptureReference?: string; scriptureText?: string }): Promise<InstitutionPost>;
  getInstitutionPosts(institutionId: number, requestingUserId?: string): Promise<Array<InstitutionPost & { authorName: string | null; authorImage: string | null; userAmened: boolean }>>;
  deleteInstitutionPost(postId: number): Promise<void>;
  toggleInstitutionPostAmen(postId: number, userId: string): Promise<{ amenCount: number; userAmened: boolean }>;
}

export class DatabaseStorage implements IStorage {
  async getProfile(userId: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId));
    return profile;
  }

  async createProfile(userId: string): Promise<Profile> {
    const [profile] = await db.insert(profiles).values({ userId }).returning();
    return profile;
  }

  async updateProfile(userId: string, data: Partial<Profile>): Promise<Profile> {
    const [updated] = await db.update(profiles).set(data).where(eq(profiles.userId, userId)).returning();
    return updated;
  }

  async getReadingByDate(dateStr: string): Promise<DailyReading | undefined> {
    const [reading] = await db.select().from(dailyReadings).where(eq(dailyReadings.date, dateStr));
    return reading;
  }

  async getAllReadings(): Promise<DailyReading[]> {
    return await db.select().from(dailyReadings).orderBy(desc(dailyReadings.date));
  }

  async createReading(reading: typeof dailyReadings.$inferInsert): Promise<DailyReading> {
    const [newReading] = await db.insert(dailyReadings).values(reading).returning();
    return newReading;
  }

  async getMessages(): Promise<CommunityMessage[]> {
    return await db.select().from(communityMessages).orderBy(desc(communityMessages.createdAt)).limit(50);
  }

  async createMessage(userId: string, username: string, content: string): Promise<CommunityMessage> {
    const [message] = await db.insert(communityMessages).values({ userId, username, content }).returning();
    return message;
  }

  async getCourses(): Promise<Course[]> {
    return await db.select().from(courses);
  }

  async createCourse(course: typeof courses.$inferInsert): Promise<Course> {
    const [newCourse] = await db.insert(courses).values(course).returning();
    return newCourse;
  }

  async logScriptureProgress(userId: string, chapter: string, durationSeconds: number, country?: string, city?: string, lat?: string, lng?: string): Promise<ScriptureProgress | null> {
    // Ignore sessions shorter than 10 seconds to filter out accidental taps
    if (durationSeconds < 10) return null;

    // Cap at 120 seconds per call (heartbeat fires every 60s; anything larger is background-throttle drift)
    if (durationSeconds > 120) {
      durationSeconds = 120;
    }

    // Per-chapter daily cap: skip the insert if adding this chunk would push the
    // accumulated time for this chapter today past 3600 seconds (60 min).
    // This is a server-side safety net for the iOS screen-lock bug where the audio
    // element ends but 'ended' never fires, causing heartbeats to keep accumulating.
    const todayStr = new Date().toISOString().split('T')[0];
    const [chapterTodayTotal] = await db.select({
      total: sql<number>`COALESCE(SUM(LEAST(duration_seconds, 3600)), 0)`,
    }).from(scriptureProgress)
      .where(and(
        eq(scriptureProgress.userId, userId),
        eq(scriptureProgress.chapter, chapter),
        sql`DATE(completed_at) = ${todayStr}`
      ));
    if (Number(chapterTodayTotal?.total ?? 0) + durationSeconds > 3600) {
      console.log(`[progress] Skipped scripture progress for user ${userId}, chapter "${chapter}" — daily cap reached (${Number(chapterTodayTotal?.total ?? 0)}s already, +${durationSeconds}s rejected)`);
      return null;
    }

    const [progress] = await db.insert(scriptureProgress).values({
      userId,
      chapter,
      durationSeconds,
      ...(country ? { country } : {}),
      ...(city ? { city } : {}),
      ...(lat ? { latitude: lat } : {}),
      ...(lng ? { longitude: lng } : {}),
    }).returning();

    console.log(
      `[progress] listening event recorded user=${userId} chapter="${chapter}" ` +
      `durationSeconds=${durationSeconds} completedAt=${progress.completedAt?.toISOString() ?? 'unknown'} ` +
      `(source: scripture_progress — same table as Community leaderboard)`,
    );

    // Award time-in-Word journey points (1 pt per 5 meaningful minutes, 180 min/day cap)
    this.awardTimePoints(userId, durationSeconds).catch(() => {});

    return progress;
  }

  private async awardTimePoints(userId: string, newSeconds: number): Promise<void> {
    const todayStr = new Date().toISOString().split('T')[0];
    const [todayTotal] = await db.select({
      total: sql<number>`COALESCE(SUM(LEAST(duration_seconds, 3600)), 0)`,
    }).from(scriptureProgress)
      .where(and(
        eq(scriptureProgress.userId, userId),
        sql`DATE(completed_at) = ${todayStr}`
      ));

    const totalNow = Number(todayTotal.total);
    const totalBefore = Math.max(0, totalNow - newSeconds);
    const capSeconds = 180 * 60;

    const pointsFor = (secs: number) => {
      const capped = Math.min(secs, capSeconds);
      const extra = Math.max(0, secs - capSeconds);
      return Math.floor(capped / 300) + Math.floor((extra / 300) * 0.25);
    };

    const pts = pointsFor(totalNow) - pointsFor(totalBefore);
    if (pts > 0) {
      await this.awardJourneyPoints(userId, pts);
    }
  }

  private async awardJourneyPoints(userId: string, points: number): Promise<void> {
    if (points <= 0) return;
    await this.getOrCreateJourney(userId);
    await db.update(userJourney)
      .set({ journeyScore: sql`${userJourney.journeyScore} + ${points}` })
      .where(eq(userJourney.userId, userId));
  }

  async getUserProgress(userId: string, timezone?: string): Promise<UserProgress> {
    const now = new Date();
    const startOfToday = localMidnight(timezone);
    const { dayOfMonth, dayOfYear } = localDateParts(timezone, now);
    // Compute local week start (Sunday) using day-offset arithmetic on local midnight,
    // avoiding server-local Date methods that would give the wrong day for UTC+ timezones.
    const localDayOfWeek = timezone ? (() => {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone, weekday: 'short',
        }).formatToParts(now);
        const ws = parts.find(p => p.type === 'weekday')!.value;
        return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(ws);
      } catch { return now.getUTCDay(); }
    })() : now.getUTCDay();
    const startOfWeek = new Date(startOfToday.getTime() - localDayOfWeek * 86400000);
    // Month start = local midnight on day 1 of the current local month
    const startOfMonth = new Date(startOfToday.getTime() - (dayOfMonth - 1) * 86400000);
    // Year start = local midnight on Jan 1 of the current local year
    const startOfYear = new Date(startOfToday.getTime() - (dayOfYear - 1) * 86400000);

    const [
      scrTotalResult,
      scrTodayResult,
      scrWeekResult,
      scrMonthResult,
      scrYearResult,
      todayBooksResult,
      weeklyBooksResult,
      monthlyBooksResult,
      yearlyBooksResult,
      distinctDaysResult,
    ] = await Promise.all([
      db.execute(sql`SELECT COALESCE(SUM(LEAST(duration_seconds,3600)),0) AS total FROM scripture_progress WHERE user_id=${userId}`),
      db.execute(sql`SELECT COALESCE(SUM(LEAST(duration_seconds,3600)),0) AS total FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfToday}`),
      db.execute(sql`SELECT COALESCE(SUM(LEAST(duration_seconds,3600)),0) AS total FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfWeek}`),
      db.execute(sql`SELECT COALESCE(SUM(LEAST(duration_seconds,3600)),0) AS total FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfMonth}`),
      db.execute(sql`SELECT COALESCE(SUM(LEAST(duration_seconds,3600)),0) AS total FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfYear}`),
      db.execute(sql`SELECT COUNT(DISTINCT chapter) AS count FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfToday}`),
      db.execute(sql`SELECT COUNT(DISTINCT chapter) AS count FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfWeek}`),
      db.execute(sql`SELECT COUNT(DISTINCT chapter) AS count FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfMonth}`),
      db.execute(sql`SELECT COUNT(DISTINCT chapter) AS count FROM scripture_progress WHERE user_id=${userId} AND completed_at>=${startOfYear}`),
      timezone
        ? db.execute(sql`SELECT DATE(completed_at AT TIME ZONE 'UTC' AT TIME ZONE ${timezone})::text AS day FROM scripture_progress WHERE user_id=${userId} GROUP BY 1 ORDER BY 1 DESC`)
        : db.execute(sql`SELECT DATE(completed_at)::text AS day FROM scripture_progress WHERE user_id=${userId} GROUP BY 1 ORDER BY 1 DESC`),
    ]);

    const [scrTotalRow] = scrTotalResult.rows as { total: string }[];
    const [scrTodayRow] = scrTodayResult.rows as { total: string }[];
    const [scrWeekRow] = scrWeekResult.rows as { total: string }[];
    const [scrMonthRow] = scrMonthResult.rows as { total: string }[];
    const [scrYearRow] = scrYearResult.rows as { total: string }[];
    const [todayBooksRow] = todayBooksResult.rows as { count: string }[];
    const [weeklyBooksRow] = weeklyBooksResult.rows as { count: string }[];
    const [monthlyBooksRow] = monthlyBooksResult.rows as { count: string }[];
    const [yearlyBooksRow] = yearlyBooksResult.rows as { count: string }[];
    const distinctDays = (distinctDaysResult.rows as { day: string }[]);

    let streak = 0;
    let lastListenedDate: string | null = null;
    if (distinctDays.length > 0) {
      lastListenedDate = distinctDays[0].day;
      const todayStr = localDateStr(timezone);
      const yesterdayStr = new Date(localMidnight(timezone).getTime() - 86400000).toISOString().split('T')[0];
      const firstDay = distinctDays[0].day;
      if (firstDay === todayStr || firstDay === yesterdayStr) {
        streak = 1;
        for (let i = 1; i < distinctDays.length; i++) {
          const prev = new Date(distinctDays[i - 1].day + 'T00:00:00');
          const curr = new Date(distinctDays[i].day + 'T00:00:00');
          const diff = (prev.getTime() - curr.getTime()) / 86400000;
          if (diff === 1) {
            streak++;
          } else {
            break;
          }
        }
      }
    }

    return {
      totalScriptureTime: Number(scrTotalRow?.total) || 0,
      todayScriptureTime: Number(scrTodayRow?.total) || 0,
      weeklyScriptureTime: Number(scrWeekRow?.total) || 0,
      monthlyScriptureTime: Number(scrMonthRow?.total) || 0,
      yearlyScriptureTime: Number(scrYearRow?.total) || 0,
      todayBooksCount: Number(todayBooksRow?.count) || 0,
      weeklyBooksCount: Number(weeklyBooksRow?.count) || 0,
      monthlyBooksCount: Number(monthlyBooksRow?.count) || 0,
      yearlyBooksCount: Number(yearlyBooksRow?.count) || 0,
      streak,
      lastListenedDate,
    };
  }

  // Users (Admin)
  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async getUser(userId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    return user;
  }

  async updateUser(userId: string, data: Partial<User>): Promise<User> {
    const [updated] = await db.update(users).set({ ...data, updatedAt: new Date() }).where(eq(users.id, userId)).returning();
    return updated;
  }

  async deleteUserAccount(userId: string): Promise<void> {
    await db.delete(scriptureProgress).where(eq(scriptureProgress.userId, userId));
    await db.delete(communityMessages).where(eq(communityMessages.userId, userId));
    await db.delete(adminMessages).where(eq(adminMessages.toUserId, userId));
    await db.delete(userSettings).where(eq(userSettings.userId, userId));
    await db.delete(leaderboardSettings).where(eq(leaderboardSettings.userId, userId));
    await db.delete(profiles).where(eq(profiles.userId, userId));
    await db.delete(sessions).where(sql`sess::jsonb->'passport'->>'user' = ${userId}`);
    await db.delete(users).where(eq(users.id, userId));
  }

  // Videos
  async getVideos(): Promise<Video[]> {
    return await db.select().from(videos).orderBy(desc(videos.createdAt));
  }

  async getPublishedVideos(): Promise<Video[]> {
    return await db.select().from(videos).where(eq(videos.isPublished, true)).orderBy(desc(videos.createdAt));
  }

  async createVideo(data: typeof videos.$inferInsert): Promise<Video> {
    const [video] = await db.insert(videos).values(data).returning();
    return video;
  }

  async updateVideo(id: number, data: Partial<Video>): Promise<Video> {
    const [updated] = await db.update(videos).set(data).where(eq(videos.id, id)).returning();
    return updated;
  }

  async deleteVideo(id: number): Promise<void> {
    await db.delete(videos).where(eq(videos.id, id));
  }

  // Admin Messages
  async sendAdminMessage(fromAdminId: string, toUserId: string, subject: string, content: string): Promise<AdminMessage> {
    const [message] = await db.insert(adminMessages).values({
      fromAdminId,
      toUserId,
      subject,
      content
    }).returning();
    return message;
  }

  async getUserMessages(userId: string): Promise<AdminMessage[]> {
    return await db.select().from(adminMessages).where(eq(adminMessages.toUserId, userId)).orderBy(desc(adminMessages.createdAt));
  }

  async markMessageRead(messageId: number): Promise<void> {
    await db.update(adminMessages).set({ isRead: true }).where(eq(adminMessages.id, messageId));
  }

  // User Settings
  async getUserSettings(userId: string): Promise<UserSettings | undefined> {
    const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
    return settings;
  }

  async createUserSettings(userId: string, language = 'en'): Promise<UserSettings> {
    const bibleVersionId = getDefaultBibleIdForLanguage(language);
    const [settings] = await db.insert(userSettings).values({ userId, language, bibleVersionId }).returning();
    return settings;
  }

  async updateUserSettings(userId: string, data: Partial<UserSettings>): Promise<UserSettings> {
    const [updated] = await db.update(userSettings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(userSettings.userId, userId))
      .returning();
    return updated;
  }

  // Reading Plan
  async getActiveReadingPlan(): Promise<ReadingPlan | undefined> {
    const [plan] = await db.select().from(readingPlan).where(eq(readingPlan.isActive, true));
    return plan;
  }

  async getAllReadingPlans(): Promise<ReadingPlan[]> {
    return await db.select().from(readingPlan).orderBy(desc(readingPlan.createdAt));
  }

  async createReadingPlan(data: typeof readingPlan.$inferInsert): Promise<ReadingPlan> {
    const [plan] = await db.insert(readingPlan).values(data).returning();
    return plan;
  }

  async updateReadingPlan(id: number, data: Partial<ReadingPlan>): Promise<ReadingPlan> {
    const [updated] = await db.update(readingPlan).set(data).where(eq(readingPlan.id, id)).returning();
    return updated;
  }

  // Chapter Videos
  async getChaptersForDay(planId: number, dayNumber: number): Promise<ChapterVideo[]> {
    return await db.select().from(chapterVideos)
      .where(and(eq(chapterVideos.planId, planId), eq(chapterVideos.dayNumber, dayNumber)))
      .orderBy(asc(chapterVideos.chapterOrder));
  }

  async getAllChapterVideos(): Promise<ChapterVideo[]> {
    const videos = await db.select().from(chapterVideos)
      .orderBy(asc(chapterVideos.bookName), asc(chapterVideos.chapterNumber));
    return videos;
  }

  async getChapterVideosForPlan(planId: number): Promise<ChapterVideo[]> {
    return await db.select().from(chapterVideos)
      .where(eq(chapterVideos.planId, planId))
      .orderBy(asc(chapterVideos.dayNumber), asc(chapterVideos.chapterOrder));
  }

  async createChapterVideo(data: typeof chapterVideos.$inferInsert): Promise<ChapterVideo> {
    const [video] = await db.insert(chapterVideos).values(data).returning();
    return video;
  }

  async updateChapterVideo(id: number, data: Partial<ChapterVideo>): Promise<ChapterVideo> {
    const [updated] = await db.update(chapterVideos).set(data).where(eq(chapterVideos.id, id)).returning();
    return updated;
  }

  async deleteChapterVideo(id: number): Promise<void> {
    await db.delete(chapterVideos).where(eq(chapterVideos.id, id));
  }

  // Scripture Chapters (1 Chapter Library)
  async getScriptureChapter(bookName: string, chapterNumber: number): Promise<ScriptureChapter | undefined> {
    const [chapter] = await db.select().from(scriptureChapters)
      .where(and(
        eq(scriptureChapters.bookName, bookName),
        eq(scriptureChapters.chapterNumber, chapterNumber)
      ));
    return chapter;
  }

  async getAllScriptureChapters(): Promise<ScriptureChapter[]> {
    return await db.select().from(scriptureChapters)
      .orderBy(asc(scriptureChapters.bookName), asc(scriptureChapters.chapterNumber));
  }

  async createScriptureChapter(data: typeof scriptureChapters.$inferInsert): Promise<ScriptureChapter> {
    const [chapter] = await db.insert(scriptureChapters).values(data).returning();
    return chapter;
  }

  async updateScriptureChapter(id: number, data: Partial<ScriptureChapter>): Promise<ScriptureChapter> {
    const [updated] = await db.update(scriptureChapters).set(data).where(eq(scriptureChapters.id, id)).returning();
    return updated;
  }

  // Walk Events
  async getActiveWalkEvents(): Promise<WalkEvent[]> {
    return await db.select().from(walkEvents)
      .where(eq(walkEvents.isActive, true))
      .orderBy(asc(walkEvents.country), asc(walkEvents.city));
  }

  async getAllWalkEvents(): Promise<WalkEvent[]> {
    return await db.select().from(walkEvents)
      .orderBy(desc(walkEvents.createdAt));
  }

  async createWalkEvent(data: typeof walkEvents.$inferInsert): Promise<WalkEvent> {
    const [event] = await db.insert(walkEvents).values(data).returning();
    return event;
  }

  async updateWalkEvent(id: number, data: Partial<WalkEvent>): Promise<WalkEvent> {
    const [updated] = await db.update(walkEvents).set(data).where(eq(walkEvents.id, id)).returning();
    return updated;
  }

  async deleteWalkEvent(id: number): Promise<void> {
    await db.delete(walkEvents).where(eq(walkEvents.id, id));
  }

  // Email Subscribers
  async createSubscriber(email: string, name?: string, phone?: string, wantsEmail?: boolean, wantsWhatsApp?: boolean, source?: string): Promise<EmailSubscriber> {
    const [subscriber] = await db.insert(emailSubscribers)
      .values({
        email,
        name: name || null,
        phone: phone || null,
        wantsEmail: wantsEmail ?? true,
        wantsWhatsApp: wantsWhatsApp ?? false,
        source: source || "landing_page",
      })
      .returning();
    return subscriber;
  }

  async getAllSubscribers(): Promise<EmailSubscriber[]> {
    return await db.select().from(emailSubscribers).orderBy(desc(emailSubscribers.createdAt));
  }

  async deleteSubscriber(id: number): Promise<void> {
    await db.delete(emailSubscribers).where(eq(emailSubscribers.id, id));
  }

  // Leaderboard
  async getLeaderboardSettings(userId: string): Promise<LeaderboardSettings | undefined> {
    const [settings] = await db.select().from(leaderboardSettings).where(eq(leaderboardSettings.userId, userId));
    return settings;
  }

  async upsertLeaderboardSettings(userId: string, data: Partial<LeaderboardSettings>): Promise<LeaderboardSettings> {
    const existing = await this.getLeaderboardSettings(userId);
    if (existing) {
      const [updated] = await db.update(leaderboardSettings)
        .set(data)
        .where(eq(leaderboardSettings.userId, userId))
        .returning();
      return updated;
    }
    const [created] = await db.insert(leaderboardSettings)
      .values({ userId, ...data })
      .returning();
    return created;
  }

  async getLeaderboard(): Promise<LeaderboardEntry[]> {
    const [results, chapterCounts, journeyScores, profileRows] = await Promise.all([
      db.select({
        userId: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        displayName: leaderboardSettings.displayName,
        isAnonymous: leaderboardSettings.isAnonymous,
        totalTime: sql<number>`COALESCE(SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)), 0)`,
      })
        .from(users)
        .innerJoin(leaderboardSettings, eq(users.id, leaderboardSettings.userId))
        .innerJoin(scriptureProgress, eq(users.id, scriptureProgress.userId))
        .where(and(eq(leaderboardSettings.showOnLeaderboard, true), eq(users.isInstitutional, false)))
        .groupBy(users.id, users.firstName, users.lastName, users.email, leaderboardSettings.displayName, leaderboardSettings.isAnonymous)
        .having(sql`SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)) > 0`)
        .orderBy(sql`SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)) DESC`),
      db.select({
        userId: chapterCompletions.userId,
        count: sql<number>`COUNT(*)`,
      }).from(chapterCompletions).groupBy(chapterCompletions.userId),
      db.select({
        userId: userJourney.userId,
        score: userJourney.journeyScore,
        currentTitle: userJourney.currentTitle,
        currentStage: userJourney.currentStage,
      }).from(userJourney),
      db.select({
        userId: profiles.userId,
        displayName: profiles.displayName,
        username: profiles.username,
        profileImageUrl: profiles.profileImageUrl,
      }).from(profiles),
    ]);

    const chapterMap = new Map(chapterCounts.map(r => [r.userId, Number(r.count)]));
    const scoreMap = new Map(journeyScores.map(r => [r.userId, Number(r.score)]));
    const titleMap = new Map(journeyScores.map(r => [r.userId, r.currentTitle ?? 'Seeker']));
    const stageMap = new Map(journeyScores.map(r => [r.userId, r.currentStage ?? 1]));
    const profileMap = new Map(profileRows.map(r => [r.userId, r]));

    return results.map(r => {
      const prof = profileMap.get(r.userId);
      const fullName = [r.firstName, r.lastName].filter(Boolean).join(" ") || null;
      const emailPrefix = r.email?.includes('@') ? r.email.split('@')[0] : null;
      const name = prof?.displayName || prof?.username || r.displayName || fullName || emailPrefix || 'Member';
      return {
        userId: r.userId,
        displayName: r.isAnonymous ? "Anonymous" : name,
        isAnonymous: r.isAnonymous ?? false,
        totalScriptureTime: Number(r.totalTime),
        chaptersCompleted: chapterMap.get(r.userId) || 0,
        journeyScore: scoreMap.get(r.userId) || 0,
        profileImageUrl: r.isAnonymous ? null : (prof?.profileImageUrl || null),
        currentTitle: titleMap.get(r.userId) ?? 'Seeker',
        currentStage: stageMap.get(r.userId) ?? 1,
      };
    });
  }

  async getTimedLeaderboard(periodHours: number, timezone?: string): Promise<LeaderboardEntry[]> {
    let cutoff: Date;
    if (timezone && periodHours <= 24) {
      // Use local midnight as the day boundary so "today" resets at midnight the user's time
      try {
        const now = new Date();
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          hour: 'numeric', minute: 'numeric', second: 'numeric',
          hour12: false,
        }).formatToParts(now);
        const h = parseInt(parts.find(p => p.type === 'hour')!.value);
        const m = parseInt(parts.find(p => p.type === 'minute')!.value);
        const s = parseInt(parts.find(p => p.type === 'second')!.value);
        cutoff = new Date(now.getTime() - (h * 3600 + m * 60 + s) * 1000);
      } catch {
        cutoff = new Date(Date.now() - periodHours * 60 * 60 * 1000);
      }
    } else {
      cutoff = new Date(Date.now() - periodHours * 60 * 60 * 1000);
    }

    const [results, journeyScores, profileRows] = await Promise.all([
      db.select({
        userId: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        displayName: leaderboardSettings.displayName,
        isAnonymous: leaderboardSettings.isAnonymous,
        totalTime: sql<number>`COALESCE(SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)), 0)`,
      })
        .from(users)
        .innerJoin(leaderboardSettings, eq(users.id, leaderboardSettings.userId))
        .innerJoin(scriptureProgress, and(
          eq(users.id, scriptureProgress.userId),
          gte(scriptureProgress.completedAt, cutoff)
        ))
        .where(eq(leaderboardSettings.showOnLeaderboard, true))
        .groupBy(users.id, users.firstName, users.lastName, users.email, leaderboardSettings.displayName, leaderboardSettings.isAnonymous)
        .having(sql`SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)) > 0`)
        .orderBy(sql`SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)) DESC`),
      db.select({
        userId: userJourney.userId,
        score: userJourney.journeyScore,
        currentTitle: userJourney.currentTitle,
        currentStage: userJourney.currentStage,
        currentStreak: userJourney.currentStreak,
      }).from(userJourney),
      db.select({
        userId: profiles.userId,
        displayName: profiles.displayName,
        username: profiles.username,
        profileImageUrl: profiles.profileImageUrl,
      }).from(profiles),
    ]);

    const scoreMap = new Map(journeyScores.map(r => [r.userId, Number(r.score)]));
    const titleMap = new Map(journeyScores.map(r => [r.userId, r.currentTitle ?? 'Seeker']));
    const stageMap2 = new Map(journeyScores.map(r => [r.userId, r.currentStage ?? 1]));
    const streakMap = new Map(journeyScores.map(r => [r.userId, r.currentStreak ?? 0]));
    const profileMap = new Map(profileRows.map(r => [r.userId, r]));

    return results.map(r => {
      const prof = profileMap.get(r.userId);
      const fullName = [r.firstName, r.lastName].filter(Boolean).join(" ") || null;
      const emailPrefix = r.email?.includes('@') ? r.email.split('@')[0] : null;
      const name = prof?.displayName || prof?.username || r.displayName || fullName || emailPrefix || 'Member';
      return {
        userId: r.userId,
        displayName: r.isAnonymous ? "Anonymous" : name,
        isAnonymous: r.isAnonymous ?? false,
        totalScriptureTime: Number(r.totalTime),
        chaptersCompleted: 0,
        journeyScore: scoreMap.get(r.userId) || 0,
        profileImageUrl: r.isAnonymous ? null : (prof?.profileImageUrl || null),
        currentTitle: titleMap.get(r.userId) ?? 'Seeker',
        currentStage: stageMap2.get(r.userId) ?? 1,
        currentStreak: streakMap.get(r.userId) ?? 0,
      };
    });
  }

  async getLeaderboardSince(cutoff: Date): Promise<LeaderboardEntry[]> {
    const [results, journeyScores, profileRows] = await Promise.all([
      db.select({
        userId: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        displayName: leaderboardSettings.displayName,
        isAnonymous: leaderboardSettings.isAnonymous,
        totalTime: sql<number>`COALESCE(SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)), 0)`,
      })
        .from(users)
        .innerJoin(leaderboardSettings, eq(users.id, leaderboardSettings.userId))
        .innerJoin(scriptureProgress, and(
          eq(users.id, scriptureProgress.userId),
          gte(scriptureProgress.completedAt, cutoff)
        ))
        .where(and(eq(leaderboardSettings.showOnLeaderboard, true), eq(users.isInstitutional, false)))
        .groupBy(users.id, users.firstName, users.lastName, users.email, leaderboardSettings.displayName, leaderboardSettings.isAnonymous)
        .having(sql`SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)) > 0`)
        .orderBy(sql`SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)) DESC`),
      db.select({
        userId: userJourney.userId,
        score: userJourney.journeyScore,
        currentTitle: userJourney.currentTitle,
        currentStage: userJourney.currentStage,
        currentStreak: userJourney.currentStreak,
      }).from(userJourney),
      db.select({
        userId: profiles.userId,
        displayName: profiles.displayName,
        username: profiles.username,
        profileImageUrl: profiles.profileImageUrl,
      }).from(profiles),
    ]);

    const scoreMap = new Map(journeyScores.map(r => [r.userId, Number(r.score)]));
    const titleMap = new Map(journeyScores.map(r => [r.userId, r.currentTitle ?? 'Seeker']));
    const stageMap = new Map(journeyScores.map(r => [r.userId, r.currentStage ?? 1]));
    const streakMap = new Map(journeyScores.map(r => [r.userId, r.currentStreak ?? 0]));
    const profileMap = new Map(profileRows.map(r => [r.userId, r]));

    return results.map(r => {
      const prof = profileMap.get(r.userId);
      const fullName = [r.firstName, r.lastName].filter(Boolean).join(" ") || null;
      const emailPrefix = r.email?.includes('@') ? r.email.split('@')[0] : null;
      const name = prof?.displayName || prof?.username || r.displayName || fullName || emailPrefix || 'Member';
      return {
        userId: r.userId,
        displayName: r.isAnonymous ? "Anonymous" : name,
        isAnonymous: r.isAnonymous ?? false,
        totalScriptureTime: Number(r.totalTime),
        chaptersCompleted: 0,
        journeyScore: scoreMap.get(r.userId) || 0,
        profileImageUrl: r.isAnonymous ? null : (prof?.profileImageUrl || null),
        currentTitle: titleMap.get(r.userId) ?? 'Seeker',
        currentStage: stageMap.get(r.userId) ?? 1,
        currentStreak: streakMap.get(r.userId) ?? 0,
      };
    });
  }

  async backfillLeaderboardSettings(): Promise<number> {
    const allUsers = await db.select().from(users);
    const existingSettings = await db.select().from(leaderboardSettings);
    const existingMap = new Map(existingSettings.map(s => [s.userId, s]));

    const profileRows = await db.select({ userId: profiles.userId, displayName: profiles.displayName, username: profiles.username }).from(profiles);
    const profileByUser = new Map(profileRows.map(p => [p.userId, p]));

    let count = 0;
    for (const user of allUsers) {
      const existing = existingMap.get(user.id);
      const prof = profileByUser.get(user.id);
      const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ") || null;
      const emailName = user.email?.includes("@") ? user.email.split("@")[0] : null;
      const displayName = prof?.displayName || prof?.username || fullName || emailName || 'Member';

      if (!existing) {
        await db.insert(leaderboardSettings)
          .values({
            userId: user.id,
            displayName,
            showOnLeaderboard: true,
            isAnonymous: false,
          });
        count++;
      } else if (existing.displayName === "Walker" || !existing.displayName) {
        const betterName = prof?.displayName || prof?.username || fullName || emailName;
        if (betterName) {
          await db.update(leaderboardSettings)
            .set({ displayName: betterName })
            .where(eq(leaderboardSettings.userId, user.id));
          count++;
        }
      }
    }
    return count;
  }

  async markActiveUsersOnboarded(): Promise<number> {
    const activeUsers = await db
      .selectDistinct({ userId: scriptureProgress.userId })
      .from(scriptureProgress);
    if (activeUsers.length === 0) return 0;
    const ids = activeUsers.map(r => r.userId);
    const result = await db
      .update(userSettings)
      .set({ onboardingComplete: true })
      .where(and(inArray(userSettings.userId, ids), eq(userSettings.onboardingComplete, false)))
      .returning();
    return result.length;
  }

  async getGlobalListenerStats(timezone?: string): Promise<GlobalListenerStats> {
    let midnightLocal: Date;
    try {
      midnightLocal = localMidnight(timezone);
    } catch {
      midnightLocal = new Date(Date.now() - 24 * 60 * 60 * 1000);
    }

    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [todayStats] = await db.select({
      uniqueListeners: sql<number>`COUNT(DISTINCT user_id)`,
      totalTime: sql<number>`COALESCE(SUM(LEAST(duration_seconds, 3600)), 0)`
    }).from(scriptureProgress)
      .where(gte(scriptureProgress.completedAt, midnightLocal));

    const [stats24h] = await db.select({
      uniqueListeners: sql<number>`COUNT(DISTINCT user_id)`,
      totalTime: sql<number>`COALESCE(SUM(LEAST(duration_seconds, 3600)), 0)`
    }).from(scriptureProgress)
      .where(gte(scriptureProgress.completedAt, last24h));

    const [allTimeStats] = await db.select({
      uniqueListeners: sql<number>`COUNT(DISTINCT user_id)`,
      totalTime: sql<number>`COALESCE(SUM(LEAST(duration_seconds, 3600)), 0)`
    }).from(scriptureProgress);

    const [anonStats] = await db.select({
      count: sql<number>`COUNT(DISTINCT user_id)`
    }).from(scriptureProgress)
      .where(sql`user_id LIKE 'anon-%'`);

    const todayCountries = await db.select({
      country: scriptureProgress.country,
    }).from(scriptureProgress)
      .where(and(
        gte(scriptureProgress.completedAt, midnightLocal),
        sql`${scriptureProgress.country} IS NOT NULL`
      ));
    const todayCountrySet = new Set(todayCountries.map(r => r.country).filter(Boolean));

    const countries24hRows = await db.select({
      country: scriptureProgress.country,
    }).from(scriptureProgress)
      .where(and(
        gte(scriptureProgress.completedAt, last24h),
        sql`${scriptureProgress.country} IS NOT NULL`
      ));
    const countries24hSet = new Set(countries24hRows.map(r => r.country).filter(Boolean));

    // All-time locations (one entry per unique city-country, for historical map)
    const allLocations = await db.select({
      country: scriptureProgress.country,
      city: scriptureProgress.city,
      lat: scriptureProgress.latitude,
      lng: scriptureProgress.longitude,
    }).from(scriptureProgress)
      .where(sql`${scriptureProgress.country} IS NOT NULL`);

    const normalizeCityKey = (s: string) =>
      s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

    const locationMap = new Map<string, { country: string; city: string; lat: string; lng: string; count: number }>();
    const allCountrySet = new Set<string>();

    for (const row of allLocations) {
      if (!row.country) continue;
      allCountrySet.add(row.country);
      const city = row.city || row.country;
      const key = `${normalizeCityKey(city)}-${normalizeCityKey(row.country)}`;
      if (!locationMap.has(key)) {
        locationMap.set(key, {
          country: row.country,
          city: city,
          lat: row.lat || '0',
          lng: row.lng || '0',
          count: 1
        });
      } else {
        locationMap.get(key)!.count++;
      }
    }

    // Today's locations — one dot per user (latest known location), clustered by city
    // Uses historical fallback for users whose today records lack location data
    const todayLocationRows = await db.execute(sql`
      WITH today_active AS (
        SELECT DISTINCT user_id
        FROM scripture_progress
        WHERE completed_at >= ${midnightLocal}
      ),
      latest_loc AS (
        SELECT DISTINCT ON (sp.user_id)
          sp.user_id,
          sp.country,
          sp.city,
          sp.latitude  AS lat,
          sp.longitude AS lng
        FROM scripture_progress sp
        WHERE sp.user_id IN (SELECT user_id FROM today_active)
          AND sp.country IS NOT NULL
          AND sp.latitude IS NOT NULL
          AND sp.longitude IS NOT NULL
          AND CAST(sp.latitude  AS FLOAT) != 0
          AND CAST(sp.longitude AS FLOAT) != 0
        ORDER BY sp.user_id, sp.completed_at DESC
      )
      SELECT
        country,
        city,
        MAX(lat) AS lat,
        MAX(lng) AS lng,
        COUNT(*)::int AS count
      FROM latest_loc
      GROUP BY country, city
      ORDER BY count DESC
    `);

    const todayLocationMap = new Map<string, { country: string; city: string; lat: string; lng: string; count: number }>();
    const todayCountrySetFromMap = new Set<string>();

    for (const row of ((todayLocationRows as any).rows ?? (todayLocationRows as any) ?? [])) {
      const country = row.country as string;
      const city = (row.city as string) || country;
      const lat = row.lat as string;
      const lng = row.lng as string;
      const count = Number(row.count) || 1;
      if (!country || !lat || !lng) continue;
      todayCountrySetFromMap.add(country);
      const key = `${normalizeCityKey(city)}-${normalizeCityKey(country)}`;
      if (todayLocationMap.has(key)) {
        todayLocationMap.get(key)!.count += count;
      } else {
        todayLocationMap.set(key, { country, city, lat, lng, count });
      }
    }

    // Count registered users + unique email subscribers not already registered
    // This matches the admin panel's "Community" count exactly
    const memberCountResult = await db.execute(sql`
      SELECT
        (SELECT COUNT(*) FROM users) +
        (SELECT COUNT(*) FROM email_subscribers
         WHERE LOWER(email) NOT IN (
           SELECT LOWER(email) FROM users WHERE email IS NOT NULL
         )
        ) AS total_members,
        (SELECT COUNT(*) FROM users) AS registered_users
    `);
    const memberCountRow = ((memberCountResult as any).rows ?? [])[0] ?? {};
    const totalMembersCount = Number(memberCountRow.total_members ?? 0);
    const registeredUsersCount = Number(memberCountRow.registered_users ?? 0);

    const last15min = new Date(Date.now() - 15 * 60 * 1000);
    const [nowStats] = await db.select({
      count: sql<number>`COUNT(DISTINCT user_id)`
    }).from(scriptureProgress)
      .where(gte(scriptureProgress.completedAt, last15min));

    return {
      listenersToday: Number(todayStats.uniqueListeners) || 0,
      totalTimeToday: Number(todayStats.totalTime) || 0,
      listeners24h: Number(stats24h.uniqueListeners) || 0,
      totalTime24h: Number(stats24h.totalTime) || 0,
      totalListenersAllTime: registeredUsersCount + (Number(anonStats.count) || 0),
      totalTimeAllTime: Number(allTimeStats.totalTime) || 0,
      totalMembers: totalMembersCount,
      countriesCount: allCountrySet.size,
      countriesToday: todayCountrySetFromMap.size,
      countries24h: countries24hSet.size,
      listeningNow: Number(nowStats.count) || 0,
      listenerLocations: Array.from(locationMap.values()),
      listenerLocationsToday: Array.from(todayLocationMap.values()),
    };
  }

  private static BOOK_CHAPTER_COUNTS: Record<string, number> = {
    "Genesis": 50, "Exodus": 40, "Leviticus": 27, "Numbers": 36, "Deuteronomy": 34,
    "Joshua": 24, "Judges": 21, "Ruth": 4, "1 Samuel": 31, "2 Samuel": 24,
    "1 Kings": 22, "2 Kings": 25, "1 Chronicles": 29, "2 Chronicles": 36,
    "Ezra": 10, "Nehemiah": 13, "Esther": 10, "Job": 42, "Psalms": 150,
    "Proverbs": 31, "Ecclesiastes": 12, "Song of Solomon": 8, "Isaiah": 66,
    "Jeremiah": 52, "Lamentations": 5, "Ezekiel": 48, "Daniel": 12,
    "Hosea": 14, "Joel": 3, "Amos": 9, "Obadiah": 1, "Jonah": 4,
    "Micah": 7, "Nahum": 3, "Habakkuk": 3, "Zephaniah": 3, "Haggai": 2,
    "Zechariah": 14, "Malachi": 4, "Matthew": 28, "Mark": 16, "Luke": 24,
    "John": 21, "Acts": 28, "Romans": 16, "1 Corinthians": 16, "2 Corinthians": 13,
    "Galatians": 6, "Ephesians": 6, "Philippians": 4, "Colossians": 4,
    "1 Thessalonians": 5, "2 Thessalonians": 3, "1 Timothy": 6, "2 Timothy": 4,
    "Titus": 3, "Philemon": 1, "Hebrews": 13, "James": 5, "1 Peter": 5,
    "2 Peter": 3, "1 John": 5, "2 John": 1, "3 John": 1, "Jude": 1, "Revelation": 22,
  };

  async markChapterComplete(userId: string, bookName: string, chapter: number): Promise<ChapterCompletion> {
    const journey = await this.getOrCreateJourney(userId);
    const runNumber = journey.currentRunNumber;
    const existing = await db.select().from(chapterCompletions)
      .where(and(
        eq(chapterCompletions.userId, userId),
        eq(chapterCompletions.bookName, bookName),
        eq(chapterCompletions.chapter, chapter),
        eq(chapterCompletions.runNumber, runNumber)
      ));
    if (existing.length > 0) return existing[0];
    const [result] = await db.insert(chapterCompletions).values({ userId, bookName, chapter, runNumber }).returning();

    // 3 Journey Score points per newly completed chapter
    this.awardJourneyPoints(userId, 3).catch(() => {});

    // 20 pts if this chapter completes the book
    const bookTotal = DatabaseStorage.BOOK_CHAPTER_COUNTS[bookName] || 0;
    if (bookTotal > 0) {
      db.select({ c: sql<number>`COUNT(*)` })
        .from(chapterCompletions)
        .where(and(
          eq(chapterCompletions.userId, userId),
          eq(chapterCompletions.bookName, bookName),
          eq(chapterCompletions.runNumber, runNumber)
        ))
        .then(([row]) => {
          if (Number(row?.c) === bookTotal) {
            this.awardJourneyPoints(userId, 20).catch(() => {});
          }
        })
        .catch(() => {});
    }

    // Detect wrap: when a non-Genesis-start user finishes all of Revelation
    if (bookName === "Revelation") {
      const startBook = journey.cycleStartBook ?? "Genesis";
      if (startBook !== "Genesis" && !journey.cycleWrapped) {
        db.select({ c: sql<number>`COUNT(*)` })
          .from(chapterCompletions)
          .where(and(
            eq(chapterCompletions.userId, userId),
            eq(chapterCompletions.bookName, "Revelation"),
            eq(chapterCompletions.runNumber, runNumber)
          ))
          .then(([row]) => {
            if (Number(row?.c) >= 22) {
              db.update(userJourney)
                .set({ cycleWrapped: true })
                .where(eq(userJourney.userId, userId))
                .catch(() => {});
            }
          })
          .catch(() => {});
      }
    }

    return result;
  }

  async getChapterCompletions(userId: string): Promise<{ bookName: string; chapter: number }[]> {
    const journey = await this.getOrCreateJourney(userId);
    const rows = await db.select({
      bookName: chapterCompletions.bookName,
      chapter: chapterCompletions.chapter,
    }).from(chapterCompletions).where(
      and(
        eq(chapterCompletions.userId, userId),
        eq(chapterCompletions.runNumber, journey.currentRunNumber)
      )
    );
    return rows;
  }

  async getBookProgress(userId: string): Promise<BookProgress[]> {
    const completions = await this.getChapterCompletions(userId);
    const byBook = new Map<string, number[]>();
    for (const c of completions) {
      const arr = byBook.get(c.bookName) || [];
      arr.push(c.chapter);
      byBook.set(c.bookName, arr);
    }

    const results: BookProgress[] = [];
    for (const [bookName, totalChapters] of Object.entries(DatabaseStorage.BOOK_CHAPTER_COUNTS)) {
      const completed = byBook.get(bookName) || [];
      results.push({
        bookName,
        completedChapters: completed.sort((a, b) => a - b),
        totalChapters,
        percentComplete: totalChapters > 0 ? Math.round((completed.length / totalChapters) * 100) : 0,
      });
    }
    return results;
  }

  async getOrCreateJourney(userId: string, timezone?: string): Promise<UserJourney> {
    const [existing] = await db.select().from(userJourney).where(eq(userJourney.userId, userId));
    if (!existing) {
      const [created] = await db.insert(userJourney).values({ userId }).returning();
      return created;
    }
    if (existing.currentStreak > 0 && existing.lastJourneyDayCompletedAt) {
      const lastDate = existing.lastJourneyDayCompletedAt instanceof Date
        ? existing.lastJourneyDayCompletedAt
        : new Date(existing.lastJourneyDayCompletedAt);
      const lastStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone || 'UTC',
      }).format(lastDate);
      const yesterdayStr = localDateOffset(-1, timezone);
      if (lastStr < yesterdayStr) {
        const [reset] = await db.update(userJourney)
          .set({ currentStreak: 0 })
          .where(eq(userJourney.userId, userId))
          .returning();
        return reset;
      }
    }
    return existing;
  }

  async incrementJourneyDay(userId: string, timezone?: string): Promise<UserJourney> {
    const journey = await this.getOrCreateJourney(userId, timezone);
    const todayStr = localDateStr(timezone);
    const tz = timezone || 'UTC';

    if (journey.lastJourneyDayCompletedAt) {
      const lastDate = journey.lastJourneyDayCompletedAt instanceof Date
        ? journey.lastJourneyDayCompletedAt
        : new Date(journey.lastJourneyDayCompletedAt);
      const lastStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(lastDate);
      if (lastStr === todayStr) return journey;
    }

    let newStreak = 1;
    if (journey.lastJourneyDayCompletedAt) {
      const lastDate = journey.lastJourneyDayCompletedAt instanceof Date
        ? journey.lastJourneyDayCompletedAt
        : new Date(journey.lastJourneyDayCompletedAt);
      const lastStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(lastDate);
      const yesterdayStr = localDateOffset(-1, timezone);
      if (lastStr === yesterdayStr) {
        newStreak = journey.currentStreak + 1;
      }
    }

    const newLongest = Math.max(newStreak, journey.longestStreak);
    const now = new Date();

    const updated = await db.update(userJourney)
      .set({
        journeyDaysCompleted: journey.journeyDaysCompleted + 1,
        lastJourneyDayCompletedAt: now,
        currentStreak: newStreak,
        longestStreak: newLongest,
      })
      .where(and(
        eq(userJourney.userId, userId),
        sql`(last_journey_day_completed_at IS NULL OR TO_CHAR(last_journey_day_completed_at AT TIME ZONE ${tz}, 'YYYY-MM-DD') < ${todayStr})`
      ))
      .returning();
    if (updated.length === 0) return journey;

    // 1 consistency point per active day
    let consistencyPts = 1;

    // Streak milestone bonuses (awarded once when milestone is first reached)
    const prevStreak = journey.currentStreak;
    const milestones = [
      { days: 3, bonus: 5 },
      { days: 7, bonus: 10 },
      { days: 14, bonus: 20 },
      { days: 30, bonus: 35 },
      { days: 90, bonus: 75 },
    ];
    for (const { days, bonus } of milestones) {
      if (newStreak >= days && prevStreak < days) {
        consistencyPts += bonus;
      }
    }

    await this.awardJourneyPoints(userId, consistencyPts);

    return updated[0];
  }

  async updateModalShownAt(userId: string): Promise<void> {
    await this.getOrCreateJourney(userId);
    await db.update(userJourney)
      .set({ lastPostListenModalShownAt: new Date() })
      .where(eq(userJourney.userId, userId));
  }

  async checkAndCompleteBibleRun(userId: string): Promise<{ completed: boolean; bibleCompletions: number }> {
    const journey = await this.getOrCreateJourney(userId);
    const completions = await this.getChapterCompletions(userId);

    const totalBibleChapters = Object.values(DatabaseStorage.BOOK_CHAPTER_COUNTS).reduce((a, b) => a + b, 0);
    if (completions.length < totalBibleChapters) {
      return { completed: false, bibleCompletions: journey.bibleCompletions };
    }

    const byBook = new Map<string, Set<number>>();
    for (const c of completions) {
      if (!byBook.has(c.bookName)) byBook.set(c.bookName, new Set());
      byBook.get(c.bookName)!.add(c.chapter);
    }
    for (const [bookName, total] of Object.entries(DatabaseStorage.BOOK_CHAPTER_COUNTS)) {
      const completed = byBook.get(bookName);
      if (!completed || completed.size < total) {
        return { completed: false, bibleCompletions: journey.bibleCompletions };
      }
    }

    // For non-Genesis starts, all 66 books must be present AND the user must have
    // passed through Revelation (wrapped) before the cycle counts as complete.
    const cycleStartBook = journey.cycleStartBook ?? "Genesis";
    if (cycleStartBook !== "Genesis" && !journey.cycleWrapped) {
      return { completed: false, bibleCompletions: journey.bibleCompletions };
    }

    // Full Bible cycle complete: award 150 pts (book points already awarded in markChapterComplete)
    await this.awardJourneyPoints(userId, 150);

    const [updated] = await db.update(userJourney)
      .set({
        bibleCompletions: journey.bibleCompletions + 1,
        currentRunNumber: journey.currentRunNumber + 1,
        // Keep the same start book for the next cycle; reset the wrap flag
        cycleWrapped: false,
      })
      .where(eq(userJourney.userId, userId))
      .returning();
    return { completed: true, bibleCompletions: updated.bibleCompletions };
  }

  // Sync cycleStartBook when the user picks a new starting book — only if no chapters
  // have been completed in the current cycle yet (safe to update before reading begins).
  async syncCycleStartBook(userId: string, newStartBook: string): Promise<void> {
    const journey = await this.getOrCreateJourney(userId);
    const [row] = await db.select({ c: sql<number>`COUNT(*)` })
      .from(chapterCompletions)
      .where(and(
        eq(chapterCompletions.userId, userId),
        eq(chapterCompletions.runNumber, journey.currentRunNumber)
      ));
    if (Number(row?.c) === 0) {
      await db.update(userJourney)
        .set({ cycleStartBook: newStartBook, cycleWrapped: false })
        .where(eq(userJourney.userId, userId));
    }
  }

  async startNewCycle(userId: string): Promise<void> {
    const journey = await this.getOrCreateJourney(userId);
    await db.update(userJourney)
      .set({ currentRunNumber: journey.currentRunNumber + 1, cycleWrapped: false })
      .where(eq(userJourney.userId, userId));
  }

  // Returns the number of distinct Bible books the user has fully completed in
  // the current cycle (currentRunNumber). A book is complete when every chapter
  // in BOOK_TOTALS has been recorded in chapterCompletions for that run.
  // Resets automatically when currentRunNumber increments (new cycle).
  async getBooksCompletedCurrentCycle(userId: string): Promise<number> {
    const journey = await this.getOrCreateJourney(userId);
    const rows = await db
      .select({
        bookName: chapterCompletions.bookName,
        c: sql<number>`COUNT(*)`,
      })
      .from(chapterCompletions)
      .where(and(
        eq(chapterCompletions.userId, userId),
        eq(chapterCompletions.runNumber, journey.currentRunNumber),
      ))
      .groupBy(chapterCompletions.bookName);

    let completed = 0;
    for (const row of rows) {
      const total = BOOK_TOTALS[row.bookName] ?? 0;
      if (total > 0 && Number(row.c) >= total) completed++;
    }
    return completed;
  }

  // Returns lifetime encouragements sent, total accepted friend connections,
  // and total encouragements received. Used by the profile Social section
  // and the live milestone system for Action milestone thresholds.
  async getActionCounts(userId: string): Promise<{ encouragementsSent: number; acceptedFriendsCount: number; encouragementsReceived: number }> {
    const [encSentRow, encReceivedRow, friendRow] = await Promise.all([
      db.select({ c: sql<number>`COUNT(*)` }).from(encouragements).where(eq(encouragements.fromUserId, userId)),
      db.select({ c: sql<number>`COUNT(*)` }).from(encouragements).where(eq(encouragements.toUserId, userId)),
      db.select({ c: sql<number>`COUNT(*)` }).from(friends).where(and(eq(friends.userId, userId), eq(friends.status, 'accepted'))),
    ]);

    return {
      encouragementsSent: Number(encSentRow[0]?.c ?? 0),
      acceptedFriendsCount: Number(friendRow[0]?.c ?? 0),
      encouragementsReceived: Number(encReceivedRow[0]?.c ?? 0),
    };
  }

  async getTotalScriptureTime(userId: string): Promise<number> {
    // CANONICAL lifetime time calculation: each row capped at 3600s before summing.
    // This matches the same LEAST(duration_seconds, 3600) used across all profile,
    // leaderboard, and achievement queries so the app always shows one consistent total.
    const [row] = (await db.execute(sql`
      SELECT COALESCE(SUM(LEAST(duration_seconds, 3600)), 0) AS total
      FROM scripture_progress
      WHERE user_id = ${userId}
    `)).rows as { total: string }[];
    return Number(row?.total ?? 0);
  }

  async countTodayChapterCompletions(userId: string): Promise<number> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [result] = await db.select({
      count: sql<number>`COUNT(DISTINCT (book_name || ':' || chapter))`
    }).from(chapterCompletions)
      .where(and(
        eq(chapterCompletions.userId, userId),
        gte(chapterCompletions.completedAt, startOfToday)
      ));
    return Number(result.count) || 0;
  }

  async autoIncrementJourneyIfReady(userId: string, _chaptersPerDay: number = 5, timezone?: string): Promise<void> {
    // A journey day now counts whenever the user has at least 60 seconds of valid listening today.
    // This makes the streak and active-days stats listening-based rather than chapter-goal-based.
    const todayStr = localDateStr(timezone);
    const tz = timezone || 'UTC';
    const [todayTotal] = await db.select({
      total: sql<number>`COALESCE(SUM(LEAST(${scriptureProgress.durationSeconds}, 3600)), 0)`,
    }).from(scriptureProgress).where(
      and(
        eq(scriptureProgress.userId, userId),
        sql`TO_CHAR(${scriptureProgress.completedAt} AT TIME ZONE ${tz}, 'YYYY-MM-DD') = ${todayStr}`
      )
    );
    if (Number(todayTotal?.total) >= 60) {
      await this.incrementJourneyDay(userId, timezone);
    }
  }

  async savePlaybackState(userId: string, bookName: string, chapter: number, timeSeconds: number): Promise<PlaybackState> {
    const existing = await db.select().from(playbackState).where(eq(playbackState.userId, userId));
    if (existing.length > 0) {
      const [updated] = await db.update(playbackState)
        .set({ bookName, chapter, timeSeconds, updatedAt: new Date() })
        .where(eq(playbackState.userId, userId))
        .returning();
      return updated;
    }
    const [result] = await db.insert(playbackState).values({ userId, bookName, chapter, timeSeconds }).returning();
    return result;
  }

  async getPlaybackState(userId: string): Promise<PlaybackState | null> {
    const [result] = await db.select().from(playbackState).where(eq(playbackState.userId, userId));
    return result || null;
  }

  async recalculateUserProgress(userId: string): Promise<{
    chaptersCompleted: number;
    booksCompleted: number;
    totalMinutesListened: number;
  }> {
    const completions = await this.getChapterCompletions(userId);
    const chaptersCompleted = completions.length;

    const byBook = new Map<string, number>();
    for (const c of completions) {
      byBook.set(c.bookName, (byBook.get(c.bookName) || 0) + 1);
    }
    let booksCompleted = 0;
    for (const [bookName, count] of Array.from(byBook)) {
      const total = DatabaseStorage.BOOK_CHAPTER_COUNTS[bookName];
      if (total && count >= total) {
        booksCompleted++;
      }
    }

    const [timeResult] = await db.select({
      total: sql<number>`COALESCE(SUM(LEAST(duration_seconds, 3600)), 0)`
    }).from(scriptureProgress).where(eq(scriptureProgress.userId, userId));
    const totalMinutesListened = Math.round((Number(timeResult?.total) || 0) / 60);

    return { chaptersCompleted, booksCompleted, totalMinutesListened };
  }

  async deduplicateProgressForUser(userId: string): Promise<{ deletedCount: number; secondsBefore: number; secondsAfter: number }> {
    const [before] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(scriptureProgress).where(eq(scriptureProgress.userId, userId));
    const secondsBefore = Number(before?.total) || 0;

    // Remove historical noise rows under 10 seconds (written before server-side threshold was enforced)
    await db.delete(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), sql`${scriptureProgress.durationSeconds} < 10`)
    );

    // Cap all rows to 120 seconds. The heartbeat fires every 60 s, so any row exceeding 120 s
    // was produced by background-tab throttling or the old pre-cap behaviour and is inflated.
    // We cap (not delete) to preserve the count of listening sessions while correcting the time.
    await db.execute(sql`
      UPDATE scripture_progress
      SET duration_seconds = 120
      WHERE user_id = ${userId} AND duration_seconds > 120
    `);

    // Remove exact-duplicate rows: same user, same chapter, same second timestamp.
    // These are produced by the iOS double-flush bug (visibilitychange + pagehide firing
    // back-to-back), sending the same elapsed chunk twice within milliseconds.
    // Keep only the lowest id (earliest insert) per group.
    await db.execute(sql`
      DELETE FROM scripture_progress
      WHERE id IN (
        SELECT id FROM (
          SELECT id,
                 ROW_NUMBER() OVER (
                   PARTITION BY user_id, chapter, DATE_TRUNC('second', completed_at)
                   ORDER BY id
                 ) AS rn
          FROM scripture_progress
          WHERE user_id = ${userId}
        ) sub
        WHERE rn > 1
      )
    `);

    // NOTE: The per-minute dedup ("same clock-minute + duration > 60") was removed.
    // That step was written to kill the old Home.tsx double-tracking bug (since fixed).
    // JavaScript timers are imprecise: a 60s heartbeat often arrives at 62-70s, making
    // duration_seconds slightly > 60. If any other row (chapter flush, next chapter)
    // shared the same clock minute, those valid heartbeats were being deleted on every
    // server restart. The 120s per-row cap and the per-second exact-duplicate step
    // above are sufficient safeguards.

    const [after] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(scriptureProgress).where(eq(scriptureProgress.userId, userId));
    const secondsAfter = Number(after?.total) || 0;

    const deletedCount = secondsBefore - secondsAfter;

    return { deletedCount, secondsBefore, secondsAfter };
  }

  async deduplicateProgressAllUsers(): Promise<{ usersProcessed: number; totalSecondsRemoved: number }> {
    const userIds = await this.getAllUserIds();
    let usersProcessed = 0;
    let totalSecondsRemoved = 0;

    for (const userId of userIds) {
      try {
        const result = await this.deduplicateProgressForUser(userId);
        if (result.deletedCount > 0) {
          totalSecondsRemoved += result.deletedCount;
        }
        usersProcessed++;
      } catch {
        // skip individual failures
      }
    }

    return { usersProcessed, totalSecondsRemoved };
  }

  async cleanupStuckChapterRows(): Promise<{ deletedCount: number }> {
    // One-time cleanup of rows accumulated due to the iOS screen-lock bug (March 2026).
    // When the screen locked mid-chapter, JS was throttled, 'ended' never fired, and
    // heartbeats kept accumulating for the same chapter for hours. We delete all rows for
    // the specific user+chapter+date combinations that were identified in production.
    // Each entry: [userId, chapter, date]
    const targets: Array<{ userId: string; chapter: string; dates: string[] }> = [
      { userId: '40774829', chapter: 'Matthew 2',      dates: ['2026-03-26', '2026-03-27'] },
      { userId: '54123261', chapter: '1 Chronicles 16', dates: ['2026-03-09'] },
      { userId: '56535309', chapter: 'Proverbs 15',    dates: ['2026-03-25'] },
      { userId: '54126773', chapter: '2 Chronicles 28', dates: ['2026-03-04'] },
      { userId: '54126773', chapter: '2 Chronicles 30', dates: ['2026-03-04'] },
    ];

    let deletedCount = 0;

    for (const target of targets) {
      for (const dateStr of target.dates) {
        const deleted = await db.delete(scriptureProgress).where(and(
          eq(scriptureProgress.userId, target.userId),
          eq(scriptureProgress.chapter, target.chapter),
          sql`DATE(completed_at) = ${dateStr}`
        )).returning({ id: scriptureProgress.id });
        const removed = deleted.length;
        deletedCount += removed;
        if (removed > 0) {
          console.log(`[cleanup] Deleted ${removed} stuck rows for user ${target.userId}, chapter "${target.chapter}", date ${dateStr}`);
        }
      }
    }

    return { deletedCount };
  }

  static parseChapterString(chapterStr: string): { bookName: string; chapter: number } | null {
    if (!chapterStr || typeof chapterStr !== 'string') return null;
    const trimmed = chapterStr.trim();
    const match = trimmed.match(/^(.+?)\s+(\d+)$/);
    if (!match) return null;
    const bookName = match[1].trim();
    const chapter = parseInt(match[2], 10);
    if (isNaN(chapter) || chapter <= 0) return null;
    if (!(bookName in DatabaseStorage.BOOK_CHAPTER_COUNTS)) return null;
    const maxChapters = DatabaseStorage.BOOK_CHAPTER_COUNTS[bookName as keyof typeof DatabaseStorage.BOOK_CHAPTER_COUNTS];
    if (chapter > maxChapters) return null;
    return { bookName, chapter };
  }

  async backfillChapterCompletionsFromProgress(): Promise<{ usersProcessed: number; completionsCreated: number }> {
    const allProgress = await db.select({
      userId: scriptureProgress.userId,
      chapter: scriptureProgress.chapter,
      completedAt: scriptureProgress.completedAt,
    }).from(scriptureProgress)
      .where(sql`user_id IS NOT NULL AND chapter IS NOT NULL AND chapter != ''`);

    const userChapterMap = new Map<string, Map<string, Date>>();

    for (const row of allProgress) {
      if (!row.userId || !row.chapter) continue;
      const parsed = DatabaseStorage.parseChapterString(row.chapter);
      if (!parsed) continue;

      const key = `${parsed.bookName}:${parsed.chapter}`;
      if (!userChapterMap.has(row.userId)) {
        userChapterMap.set(row.userId, new Map());
      }
      const chapterMap = userChapterMap.get(row.userId)!;
      const existing = chapterMap.get(key);
      if (!existing || (row.completedAt && row.completedAt < existing)) {
        chapterMap.set(key, row.completedAt || new Date());
      }
    }

    let usersProcessed = 0;
    let completionsCreated = 0;

    for (const [userId, chapters] of Array.from(userChapterMap)) {
      const journey = await this.getOrCreateJourney(userId);
      const runNumber = journey.currentRunNumber;

      const existingCompletions = await db.select({
        bookName: chapterCompletions.bookName,
        chapter: chapterCompletions.chapter,
      }).from(chapterCompletions).where(
        and(
          eq(chapterCompletions.userId, userId),
          eq(chapterCompletions.runNumber, runNumber)
        )
      );
      const existingSet = new Set(existingCompletions.map(c => `${c.bookName}:${c.chapter}`));

      const toInsert: { userId: string; bookName: string; chapter: number; runNumber: number }[] = [];
      for (const [key] of Array.from(chapters)) {
        if (existingSet.has(key)) continue;
        const [bookName, chapterStr] = key.split(':');
        toInsert.push({ userId, bookName, chapter: parseInt(chapterStr, 10), runNumber });
      }

      if (toInsert.length > 0) {
        for (let i = 0; i < toInsert.length; i += 100) {
          const batch = toInsert.slice(i, i + 100);
          await db.insert(chapterCompletions).values(batch).onConflictDoNothing();
        }
        completionsCreated += toInsert.length;
      }
      usersProcessed++;
    }

    for (const [userId] of Array.from(userChapterMap)) {
      this.checkAndCompleteBibleRun(userId).catch(() => {});
    }

    return { usersProcessed, completionsCreated };
  }

  async backfillUserJourney(userId: string): Promise<UserJourney> {
    const journey = await this.getOrCreateJourney(userId);

    // Active day = any calendar day where the user logged at least 60 seconds of valid listening
    const listeningDays = await db.select({
      dateKey: sql<string>`DATE(completed_at)`.as('date_key')
    }).from(scriptureProgress)
      .where(eq(scriptureProgress.userId, userId))
      .groupBy(sql`DATE(completed_at)`)
      .having(sql`SUM(duration_seconds) >= 60`)
      .orderBy(sql`DATE(completed_at)`);

    if (listeningDays.length === 0) return journey;

    let longestStreak = 0;
    let tempStreak = 1;

    for (let i = 1; i < listeningDays.length; i++) {
      const prev = new Date(listeningDays[i - 1].dateKey);
      const curr = new Date(listeningDays[i].dateKey);
      const diff = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);
      if (Math.round(diff) === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    const lastDay = listeningDays[listeningDays.length - 1].dateKey;
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = yesterdayDate.toISOString().split('T')[0];

    let currentStreak = 0;
    if (lastDay === todayStr || lastDay === yesterdayStr) {
      currentStreak = tempStreak;
    }

    const [updated] = await db.update(userJourney)
      .set({
        journeyDaysCompleted: listeningDays.length,
        currentStreak,
        longestStreak,
        lastJourneyDayCompletedAt: new Date(lastDay),
      })
      .where(eq(userJourney.userId, userId))
      .returning();
    return updated;
  }

  async backfillAllUserJourneys(): Promise<{ usersProcessed: number; usersUpdated: number }> {
    const allUsers = await db.select({ id: users.id }).from(users);
    let usersUpdated = 0;
    for (const user of allUsers) {
      try {
        const before = await this.getOrCreateJourney(user.id);
        const after = await this.backfillUserJourney(user.id);
        if (after.journeyDaysCompleted !== before.journeyDaysCompleted || after.currentStreak !== before.currentStreak) {
          usersUpdated++;
        }
      } catch (err) {
        console.error(`[backfill] Journey backfill failed for user ${user.id}:`, err);
      }
    }
    return { usersProcessed: allUsers.length, usersUpdated };
  }

  private async computeJourneyScore(userId: string): Promise<number> {
    let score = 0;

    // A. Time in the Word: 1 pt per 5 min, 180 min/day cap, 25% after cap
    const dailyTime = await db.select({
      dateKey: sql<string>`DATE(completed_at)`,
      totalSeconds: sql<number>`SUM(LEAST(duration_seconds, 3600))`,
    }).from(scriptureProgress)
      .where(eq(scriptureProgress.userId, userId))
      .groupBy(sql`DATE(completed_at)`);

    const capSeconds = 180 * 60;
    for (const day of dailyTime) {
      const total = Number(day.totalSeconds);
      const capped = Math.min(total, capSeconds);
      const extra = Math.max(0, total - capSeconds);
      score += Math.floor(capped / 300) + Math.floor((extra / 300) * 0.25);
    }

    // B. Completion: 3 pts per chapter
    const allCompletions = await db.select({ count: sql<number>`COUNT(*)` })
      .from(chapterCompletions)
      .where(eq(chapterCompletions.userId, userId));
    const totalChapters = Number(allCompletions[0]?.count || 0);
    score += totalChapters * 3;

    // 20 pts per completed book (per run)
    const byBookRun = await db.select({
      bookName: chapterCompletions.bookName,
      runNumber: chapterCompletions.runNumber,
      count: sql<number>`COUNT(*)`,
    }).from(chapterCompletions)
      .where(eq(chapterCompletions.userId, userId))
      .groupBy(chapterCompletions.bookName, chapterCompletions.runNumber);

    for (const row of byBookRun) {
      const required = DatabaseStorage.BOOK_CHAPTER_COUNTS[row.bookName] || 0;
      if (Number(row.count) >= required && required > 0) {
        score += 20;
      }
    }

    // 150 pts per Bible cycle
    const journey = await db.select({ bibleCompletions: userJourney.bibleCompletions, journeyDaysCompleted: userJourney.journeyDaysCompleted, longestStreak: userJourney.longestStreak })
      .from(userJourney)
      .where(eq(userJourney.userId, userId));
    if (journey[0]) {
      score += journey[0].bibleCompletions * 150;

      // C. Consistency: 1 pt per active day
      score += journey[0].journeyDaysCompleted;

      // Approximate streak milestone bonuses from longestStreak history
      const ls = journey[0].longestStreak;
      if (ls >= 3) score += 5;
      if (ls >= 7) score += 10;
      if (ls >= 14) score += 20;
      if (ls >= 30) score += 35;
      if (ls >= 90) score += 75;
    }

    return score;
  }

  // ==================== SOCIAL FEATURES ====================

  async sendFriendRequest(fromUserId: string, toUserId: string): Promise<Friend> {
    const [friend] = await db.insert(friends).values({
      userId: fromUserId,
      friendId: toUserId,
      status: 'pending',
    }).returning();
    return friend;
  }

  async respondToFriendRequest(friendId: number, status: 'accepted' | 'declined'): Promise<Friend> {
    const [updated] = await db.update(friends)
      .set({ status })
      .where(eq(friends.id, friendId))
      .returning();
    return updated;
  }

  async getFriends(userId: string): Promise<Friend[]> {
    return db.select().from(friends).where(
      and(
        or(eq(friends.userId, userId), eq(friends.friendId, userId)),
        eq(friends.status, 'accepted')
      )
    );
  }

  async getPendingFriendRequests(userId: string): Promise<Friend[]> {
    return db.select().from(friends).where(
      and(eq(friends.friendId, userId), eq(friends.status, 'pending'))
    );
  }

  async getFriendship(userId: string, friendId: string): Promise<Friend | null> {
    const [row] = await db.select().from(friends).where(
      or(
        and(eq(friends.userId, userId), eq(friends.friendId, friendId)),
        and(eq(friends.userId, friendId), eq(friends.friendId, userId))
      )
    );
    return row || null;
  }

  async removeFriend(userId: string, friendId: string): Promise<void> {
    await db.delete(friends).where(
      or(
        and(eq(friends.userId, userId), eq(friends.friendId, friendId)),
        and(eq(friends.userId, friendId), eq(friends.friendId, userId))
      )
    );
  }

  async getPublicUserProfile(targetId: string, viewerId: string | null): Promise<{
    userId: string;
    displayName: string;
    username: string | null;
    profileImageUrl: string | null;
    bio: string | null;
    isOwnProfile: boolean;
    friendshipStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends';
    stats: { journeyScore: number; currentStreak: number; longestStreak: number; bibleCompletions: number; daysOnJourney: number; currentTitle: string; currentStage: number; totalScriptureTime: number; badges: { id: string; unlockedAt: string }[] } | null;
    lastListened: { bookName: string; chapter: number; updatedAt: string } | null;
  }> {
    const [displayInfo, prof, journey, targetSettings, latestProgress, scrTotal] = await Promise.all([
      this.getUserDisplayInfo(targetId),
      this.getProfile(targetId),
      this.getOrCreateJourney(targetId),
      this.getUserSettings(targetId),
      // Most recent scripture_progress row — same table as the leaderboard.
      // This guarantees "last listened" on the profile is always consistent
      // with what the Community board shows as active today.
      db.select({
        chapter: scriptureProgress.chapter,
        completedAt: scriptureProgress.completedAt,
      })
        .from(scriptureProgress)
        .where(eq(scriptureProgress.userId, targetId))
        .orderBy(desc(scriptureProgress.completedAt))
        .limit(1)
        .then(rows => rows[0] ?? null),
      db.select({ total: sql<string>`SUM(LEAST(${scriptureProgress.durationSeconds}, 3600))` })
        .from(scriptureProgress)
        .where(eq(scriptureProgress.userId, targetId))
        .then(([r]) => r),
    ]);

    let friendshipStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends' = 'none';
    if (viewerId && viewerId !== targetId) {
      const ship = await this.getFriendship(viewerId, targetId);
      if (ship) {
        if (ship.status === 'accepted') {
          friendshipStatus = 'friends';
        } else if (ship.status === 'pending') {
          friendshipStatus = ship.userId === viewerId ? 'pending_sent' : 'pending_received';
        }
      }
    }

    const showStats = targetSettings?.showProgressToFriends !== false || friendshipStatus === 'friends' || viewerId === targetId;

    // Derive "last listened" from scripture_progress (the leaderboard source of truth).
    // Parse "Genesis 1" → { bookName: "Genesis", chapter: 1 }.
    let lastListened: { bookName: string; chapter: number; updatedAt: string } | null = null;
    if (latestProgress) {
      const parsed = parseChapterString(latestProgress.chapter);
      const updatedAt = latestProgress.completedAt
        ? latestProgress.completedAt.toISOString()
        : new Date(0).toISOString();
      lastListened = { bookName: parsed.bookName, chapter: parsed.chapterNum, updatedAt };
      console.log(
        `[Profile] lastListened source=scripture_progress user=${targetId} ` +
        `chapter="${latestProgress.chapter}" completedAt=${updatedAt} ` +
        `(cache miss — fresh query)`,
      );
    } else {
      console.log(`[Profile] lastListened source=scripture_progress user=${targetId} no entries found`);
    }

    const badges = showStats ? ((journey?.badges ?? []) as { id: string; unlockedAt: string }[]) : [];
    return {
      userId: targetId,
      displayName: displayInfo.displayName,
      username: prof?.username || null,
      profileImageUrl: displayInfo.profileImage,
      bio: prof?.bio || null,
      isOwnProfile: viewerId === targetId,
      friendshipStatus,
      stats: showStats ? {
        journeyScore: journey?.journeyScore || 0,
        currentStreak: journey?.currentStreak || 0,
        longestStreak: journey?.longestStreak || 0,
        bibleCompletions: journey?.bibleCompletions || 0,
        daysOnJourney: journey?.journeyDaysCompleted || 0,
        currentTitle: journey?.currentTitle || 'Seeker',
        currentStage: journey?.currentStage || 1,
        totalScriptureTime: Number(scrTotal?.total) || 0,
        badges,
      } : null,
      lastListened,
    };
  }

  private async getUserDisplayInfo(userId: string): Promise<{ userId: string; displayName: string; profileImage: string | null }> {
    const [[user], [profile], [lbSettings]] = await Promise.all([
      db.select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImageUrl: users.profileImageUrl,
        email: users.email,
      }).from(users).where(eq(users.id, userId)),
      db.select({ displayName: profiles.displayName, username: profiles.username, profileImageUrl: profiles.profileImageUrl })
        .from(profiles).where(eq(profiles.userId, userId)),
      db.select({ displayName: leaderboardSettings.displayName })
        .from(leaderboardSettings).where(eq(leaderboardSettings.userId, userId)),
    ]);

    const fullName = user ? [user.firstName, user.lastName].filter(Boolean).join(" ") || null : null;
    const emailPrefix = user?.email?.includes('@') ? user.email.split('@')[0] : null;

    const displayName = profile?.displayName
      || profile?.username
      || lbSettings?.displayName
      || fullName
      || emailPrefix
      || 'Member';

    const profileImage = profile?.profileImageUrl || user?.profileImageUrl || null;
    return { userId, displayName, profileImage };
  }

  async searchUserByUsername(query: string): Promise<{ userId: string; username: string; displayName: string | null; profileImage: string | null } | null> {
    const getProfileImage = async (userId: string, fallback: string | null): Promise<string | null> => {
      const [prof] = await db.select({ profileImageUrl: profiles.profileImageUrl }).from(profiles).where(eq(profiles.userId, userId));
      return prof?.profileImageUrl || fallback || null;
    };

    const profileRows = await db.select({
      userId: profiles.userId,
      displayName: profiles.displayName,
      username: profiles.username,
    }).from(profiles).where(
      sql`LOWER(COALESCE(${profiles.displayName}, '')) LIKE LOWER(${'%' + query + '%'}) OR LOWER(COALESCE(${profiles.username}, '')) LIKE LOWER(${'%' + query + '%'})`
    );

    const lbRows = await db.select({
      userId: leaderboardSettings.userId,
      displayName: leaderboardSettings.displayName,
    }).from(leaderboardSettings).where(
      sql`LOWER(COALESCE(${leaderboardSettings.displayName}, '')) LIKE LOWER(${'%' + query + '%'})`
    );

    const seenIds = new Set<string>();
    const allMatches: { userId: string; displayName: string | null; username?: string | null }[] = [];
    for (const r of profileRows) {
      if (!seenIds.has(r.userId)) { seenIds.add(r.userId); allMatches.push(r); }
    }
    for (const r of lbRows) {
      if (!seenIds.has(r.userId)) { seenIds.add(r.userId); allMatches.push(r); }
    }

    if (allMatches.length === 0) {
      const [userRow] = await db.select({ id: users.id, email: users.email, firstName: users.firstName, lastName: users.lastName, profileImageUrl: users.profileImageUrl })
        .from(users).where(sql`LOWER(${users.email}) LIKE LOWER(${'%' + query + '%'})`);
      if (!userRow) return null;
      const settings = await this.getUserSettings(userRow.id);
      if (settings?.allowFindByUsername === false) return null;
      const fullName = [userRow.firstName, userRow.lastName].filter(Boolean).join(" ") || null;
      const emailPrefix = userRow.email?.includes('@') ? userRow.email.split('@')[0] : null;
      const displayName = fullName || emailPrefix || 'Member';
      const profileImage = await getProfileImage(userRow.id, userRow.profileImageUrl);
      return { userId: userRow.id, username: displayName, displayName, profileImage };
    }

    const firstMatch = allMatches[0];
    const settings = await this.getUserSettings(firstMatch.userId);
    if (settings?.allowFindByUsername === false) return null;

    const profileImage = await getProfileImage(firstMatch.userId, null);
    const resolvedName = firstMatch.displayName || ('username' in firstMatch ? firstMatch.username : null) || 'Member';
    return {
      userId: firstMatch.userId,
      username: resolvedName,
      displayName: firstMatch.displayName,
      profileImage,
    };
  }

  async getFriendProgressView(userId: string, friendId: string): Promise<{
    userId: string;
    username: string;
    displayName: string | null;
    profileImage: string | null;
    bio: string | null;
    currentStreak: number;
    journeyScore: number;
    activeToday: boolean;
    lastListenedAt: string | null;
    bibleCompletions: number;
    currentTitle: string;
    currentStage: number;
    badges: { id: string; unlockedAt: string }[];
  } | null> {
    const [user] = await db.select().from(users).where(eq(users.id, friendId));
    if (!user) return null;

    const [info, settings, profileRow, latestProgress] = await Promise.all([
      this.getUserDisplayInfo(friendId),
      this.getUserSettings(friendId),
      db.select({ bio: profiles.bio }).from(profiles).where(eq(profiles.userId, friendId)).then(r => r[0] ?? null),
      // Same source of truth used by the leaderboard for "active today".
      db.select({ completedAt: scriptureProgress.completedAt })
        .from(scriptureProgress)
        .where(eq(scriptureProgress.userId, friendId))
        .orderBy(desc(scriptureProgress.completedAt))
        .limit(1)
        .then(rows => rows[0] ?? null),
    ]);

    if (settings?.showProgressToFriends === false) {
      return {
        userId: info.userId,
        username: info.displayName,
        displayName: info.displayName,
        profileImage: info.profileImage,
        bio: profileRow?.bio ?? null,
        currentStreak: 0,
        journeyScore: 0,
        activeToday: false,
        lastListenedAt: null,
        bibleCompletions: 0,
        currentTitle: 'Seeker',
        currentStage: 1,
        badges: [],
      };
    }

    const [journey] = await db.select().from(userJourney).where(eq(userJourney.userId, friendId));

    // Derive lastListenedAt and activeToday from scripture_progress,
    // the same table used for leaderboard totals.
    const lastListenedAt = latestProgress?.completedAt
      ? latestProgress.completedAt.toISOString()
      : null;
    const activeToday = latestProgress?.completedAt
      ? (Date.now() - latestProgress.completedAt.getTime()) < 24 * 60 * 60 * 1000
      : false;

    console.log(
      `[Friends] getFriendProgressView user=${friendId} ` +
      `lastListenedAt=${lastListenedAt ?? 'null'} ` +
      `activeToday=${activeToday} source=scripture_progress`,
    );

    return {
      userId: info.userId,
      username: info.displayName,
      displayName: info.displayName,
      profileImage: info.profileImage,
      bio: profileRow?.bio ?? null,
      currentStreak: journey?.currentStreak || 0,
      journeyScore: journey?.journeyScore || 0,
      activeToday,
      lastListenedAt,
      bibleCompletions: journey?.bibleCompletions || 0,
      currentTitle: journey?.currentTitle || 'Seeker',
      currentStage: journey?.currentStage || 1,
      badges: (journey?.badges ?? []) as { id: string; unlockedAt: string }[],
    };
  }

  async updateLastListenedAt(userId: string): Promise<void> {
    await db.update(userSettings)
      .set({ lastListenedAt: new Date() })
      .where(eq(userSettings.userId, userId));
  }

  async searchUsersByEmails(emails: string[], currentUserId: string): Promise<{ userId: string; displayName: string; profileImage: string | null; email: string }[]> {
    if (!emails.length) return [];
    const normalizedEmails = emails.map(e => e.trim().toLowerCase()).filter(e => e.includes('@'));
    if (!normalizedEmails.length) return [];

    const matchedUsers = await db.select({
      id: users.id,
      email: users.email,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
    }).from(users).where(
      sql`LOWER(${users.email}) = ANY(${normalizedEmails})`
    );

    const results: { userId: string; displayName: string; profileImage: string | null; email: string }[] = [];
    for (const u of matchedUsers) {
      if (u.id === currentUserId) continue;
      const userSettings = await this.getUserSettings(u.id);
      if (userSettings?.allowFindByEmail === false) continue;
      const info = await this.getUserDisplayInfo(u.id);
      results.push({
        userId: u.id,
        displayName: info.displayName,
        profileImage: info.profileImage,
        email: u.email || '',
      });
    }
    return results;
  }

  async matchContactsByEmailHashes(emailHashes: string[], currentUserId: string): Promise<{ userId: string; displayName: string; profileImage: string | null }[]> {
    if (!emailHashes.length) return [];
    const hashSet = new Set(emailHashes.map(h => h.toLowerCase()));

    const allUsers = await db.select({
      id: users.id,
      email: users.email,
    }).from(users).where(
      sql`${users.id} != ${currentUserId} AND ${users.email} IS NOT NULL`
    );

    const results: { userId: string; displayName: string; profileImage: string | null }[] = [];
    for (const u of allUsers) {
      if (!u.email) continue;
      const settings = await this.getUserSettings(u.id);
      if (settings?.allowFindByEmail === false) continue;
      const hashed = createHash('sha256').update(u.email.trim().toLowerCase()).digest('hex');
      if (hashSet.has(hashed)) {
        const info = await this.getUserDisplayInfo(u.id);
        results.push({ userId: u.id, displayName: info.displayName, profileImage: info.profileImage });
      }
    }
    return results;
  }

  async upsertDeviceToken(userId: string, token: string, platform: string): Promise<void> {
    await db.insert(deviceTokens).values({ userId, token, platform, updatedAt: new Date() })
      .onConflictDoUpdate({ target: deviceTokens.token, set: { userId, platform, updatedAt: new Date() } });
  }

  async removeDeviceToken(token: string): Promise<void> {
    await db.delete(deviceTokens).where(eq(deviceTokens.token, token));
  }

  async getDeviceTokensForUser(userId: string): Promise<string[]> {
    const rows = await db.select({ token: deviceTokens.token }).from(deviceTokens).where(eq(deviceTokens.userId, userId));
    return rows.map(r => r.token);
  }

  async sendEncouragement(fromUserId: string, toUserId: string, message: string): Promise<Encouragement> {
    const [enc] = await db.insert(encouragements).values({
      fromUserId,
      toUserId,
      message,
    }).returning();
    return enc;
  }

  async getDailyEncouragementCount(fromUserId: string, toUserId: string): Promise<number> {
    const today = new Date().toISOString().split('T')[0];
    const [row] = await db.select({ count: sql<number>`COUNT(*)` })
      .from(encouragements)
      .where(and(
        eq(encouragements.fromUserId, fromUserId),
        eq(encouragements.toUserId, toUserId),
        sql`DATE(${encouragements.sentAt}) = ${today}`
      ));
    return Number(row?.count || 0);
  }

  async getTotalDailyEncouragementCount(fromUserId: string): Promise<number> {
    const today = new Date().toISOString().split('T')[0];
    const [row] = await db.select({ count: sql<number>`COUNT(*)` })
      .from(encouragements)
      .where(and(
        eq(encouragements.fromUserId, fromUserId),
        sql`DATE(${encouragements.sentAt}) = ${today}`
      ));
    return Number(row?.count || 0);
  }

  async createNotification(userId: string, type: string, fromUserId: string | null, message: string): Promise<Notification | null> {
    // Never create a notification where the sender is the same as the recipient
    if (fromUserId && fromUserId === userId) return null;

    const today = new Date().toISOString().slice(0, 10);

    // Dedup: one notification per (userId, type, fromUserId) per day
    if (fromUserId) {
      const [existing] = await db.select({ id: notifications.id })
        .from(notifications)
        .where(and(
          eq(notifications.userId, userId),
          eq(notifications.type, type),
          eq(notifications.fromUserId, fromUserId),
          sql`DATE(${notifications.createdAt}) = ${today}`
        ))
        .limit(1);
      if (existing) return null;
    }

    const [notif] = await db.insert(notifications).values({
      userId,
      type,
      fromUserId,
      message,
      isRead: false,
    }).returning();
    return notif;
  }

  async getNotifications(userId: string): Promise<Notification[]> {
    const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

    // Clean up expired and self-generated notifications
    await db.delete(notifications)
      .where(and(
        eq(notifications.userId, userId),
        sql`${notifications.createdAt} < ${cutoff}`
      ));
    await db.delete(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.fromUserId, userId)
      ));

    const rows = await db.select().from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        or(
          sql`${notifications.fromUserId} IS NULL`,
          ne(notifications.fromUserId, userId)
        )
      ))
      .orderBy(desc(notifications.createdAt))
      .limit(100);

    // Deduplicate: keep only the most recent per (type, fromUserId) pair
    const seen = new Set<string>();
    return rows.filter(n => {
      const key = `${n.type}:${n.fromUserId ?? 'null'}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 50);
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const [row] = await db.select({ count: sql<number>`COUNT(*)` })
      .from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false),
        sql`${notifications.createdAt} >= ${cutoff}`,
        or(
          sql`${notifications.fromUserId} IS NULL`,
          ne(notifications.fromUserId, userId)
        )
      ));
    return Number(row?.count || 0);
  }

  async markNotificationsRead(userId: string): Promise<void> {
    await db.update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  }

  async getBasicUserInfo(userId: string): Promise<{ displayName: string; profileImage: string | null } | null> {
    try {
      const info = await this.getUserDisplayInfo(userId);
      return { displayName: info.displayName, profileImage: info.profileImage };
    } catch {
      return null;
    }
  }

  async getAllUserIds(): Promise<string[]> {
    const rows = await db.select({ id: users.id }).from(users);
    return rows.map(r => r.id);
  }

  async getUsersEligibleForReminder(utcHHMM: string): Promise<string[]> {
    // Only return users that (a) have the matching reminder time with both flags enabled
    // AND (b) have at least one registered iOS device token — avoids N+1 in sendPushToUser.
    const rows = await db.selectDistinct({ userId: userSettings.userId })
      .from(userSettings)
      .innerJoin(deviceTokens, eq(deviceTokens.userId, userSettings.userId))
      .where(
        and(
          eq(userSettings.notificationsEnabled, true),
          eq(userSettings.scriptureReminderEnabled, true),
          eq(userSettings.scriptureReminderTime, utcHHMM),
          eq(deviceTokens.platform, 'ios'),
        )
      );
    return rows.map(r => r.userId);
  }

  // ==================== END SOCIAL FEATURES ====================

  async backfillJourneyScores(): Promise<{ usersUpdated: number }> {
    const journeys = await db.select({
      userId: userJourney.userId,
      score: userJourney.journeyScore,
    }).from(userJourney).where(eq(userJourney.journeyScore, 0));

    let usersUpdated = 0;
    for (const j of journeys) {
      try {
        const score = await this.computeJourneyScore(j.userId);
        if (score > 0) {
          await db.update(userJourney)
            .set({ journeyScore: score })
            .where(eq(userJourney.userId, j.userId));
          usersUpdated++;
        }
      } catch (err) {
        console.error(`[backfill] Journey score backfill failed for user ${j.userId}:`, err);
      }
    }
    return { usersUpdated };
  }

  private generateSessionCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  async createListeningSession(hostUserId: string, track: any, isPlaying: boolean, positionSeconds: number): Promise<ListeningSession> {
    await this.cleanupExpiredSessions();
    let code = this.generateSessionCode();
    let attempts = 0;
    while (attempts < 10) {
      const existing = await db.select().from(listeningSessions).where(eq(listeningSessions.code, code));
      if (existing.length === 0) break;
      code = this.generateSessionCode();
      attempts++;
    }
    const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);
    const [session] = await db.insert(listeningSessions).values({
      code,
      hostUserId,
      currentTrack: track ?? null,
      isPlaying,
      positionSeconds,
      expiresAt,
    }).returning();
    return session;
  }

  async getListeningSession(code: string): Promise<ListeningSession | undefined> {
    const [session] = await db.select().from(listeningSessions)
      .where(and(eq(listeningSessions.code, code), gte(listeningSessions.expiresAt, new Date())));
    return session;
  }

  async getActiveSessionForHost(hostUserId: string): Promise<ListeningSession | undefined> {
    const [session] = await db.select().from(listeningSessions)
      .where(and(eq(listeningSessions.hostUserId, hostUserId), gte(listeningSessions.expiresAt, new Date())))
      .orderBy(desc(listeningSessions.updatedAt))
      .limit(1);
    return session;
  }

  async updateSessionState(code: string, data: { currentTrack?: any; isPlaying?: boolean; positionSeconds?: number }): Promise<ListeningSession | undefined> {
    const newExpiry = new Date(Date.now() + 4 * 60 * 60 * 1000);
    const [updated] = await db.update(listeningSessions)
      .set({ ...data, updatedAt: new Date(), expiresAt: newExpiry })
      .where(eq(listeningSessions.code, code))
      .returning();
    return updated;
  }

  async deleteListeningSession(code: string): Promise<void> {
    const [session] = await db.select().from(listeningSessions).where(eq(listeningSessions.code, code));
    if (session) {
      await db.delete(sessionParticipants).where(eq(sessionParticipants.sessionId, session.id));
    }
    await db.delete(listeningSessions).where(eq(listeningSessions.code, code));
  }

  async addSessionParticipant(sessionId: number, userId: string | null, guestToken?: string): Promise<void> {
    if (!userId && !guestToken) return;
    const condition = userId
      ? and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.userId, userId))
      : and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.guestToken, guestToken!));
    const existing = await db.select().from(sessionParticipants).where(condition);
    if (existing.length > 0) {
      await db.update(sessionParticipants).set({ lastSeenAt: new Date() }).where(condition);
    } else {
      await db.insert(sessionParticipants).values({ sessionId, userId, guestToken });
    }
  }

  async removeSessionParticipant(sessionId: number, userId: string | null, guestToken?: string): Promise<void> {
    if (userId) {
      await db.delete(sessionParticipants).where(
        and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.userId, userId))
      );
    } else if (guestToken) {
      await db.delete(sessionParticipants).where(
        and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.guestToken, guestToken))
      );
    }
  }

  async pingSessionParticipant(sessionId: number, userId: string | null, guestToken?: string): Promise<void> {
    if (!userId && !guestToken) return;
    const condition = userId
      ? and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.userId, userId))
      : and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.guestToken, guestToken!));
    await db.update(sessionParticipants).set({ lastSeenAt: new Date() }).where(condition);
  }

  async getSessionParticipantCount(sessionId: number): Promise<number> {
    const staleThreshold = new Date(Date.now() - 2 * 60 * 1000);
    const [row] = await db.select({ count: sql<number>`COUNT(*)` })
      .from(sessionParticipants)
      .where(
        and(
          eq(sessionParticipants.sessionId, sessionId),
          gt(sessionParticipants.lastSeenAt, staleThreshold)
        )
      );
    return Number(row?.count ?? 0);
  }

  async cleanupExpiredSessions(): Promise<void> {
    const expired = await db.select().from(listeningSessions).where(lt(listeningSessions.expiresAt, new Date()));
    for (const s of expired) {
      await db.delete(sessionParticipants).where(eq(sessionParticipants.sessionId, s.id));
    }
    await db.delete(listeningSessions).where(lt(listeningSessions.expiresAt, new Date()));
  }

  // All known legacy names for the insight collection — mapped to the single canonical name.
  static readonly INSIGHT_COLLECTION_NAME = 'HIS MESSAGE TO ME';
  static readonly INSIGHT_COLLECTION_LEGACY = [
    'His Messages to Me',
    'His Message to Me',
    'What God Showed Me',
  ];
  static readonly QUESTIONS_COLLECTION_NAME = 'Questions for the Holy Spirit';

  async getOrCreateDefaultCollections(userId: string): Promise<VerseCollection[]> {
    const existing = await db.select().from(verseCollections).where(eq(verseCollections.userId, userId)).orderBy(asc(verseCollections.createdAt));
    const allInsightNames = [DatabaseStorage.INSIGHT_COLLECTION_NAME, ...DatabaseStorage.INSIGHT_COLLECTION_LEGACY];
    const hasQuestions = existing.some(c => c.name === DatabaseStorage.QUESTIONS_COLLECTION_NAME);
    const hasInsight = existing.some(c => allInsightNames.includes(c.name));
    if (!hasQuestions) {
      await db.insert(verseCollections).values({ userId, name: DatabaseStorage.QUESTIONS_COLLECTION_NAME });
    }
    if (!hasInsight) {
      await db.insert(verseCollections).values({ userId, name: DatabaseStorage.INSIGHT_COLLECTION_NAME });
    }
    return db.select().from(verseCollections).where(eq(verseCollections.userId, userId)).orderBy(asc(verseCollections.createdAt));
  }

  async migrateVerseCollectionNames(): Promise<{ renamed: number; merged: number }> {
    const CANONICAL = DatabaseStorage.INSIGHT_COLLECTION_NAME;
    const LEGACY = DatabaseStorage.INSIGHT_COLLECTION_LEGACY;
    let renamed = 0;
    let merged = 0;
    const allCols = await db.select().from(verseCollections).orderBy(asc(verseCollections.createdAt));
    const byUser = new Map<string, typeof allCols>();
    for (const col of allCols) {
      if (!byUser.has(col.userId)) byUser.set(col.userId, []);
      byUser.get(col.userId)!.push(col);
    }
    for (const cols of Array.from(byUser.values())) {
      const insightCols = cols.filter(c => c.name === CANONICAL || LEGACY.includes(c.name));
      if (insightCols.length === 0) continue;
      const target = insightCols.find(c => c.name === CANONICAL) ?? insightCols[0];
      for (const col of insightCols) {
        if (col.id === target.id) {
          if (col.name !== CANONICAL) {
            await db.update(verseCollections).set({ name: CANONICAL }).where(eq(verseCollections.id, col.id));
            renamed++;
          }
        } else {
          await db.update(savedVerses).set({ collectionId: target.id }).where(eq(savedVerses.collectionId, col.id));
          await db.delete(verseCollections).where(eq(verseCollections.id, col.id));
          merged++;
        }
      }
      if (target.name !== CANONICAL) {
        await db.update(verseCollections).set({ name: CANONICAL }).where(eq(verseCollections.id, target.id));
      }
    }
    return { renamed, merged };
  }

  async getVerseCollections(userId: string): Promise<VerseCollection[]> {
    return db.select().from(verseCollections).where(eq(verseCollections.userId, userId)).orderBy(asc(verseCollections.createdAt));
  }

  async saveVerse(userId: string, collectionId: number, verseText: string, bookName: string, chapter: number, verseReference: string, note?: string | null): Promise<SavedVerse> {
    const [row] = await db.insert(savedVerses).values({ userId, collectionId, verseText, bookName, chapter, verseReference, ...(note ? { note } : {}) }).returning();
    return row;
  }

  async getVersesByCollection(userId: string, collectionId: number): Promise<SavedVerse[]> {
    return db.select().from(savedVerses)
      .where(and(eq(savedVerses.userId, userId), eq(savedVerses.collectionId, collectionId)))
      .orderBy(desc(savedVerses.savedAt));
  }

  async updateVerseNote(userId: string, verseId: number, note: string | null): Promise<SavedVerse | null> {
    const [row] = await db
      .update(savedVerses)
      .set({ note })
      .where(and(eq(savedVerses.id, verseId), eq(savedVerses.userId, userId)))
      .returning();
    return row ?? null;
  }

  async deleteVerse(userId: string, verseId: number): Promise<void> {
    await db.delete(savedVerses).where(and(eq(savedVerses.id, verseId), eq(savedVerses.userId, userId)));
  }

  async sendVerseMessage(fromUserId: string, toUserId: string, verseText: string, bookName: string, chapter: number, verseReference: string): Promise<VerseMessage> {
    const [row] = await db.insert(verseMessages).values({ fromUserId, toUserId, verseText, bookName, chapter, verseReference }).returning();
    return row;
  }

  async getVerseMessages(userId: string): Promise<{ messages: VerseMessage[]; unreadCount: number }> {
    const messages = await db.select().from(verseMessages).where(eq(verseMessages.toUserId, userId)).orderBy(desc(verseMessages.sentAt));
    const unreadCount = messages.filter(m => !m.isRead).length;
    return { messages, unreadCount };
  }

  async getReceivedVerseMessages(userId: string): Promise<Array<VerseMessage & { senderName: string | null; senderImage: string | null }>> {
    const msgs = await db.select().from(verseMessages).where(eq(verseMessages.toUserId, userId)).orderBy(desc(verseMessages.sentAt));
    const senderIds = Array.from(new Set(msgs.map(m => m.fromUserId)));
    const profileRows = senderIds.length
      ? await db.select({ userId: profiles.userId, displayName: profiles.displayName, profileImageUrl: profiles.profileImageUrl }).from(profiles).where(inArray(profiles.userId, senderIds))
      : [];
    const profileMap = new Map(profileRows.map(p => [p.userId, p]));
    return msgs.map(m => {
      const p = profileMap.get(m.fromUserId);
      return { ...m, senderName: p?.displayName ?? null, senderImage: p?.profileImageUrl ?? null };
    });
  }

  async markVerseMessagesRead(userId: string): Promise<void> {
    await db.update(verseMessages).set({ isRead: true }).where(and(eq(verseMessages.toUserId, userId), eq(verseMessages.isRead, false)));
  }

  async markSingleVerseMessageRead(userId: string, messageId: number): Promise<void> {
    await db.update(verseMessages).set({ isRead: true }).where(and(eq(verseMessages.toUserId, userId), eq(verseMessages.id, messageId)));
  }

  async deleteVerseMessage(userId: string, messageId: number): Promise<void> {
    await db.delete(verseMessages).where(and(eq(verseMessages.toUserId, userId), eq(verseMessages.id, messageId)));
  }

  async getSentVerseMessages(userId: string): Promise<VerseMessage[]> {
    return db.select().from(verseMessages)
      .where(eq(verseMessages.fromUserId, userId))
      .orderBy(desc(verseMessages.sentAt));
  }

  async getVerseThread(userId: string, friendId: string): Promise<Array<VerseMessage & { senderName: string | null; senderImage: string | null }>> {
    const msgs = await db.select().from(verseMessages)
      .where(
        or(
          and(eq(verseMessages.fromUserId, userId), eq(verseMessages.toUserId, friendId)),
          and(eq(verseMessages.fromUserId, friendId), eq(verseMessages.toUserId, userId))
        )
      )
      .orderBy(asc(verseMessages.sentAt));
    const senderIds = Array.from(new Set(msgs.map(m => m.fromUserId)));
    const profileRows = senderIds.length
      ? await db.select({ userId: profiles.userId, displayName: profiles.displayName, profileImageUrl: profiles.profileImageUrl })
          .from(profiles).where(inArray(profiles.userId, senderIds))
      : [];
    const profileMap = new Map(profileRows.map(p => [p.userId, p]));
    return msgs.map(m => {
      const p = profileMap.get(m.fromUserId);
      return { ...m, senderName: p?.displayName ?? null, senderImage: p?.profileImageUrl ?? null };
    });
  }

  async markVerseThreadRead(userId: string, friendId: string): Promise<void> {
    await db.update(verseMessages).set({ isRead: true })
      .where(and(eq(verseMessages.fromUserId, friendId), eq(verseMessages.toUserId, userId), eq(verseMessages.isRead, false)));
  }

  // ─── Scripture Questions ───────────────────────────────────────────────────

  async getScriptureQuestions(userId: string): Promise<ScriptureQuestion[]> {
    return db.select().from(scriptureQuestions)
      .where(eq(scriptureQuestions.userId, userId))
      .orderBy(desc(scriptureQuestions.createdAt));
  }

  async createScriptureQuestion(userId: string, data: { scriptureReference: string; bookName: string; chapter: number; questionText: string }): Promise<ScriptureQuestion> {
    const [row] = await db.insert(scriptureQuestions).values({
      userId,
      scriptureReference: data.scriptureReference,
      bookName: data.bookName,
      chapter: data.chapter,
      questionText: data.questionText,
      status: 'waiting',
    }).returning();
    return row;
  }

  async updateScriptureQuestion(userId: string, questionId: number, data: { answerText?: string; status?: string }): Promise<ScriptureQuestion | null> {
    const updates: Record<string, unknown> = {};
    if (data.answerText !== undefined) updates.answerText = data.answerText;
    if (data.status !== undefined) updates.status = data.status;
    if (data.answerText && !data.status) updates.status = 'answered';
    if (data.answerText) updates.answeredAt = new Date();
    const [row] = await db.update(scriptureQuestions)
      .set(updates)
      .where(and(eq(scriptureQuestions.id, questionId), eq(scriptureQuestions.userId, userId)))
      .returning();
    return row ?? null;
  }

  async deleteScriptureQuestion(userId: string, questionId: number): Promise<void> {
    await db.delete(scriptureQuestions).where(and(eq(scriptureQuestions.id, questionId), eq(scriptureQuestions.userId, userId)));
  }

  // ─── Institutions ─────────────────────────────────────────────────────────

  private async _buildInstitutionWithStats(inst: Institution, requestingUserId?: string): Promise<InstitutionWithStats> {
    const [memberCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(institutionMemberships)
      .where(eq(institutionMemberships.institutionId, inst.id));
    const memberCount = memberCountRow?.count ?? 0;

    const activeRoom = await this.getActiveRoom(inst.id);
    let activeNow = 0;
    if (activeRoom) {
      const participants = await this.getActiveParticipants(activeRoom.id);
      activeNow = participants.length;
    }

    const todaySeconds = await this.getInstitutionTodaySeconds(inst.id);

    let userRole: string | null = null;
    if (requestingUserId) {
      const membership = await this.getMembership(inst.id, requestingUserId);
      userRole = membership?.role ?? null;
    }

    return { ...inst, memberCount, activeNow, countriesCount: 0, todayListeningSeconds: todaySeconds, userRole, activeRoom };
  }

  async createInstitution(data: { name: string; slug: string; type: string; bio?: string; location?: string; profileImageUrl?: string; coverImageUrl?: string; createdByUserId: string }): Promise<Institution> {
    const [inst] = await db.insert(institutions).values(data).returning();
    await db.insert(institutionMemberships).values({ institutionId: inst.id, userId: data.createdByUserId, role: 'owner' });
    return inst;
  }

  async getInstitutionBySlug(slug: string, requestingUserId?: string): Promise<InstitutionWithStats | null> {
    const [inst] = await db.select().from(institutions).where(eq(institutions.slug, slug));
    if (!inst) return null;
    return this._buildInstitutionWithStats(inst, requestingUserId);
  }

  async getInstitutionById(id: number, requestingUserId?: string): Promise<InstitutionWithStats | null> {
    const [inst] = await db.select().from(institutions).where(eq(institutions.id, id));
    if (!inst) return null;
    return this._buildInstitutionWithStats(inst, requestingUserId);
  }

  async updateInstitution(id: number, data: Partial<Pick<Institution, 'name' | 'bio' | 'location' | 'profileImageUrl' | 'coverImageUrl' | 'type'>>): Promise<Institution> {
    const [updated] = await db.update(institutions).set(data).where(eq(institutions.id, id)).returning();
    return updated;
  }

  async listInstitutions(search?: string, limit = 30): Promise<InstitutionWithStats[]> {
    let rows: Institution[];
    if (search) {
      rows = await db.select().from(institutions)
        .where(sql`lower(${institutions.name}) like ${'%' + search.toLowerCase() + '%'}`)
        .orderBy(desc(institutions.totalListeningSeconds))
        .limit(limit);
    } else {
      rows = await db.select().from(institutions)
        .orderBy(desc(institutions.totalListeningSeconds))
        .limit(limit);
    }
    return Promise.all(rows.map(i => this._buildInstitutionWithStats(i)));
  }

  async getMyInstitutions(userId: string): Promise<InstitutionWithStats[]> {
    const memberships = await db.select().from(institutionMemberships).where(eq(institutionMemberships.userId, userId));
    if (memberships.length === 0) return [];
    const ids = memberships.map(m => m.institutionId);
    const rows = await db.select().from(institutions).where(inArray(institutions.id, ids));
    return Promise.all(rows.map(i => this._buildInstitutionWithStats(i, userId)));
  }

  async joinInstitution(institutionId: number, userId: string): Promise<InstitutionMembership> {
    const existing = await this.getMembership(institutionId, userId);
    if (existing) return existing;
    const [m] = await db.insert(institutionMemberships).values({ institutionId, userId, role: 'member' }).returning();
    return m;
  }

  async leaveInstitution(institutionId: number, userId: string): Promise<void> {
    await db.delete(institutionMemberships).where(and(eq(institutionMemberships.institutionId, institutionId), eq(institutionMemberships.userId, userId)));
  }

  async getMembership(institutionId: number, userId: string): Promise<InstitutionMembership | null> {
    const [m] = await db.select().from(institutionMemberships).where(and(eq(institutionMemberships.institutionId, institutionId), eq(institutionMemberships.userId, userId)));
    return m ?? null;
  }

  async getMembers(institutionId: number): Promise<Array<InstitutionMembership & { displayName: string | null; profileImageUrl: string | null; username: string | null }>> {
    const members = await db.select().from(institutionMemberships).where(eq(institutionMemberships.institutionId, institutionId)).orderBy(asc(institutionMemberships.joinedAt));
    if (members.length === 0) return [];
    const userIds = members.map(m => m.userId);
    const profileRows = await db.select({ userId: profiles.userId, displayName: profiles.displayName, profileImageUrl: profiles.profileImageUrl, username: profiles.username }).from(profiles).where(inArray(profiles.userId, userIds));
    const profileMap = new Map(profileRows.map(p => [p.userId, p]));
    return members.map(m => {
      const p = profileMap.get(m.userId);
      return { ...m, displayName: p?.displayName ?? null, profileImageUrl: p?.profileImageUrl ?? null, username: p?.username ?? null };
    });
  }

  async updateMemberRole(institutionId: number, userId: string, role: string): Promise<void> {
    await db.update(institutionMemberships).set({ role }).where(and(eq(institutionMemberships.institutionId, institutionId), eq(institutionMemberships.userId, userId)));
  }

  // Institution Rooms

  async startRoom(institutionId: number, startedByUserId: string, streamType: string, track?: SessionTrack | null): Promise<InstitutionRoom> {
    await db.update(institutionRooms).set({ status: 'ended', endedAt: new Date() }).where(and(eq(institutionRooms.institutionId, institutionId), eq(institutionRooms.status, 'live')));
    const [room] = await db.insert(institutionRooms).values({ institutionId, startedByUserId, streamType, currentTrack: track ?? null, isPlaying: false, positionSeconds: 0 }).returning();
    await this.joinRoom(room.id, startedByUserId);
    return room;
  }

  async getActiveRoom(institutionId: number): Promise<InstitutionRoom | null> {
    const [room] = await db.select().from(institutionRooms).where(and(eq(institutionRooms.institutionId, institutionId), eq(institutionRooms.status, 'live'))).orderBy(desc(institutionRooms.startedAt)).limit(1);
    return room ?? null;
  }

  async updateRoomState(roomId: number, track: SessionTrack | null, isPlaying: boolean, positionSeconds: number): Promise<InstitutionRoom> {
    const [updated] = await db.update(institutionRooms).set({ currentTrack: track, isPlaying, positionSeconds }).where(eq(institutionRooms.id, roomId)).returning();
    return updated;
  }

  async endRoom(roomId: number, institutionId: number): Promise<void> {
    await db.update(institutionRooms).set({ status: 'ended', endedAt: new Date() }).where(and(eq(institutionRooms.id, roomId), eq(institutionRooms.institutionId, institutionId)));
    await db.delete(institutionRoomParticipants).where(eq(institutionRoomParticipants.roomId, roomId));
  }

  async joinRoom(roomId: number, userId: string): Promise<void> {
    const existing = await db.select().from(institutionRoomParticipants).where(and(eq(institutionRoomParticipants.roomId, roomId), eq(institutionRoomParticipants.userId, userId)));
    if (existing.length > 0) {
      await db.update(institutionRoomParticipants).set({ lastPingAt: new Date() }).where(and(eq(institutionRoomParticipants.roomId, roomId), eq(institutionRoomParticipants.userId, userId)));
    } else {
      await db.insert(institutionRoomParticipants).values({ roomId, userId });
    }
  }

  async leaveRoom(roomId: number, userId: string): Promise<void> {
    await db.delete(institutionRoomParticipants).where(and(eq(institutionRoomParticipants.roomId, roomId), eq(institutionRoomParticipants.userId, userId)));
  }

  async pingRoom(roomId: number, userId: string): Promise<void> {
    await db.update(institutionRoomParticipants).set({ lastPingAt: new Date() }).where(and(eq(institutionRoomParticipants.roomId, roomId), eq(institutionRoomParticipants.userId, userId)));
  }

  async getActiveParticipants(roomId: number): Promise<InstitutionRoomParticipant[]> {
    const threshold = new Date(Date.now() - 60_000);
    return db.select().from(institutionRoomParticipants).where(and(eq(institutionRoomParticipants.roomId, roomId), gte(institutionRoomParticipants.lastPingAt, threshold)));
  }

  // Institution Listening Time

  async logInstitutionListening(institutionId: number, roomId: number, userId: string, durationSeconds: number): Promise<void> {
    if (durationSeconds < 10) return;
    const capped = Math.min(durationSeconds, 3600);
    await db.insert(institutionListeningSessions).values({ institutionId, roomId, userId, durationSeconds: capped });
    const [totalRow] = await db.select({ total: sql<number>`coalesce(sum(least(duration_seconds,3600)),0)::int` }).from(institutionListeningSessions).where(eq(institutionListeningSessions.institutionId, institutionId));
    await db.update(institutions).set({ totalListeningSeconds: totalRow?.total ?? 0 }).where(eq(institutions.id, institutionId));
  }

  async getInstitutionTotalSeconds(institutionId: number): Promise<number> {
    const [row] = await db.select({ total: sql<number>`coalesce(sum(least(duration_seconds,3600)),0)::int` }).from(institutionListeningSessions).where(eq(institutionListeningSessions.institutionId, institutionId));
    return row?.total ?? 0;
  }

  async getInstitutionTodaySeconds(institutionId: number): Promise<number> {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const [row] = await db.select({ total: sql<number>`coalesce(sum(least(duration_seconds,3600)),0)::int` }).from(institutionListeningSessions).where(and(eq(institutionListeningSessions.institutionId, institutionId), gte(institutionListeningSessions.loggedAt, midnight)));
    return row?.total ?? 0;
  }

  async createInstitutionPost(data: { institutionId: number; authorUserId: string; type: string; text: string; scriptureReference?: string; scriptureText?: string }): Promise<InstitutionPost> {
    const [post] = await db.insert(institutionPosts).values({
      institutionId: data.institutionId,
      authorUserId: data.authorUserId,
      type: data.type,
      text: data.text,
      scriptureReference: data.scriptureReference ?? null,
      scriptureText: data.scriptureText ?? null,
    }).returning();
    return post;
  }

  async getInstitutionPosts(institutionId: number, requestingUserId?: string): Promise<Array<InstitutionPost & { authorName: string | null; authorImage: string | null; userAmened: boolean }>> {
    const rows = await db.select({
      post: institutionPosts,
      authorName: profiles.displayName,
      authorImage: profiles.profileImageUrl,
    })
      .from(institutionPosts)
      .leftJoin(profiles, eq(profiles.userId, institutionPosts.authorUserId))
      .where(eq(institutionPosts.institutionId, institutionId))
      .orderBy(desc(institutionPosts.createdAt))
      .limit(50);

    const postIds = rows.map(r => r.post.id);
    let amenedSet = new Set<number>();
    if (requestingUserId && postIds.length > 0) {
      const amens = await db.select({ postId: institutionPostAmens.postId }).from(institutionPostAmens).where(and(inArray(institutionPostAmens.postId, postIds), eq(institutionPostAmens.userId, requestingUserId)));
      amenedSet = new Set(amens.map(a => a.postId));
    }

    return rows.map(r => ({
      ...r.post,
      authorName: r.authorName ?? null,
      authorImage: r.authorImage ?? null,
      userAmened: amenedSet.has(r.post.id),
    }));
  }

  async deleteInstitutionPost(postId: number): Promise<void> {
    await db.delete(institutionPostAmens).where(eq(institutionPostAmens.postId, postId));
    await db.delete(institutionPosts).where(eq(institutionPosts.id, postId));
  }

  async toggleInstitutionPostAmen(postId: number, userId: string): Promise<{ amenCount: number; userAmened: boolean }> {
    const [existing] = await db.select().from(institutionPostAmens).where(and(eq(institutionPostAmens.postId, postId), eq(institutionPostAmens.userId, userId)));
    let userAmened: boolean;
    if (existing) {
      await db.delete(institutionPostAmens).where(and(eq(institutionPostAmens.postId, postId), eq(institutionPostAmens.userId, userId)));
      userAmened = false;
    } else {
      await db.insert(institutionPostAmens).values({ postId, userId });
      userAmened = true;
    }
    const count = await db.$count(institutionPostAmens, eq(institutionPostAmens.postId, postId));
    await db.update(institutionPosts).set({ amenCount: count }).where(eq(institutionPosts.id, postId));
    return { amenCount: count, userAmened };
  }
}

export const storage = new DatabaseStorage();
