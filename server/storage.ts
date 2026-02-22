import { db } from "./db";
import { 
  profiles, dailyReadings, generatedMeditations, communityMessages, courses,
  meditationProgress, scriptureProgress, adminMeditations, videos, adminMessages, users,
  voiceProfiles, userSettings, meditationScripts, voiceMeditations, readingPlan, chapterVideos,
  scriptureChapters, sessions, walkEvents, emailSubscribers, leaderboardSettings,
  type Profile, type DailyReading, type GeneratedMeditation, type CommunityMessage, type Course,
  type CreateMeditationRequest, type MeditationProgress, type ScriptureProgress, 
  type AdminMeditation, type Video, type AdminMessage, type UserProgress, type User,
  type VoiceProfile, type UserSettings, type MeditationScript, type VoiceMeditation,
  type ReadingPlan, type ChapterVideo, type ScriptureChapter, type WalkEvent,
  type EmailSubscriber, type LeaderboardSettings, type LeaderboardEntry
} from "@shared/schema";
import { eq, desc, sql, and, gte, asc } from "drizzle-orm";

export interface IStorage {
  // Profiles
  getProfile(userId: string): Promise<Profile | undefined>;
  createProfile(userId: string): Promise<Profile>;
  updateProfile(userId: string, data: Partial<Profile>): Promise<Profile>;

  // Readings
  getReadingByDate(date: string): Promise<DailyReading | undefined>;
  getAllReadings(): Promise<DailyReading[]>;
  createReading(reading: typeof dailyReadings.$inferInsert): Promise<DailyReading>;

  // Meditations
  getUserMeditations(userId: string): Promise<GeneratedMeditation[]>;
  getMeditation(id: number): Promise<GeneratedMeditation | undefined>;
  createMeditation(userId: string, data: CreateMeditationRequest & { script: string, audioUrl?: string }): Promise<GeneratedMeditation>;

  // Messages
  getMessages(): Promise<CommunityMessage[]>;
  createMessage(userId: string, username: string, content: string): Promise<CommunityMessage>;

  // Courses
  getCourses(): Promise<Course[]>;
  createCourse(course: typeof courses.$inferInsert): Promise<Course>;

  // Progress Tracking
  logMeditationProgress(userId: string, durationSeconds: number, meditationId?: number): Promise<MeditationProgress>;
  logScriptureProgress(userId: string, chapter: string, durationSeconds: number): Promise<ScriptureProgress>;
  getUserProgress(userId: string): Promise<UserProgress>;

  // Users (Admin)
  getAllUsers(): Promise<User[]>;
  getUser(userId: string): Promise<User | undefined>;
  updateUser(userId: string, data: Partial<User>): Promise<User>;
  deleteUserAccount(userId: string): Promise<void>;

  // Admin Meditations
  getAdminMeditations(): Promise<AdminMeditation[]>;
  getPublishedMeditations(): Promise<AdminMeditation[]>;
  createAdminMeditation(data: typeof adminMeditations.$inferInsert): Promise<AdminMeditation>;
  updateAdminMeditation(id: number, data: Partial<AdminMeditation>): Promise<AdminMeditation>;
  deleteAdminMeditation(id: number): Promise<void>;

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

  // Voice Profiles
  getVoiceProfile(userId: string): Promise<VoiceProfile | undefined>;
  getAllVoiceProfiles(): Promise<VoiceProfile[]>;
  createVoiceProfile(userId: string): Promise<VoiceProfile>;
  updateVoiceProfile(userId: string, data: Partial<VoiceProfile>): Promise<VoiceProfile>;
  deleteVoiceProfile(userId: string): Promise<void>;

  // User Settings
  getUserSettings(userId: string): Promise<UserSettings | undefined>;
  createUserSettings(userId: string): Promise<UserSettings>;
  updateUserSettings(userId: string, data: Partial<UserSettings>): Promise<UserSettings>;

  // Meditation Scripts
  getMeditationScripts(): Promise<MeditationScript[]>;
  createMeditationScript(data: typeof meditationScripts.$inferInsert): Promise<MeditationScript>;

  // Voice Meditations
  getVoiceMeditations(userId: string): Promise<VoiceMeditation[]>;
  createVoiceMeditation(userId: string, scriptId: number): Promise<VoiceMeditation>;
  updateVoiceMeditation(id: number, data: Partial<VoiceMeditation>): Promise<VoiceMeditation>;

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

  async getUserMeditations(userId: string): Promise<GeneratedMeditation[]> {
    return await db.select().from(generatedMeditations).where(eq(generatedMeditations.userId, userId)).orderBy(desc(generatedMeditations.createdAt));
  }

  async getMeditation(id: number): Promise<GeneratedMeditation | undefined> {
    const [meditation] = await db.select().from(generatedMeditations).where(eq(generatedMeditations.id, id));
    return meditation;
  }

