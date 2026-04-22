import { pgTable, text, serial, integer, boolean, timestamp, jsonb, date, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Export Auth & Chat models from integrations
export * from "./models/auth";
export * from "./models/chat";

// User Profiles (extends Auth User)
export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(), // Links to auth.users.id
  subscriptionStatus: text("subscription_status").default("free").notNull(),
  voiceId: text("voice_id"), // For ElevenLabs custom voice
  bio: text("bio"),
  displayName: text("display_name"),
  username: text("username"),
  profileImageUrl: text("profile_image_url"),
  hasVoiceCloning: boolean("has_voice_cloning").default(true).notNull(), // Voice cloning enabled for all users (free)
  phone: text("phone"), // Normalized phone number (optional, e.g. +15551234567)
});

// Daily Bible Content
export const dailyReadings = pgTable("daily_readings", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(), // YYYY-MM-DD
  title: text("title").notNull(), // e.g., "Genesis 1-5"
  description: text("description"),
  audioUrl: text("audio_url"),
  videoUrl: text("video_url"),
  chapters: jsonb("chapters").$type<string[]>(), // ["Gen 1", "Gen 2", ...]
});

// Courses (Sacred Echoes)
export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  price: integer("price").notNull(), // in cents
  isLocked: boolean("is_locked").default(true),
});

