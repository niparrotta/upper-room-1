import { pgTable, text, serial, integer, boolean, timestamp, jsonb, date } from "drizzle-orm/pg-core";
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
  hasVoiceCloning: boolean("has_voice_cloning").default(true).notNull(), // Voice cloning enabled for all users (free)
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
  meditationReminderEnabled: boolean("meditation_reminder_enabled").default(true),
  scriptureReminderTime: text("scripture_reminder_time").default("06:33"), // 6:33 AM
  meditationReminderTime: text("meditation_reminder_time").default("20:33"), // 8:33 PM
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

// RELATIONS
export const profilesRelations = relations(profiles, ({ one }) => ({
  // We can't strictly define relation to 'users' here because it's in a different file/module imports
  // but we manage it manually.
}));

// SCHEMAS
export const insertProfileSchema = createInsertSchema(profiles).omit({ id: true });
export const insertReadingSchema = createInsertSchema(dailyReadings).omit({ id: true });
export const insertMeditationSchema = createInsertSchema(generatedMeditations).omit({ id: true, createdAt: true });
export const insertMessageSchema = createInsertSchema(communityMessages).omit({ id: true, createdAt: true });
export const insertCourseSchema = createInsertSchema(courses).omit({ id: true });
export const insertMeditationProgressSchema = createInsertSchema(meditationProgress).omit({ id: true, completedAt: true });
export const insertScriptureProgressSchema = createInsertSchema(scriptureProgress).omit({ id: true, completedAt: true });
export const insertAdminMeditationSchema = createInsertSchema(adminMeditations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertVideoSchema = createInsertSchema(videos).omit({ id: true, createdAt: true });
export const insertAdminMessageSchema = createInsertSchema(adminMessages).omit({ id: true, createdAt: true, isRead: true });
export const insertVoiceProfileSchema = createInsertSchema(voiceProfiles).omit({ id: true, createdAt: true, updatedAt: true });
export const insertUserSettingsSchema = createInsertSchema(userSettings).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMeditationScriptSchema = createInsertSchema(meditationScripts).omit({ id: true, createdAt: true });
export const insertVoiceMeditationSchema = createInsertSchema(voiceMeditations).omit({ id: true, createdAt: true });
export const insertReadingPlanSchema = createInsertSchema(readingPlan).omit({ id: true, createdAt: true });
export const insertChapterVideoSchema = createInsertSchema(chapterVideos).omit({ id: true, createdAt: true });
export const insertScriptureChapterSchema = createInsertSchema(scriptureChapters).omit({ id: true, createdAt: true });
export const insertWalkEventSchema = createInsertSchema(walkEvents).omit({ id: true, createdAt: true });
export const insertEmailSubscriberSchema = createInsertSchema(emailSubscribers).omit({ id: true, createdAt: true });
export const insertLeaderboardSettingsSchema = createInsertSchema(leaderboardSettings).omit({ id: true, createdAt: true });

// TYPES
export type Profile = typeof profiles.$inferSelect;
export type DailyReading = typeof dailyReadings.$inferSelect;
export type GeneratedMeditation = typeof generatedMeditations.$inferSelect;
export type CommunityMessage = typeof communityMessages.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type MeditationProgress = typeof meditationProgress.$inferSelect;
export type ScriptureProgress = typeof scriptureProgress.$inferSelect;
export type AdminMeditation = typeof adminMeditations.$inferSelect;
export type Video = typeof videos.$inferSelect;
export type AdminMessage = typeof adminMessages.$inferSelect;
export type VoiceProfile = typeof voiceProfiles.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
export type MeditationScript = typeof meditationScripts.$inferSelect;
export type VoiceMeditation = typeof voiceMeditations.$inferSelect;
export type ReadingPlan = typeof readingPlan.$inferSelect;
export type ChapterVideo = typeof chapterVideos.$inferSelect;
export type ScriptureChapter = typeof scriptureChapters.$inferSelect;
export type WalkEvent = typeof walkEvents.$inferSelect;
export type EmailSubscriber = typeof emailSubscribers.$inferSelect;
export type LeaderboardSettings = typeof leaderboardSettings.$inferSelect;

export type LeaderboardEntry = {
  userId: string;
  displayName: string;
  isAnonymous: boolean;
  totalScriptureTime: number;
  totalMeditationTime: number;
};

export type CreateMeditationRequest = {
  topic: string;
};

export type CreateMessageRequest = {
  content: string;
};

export type LogProgressRequest = {
  type: "meditation" | "scripture";
  durationSeconds: number;
  meditationId?: number;
  chapter?: string;
};

export type UserProgress = {
  totalMeditationTime: number;
  totalScriptureTime: number;
  todayMeditationTime: number;
  todayScriptureTime: number;
  weeklyMeditationTime: number;
  weeklyScriptureTime: number;
  monthlyMeditationTime: number;
  monthlyScriptureTime: number;
  yearlyMeditationTime: number;
  yearlyScriptureTime: number;
  todayBooksCount: number;
  weeklyBooksCount: number;
  monthlyBooksCount: number;
  yearlyBooksCount: number;
};