  async createMeditation(userId: string, data: CreateMeditationRequest & { script: string, audioUrl?: string }): Promise<GeneratedMeditation> {
    const [meditation] = await db.insert(generatedMeditations).values({
      userId,
      topic: data.topic,
      script: data.script,
      audioUrl: data.audioUrl
    }).returning();
    return meditation;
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

  // Progress Tracking
  async logMeditationProgress(userId: string, durationSeconds: number, meditationId?: number): Promise<MeditationProgress> {
    const [progress] = await db.insert(meditationProgress).values({
      userId,
      durationSeconds,
      meditationId: meditationId || null
    }).returning();
    return progress;
  }

  async logScriptureProgress(userId: string, chapter: string, durationSeconds: number): Promise<ScriptureProgress> {
    const [progress] = await db.insert(scriptureProgress).values({
      userId,
      chapter,
      durationSeconds
    }).returning();
    return progress;
  }

  async getUserProgress(userId: string): Promise<UserProgress> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [medTotal] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(meditationProgress).where(eq(meditationProgress.userId, userId));

    const [scrTotal] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(scriptureProgress).where(eq(scriptureProgress.userId, userId));

    const [medToday] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(meditationProgress).where(
      and(eq(meditationProgress.userId, userId), gte(meditationProgress.completedAt, startOfToday))
    );

    const [scrToday] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfToday))
    );

    const [medWeek] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(meditationProgress).where(
      and(eq(meditationProgress.userId, userId), gte(meditationProgress.completedAt, startOfWeek))
    );

    const [scrWeek] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfWeek))
    );

    const [medMonth] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(meditationProgress).where(
      and(eq(meditationProgress.userId, userId), gte(meditationProgress.completedAt, startOfMonth))
    );

    const [scrMonth] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfMonth))
    );

    const [medYear] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(meditationProgress).where(
      and(eq(meditationProgress.userId, userId), gte(meditationProgress.completedAt, startOfYear))
    );

    const [scrYear] = await db.select({
      total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfYear))
    );

    const todayBooks = await db.select({
      count: sql<number>`COUNT(DISTINCT chapter)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfToday))
    );

    const weeklyBooks = await db.select({
      count: sql<number>`COUNT(DISTINCT chapter)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfWeek))
    );

    const monthlyBooks = await db.select({
      count: sql<number>`COUNT(DISTINCT chapter)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfMonth))
    );

    const yearlyBooks = await db.select({
      count: sql<number>`COUNT(DISTINCT chapter)`
    }).from(scriptureProgress).where(
      and(eq(scriptureProgress.userId, userId), gte(scriptureProgress.completedAt, startOfYear))
    );

    return {
      totalMeditationTime: Number(medTotal?.total) || 0,
      totalScriptureTime: Number(scrTotal?.total) || 0,
      todayMeditationTime: Number(medToday?.total) || 0,
      todayScriptureTime: Number(scrToday?.total) || 0,
      weeklyMeditationTime: Number(medWeek?.total) || 0,
      weeklyScriptureTime: Number(scrWeek?.total) || 0,
      monthlyMeditationTime: Number(medMonth?.total) || 0,
      monthlyScriptureTime: Number(scrMonth?.total) || 0,
      yearlyMeditationTime: Number(medYear?.total) || 0,
      yearlyScriptureTime: Number(scrYear?.total) || 0,
      todayBooksCount: Number(todayBooks[0]?.count) || 0,
      weeklyBooksCount: Number(weeklyBooks[0]?.count) || 0,
      monthlyBooksCount: Number(monthlyBooks[0]?.count) || 0,
      yearlyBooksCount: Number(yearlyBooks[0]?.count) || 0,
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
    // Delete all user-related data from all tables
    // Order matters for foreign key constraints
    await db.delete(voiceMeditations).where(eq(voiceMeditations.userId, userId));
    await db.delete(voiceProfiles).where(eq(voiceProfiles.userId, userId));
    await db.delete(meditationProgress).where(eq(meditationProgress.userId, userId));
    await db.delete(scriptureProgress).where(eq(scriptureProgress.userId, userId));
    await db.delete(generatedMeditations).where(eq(generatedMeditations.userId, userId));
    await db.delete(communityMessages).where(eq(communityMessages.userId, userId));
    await db.delete(adminMessages).where(eq(adminMessages.toUserId, userId));
    await db.delete(userSettings).where(eq(userSettings.userId, userId));
    await db.delete(profiles).where(eq(profiles.userId, userId));
    // Delete sessions for this user
    await db.delete(sessions).where(sql`sess::jsonb->'passport'->>'user' = ${userId}`);
    // Finally delete the user
    await db.delete(users).where(eq(users.id, userId));
  }

  // Admin Meditations
  async getAdminMeditations(): Promise<AdminMeditation[]> {
    return await db.select().from(adminMeditations).orderBy(desc(adminMeditations.createdAt));
  }

  async getPublishedMeditations(): Promise<AdminMeditation[]> {
    return await db.select().from(adminMeditations).where(eq(adminMeditations.isPublished, true)).orderBy(asc(adminMeditations.displayOrder));
  }

  async createAdminMeditation(data: typeof adminMeditations.$inferInsert): Promise<AdminMeditation> {
    const [meditation] = await db.insert(adminMeditations).values(data).returning();
    return meditation;
  }

  async updateAdminMeditation(id: number, data: Partial<AdminMeditation>): Promise<AdminMeditation> {
    const [updated] = await db.update(adminMeditations).set({ ...data, updatedAt: new Date() }).where(eq(adminMeditations.id, id)).returning();
    return updated;
  }

  async deleteAdminMeditation(id: number): Promise<void> {
    await db.delete(adminMeditations).where(eq(adminMeditations.id, id));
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

  // Voice Profiles
  async getVoiceProfile(userId: string): Promise<VoiceProfile | undefined> {
    const [profile] = await db.select().from(voiceProfiles).where(eq(voiceProfiles.userId, userId));
    return profile;
  }

  async getAllVoiceProfiles(): Promise<VoiceProfile[]> {
    return await db.select().from(voiceProfiles);
  }

  async createVoiceProfile(userId: string): Promise<VoiceProfile> {
    const [profile] = await db.insert(voiceProfiles).values({ userId, status: 'pending' }).returning();
    return profile;
  }

  async updateVoiceProfile(userId: string, data: Partial<VoiceProfile>): Promise<VoiceProfile> {
    const [updated] = await db.update(voiceProfiles)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(voiceProfiles.userId, userId))
      .returning();
    return updated;
  }

  async deleteVoiceProfile(userId: string): Promise<void> {
    await db.delete(voiceProfiles).where(eq(voiceProfiles.userId, userId));
  }

  // User Settings
  async getUserSettings(userId: string): Promise<UserSettings | undefined> {
    const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
    return settings;
  }

  async createUserSettings(userId: string): Promise<UserSettings> {
    const [settings] = await db.insert(userSettings).values({ userId }).returning();
    return settings;
  }

  async updateUserSettings(userId: string, data: Partial<UserSettings>): Promise<UserSettings> {
    const [updated] = await db.update(userSettings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(userSettings.userId, userId))
      .returning();
    return updated;
  }

  // Meditation Scripts
  async getMeditationScripts(): Promise<MeditationScript[]> {
    return await db.select().from(meditationScripts).where(eq(meditationScripts.isActive, true));
  }

  async createMeditationScript(data: typeof meditationScripts.$inferInsert): Promise<MeditationScript> {
    const [script] = await db.insert(meditationScripts).values(data).returning();
    return script;
  }

  // Voice Meditations
  async getVoiceMeditations(userId: string): Promise<VoiceMeditation[]> {
    return await db.select().from(voiceMeditations).where(eq(voiceMeditations.userId, userId));
  }

  async createVoiceMeditation(userId: string, scriptId: number): Promise<VoiceMeditation> {
    const [meditation] = await db.insert(voiceMeditations).values({ userId, scriptId, status: 'pending' }).returning();
    return meditation;
  }

  async updateVoiceMeditation(id: number, data: Partial<VoiceMeditation>): Promise<VoiceMeditation> {
    const [updated] = await db.update(voiceMeditations).set(data).where(eq(voiceMeditations.id, id)).returning();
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
    const allSettings = await db.select().from(leaderboardSettings)
      .where(eq(leaderboardSettings.showOnLeaderboard, true));

    const entries: LeaderboardEntry[] = [];
    for (const s of allSettings) {
      const [scrTotal] = await db.select({
        total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
      }).from(scriptureProgress).where(eq(scriptureProgress.userId, s.userId));

      const [medTotal] = await db.select({
        total: sql<number>`COALESCE(SUM(duration_seconds), 0)`
      }).from(meditationProgress).where(eq(meditationProgress.userId, s.userId));

      entries.push({
        userId: s.userId,
        displayName: s.isAnonymous ? "Anonymous Walker" : (s.displayName || "Walker"),
        isAnonymous: s.isAnonymous ?? false,
        totalScriptureTime: Number(scrTotal.total),
        totalMeditationTime: Number(medTotal.total),
      });
    }

    entries.sort((a, b) => (b.totalScriptureTime + b.totalMeditationTime) - (a.totalScriptureTime + a.totalMeditationTime));
    return entries;
  }
}

export const storage = new DatabaseStorage();
