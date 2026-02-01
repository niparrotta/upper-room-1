import { db } from "./db";
import { 
  profiles, dailyReadings, generatedMeditations, communityMessages, courses,
  type Profile, type DailyReading, type GeneratedMeditation, type CommunityMessage, type Course,
  type CreateMeditationRequest
} from "@shared/schema";
import { eq, desc } from "drizzle-orm";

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
}

export const storage = new DatabaseStorage();
