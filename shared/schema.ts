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
  username: text("username").notNull(), // Cache username for display
  content: text("content").notNull(),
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

// TYPES
export type Profile = typeof profiles.$inferSelect;
export type DailyReading = typeof dailyReadings.$inferSelect;
export type GeneratedMeditation = typeof generatedMeditations.$inferSelect;
export type CommunityMessage = typeof communityMessages.$inferSelect;
export type Course = typeof courses.$inferSelect;

export type CreateMeditationRequest = {
  topic: string;
};

export type CreateMessageRequest = {
  content: string;
};