// AI Generated Meditations
export const generatedMeditations = pgTable("generated_meditations", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  topic: text("topic").notNull(),
  script: text("script").notNull(),
  audioUrl: text("audio_url"),
  isLooping: boolean("is_looping").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Community Messages (Accountability)
export const communityMessages = pgTable("community_messages", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  username: text("username").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Progress Tracking - Meditation Time
export const meditationProgress = pgTable("meditation_progress", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  meditationId: integer("meditation_id"),
  durationSeconds: integer("duration_seconds").notNull(),
  completedAt: timestamp("completed_at").defaultNow(),
});

// Progress Tracking - Scripture Time
export const scriptureProgress = pgTable("scripture_progress", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  chapter: text("chapter").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  country: text("country"),
  city: text("city"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  completedAt: timestamp("completed_at").defaultNow(),
});

// Admin-uploaded Meditation Scripts
export const adminMeditations = pgTable("admin_meditations", {
  id: serial("id").primaryKey(),
  parentId: integer("parent_id"), // Groups variants together (null = original, set = variant)
  title: text("title").notNull(),
  description: text("description"),
  script: text("script").notNull(),
  audioUrl: text("audio_url"),
  category: text("category"),
  gender: text("gender").default("neutral"), // male, female, neutral
  language: text("language").default("en"), // en, es, it
  isOriginal: boolean("is_original").default(true), // true = original script, false = AI-generated variant
  isPublished: boolean("is_published").default(false),
  displayOrder: integer("display_order").default(0), // Order for displaying meditations (lower = first)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Videos (Admin managed)
export const videos = pgTable("videos", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  url: text("url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  category: text("category"),
  isPublished: boolean("is_published").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Admin Messages to Users
export const adminMessages = pgTable("admin_messages", {
  id: serial("id").primaryKey(),
  fromAdminId: text("from_admin_id").notNull(),
  toUserId: text("to_user_id").notNull(),
  subject: text("subject").notNull(),
  content: text("content").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Voice Profiles for ElevenLabs cloning
export const voiceProfiles = pgTable("voice_profiles", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  elevenLabsVoiceId: text("elevenlabs_voice_id"),
  status: text("status").default("pending").notNull(), // pending, processing, ready, failed
  cloneAttempts: integer("clone_attempts").default(0).notNull(), // Track voice cloning attempts (max 2)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User Settings (notifications, language, etc.)
export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  language: text("language").default("en").notNull(),
  bibleVersionId: text("bible_version_id"), // User's preferred Bible version ID
  gender: text("gender").default("male"), // 'male', 'female', or null for not set
  onboardingComplete: boolean("onboarding_complete").default(false),
  notificationsEnabled: boolean("notifications_enabled").default(true), // ON by default
  scriptureReminderEnabled: boolean("scripture_reminder_enabled").default(true),
  scriptureReminderTime: text("scripture_reminder_time").default("06:33"), // 6:33 AM
  dailyGoalChapters: integer("daily_goal_chapters").default(5).notNull(),
  // Activity tracking
  lastListenedAt: timestamp("last_listened_at"),
  // Social / privacy settings
  allowFindByEmail: boolean("allow_find_by_email").default(true),
  allowFindByPhone: boolean("allow_find_by_phone").default(true),
  allowFindByUsername: boolean("allow_find_by_username").default(true),
  showProgressToFriends: boolean("show_progress_to_friends").default(true),
  allowEncouragement: boolean("allow_encouragement").default(true),
  muteEncouragements: boolean("mute_encouragements").default(false),
  socialFeaturesEnabled: boolean("social_features_enabled").default(true),
  // Push notification preferences
  socialNotificationsEnabled: boolean("social_notifications_enabled").default(true),
  milestoneNotificationsEnabled: boolean("milestone_notifications_enabled").default(true),
  whatsappBannerDismissed: boolean("whatsapp_banner_dismissed").default(false),
  timezone: text("timezone"), // IANA timezone, e.g. "America/New_York"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Meditation Scripts (pre-written for voice cloning)
export const meditationScripts = pgTable("meditation_scripts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  script: text("script").notNull(),
  category: text("category"),
  gender: text("gender").default("neutral"), // male, female, neutral
  language: text("language").default("en"), // en, es, it
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Voice Meditation Audio (generated from scripts with user's voice)
export const voiceMeditations = pgTable("voice_meditations", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  scriptId: integer("script_id").notNull(),
  audioUrl: text("audio_url"),
  status: text("status").default("pending").notNull(), // pending, generating, ready, error
  createdAt: timestamp("created_at").defaultNow(),
});

// Scripture Chapters - individual chapters for reading (1 Chapter Library)
export const scriptureChapters = pgTable("scripture_chapters", {
  id: serial("id").primaryKey(),
  bookName: text("book_name").notNull(), // e.g., "Genesis"
  chapterNumber: integer("chapter_number").notNull(), // e.g., 1, 2, 3
  title: text("title").notNull(), // Display title e.g., "Genesis 1"
  textContent: text("text_content").notNull(), // Full scripture text
  createdAt: timestamp("created_at").defaultNow(),
});

// Community Reading Plan - defines which day number the community is on
export const readingPlan = pgTable("reading_plan", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(), // e.g., "Bible in a Year 2026"
  startDate: date("start_date").notNull(), // When Day 1 begins
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Chapter Videos - individual chapter videos linked to the reading plan
export const chapterVideos = pgTable("chapter_videos", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id"), // Optional - links to readingPlan (null = standalone video)
  dayNumber: integer("day_number"), // Optional - Day 1, Day 2, etc.
  chapterOrder: integer("chapter_order"), // Optional - 1-5 for the 5 chapters per day
  bookName: text("book_name").notNull(), // e.g., "Genesis"
  chapterNumber: integer("chapter_number").notNull(), // e.g., 1, 2, 3
  title: text("title").notNull(), // Display title e.g., "Genesis 1"
  videoUrl: text("video_url"), // YouTube URL or hosted URL
  thumbnailUrl: text("thumbnail_url"),
  durationSeconds: integer("duration_seconds"),
  textContent: text("text_content"), // Scripture text for reading along
  language: text("language").default("en").notNull(), // en, es, it
  createdAt: timestamp("created_at").defaultNow(),
});

// Walk Events (Admin managed)
export const walkEvents = pgTable("walk_events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  city: text("city").notNull(),
  country: text("country").notNull(),
  address: text("address"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  dayOfWeek: text("day_of_week"),
  startTime: text("start_time").default("06:33"),
  description: text("description"),
  contactName: text("contact_name"),
  contactInfo: text("contact_info"),
  facebookLink: text("facebook_link"),
  imageUrl: text("image_url"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Email Subscribers (Landing Page sign-ups)
export const emailSubscribers = pgTable("email_subscribers", {
  id: serial("id").primaryKey(),
  name: text("name"),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  wantsEmail: boolean("wants_email").default(true),
  wantsWhatsApp: boolean("wants_whatsapp").default(false),
  source: text("source").default("landing_page"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Leaderboard Settings (per user)
export const leaderboardSettings = pgTable("leaderboard_settings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  displayName: text("display_name"),
  showOnLeaderboard: boolean("show_on_leaderboard").default(true),
  isAnonymous: boolean("is_anonymous").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const chapterCompletions = pgTable("chapter_completions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  bookName: text("book_name").notNull(),
  chapter: integer("chapter").notNull(),
  runNumber: integer("run_number").default(1).notNull(),
  completedAt: timestamp("completed_at").defaultNow(),
});

export const userJourney = pgTable("user_journey", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  journeyDaysCompleted: integer("journey_days_completed").default(0).notNull(),
  lastJourneyDayCompletedAt: timestamp("last_journey_day_completed_at"),
  bibleCompletions: integer("bible_completions").default(0).notNull(),
  currentRunNumber: integer("current_run_number").default(1).notNull(),
  currentStreak: integer("current_streak").default(0).notNull(),
  longestStreak: integer("longest_streak").default(0).notNull(),
  journeyScore: integer("journey_score").default(0).notNull(),
  lastPostListenModalShownAt: timestamp("last_post_listen_modal_shown_at"),
  currentTitle: text("current_title").default("Seeker").notNull(),
  currentStage: integer("current_stage").default(1).notNull(),
  badges: jsonb("badges").$type<{ id: string; unlockedAt: string }[]>().default([]).notNull(),
  cycleStartBook: text("cycle_start_book").default("Genesis").notNull(),
  cycleWrapped: boolean("cycle_wrapped").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const playbackState = pgTable("playback_state", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  bookName: text("book_name").notNull(),
  chapter: integer("chapter").notNull(),
  timeSeconds: integer("time_seconds").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Friends (accountability connections between users)
export const friends = pgTable("friends", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  friendId: text("friend_id").notNull(),
  status: text("status").notNull().default("pending"), // pending | accepted | declined
  createdAt: timestamp("created_at").defaultNow(),
});

// Encouragements (one-tap messages between friends)
export const encouragements = pgTable("encouragements", {
  id: serial("id").primaryKey(),
  fromUserId: text("from_user_id").notNull(),
  toUserId: text("to_user_id").notNull(),
  message: text("message").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
});

// In-app notifications
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  type: text("type").notNull(), // encouragement | friend_request | friend_accepted | verse_reaction
  fromUserId: text("from_user_id"),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// RELATIONS
export const profilesRelations = relations(profiles, ({ one }) => ({
}));

// SCHEMAS
export const insertProfileSchema = createInsertSchema(profiles).omit({ id: true });
export const insertReadingSchema = createInsertSchema(dailyReadings).omit({ id: true });
export const insertMessageSchema = createInsertSchema(communityMessages).omit({ id: true, createdAt: true });
export const insertCourseSchema = createInsertSchema(courses).omit({ id: true });
export const insertScriptureProgressSchema = createInsertSchema(scriptureProgress).omit({ id: true, completedAt: true });
export const insertVideoSchema = createInsertSchema(videos).omit({ id: true, createdAt: true });
export const insertAdminMessageSchema = createInsertSchema(adminMessages).omit({ id: true, createdAt: true, isRead: true });
export const insertUserSettingsSchema = createInsertSchema(userSettings).omit({ id: true, createdAt: true, updatedAt: true });
export const insertReadingPlanSchema = createInsertSchema(readingPlan).omit({ id: true, createdAt: true });
export const insertChapterVideoSchema = createInsertSchema(chapterVideos).omit({ id: true, createdAt: true });
export const insertScriptureChapterSchema = createInsertSchema(scriptureChapters).omit({ id: true, createdAt: true });
export const insertWalkEventSchema = createInsertSchema(walkEvents).omit({ id: true, createdAt: true });
export const insertEmailSubscriberSchema = createInsertSchema(emailSubscribers).omit({ id: true, createdAt: true });
export const insertLeaderboardSettingsSchema = createInsertSchema(leaderboardSettings).omit({ id: true, createdAt: true });
export const insertChapterCompletionSchema = createInsertSchema(chapterCompletions).omit({ id: true, completedAt: true });
export const insertUserJourneySchema = createInsertSchema(userJourney).omit({ id: true, createdAt: true });
export const insertPlaybackStateSchema = createInsertSchema(playbackState).omit({ id: true, updatedAt: true });
export const insertFriendSchema = createInsertSchema(friends).omit({ id: true, createdAt: true });
export const insertEncouragementSchema = createInsertSchema(encouragements).omit({ id: true, sentAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });

// TYPES
export type Profile = typeof profiles.$inferSelect;
export type DailyReading = typeof dailyReadings.$inferSelect;
export type CommunityMessage = typeof communityMessages.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type ScriptureProgress = typeof scriptureProgress.$inferSelect;
export type Video = typeof videos.$inferSelect;
export type AdminMessage = typeof adminMessages.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
export type ReadingPlan = typeof readingPlan.$inferSelect;
export type ChapterVideo = typeof chapterVideos.$inferSelect;
export type ScriptureChapter = typeof scriptureChapters.$inferSelect;
export type WalkEvent = typeof walkEvents.$inferSelect;
export type EmailSubscriber = typeof emailSubscribers.$inferSelect;
export type LeaderboardSettings = typeof leaderboardSettings.$inferSelect;
export type ChapterCompletion = typeof chapterCompletions.$inferSelect;
export type UserJourney = typeof userJourney.$inferSelect;
export type PlaybackState = typeof playbackState.$inferSelect;
export type Friend = typeof friends.$inferSelect;
export type Encouragement = typeof encouragements.$inferSelect;
export type Notification = typeof notifications.$inferSelect;

export type BookProgress = {
  bookName: string;
  completedChapters: number[];
  totalChapters: number;
  percentComplete: number;
};

export type LeaderboardEntry = {
  userId: string;
  displayName: string;
  isAnonymous: boolean;
  totalScriptureTime: number;
  chaptersCompleted: number;
  journeyScore: number;
  profileImageUrl: string | null;
  currentTitle?: string;
  currentStage?: number;
  currentStreak?: number;
};

export type TimedLeaderboardResponse = {
  entries: LeaderboardEntry[];
  period: string;
  myRank: {
    rank: number;
    entry: LeaderboardEntry;
    above: LeaderboardEntry | null;
    below: LeaderboardEntry | null;
  } | null;
};

export type GlobalListenerStats = {
  listenersToday: number;
  totalTimeToday: number;
  listeners24h: number;
  totalTime24h: number;
  totalListenersAllTime: number;
  totalTimeAllTime: number;
  totalMembers: number;
  countriesCount: number;
  countriesToday: number;
  countries24h: number;
  listeningNow: number;
  listenerLocations: { country: string; city: string; lat: string; lng: string; count: number }[];
  listenerLocationsToday: { country: string; city: string; lat: string; lng: string; count: number }[];
};

export type CreateMessageRequest = {
  content: string;
};

export type LogProgressRequest = {
  type: "scripture";
  durationSeconds: number;
  chapter?: string;
};

export type StoredBadge = { id: string; unlockedAt: string };

export type AchievementsResponse = {
  currentTitle: string;
  currentStage: number;
  titlePct: number;
  chaptersInCycle: number;
  badges: StoredBadge[];
};


// Device push tokens for APNs (iOS) and FCM (Android)
export const deviceTokens = pgTable("device_tokens", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  token: text("token").notNull().unique(),
  platform: text("platform").notNull().default("ios"), // 'ios' | 'android'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
export const insertDeviceTokenSchema = createInsertSchema(deviceTokens).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertDeviceToken = z.infer<typeof insertDeviceTokenSchema>;
export type DeviceToken = typeof deviceTokens.$inferSelect;

// Verse Collections (saved verse folders)
export const verseCollections = pgTable("verse_collections", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
export type VerseCollection = typeof verseCollections.$inferSelect;

// Saved Verses
export const savedVerses = pgTable("saved_verses", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  collectionId: integer("collection_id").notNull(),
  verseText: text("verse_text").notNull(),
  bookName: text("book_name").notNull(),
  chapter: integer("chapter").notNull(),
  verseReference: text("verse_reference").notNull(),
  note: text("note"),
  title: text("title"),
  savedAt: timestamp("saved_at").defaultNow(),
});
export type SavedVerse = typeof savedVerses.$inferSelect;

// Verse Messages (shared between friends)
export const verseMessages = pgTable("verse_messages", {
  id: serial("id").primaryKey(),
  fromUserId: text("from_user_id").notNull(),
  toUserId: text("to_user_id").notNull(),
  verseText: text("verse_text").notNull(),
  bookName: text("book_name").notNull(),
  chapter: integer("chapter").notNull(),
  verseReference: text("verse_reference").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  reaction: text("reaction"),
  sentAt: timestamp("sent_at").defaultNow(),
});
export type VerseMessage = typeof verseMessages.$inferSelect;

// Scripture Questions ("Questions for the Holy Spirit")
export const scriptureQuestions = pgTable("scripture_questions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  scriptureReference: text("scripture_reference").notNull(),
  bookName: text("book_name").notNull(),
  chapter: integer("chapter").notNull(),
  verseText: text("verse_text"),
  questionText: text("question_text").notNull(),
  status: text("status").notNull().default("seeking"), // 'seeking' | 'received'
  answerText: text("answer_text"),
  answerVerseReference: text("answer_verse_reference"),
  answerVerseText: text("answer_verse_text"),
  receivedAt: timestamp("received_at"),
  createdAt: timestamp("created_at").defaultNow(),
  answeredAt: timestamp("answered_at"),
});
export type ScriptureQuestion = typeof scriptureQuestions.$inferSelect;
export const insertScriptureQuestionSchema = createInsertSchema(scriptureQuestions).omit({ id: true, createdAt: true, answeredAt: true, receivedAt: true });
export type InsertScriptureQuestion = z.infer<typeof insertScriptureQuestionSchema>;

// Recovery tokens for "Can't sign in?" flow (one-time Replit OIDC recovery)
export const recoveryTokens = pgTable("recovery_tokens", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 128 }).notNull().unique(),
  email: text("email").notNull(),
  usedAt: timestamp("used_at"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
export type RecoveryToken = typeof recoveryTokens.$inferSelect;

export type UserProgress = {
  totalScriptureTime: number;
  todayScriptureTime: number;
  weeklyScriptureTime: number;
  monthlyScriptureTime: number;
  yearlyScriptureTime: number;
  todayBooksCount: number;
  weeklyBooksCount: number;
  monthlyBooksCount: number;
  yearlyBooksCount: number;
  streak: number;
  lastListenedDate: string | null;
};

// Sunday Room / Gatherings — sermon sessions
export const sundaySessions = pgTable("sunday_sessions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  churchName: text("church_name"),
  date: date("date").notNull(), // YYYY-MM-DD
  messageTitle: text("message_title"),
  pastorName: text("pastor_name"),
  theme: text("theme"), // user-entered sermon theme
  location: text("location"), // gathering location
  tags: text("tags"), // comma-separated tags
  keyVerseId: integer("key_verse_id"), // nullable FK to sunday_saved_verses.id
  notes: text("notes"), // freeform "what stood out" notes
  summary: text("summary"), // AI-generated recap text
  themes: text("themes"), // AI key themes
  weeklyAction: text("weekly_action"), // AI "carry this into the week"
  prayer: text("prayer"), // AI prayer
  endedAt: timestamp("ended_at"), // null = still active
  // Gatherings fields
  status: text("status").default("saved"), // draft | saved
  category: text("category"), // Church | Bible Study | Small Group | Prayer | Personal Reflection | Other
  groupName: text("group_name"), // optional group/church name for archive entries
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSundaySessionSchema = createInsertSchema(sundaySessions).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSundaySession = z.infer<typeof insertSundaySessionSchema>;
export type SundaySession = typeof sundaySessions.$inferSelect;

// Sunday Room — verses saved during a session
export const sundaySavedVerses = pgTable("sunday_saved_verses", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull(),
  reference: text("reference").notNull(), // e.g. "John 3:16"
  book: text("book").notNull(),
  chapter: integer("chapter").notNull(),
  verseStart: integer("verse_start").notNull(),
  verseEnd: integer("verse_end"),
  text: text("text").notNull(),
  note: text("note"),
  tag: text("tag"),
  savedAt: timestamp("saved_at").defaultNow(),
});

export const insertSundaySavedVerseSchema = createInsertSchema(sundaySavedVerses).omit({ id: true, savedAt: true });
export type InsertSundaySavedVerse = z.infer<typeof insertSundaySavedVerseSchema>;
export type SundaySavedVerse = typeof sundaySavedVerses.$inferSelect;

// Sunday Room — per-user preferences (defaults for church/pastor)
export const sundayUserPreferences = pgTable("sunday_user_preferences", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  defaultChurchName: text("default_church_name"),
  defaultPastorName: text("default_pastor_name"),
  defaultCategory: text("default_category"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSundayUserPreferencesSchema = createInsertSchema(sundayUserPreferences).omit({ id: true, updatedAt: true });
export type InsertSundayUserPreferences = z.infer<typeof insertSundayUserPreferencesSchema>;
export type SundayUserPreferences = typeof sundayUserPreferences.$inferSelect;

// Persistent cache for audio Bible URLs (survives server restarts and API outages)
export const audioUrlCache = pgTable("audio_url_cache", {
  id: serial("id").primaryKey(),
  cacheKey: text("cache_key").notNull().unique(), // format: "bookId-chapterId-versionId"
  audioUrl: text("audio_url").notNull(),
  cachedAt: timestamp("cached_at").defaultNow().notNull(),
});

export type AudioUrlCache = typeof audioUrlCache.$inferSelect;

