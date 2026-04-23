import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupWebSocketServer, sendToUser, sendToUsers, createWsToken } from "./ws";
import type { LeaderboardEntry } from "@shared/schema";
import { READING_PLAN, READING_PLAN_START_DATE } from "../client/src/lib/readingPlan";
import { notifications as notificationsTable, userSettings as userSettingsTable } from "@shared/schema";
import { db } from "./db";
import { sql, eq, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { users } from "@shared/models/auth";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes, setOnUserRegistered } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { objectStorageClient, ObjectStorageService, ObjectNotFoundError } from "./replit_integrations/object_storage";
import { z } from "zod";
import multer from "multer";
import { randomUUID } from "crypto";
import { format } from "date-fns";

import OpenAI from "openai";
import path from "path";
import fs from "fs";
import { fetchBibleBooks, fetchBookChapters, fetchChapterContent, searchBible, fetchBibleVersions, getDefaultBibleIdForLanguage } from "./bible-api";
import * as iqBible from "./iq-bible-api";
import * as youversion from "./youversion-api";
import * as bollsBible from "./bolls-bible-api";
import { checkAndUpdateAchievements, TOTAL_BIBLE_CHAPTERS } from "./achievements";
import { restoreListeningTime } from "./scripts/restore-time";
import { sendSocialNotification, isApnsConfigured, isFcmConfigured } from "./pushNotifications";

function localMidnightFromTz(timezone?: string): Date {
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

function getLocalDateParts(timezone: string | undefined, now: Date): { dayOfWeek: number; dayOfMonth: number; dayOfYear: number } {
  if (!timezone) {
    const d = now.getUTCDay();
    const dom = now.getUTCDate();
    const yr = now.getUTCFullYear();
    const mo = now.getUTCMonth();
    const jan1 = Date.UTC(yr, 0, 1);
    const doy = Math.floor((Date.UTC(yr, mo, dom) - jan1) / 86400000) + 1;
    return { dayOfWeek: d, dayOfMonth: dom, dayOfYear: doy };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short',
    }).formatToParts(now);
    const year = parseInt(parts.find(p => p.type === 'year')!.value);
    const month = parseInt(parts.find(p => p.type === 'month')!.value);
    const day = parseInt(parts.find(p => p.type === 'day')!.value);
    const weekdayStr = parts.find(p => p.type === 'weekday')!.value;
    const dayOfWeek = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(weekdayStr);
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const dim = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const dayOfYear = dim.slice(0, month - 1).reduce((a, b) => a + b, 0) + day;
    return { dayOfWeek, dayOfMonth: day, dayOfYear };
  } catch {
    const d = now.getUTCDay();
    const dom = now.getUTCDate();
    const yr = now.getUTCFullYear();
    const mo = now.getUTCMonth();
    const jan1 = Date.UTC(yr, 0, 1);
    const doy = Math.floor((Date.UTC(yr, mo, dom) - jan1) / 86400000) + 1;
    return { dayOfWeek: d, dayOfMonth: dom, dayOfYear: doy };
  }
}

const statsClients = new Set<import("express").Response>();



function broadcastStats(stats: any) {
  const data = `data: ${JSON.stringify(stats)}\n\n`;
  for (const client of Array.from(statsClients)) {
    try {
      client.write(data);
    } catch {
      statsClients.delete(client);
    }
  }
}

export async function broadcastUpdatedStats() {
  try {
    const tzSet = new Set<string | undefined>();
    for (const client of Array.from(statsClients)) {
      tzSet.add((client as any).__tz);
    }
    const statsCache = new Map<string, any>();
    for (const tz of Array.from(tzSet)) {
      const key = tz || '__default';
      statsCache.set(key, await storage.getGlobalListenerStats(tz));
    }
    for (const client of Array.from(statsClients)) {
      try {
        const key = (client as any).__tz || '__default';
        const stats = statsCache.get(key);
        client.write(`data: ${JSON.stringify(stats)}\n\n`);
      } catch {
        statsClients.delete(client);
      }
    }
  } catch (err) {
    console.error('Failed to broadcast stats:', err);
  }
}

// Helper to get bucket name from environment
function getObjectStorageBucketName(): string {
  const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
  if (!bucketId) {
    throw new Error('DEFAULT_OBJECT_STORAGE_BUCKET_ID not configured');
  }
  return bucketId;
}

// Helper to upload buffer to Object Storage
async function uploadToObjectStorage(
  buffer: Buffer,
  objectPath: string,
  contentType: string = 'audio/mpeg'
): Promise<string> {
  const bucketName = getObjectStorageBucketName();
  const bucket = objectStorageClient.bucket(bucketName);
  const file = bucket.file(objectPath);
  
  await file.save(buffer, {
    contentType,
    metadata: {
      'custom:aclPolicy': JSON.stringify({
        owner: 'system',
        visibility: 'private'
      })
    }
  });
  
  return objectPath;
}

// Helper to check if object exists in storage
async function objectExists(objectPath: string): Promise<boolean> {
  try {
    const bucketName = getObjectStorageBucketName();
    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectPath);
    const [exists] = await file.exists();
    return exists;
  } catch {
    return false;
  }
}

// Helper to stream object from storage
async function streamFromObjectStorage(objectPath: string, res: any): Promise<boolean> {
  try {
    const bucketName = getObjectStorageBucketName();
    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectPath);
    
    const [exists] = await file.exists();
    if (!exists) {
      return false;
    }
    
    const [metadata] = await file.getMetadata();
    res.setHeader('Content-Type', metadata.contentType || 'audio/mpeg');
    res.setHeader('Content-Length', metadata.size);
    res.setHeader('Accept-Ranges', 'bytes');
    
    const stream = file.createReadStream();
    stream.pipe(res);
    return true;
  } catch (err) {
    console.error('Error streaming from Object Storage:', err);
    return false;
  }
}

async function downloadAndStoreImage(imageUrl: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    
    const response = await fetch(imageUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'Accept': 'image/*',
      },
    });
    clearTimeout(timeout);
    
    if (!response.ok) return null;
    
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) return null;
    
    const contentLength = parseInt(response.headers.get('content-length') || '0');
    if (contentLength > 10 * 1024 * 1024) return null;
    
    const buffer = Buffer.from(await response.arrayBuffer());
    
    if (buffer.length < 1000 || buffer.length > 10 * 1024 * 1024) return null;
    
    const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
    const filename = `event-images/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    
    await uploadToObjectStorage(buffer, filename, contentType);
    
    return `/api/event-images/${filename.replace('event-images/', '')}`;
  } catch (err) {
    console.error('Failed to download and store image:', err);
    return null;
  }
}

// Zod schemas for validation
const userSettingsUpdateSchema = z.object({
  language: z.string().optional(),
  gender: z.string().optional(),
  bibleVersionId: z.string().optional(),
  notificationsEnabled: z.boolean().optional(),
  scriptureReminderEnabled: z.boolean().optional(),
  scriptureReminderTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  onboardingComplete: z.boolean().optional(),
  dailyGoalChapters: z.number().int().min(1).max(25).optional(),
  planType: z.enum(['community']).optional(),
  whatsappBannerDismissed: z.boolean().optional(),
  // IANA timezone strings: letters, digits, underscores, hyphens, slashes, plus signs only.
  // Length cap and character whitelist prevent injection into PostgreSQL AT TIME ZONE.
  timezone: z.string().regex(/^[A-Za-z][A-Za-z0-9_+\-\/]{0,63}$/).optional(),
});


const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Replit Auth FIRST
  await setupAuth(app);
  registerAuthRoutes(app);
  setOnUserRegistered(() => broadcastUpdatedStats());

  // Real-time WebSocket server (mounts on /ws path over the same HTTP server)
  setupWebSocketServer(httpServer);

  // Token endpoint: authenticated users fetch a short-lived token, then open /ws?token=...
  app.get('/api/ws/token', (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub as string;
    const token = createWsToken(userId);
    res.json({ token });
  });
  
  // Mark existing active users as onboarded (one-time migration for users who were active before path selection feature)
  storage.markActiveUsersOnboarded().then(count => {
    if (count > 0) console.log(`[startup] Marked ${count} existing users as onboarded`);
  }).catch(() => {});

  // Migrate any users still on personal plan to community
  db.execute(sql`UPDATE user_settings SET plan_type = 'community' WHERE plan_type = 'personal'`).then((result: any) => {
    const count = Number(result.rowCount ?? 0);
    if (count > 0) console.log(`[startup] Migrated ${count} user(s) from personal plan to community`);
  }).catch(err => console.error('[startup] Personal plan migration error:', err));

  // Migrate scripture_questions: add new columns if missing, backfill status values
  db.execute(sql`
    ALTER TABLE scripture_questions
      ADD COLUMN IF NOT EXISTS answer_verse_reference TEXT,
      ADD COLUMN IF NOT EXISTS answer_verse_text TEXT,
      ADD COLUMN IF NOT EXISTS received_at TIMESTAMP
  `).then(() => db.execute(sql`
    UPDATE scripture_questions SET status = 'seeking' WHERE status = 'waiting'
  `)).then(() => db.execute(sql`
    UPDATE scripture_questions SET status = 'received', received_at = COALESCE(answered_at, NOW()) WHERE status = 'answered'
  `)).then(() => db.execute(sql`
    ALTER TABLE saved_verses ADD COLUMN IF NOT EXISTS title TEXT
  `)).catch(err => console.error('[startup] Inner Room schema migration error:', err));

  // Add missing reaction column to verse_messages (production schema sync)
  db.execute(sql`
    ALTER TABLE verse_messages ADD COLUMN IF NOT EXISTS reaction TEXT
  `).then(() => {
    console.log('[startup] verse_messages: reaction column ensured');
  }).catch(err => console.error('[startup] verse_messages migration error:', err));

  // Add Gatherings columns to sunday_sessions (category, group_name, status, location, tags)
  db.execute(sql`
    ALTER TABLE sunday_sessions
      ADD COLUMN IF NOT EXISTS category TEXT,
      ADD COLUMN IF NOT EXISTS group_name TEXT,
      ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'saved',
      ADD COLUMN IF NOT EXISTS location TEXT,
      ADD COLUMN IF NOT EXISTS tags TEXT
  `).then(() => {
    console.log('[startup] sunday_sessions: gatherings columns ensured');
  }).catch(err => console.error('[startup] Gatherings schema migration error:', err));

  // Drop NOT NULL constraint on church_name to allow sessions without a church name
  db.execute(sql`
    ALTER TABLE sunday_sessions ALTER COLUMN church_name DROP NOT NULL
  `).then(() => {}).catch(() => {});

  // Add defaultCategory to sunday_user_preferences
  db.execute(sql`
    ALTER TABLE sunday_user_preferences
      ADD COLUMN IF NOT EXISTS default_category TEXT
  `).then(() => {
    console.log('[startup] sunday_user_preferences: default_category column ensured');
  }).catch(err => console.error('[startup] Preferences schema migration error:', err));

  // Rename all legacy verse collection names to the canonical "HIS MESSAGE TO ME" and merge duplicates
  storage.migrateVerseCollectionNames().then(({ renamed, merged }) => {
    if (renamed > 0 || merged > 0) console.log(`[startup] Verse collections: renamed ${renamed}, merged ${merged} legacy collections to "HIS MESSAGE TO ME"`);
  }).catch(err => console.error('[startup] Verse collection migration error:', err));

  // Backfill leaderboard settings for existing users
  storage.backfillLeaderboardSettings().then(async count => {
    if (count > 0) console.log(`[startup] Backfilled leaderboard settings for ${count} users`);
    try {
      const allUsers = await storage.getAllUsers();
      const leaderboard = await storage.getLeaderboard();
      const stats = await storage.getGlobalListenerStats();
      console.log(`[startup] Community stats: ${allUsers.length} registered users, ${leaderboard.length} on leaderboard, ${stats.totalListenersAllTime} total listeners (incl. anonymous), ${stats.countriesCount} countries`);
    } catch (e) { /* ignore */ }
  }).catch(err => console.error("[startup] Leaderboard backfill error:", err));

  // Purge any self-notifications (sender == receiver) that may have been created before the guard was in place
  db.delete(notificationsTable).where(
    sql`${notificationsTable.userId} = ${notificationsTable.fromUserId}`
  ).then(result => {
    const count = (result as any).rowCount ?? 0;
    if (count > 0) console.log(`[startup] Purged ${count} self-notification(s) from the database`);
  }).catch(err => console.error("[startup] Self-notification purge error:", err));

  // Deduplication runs FIRST, then the full backfill chain runs after it completes.
  // This guarantees achievements see the canonical (deduplicated) time totals.
  storage.deduplicateProgressAllUsers().then(result => {
    if (result.totalSecondsRemoved > 0) {
      console.log(`[startup] Progress dedup: ${result.usersProcessed} users scanned, removed ${Math.round(result.totalSecondsRemoved / 60)}min of duplicate time`);
    }
  }).then(() => {
    // Clean up stuck-chapter rows from iOS screen-lock bug (Mar 2026) before backfill
    return storage.cleanupStuckChapterRows();
  }).then(result => {
    if (result.deletedCount > 0) {
      console.log(`[startup] Stuck-chapter cleanup: removed ${result.deletedCount} rows from iOS screen-lock bug`);
    }
  }).then(() => {
    // Backfill chapter completions after deduplication so time totals are clean
    return storage.backfillChapterCompletionsFromProgress();
  }).then(result => {
    console.log(`[startup] Chapter completions backfill: ${result.usersProcessed} users scanned, ${result.completionsCreated} new completions created`);
    return storage.backfillAllUserJourneys();
  }).then(result => {
    console.log(`[startup] Journey backfill: ${result.usersProcessed} users scanned, ${result.usersUpdated} journeys updated`);
    return storage.backfillJourneyScores();
  }).then(result => {
    console.log(`[startup] Journey score backfill: ${result.usersUpdated} users scored`);
    return storage.getAllUserIds();
  }).then(async userIds => {
    let updated = 0;
    for (const uid of userIds) {
      try {
        await checkAndUpdateAchievements(uid);
        updated++;
      } catch {
        // skip individual failures
      }
    }
    console.log(`[startup] Achievements backfill: ${updated} users processed`);
  }).then(async () => {
    // TODO: Remove this call once production restoration is confirmed complete
    // (sentinel will make it a no-op, but removing the call saves the DB round-trip)
    await restoreListeningTime();
  }).catch(err => console.error("[startup] Backfill error:", err));

  // Register Integration Routes
  registerChatRoutes(app);
  
  // Register Bible API Routes
  registerBibleApiRoutes(app);

  // --- API Routes ---

  // Profiles
  app.get(api.profiles.me.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    
    let profile = await storage.getProfile(userId);
    if (!profile) {
      profile = await storage.createProfile(userId);
    }
    res.json(profile);
  });

  app.patch(api.profiles.update.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const { displayName, username, bio, profileImageUrl, phone } = req.body;

    let normalizedPhone: string | null | undefined = undefined;
    if (phone !== undefined) {
      if (phone === null || String(phone).trim() === '') {
        normalizedPhone = null;
      } else {
        const stripped = String(phone).replace(/[\s\-().]/g, '');
        const withPlus = stripped.startsWith('+') ? stripped : '+' + stripped;
        normalizedPhone = withPlus.length > 1 ? withPlus : null;
      }
    }

    const profile = await storage.updateProfile(userId, {
      ...(displayName !== undefined && displayName !== '' && { displayName }),
      ...(username !== undefined && { username }),
      ...(bio !== undefined && { bio }),
      ...(profileImageUrl !== undefined && { profileImageUrl }),
      ...(normalizedPhone !== undefined && { phone: normalizedPhone }),
    });
    res.json(profile);
  });

  const objectStorageService = new ObjectStorageService();

  app.get(/^\/objects\/(.+)$/, async (req, res) => {
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      await objectStorageService.downloadObject(objectFile, res);
    } catch (err: any) {
      if (err.name === 'ObjectNotFoundError') return res.status(404).json({ error: 'Not found' });
      res.status(500).json({ error: 'Could not serve file' });
    }
  });

  const photoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

  app.post('/api/profile/upload-photo', photoUpload.single('photo'), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    try {
      const objectService = new ObjectStorageService();
      const privateDir = objectService.getPrivateObjectDir();

      const ext = req.file.mimetype === 'image/png' ? 'png' : req.file.mimetype === 'image/webp' ? 'webp' : 'jpg';
      const fileId = `profile-photos/${randomUUID()}.${ext}`;

      const fullPath = `${privateDir}/${fileId}`;
      const pathParts = fullPath.startsWith('/') ? fullPath.slice(1).split('/') : fullPath.split('/');
      const bucketName = pathParts[0];
      const objectName = pathParts.slice(1).join('/');

      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);
      await file.save(req.file.buffer, { contentType: req.file.mimetype });

      const objectPath = `/objects/${fileId}`;
      res.json({ url: objectPath });
    } catch (err) {
      console.error('[profile] photo upload error:', err);
      res.status(500).json({ error: 'Upload failed' });
    }
  });

  // Readings
  app.get(api.readings.today.path, async (req, res) => {
    // Prefer the client-supplied local date; fall back to server UTC
    const localDate = req.query.localDate as string | undefined;
    const today = (localDate && /^\d{4}-\d{2}-\d{2}$/.test(localDate))
      ? localDate
      : format(new Date(), 'yyyy-MM-dd');
    let reading = await storage.getReadingByDate(today);
    
    if (!reading) {
        // Fallback: If no reading exists for today, return the most recent one or a default
        const all = await storage.getAllReadings();
        if (all.length > 0) {
            reading = all[0];
        } else {
             return res.status(404).json({ message: "No readings available" });
        }
    }
    res.json(reading);
  });

  app.get(api.readings.list.path, async (req, res) => {
    const readings = await storage.getAllReadings();
    res.json(readings);
  });

  // Messages
  app.get(api.messages.list.path, async (req, res) => {
    const messages = await storage.getMessages();
    res.json(messages);
  });

  app.post(api.messages.send.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const profileInfo = await storage.getBasicUserInfo(userId);
    const claimsName = user.claims.first_name || (user.claims.email ? user.claims.email.split('@')[0] : null);
    const username = profileInfo?.displayName || claimsName || "Member";

    const { content } = api.messages.send.input.parse(req.body);
    const message = await storage.createMessage(userId, username, content);
    res.status(201).json(message);
  });

  // Courses
  app.get(api.courses.list.path, async (req, res) => {
    const courses = await storage.getCourses();
    res.json(courses);
  });

  // IP geolocation cache to avoid excessive API calls
  const geoCache = new Map<string, { country: string; city: string; lat: string; lng: string; expiry: number }>();

  async function getGeoFromIp(ip: string): Promise<{ country: string; city: string; lat: string; lng: string } | null> {
    if (!ip || ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return null;
    
    const cached = geoCache.get(ip);
    if (cached && cached.expiry > Date.now()) {
      return { country: cached.country, city: cached.city, lat: cached.lat, lng: cached.lng };
    }

    try {
      const cleanIp = ip.replace('::ffff:', '');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`http://ip-api.com/json/${cleanIp}?fields=status,country,city,lat,lon`, { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();
      if (data.status === 'success' && data.country) {
        const result = {
          country: data.country,
          city: data.city || data.country,
          lat: String(data.lat || '0'),
          lng: String(data.lon || '0'),
        };
        geoCache.set(ip, { ...result, expiry: Date.now() + 3600000 });
        return result;
      }
    } catch {
      // Silent fail - don't block progress logging
    }
    return null;
  }

  // Progress Tracking (authenticated users get their real user ID)
  app.post(api.progress.log.path, async (req, res) => {
    try {
      const data = api.progress.log.input.parse(req.body);
      
      let userId: string;
      if (req.isAuthenticated()) {
        const user = req.user as any;
        userId = user.claims.sub;
      } else {
        userId = (req.body as any).anonymousId || `anon-${req.ip || 'unknown'}`;
      }

      const clientIp = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.ip || '';
      const geo = await getGeoFromIp(clientIp);
      
      if (data.type === 'scripture') {
        const logged = await storage.logScriptureProgress(userId, data.chapter || 'Unknown', data.durationSeconds, geo?.country, geo?.city, geo?.lat, geo?.lng);
        if (!logged) {
          // Skipped — below minimum threshold or per-chapter daily cap reached
          return res.status(200).json({ success: true, skipped: true });
        }
        broadcastUpdatedStats();
        if (req.isAuthenticated()) {
          const tz = typeof (req.body as any).tz === 'string' ? (req.body as any).tz : undefined;
          storage.getUserSettings(userId).then(userSettings => {
            const dailyGoal = userSettings?.dailyGoalChapters ?? 5;
            storage.autoIncrementJourneyIfReady(userId, dailyGoal, tz).catch(err => {
              console.error('Auto journey increment error:', err);
            });
          }).catch(err => console.error('Failed to get user settings:', err));
        }
      }
      
      res.status(201).json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.get(api.progress.get.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const timezone = typeof req.query.tz === 'string' ? req.query.tz : undefined;

    const progress = await storage.getUserProgress(userId, timezone);
    res.json(progress);
  });

  app.post(api.progress.chapterComplete.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const user = req.user as any;
      const userId = user.claims.sub;
      const data = api.progress.chapterComplete.input.parse(req.body);
      const tz = typeof (req.body as any).tz === 'string' ? (req.body as any).tz : undefined;
      await storage.markChapterComplete(userId, data.bookName, data.chapter);
      const bibleCheck = await storage.checkAndCompleteBibleRun(userId);
      storage.getUserSettings(userId).then(userSettings => {
        const dailyGoal = userSettings?.dailyGoalChapters ?? 5;
        storage.autoIncrementJourneyIfReady(userId, dailyGoal, tz).catch(err => {
          console.error('Auto journey increment error:', err);
        });
      }).catch(err => console.error('Failed to get user settings:', err));
      checkAndUpdateAchievements(userId).catch(() => {});
      res.status(201).json({ success: true, bibleCompleted: bibleCheck.completed, bibleCompletions: bibleCheck.bibleCompletions });
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.get(api.progress.getChapters.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const chapters = await storage.getChapterCompletions(userId);
    res.json(chapters);
  });

  app.get(api.progress.getBooks.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const books = await storage.getBookProgress(userId);
    res.json(books);
  });

  app.post(api.progress.savePlaybackState.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const user = req.user as any;
      const userId = user.claims.sub;
      const data = api.progress.savePlaybackState.input.parse(req.body);
      await storage.savePlaybackState(userId, data.bookName, data.chapter, data.timeSeconds);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.get(api.progress.getPlaybackState.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const state = await storage.getPlaybackState(userId);
    res.json(state);
  });

  app.get('/api/progress/journey', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const [journey, booksCompletedCurrentCycle, actionCounts, totalScriptureTime] = await Promise.all([
      storage.getOrCreateJourney(userId),
      storage.getBooksCompletedCurrentCycle(userId),
      storage.getActionCounts(userId),
      storage.getTotalScriptureTime(userId),
    ]);
    res.json({ ...journey, booksCompletedCurrentCycle, ...actionCounts, totalScriptureTime });
  });

  app.post('/api/progress/journey/complete-day', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const user = req.user as any;
      const userId = user.claims.sub;
      const tz = typeof (req.body as any).tz === 'string' ? (req.body as any).tz : undefined;
      const journey = await storage.incrementJourneyDay(userId, tz);
      const bibleCheck = await storage.checkAndCompleteBibleRun(userId);
      res.json({ journey, bibleCompleted: bibleCheck.completed, bibleCompletions: bibleCheck.bibleCompletions });
    } catch (err) {
      console.error('Journey complete-day error:', err);
      res.status(500).json({ message: "Failed to update journey" });
    }
  });

  // Manually start a new Bible-run cycle (resets current-cycle chapter check marks).
  // Called when a user intentionally restarts their personal plan.
  app.post('/api/progress/new-cycle', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const userId = (req.user as any).claims.sub;
    try {
      const { expectedRunNumber } = req.body ?? {};
      if (typeof expectedRunNumber === 'number') {
        const journey = await storage.getOrCreateJourney(userId);
        if (journey.currentRunNumber !== expectedRunNumber) {
          return res.json({ ok: true, skipped: true });
        }
      }
      await storage.startNewCycle(userId);
      res.json({ ok: true });
    } catch (err) {
      console.error('New-cycle error:', err);
      res.status(500).json({ message: "Failed to start new cycle" });
    }
  });

  // ── ACHIEVEMENTS ────────────────────────────────────────────────────────────
  app.get('/api/achievements', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      // Always recompute so title stays fresh even without a chapter-completion trigger
      await checkAndUpdateAchievements(userId);
      const journey = await storage.getOrCreateJourney(userId);
      const { db } = await import('./db');
      const { chapterCompletions } = await import('../shared/schema');
      const { and, eq, count } = await import('drizzle-orm');
      const [row] = await db.select({ c: count() })
        .from(chapterCompletions)
        .where(and(eq(chapterCompletions.userId, userId), eq(chapterCompletions.runNumber, journey.currentRunNumber)));
      const chaptersInCycle = Number(row?.c ?? 0);
      const titlePct = Math.min(100, Math.round((chaptersInCycle / TOTAL_BIBLE_CHAPTERS) * 100));
      const currentTitle = journey.currentTitle ?? 'Seeker';
      const currentStage = journey.currentStage ?? 1;
      console.log(`[achievements] userId=${userId} currentTitle=${currentTitle} stage=${currentStage} titlePct=${titlePct}`);
      res.json({
        currentTitle,
        currentStage,
        titlePct,
        chaptersInCycle,
        badges: journey.badges ?? [],
      });
    } catch (err) {
      console.error('[achievements] GET error', err);
      res.status(500).json({ message: 'Error fetching achievements' });
    }
  });

  app.post('/api/progress/journey/modal-shown', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const user = req.user as any;
      const userId = user.claims.sub;
      await storage.updateModalShownAt(userId);
      res.json({ ok: true });
    } catch (err) {
      console.error('Modal shown update error:', err);
      res.status(500).json({ message: "Failed to update" });
    }
  });

  app.post('/api/progress/backfill-journey', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const user = req.user as any;
      const userId = user.claims.sub;
      const journey = await storage.backfillUserJourney(userId);
      res.json(journey);
    } catch (err) {
      console.error('Backfill journey error:', err);
      res.status(500).json({ message: "Failed to backfill journey" });
    }
  });

  app.post('/api/progress/recalculate', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    try {
      const user = req.user as any;
      const userId = user.claims.sub;
      const result = await storage.recalculateUserProgress(userId);
      res.json(result);
    } catch (err) {
      console.error('Recalculate progress error:', err);
      res.status(500).json({ message: "Failed to recalculate progress" });
    }
  });

  // User Routes
  app.get(api.users.me.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    const userData = await storage.getUser(userId);
    if (!userData) return res.status(404).json({ message: "User not found" });
    res.json(userData);
  });

  app.patch(api.users.update.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      const data = api.users.update.input.parse(req.body);
      const updated = await storage.updateUser(userId, data);
      res.json(updated);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  // Admin middleware helper
  const requireAdmin = async (req: any, res: any, next: any) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    
    const userData = await storage.getUser(userId);
    if (!userData?.isAdmin) return res.status(403).json({ message: "Forbidden - Admin access required" });
    
    next();
  };

  // Admin User Routes
  app.post('/api/admin/users/:id/deduplicate-progress', requireAdmin, async (req, res) => {
    try {
      const result = await storage.deduplicateProgressForUser(req.params.id);
      console.log(`[admin] Deduplicated progress for user ${req.params.id}: removed ${result.deletedCount}s (${(result.secondsBefore/3600).toFixed(2)}h -> ${(result.secondsAfter/3600).toFixed(2)}h)`);
      res.json(result);
    } catch (err) {
      console.error('Deduplicate progress error:', err);
      res.status(500).json({ message: "Failed to deduplicate progress" });
    }
  });

  app.get(api.admin.users.list.path, requireAdmin, async (req, res) => {
    const users = await storage.getAllUsers();
    res.json(users);
  });

  app.get('/api/admin/users/:id', requireAdmin, async (req, res) => {
    const user = await storage.getUser(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (req, res) => {
    try {
      const data = api.admin.users.update.input.parse(req.body);
      const updated = await storage.updateUser(req.params.id, data);
      res.json(updated);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });


  app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
    try {
      await storage.deleteUserAccount(req.params.id);
      res.json({ message: "User deleted" });
    } catch (err) {
      console.error("Failed to delete user:", err);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  app.post('/api/admin/users/:id/set-password', requireAdmin, async (req, res) => {
    try {
      const { password } = req.body;
      if (!password || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      const hash = await bcrypt.hash(password, 12);
      await db.update(users).set({ passwordHash: hash, updatedAt: new Date() }).where(eq(users.id, req.params.id));
      res.json({ message: "Password updated" });
    } catch (err) {
      console.error("Failed to set user password:", err);
      res.status(500).json({ message: "Failed to set password" });
    }
  });

  // Admin Videos Routes
  app.get(api.admin.videos.list.path, requireAdmin, async (req, res) => {
    const videos = await storage.getVideos();
    res.json(videos);
  });

  app.post(api.admin.videos.create.path, requireAdmin, async (req, res) => {
    try {
      const data = api.admin.videos.create.input.parse(req.body);
      const video = await storage.createVideo(data);
      res.status(201).json(video);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.patch('/api/admin/videos/:id', requireAdmin, async (req, res) => {
    try {
      const data = api.admin.videos.update.input.parse(req.body);
      const video = await storage.updateVideo(Number(req.params.id), data);
      res.json(video);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.delete('/api/admin/videos/:id', requireAdmin, async (req, res) => {
    await storage.deleteVideo(Number(req.params.id));
    res.json({ success: true });
  });

  const eventTranslationCache = new Map<string, { title: string; description: string }>();

  async function translateEventFields(event: { id: number; title: string; description: string | null }, lang: string): Promise<{ title: string; description: string | null }> {
    if (lang === 'en') return { title: event.title, description: event.description };
    if (!event.title && !event.description) return { title: event.title, description: event.description };

    const cacheKey = `${event.id}-${lang}`;
    const cached = eventTranslationCache.get(cacheKey);
    if (cached) return { title: cached.title, description: cached.description || event.description };

    try {
      const langName = lang === 'es' ? 'Spanish' : lang === 'it' ? 'Italian' : 'English';
      const textToTranslate = [
        event.title ? `TITLE: ${event.title}` : '',
        event.description ? `DESCRIPTION: ${event.description}` : ''
      ].filter(Boolean).join('\n');

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are a translator. Translate the following text to ${langName}. Keep the TITLE: and DESCRIPTION: labels exactly as they are. Only translate the text after each label. Keep proper nouns, place names, and "FATHER" (referring to God) as-is. Return only the translated text with labels.`
          },
          { role: "user", content: textToTranslate }
        ],
        temperature: 0.3,
        max_tokens: 500,
      });

      const result = completion.choices[0]?.message?.content || '';
      const titleMatch = result.match(/TITLE:\s*(.*?)(?:\n|$)/);
      const descMatch = result.match(/DESCRIPTION:\s*([\s\S]*?)$/);

      const translatedTitle = titleMatch?.[1]?.trim() || event.title;
      const translatedDesc = descMatch?.[1]?.trim() || event.description;

      eventTranslationCache.set(cacheKey, { title: translatedTitle, description: translatedDesc || '' });
      return { title: translatedTitle, description: translatedDesc };
    } catch (err) {
      console.error('[Translation] Error translating event:', err);
      return { title: event.title, description: event.description };
    }
  }

  app.get(api.publicEvents.list.path, async (req, res) => {
    const lang = (req.query.lang as string) || 'en';
    const events = await storage.getActiveWalkEvents();

    if (lang === 'en') {
      return res.json(events);
    }

    const translatedEvents = await Promise.all(
      events.map(async (event) => {
        const translated = await translateEventFields(event, lang);
        return { ...event, title: translated.title, description: translated.description };
      })
    );

    res.json(translatedEvents);
  });

  async function geocodeCityLookup(city: string, country: string): Promise<{ lat: string; lon: string } | null> {
    try {
      const query = encodeURIComponent(`${city}, ${country}`);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`,
        {
          signal: controller.signal,
          headers: { 'User-Agent': 'TheUpperRoom/1.0' },
        }
      );
      clearTimeout(timeout);
      if (!res.ok) return null;
      const results = await res.json() as any[];
      if (results.length > 0) {
        return { lat: results[0].lat, lon: results[0].lon };
      }
      return null;
    } catch (err) {
      console.error('[Geocode] Error:', err);
      return null;
    }
  }

  // Scrape Open Graph data from a URL (for Facebook events)
  app.post('/api/admin/scrape-og', requireAdmin, async (req, res) => {
    try {
      const { url } = req.body;
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ message: "URL is required" });
      }

      try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          return res.status(400).json({ message: "Invalid URL protocol" });
        }
      } catch {
        return res.status(400).json({ message: "Invalid URL format" });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      
      clearTimeout(timeout);

      if (!response.ok) {
        return res.status(400).json({ message: "Could not fetch URL" });
      }

      const html = await response.text();
      
      const getMetaContent = (property: string): string | null => {
        const patterns = [
          new RegExp(`<meta[^>]*property=["']${property}["'][^>]*content=["']([^"']*)["']`, 'i'),
          new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*property=["']${property}["']`, 'i'),
          new RegExp(`<meta[^>]*name=["']${property}["'][^>]*content=["']([^"']*)["']`, 'i'),
          new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*name=["']${property}["']`, 'i'),
        ];
        for (const pattern of patterns) {
          const match = html.match(pattern);
          if (match) return match[1];
        }
        return null;
      };

      let jsonLdData: any = null;
      try {
        const jsonLdMatches = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
        if (jsonLdMatches) {
          for (const match of jsonLdMatches) {
            const jsonContent = match.replace(/<script[^>]*>/i, '').replace(/<\/script>/i, '').trim();
            try {
              const parsed = JSON.parse(jsonContent);
              if (parsed['@type'] === 'Event' || parsed['@type']?.includes?.('Event')) {
                jsonLdData = parsed;
                break;
              }
              if (Array.isArray(parsed['@graph'])) {
                const eventItem = parsed['@graph'].find((item: any) => item['@type'] === 'Event');
                if (eventItem) {
                  jsonLdData = eventItem;
                  break;
                }
              }
            } catch {}
          }
        }
      } catch {}

      const jlLocation = jsonLdData?.location || {};
      const jlAddress = jlLocation?.address || {};

      let extractedCity = '';
      let extractedCountry = '';
      let extractedAddress = '';
      
      const descText = getMetaContent('og:description') || jsonLdData?.description || '';
      const titleText = getMetaContent('og:title') || jsonLdData?.name || '';
      
      const locationPatterns = [
        /(?:Location|Ubicación|Luogo):\s*([^\n.]+)/i,
        /(?:at|en|a)\s+([^,]+),\s*([^,\n]+)/i,
      ];
      for (const pat of locationPatterns) {
        const m = descText.match(pat) || titleText.match(pat);
        if (m) {
          if (!extractedAddress) extractedAddress = m[1]?.trim() || '';
          break;
        }
      }

      const ogData: Record<string, string> = {
        title: titleText,
        description: descText,
        image: getMetaContent('og:image') || jsonLdData?.image || '',
        siteName: getMetaContent('og:site_name') || '',
        location: getMetaContent('og:location') || getMetaContent('event:location:locality') || jlLocation?.name || '',
        streetAddress: getMetaContent('og:street-address') || getMetaContent('event:location:street_address') || jlAddress?.streetAddress || extractedAddress || '',
        locality: getMetaContent('og:locality') || getMetaContent('event:location:locality') || jlAddress?.addressLocality || extractedCity || '',
        region: getMetaContent('og:region') || getMetaContent('event:location:region') || jlAddress?.addressRegion || '',
        country: getMetaContent('og:country-name') || getMetaContent('event:location:country_name') || jlAddress?.addressCountry || extractedCountry || '',
        latitude: getMetaContent('og:latitude') || getMetaContent('place:location:latitude') || (jlLocation?.geo?.latitude?.toString()) || '',
        longitude: getMetaContent('og:longitude') || getMetaContent('place:location:longitude') || (jlLocation?.geo?.longitude?.toString()) || '',
        startDate: jsonLdData?.startDate || '',
        locationName: jlLocation?.name || getMetaContent('og:location') || '',
      };

      if (!ogData.latitude && !ogData.longitude && (ogData.locality || ogData.country)) {
        const searchCity = ogData.locality || ogData.location;
        const searchCountry = ogData.country;
        if (searchCity && searchCountry) {
          const coords = await geocodeCityLookup(searchCity, searchCountry);
          if (coords) {
            ogData.latitude = coords.lat;
            ogData.longitude = coords.lon;
          }
        }
      }

      if (ogData.image) {
        const storedImageUrl = await downloadAndStoreImage(ogData.image);
        if (storedImageUrl) {
          ogData.image = storedImageUrl;
        }
      }

      res.json(ogData);
    } catch (err) {
      console.error('OG scrape error:', err);
      res.status(500).json({ message: "Failed to scrape URL" });
    }
  });

  // Admin Events Routes
  app.get(api.admin.events.list.path, requireAdmin, async (req, res) => {
    const events = await storage.getAllWalkEvents();
    res.json(events);
  });

  app.post(api.admin.events.create.path, requireAdmin, async (req, res) => {
    try {
      const data = api.admin.events.create.input.parse(req.body);
      if ((!data.latitude || !data.longitude) && data.city && data.country) {
        const coords = await geocodeCityLookup(data.city, data.country);
        if (coords) {
          data.latitude = coords.lat;
          data.longitude = coords.lon;
        }
      }
      const event = await storage.createWalkEvent(data);
      res.status(201).json(event);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.patch('/api/admin/events/:id', requireAdmin, async (req, res) => {
    try {
      const data = api.admin.events.update.input.parse(req.body);
      if ((!data.latitude || !data.longitude) && data.city && data.country) {
        const coords = await geocodeCityLookup(data.city, data.country);
        if (coords) {
          data.latitude = coords.lat;
          data.longitude = coords.lon;
        }
      }
      const event = await storage.updateWalkEvent(Number(req.params.id), data);
      res.json(event);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.delete('/api/admin/events/:id', requireAdmin, async (req, res) => {
    await storage.deleteWalkEvent(Number(req.params.id));
    res.json({ success: true });
  });

  app.get('/api/event-images/:filename', async (req, res) => {
    try {
      const filename = req.params.filename;
      if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(filename)) {
        return res.status(400).json({ message: "Invalid filename" });
      }
      const objectPath = `event-images/${filename}`;
      const streamed = await streamFromObjectStorage(objectPath, res);
      if (!streamed) {
        res.status(404).json({ message: "Image not found" });
      }
    } catch {
      res.status(500).json({ message: "Failed to serve image" });
    }
  });

  // Email Subscription (public)
  app.post('/api/subscribe', async (req, res) => {
    try {
      const { email, name, phone, wantsEmail, wantsWhatsApp } = req.body;
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        return res.status(400).json({ message: "Valid email is required" });
      }
      if (!wantsEmail && !wantsWhatsApp) {
        return res.status(400).json({ message: "Please select at least one contact preference" });
      }
      const subscriber = await storage.createSubscriber(
        email.trim().toLowerCase(),
        name?.trim(),
        phone?.trim(),
        wantsEmail ?? true,
        wantsWhatsApp ?? false,
        "landing_page"
      );
      res.status(201).json({ success: true, subscriber });
    } catch (err: any) {
      if (err?.code === '23505') {
        return res.status(409).json({ message: "This email is already subscribed" });
      }
      console.error('Subscribe error:', err);
      res.status(500).json({ message: "Failed to subscribe" });
    }
  });

  // Admin: Audio API health check
  app.get('/api/admin/health/audio', requireAdmin, async (req, res) => {
    const result = await iqBible.checkIQBibleHealth();
    res.json(result);
  });

  // Admin Subscribers
  app.get('/api/admin/subscribers', requireAdmin, async (req, res) => {
    const subscribers = await storage.getAllSubscribers();
    res.json(subscribers);
  });

  app.delete('/api/admin/subscribers/:id', requireAdmin, async (req, res) => {
    await storage.deleteSubscriber(Number(req.params.id));
    res.json({ success: true });
  });

  app.get('/api/stats/stream', async (req, res) => {
    const tz = (req.query.tz as string) || undefined;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(':\n\n');
    (res as any).__tz = tz;
    statsClients.add(res);
    try {
      const stats = await storage.getGlobalListenerStats(tz);
      res.write(`data: ${JSON.stringify(stats)}\n\n`);
    } catch {}
    req.on('close', () => {
      statsClients.delete(res);
    });
  });

  // Global listener stats (public)
  app.get('/api/stats/global', async (req, res) => {
    try {
      const tz = (req.query.tz as string) || undefined;
      const stats = await storage.getGlobalListenerStats(tz);
      res.json(stats);
    } catch (err) {
      console.error('Global stats error:', err);
      res.status(500).json({ message: "Failed to fetch global stats" });
    }
  });

  // Leaderboard (public) - time-based, top 25, with user rank if authenticated
  app.get('/api/leaderboard', async (req, res) => {
    try {
      const range = typeof req.query.range === 'string' ? req.query.range : 'today';

      // All range boundaries are computed server-side using the user's timezone
      // so Profile and Leaderboard always agree on day boundaries.
      const tz = typeof req.query.tz === 'string' ? req.query.tz : undefined;
      const now = new Date();
      const startOfToday = localMidnightFromTz(tz);
      const { dayOfWeek, dayOfMonth, dayOfYear } = getLocalDateParts(tz, now);
      let cutoff: Date;
      switch (range) {
        case 'week':
          // Subtract local day-of-week (0=Sun) days from local midnight to reach Sunday midnight
          cutoff = new Date(startOfToday.getTime() - dayOfWeek * 86400000);
          break;
        case 'month':
          // Subtract (dayOfMonth - 1) days from local midnight to reach the 1st of the local month
          cutoff = new Date(startOfToday.getTime() - (dayOfMonth - 1) * 86400000);
          break;
        case 'year':
          // Subtract (dayOfYear - 1) days from local midnight to reach Jan 1 local midnight
          cutoff = new Date(startOfToday.getTime() - (dayOfYear - 1) * 86400000);
          break;
        default:
          cutoff = startOfToday;
      }

      const allEntries = await storage.getLeaderboardSince(cutoff);
      const entries = allEntries.slice(0, 10);

      let myRank: { rank: number; entry: LeaderboardEntry; above: LeaderboardEntry | null; below: LeaderboardEntry | null } | null = null;
      const authUser = req.user as any;
      if (authUser?.claims?.sub) {
        const userId = authUser.claims.sub;
        const myIndex = allEntries.findIndex(e => e.userId === userId);
        if (myIndex !== -1) {
          myRank = {
            rank: myIndex + 1,
            entry: allEntries[myIndex],
            above: myIndex > 0 ? allEntries[myIndex - 1] : null,
            below: myIndex < allEntries.length - 1 ? allEntries[myIndex + 1] : null,
          };
        }
      }

      res.json({ entries, period: range, myRank });
    } catch (err) {
      console.error('Leaderboard error:', err);
      res.status(500).json({ message: "Failed to fetch leaderboard" });
    }
  });

  // Leaderboard settings (authenticated)
  app.get('/api/leaderboard/settings', async (req, res) => {
    const user = req.user as any;
    if (!user?.claims?.sub) return res.status(401).json({ message: "Unauthorized" });
    const settings = await storage.getLeaderboardSettings(user.claims.sub);
    res.json(settings || { showOnLeaderboard: true, isAnonymous: false, displayName: null });
  });

  app.post('/api/leaderboard/settings', async (req, res) => {
    const user = req.user as any;
    if (!user?.claims?.sub) return res.status(401).json({ message: "Unauthorized" });
    try {
      const { displayName, showOnLeaderboard, isAnonymous } = req.body;
      const settings = await storage.upsertLeaderboardSettings(user.claims.sub, {
        displayName: displayName || null,
        showOnLeaderboard: showOnLeaderboard ?? true,
        isAnonymous: isAnonymous ?? false,
      });
      res.json(settings);
    } catch (err) {
      console.error('Leaderboard settings error:', err);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // Admin Messages Routes
  app.post(api.admin.messages.send.path, requireAdmin, async (req, res) => {
    const user = req.user as any;
    const adminId = user.claims.sub;

    try {
      const data = api.admin.messages.send.input.parse(req.body);
      const message = await storage.sendAdminMessage(adminId, data.toUserId, data.subject, data.content);
      res.status(201).json(message);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  // AI Agent: Compose message
  app.post('/api/admin/ai-compose', requireAdmin, async (req, res) => {
    try {
      const { prompt, recipientName } = req.body;
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ message: "Prompt is required" });
      }

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const systemPrompt = `You are a message composer for "The Upper Room" — a spiritual community website centered on daily scripture walks at 5:33 PM. 

Write warm, encouraging messages in the voice of this community. Follow these rules:
- Always capitalize "FATHER" when referring to God
- Never use emojis
- Reference scripture when appropriate
- Include relevant hashtags at the end: #FatherFirst #TheUpperRoom #UpperRoomCommunity
- Keep the tone spiritual, warm, and inviting
- Messages should encourage walking with FATHER, listening to scripture, and being part of the community
- Never use the word "drive" — use "walk", "rest", or "go about your day" instead
- This is a website, never call it an app

Return your response as JSON with exactly two fields: "subject" (a short subject line) and "content" (the full message body). Return only the JSON, no markdown formatting.`;

      const userPrompt = recipientName 
        ? `Write a message to ${recipientName}. Instructions: ${prompt}`
        : `Write a message. Instructions: ${prompt}`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 1024,
      });

      const responseText = completion.choices[0]?.message?.content || '';
      try {
        const cleaned = responseText.replace(/```json\n?|\n?```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        res.json({ 
          subject: parsed.subject || "A Word from The Upper Room", 
          content: parsed.content || responseText 
        });
      } catch {
        const lines = responseText.split('\n').filter(l => l.trim());
        const subject = lines[0]?.substring(0, 100) || "A Word from The Upper Room";
        res.json({ subject, content: responseText });
      }
    } catch (err) {
      console.error('AI compose error:', err);
      res.status(500).json({ message: "Failed to generate message" });
    }
  });

  // Admin: Broadcast message to all users
  app.post('/api/admin/messages/broadcast', requireAdmin, async (req, res) => {
    try {
      const { subject, content } = req.body;
      if (!subject || !content) {
        return res.status(400).json({ message: "Subject and content are required" });
      }

      const user = req.user as any;
      const adminId = user.claims.sub;
      const allUsers = await storage.getAllUsers();
      
      let sent = 0;
      for (const u of allUsers) {
        if (u.id !== adminId) {
          try {
            await storage.sendAdminMessage(adminId, u.id, subject, content);
            sent++;
          } catch (e) {
            console.error(`Failed to send broadcast to ${u.id}:`, e);
          }
        }
      }

      res.json({ sent, total: allUsers.length - 1 });
    } catch (err) {
      console.error('Broadcast error:', err);
      res.status(500).json({ message: "Failed to broadcast message" });
    }
  });

  // YouTube oEmbed endpoint to fetch video info
  app.get('/api/youtube-info', requireAdmin, async (req, res) => {
    const { url } = req.query;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ message: "URL required" });
    }

    // Strict URL validation to prevent SSRF - only allow actual YouTube video URLs
    try {
      const parsedUrl = new URL(url);
      const validHosts = ['youtube.com', 'www.youtube.com', 'youtu.be', 'm.youtube.com'];
      if (!validHosts.includes(parsedUrl.hostname) || !['http:', 'https:'].includes(parsedUrl.protocol)) {
        return res.status(400).json({ message: "Only YouTube URLs are supported" });
      }
      
      // Only allow actual video URLs (watch or youtu.be short links)
      const isWatchUrl = parsedUrl.pathname === '/watch' && parsedUrl.searchParams.has('v');
      const isShortUrl = parsedUrl.hostname === 'youtu.be' && parsedUrl.pathname.length > 1;
      const isEmbedUrl = parsedUrl.pathname.startsWith('/embed/');
      
      if (!isWatchUrl && !isShortUrl && !isEmbedUrl) {
        return res.status(400).json({ message: "Invalid YouTube video URL. Please use a video link." });
      }
    } catch {
      return res.status(400).json({ message: "Invalid URL" });
    }

    try {
      // Use YouTube oEmbed API (no API key required) with timeout
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
      const response = await fetch(oembedUrl, { signal: controller.signal });
      clearTimeout(timeout);
      
      if (!response.ok) {
        return res.status(400).json({ message: "Could not fetch video info" });
      }

      const data = await response.json();
      res.json({
        title: data.title,
        thumbnailUrl: data.thumbnail_url,
        author: data.author_name
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to fetch YouTube info" });
    }
  });

  // User Settings Routes (both /api/settings and /api/user/settings for compatibility)
  const getSettings = async (req: any, res: any) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    let settings = await storage.getUserSettings(userId);
    if (!settings) {
      // Detect the user's preferred language from the browser's Accept-Language header
      // so new accounts are created in the right language instead of defaulting to English.
      const acceptLang = req.headers['accept-language'] || '';
      const primaryTag = acceptLang.split(',')[0]?.split(';')[0]?.split('-')[0]?.toLowerCase().trim();
      const supported = ['en', 'es', 'it'];
      const detectedLang = supported.includes(primaryTag) ? primaryTag : 'en';
      settings = await storage.createUserSettings(userId, detectedLang);
    }
    res.json(settings);
  };
  
  app.get('/api/settings', getSettings);
  app.get('/api/user/settings', getSettings);

  const patchSettings = async (req: any, res: any) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      // Validate request body
      const validatedData = userSettingsUpdateSchema.parse(req.body);

      // Auto-assign the correct Bible version whenever the language is set
      if (validatedData.language) {
        validatedData.bibleVersionId = getDefaultBibleIdForLanguage(validatedData.language);
      }
      
      let settings = await storage.getUserSettings(userId);
      if (!settings) {
        const acceptLang = req.headers['accept-language'] || '';
        const primaryTag = acceptLang.split(',')[0]?.split(';')[0]?.split('-')[0]?.toLowerCase().trim();
        const supported = ['en', 'es', 'it'];
        const detectedLang = supported.includes(primaryTag) ? primaryTag : 'en';
        settings = await storage.createUserSettings(userId, detectedLang);
      }
      const updated = await storage.updateUserSettings(userId, validatedData);

      res.json(updated);
    } catch (err) {
      console.error(err);
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid request", errors: err.errors });
      }
      res.status(400).json({ message: "Invalid request" });
    }
  };
  
  app.patch('/api/settings', patchSettings);
  app.patch('/api/user/settings', patchSettings);

  // Delete Account - completely removes user and all their data
  app.delete('/api/account', async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      console.log(`[DeleteAccount] Deleting account for user: ${userId}`);
      // Delete all user data from database
      await storage.deleteUserAccount(userId);
      
      // Log the user out
      req.logout((err) => {
        if (err) {
          console.error('[DeleteAccount] Logout error:', err);
        }
      });
      
      console.log(`[DeleteAccount] Successfully deleted account for user: ${userId}`);
      res.json({ success: true, message: "Account deleted successfully" });
    } catch (error: any) {
      console.error('[DeleteAccount] Error:', error);
      res.status(500).json({ message: "Failed to delete account", error: error.message });
    }
  });

  // === Reading Plan Routes ===
  // READING_PLAN and READING_PLAN_START_DATE are imported from client/src/lib/readingPlan
  // to ensure the server always uses the same 234-day plan as the client.

  function formatServerReadingReference(reading: { readings: { book: string; startChapter: number; endChapter: number }[] }): string {
    return reading.readings.map(r => {
      if (r.startChapter === r.endChapter) {
        return `${r.book} ${r.startChapter}`;
      }
      return `${r.book} ${r.startChapter}-${r.endChapter}`;
    }).join(' + ');
  }
  
  // Get today's reading from static plan
  app.get('/api/reading-plan/today', async (req, res) => {
    try {
      // Use the client-supplied local date when present; otherwise fall back to server UTC.
      // This ensures a user in UTC-8 at 11 PM sees their local day, not tomorrow's reading.
      const localDateParam = req.query.localDate as string | undefined;
      let today: Date;
      if (localDateParam && /^\d{4}-\d{2}-\d{2}$/.test(localDateParam)) {
        const [y, m, d] = localDateParam.split('-').map(Number);
        today = new Date(y, m - 1, d);
      } else {
        today = new Date();
      }
      const startDate = new Date(READING_PLAN_START_DATE);
      today.setHours(0, 0, 0, 0);
      startDate.setHours(0, 0, 0, 0);
      
      const diffTime = today.getTime() - startDate.getTime();
      const dayNumber = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
      
      if (dayNumber < 1) {
        return res.json({ plan: null, dayNumber: 0, chapters: [], message: "Plan hasn't started yet" });
      }
      
      const todaysReading = READING_PLAN.find(r => r.day === dayNumber);
      if (!todaysReading) {
        return res.json({ plan: null, dayNumber, chapters: [], message: "Day not found in reading plan" });
      }
      
      const chapters = todaysReading.readings.flatMap(r => {
        const result = [];
        for (let ch = r.startChapter; ch <= r.endChapter; ch++) {
          result.push(`${r.book} ${ch}`);
        }
        return result;
      });
      
      res.json({ 
        plan: { 
          title: "The Upper Room Reading Plan",
          startDate: READING_PLAN_START_DATE.toISOString(),
        }, 
        dayNumber, 
        chapters,
        reference: formatServerReadingReference(todaysReading)
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to get reading plan" });
    }
  });

  // Get all reading plans (Admin)
  app.get('/api/reading-plan', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    if (!user.isAdmin) return res.status(403).json({ message: "Forbidden" });
    
    const plans = await storage.getAllReadingPlans();
    res.json(plans);
  });

  // Create reading plan (Admin)
  app.post('/api/reading-plan', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    if (!user.isAdmin) return res.status(403).json({ message: "Forbidden" });
    
    try {
      const { title, startDate, isActive } = req.body;
      
      // If this is active, deactivate other plans
      if (isActive) {
        const existingPlans = await storage.getAllReadingPlans();
        for (const p of existingPlans) {
          if (p.isActive) {
            await storage.updateReadingPlan(p.id, { isActive: false });
          }
        }
      }
      
      const plan = await storage.createReadingPlan({ title, startDate, isActive: isActive ?? true });
      res.json(plan);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to create reading plan" });
    }
  });

  // Update reading plan (Admin)
  app.patch('/api/reading-plan/:id', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    if (!user.isAdmin) return res.status(403).json({ message: "Forbidden" });
    
    try {
      const planId = parseInt(req.params.id);
      const { title, startDate, isActive } = req.body;
      
      // If activating this plan, deactivate others
      if (isActive) {
        const existingPlans = await storage.getAllReadingPlans();
        for (const p of existingPlans) {
          if (p.isActive && p.id !== planId) {
            await storage.updateReadingPlan(p.id, { isActive: false });
          }
        }
      }
      
      const plan = await storage.updateReadingPlan(planId, { title, startDate, isActive });
      res.json(plan);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to update reading plan" });
    }
  });

  // === Chapter Videos Routes ===

  // Get chapters for a specific day
  app.get('/api/reading-plan/:planId/day/:dayNumber', async (req, res) => {
    try {
      const planId = parseInt(req.params.planId);
      const dayNumber = parseInt(req.params.dayNumber);
      const chapters = await storage.getChaptersForDay(planId, dayNumber);
      res.json(chapters);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to get chapters" });
    }
  });

  // Get all chapters for a plan (Admin)
  app.get('/api/reading-plan/:planId/chapters', async (req, res) => {
    try {
      const planId = parseInt(req.params.planId);
      const allChapters = await storage.getAllChapterVideos();
      const chapters = allChapters.filter(ch => ch.planId === planId);
      res.json(chapters);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to get chapters" });
    }
  });

  // Get all chapter videos (Admin)
  app.get('/api/chapter-videos', requireAdmin, async (req, res) => {
    try {
      const videos = await storage.getAllChapterVideos();
      res.json(videos);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to get chapter videos" });
    }
  });

  // Create chapter video (Admin)
  app.post('/api/chapter-videos', requireAdmin, async (req, res) => {
    try {
      const { planId, dayNumber, chapterOrder, bookName, chapterNumber, title, videoUrl, thumbnailUrl, durationSeconds, language, textContent } = req.body;
      
      // Validate required fields
      if (!bookName || !chapterNumber || !title) {
        return res.status(400).json({ 
          message: "Missing required fields: bookName, chapterNumber, and title are required" 
        });
      }
      
      const chapter = await storage.createChapterVideo({
        planId: planId || null,
        dayNumber: dayNumber || null,
        chapterOrder: chapterOrder || null,
        bookName,
        chapterNumber,
        title,
        videoUrl: videoUrl || null,
        thumbnailUrl: thumbnailUrl || null,
        durationSeconds: durationSeconds || null,
        language: language || 'en',
        textContent: textContent || null
      });
      res.json(chapter);
    } catch (err: any) {
      console.error('Error creating chapter video:', err);
      res.status(500).json({ 
        message: "Failed to create chapter video",
        error: err?.message || 'Unknown error'
      });
    }
  });

  // Update chapter video (Admin)
  app.patch('/api/chapter-videos/:id', requireAdmin, async (req, res) => {
    try {
      const chapterId = parseInt(req.params.id);
      const chapter = await storage.updateChapterVideo(chapterId, req.body);
      res.json(chapter);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to update chapter" });
    }
  });

  // Delete chapter video (Admin)
  app.delete('/api/chapter-videos/:id', requireAdmin, async (req, res) => {
    try {
      const chapterId = parseInt(req.params.id);
      await storage.deleteChapterVideo(chapterId);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to delete chapter" });
    }
  });

  // Scripture Chapters (1 Chapter Library - text only)
  app.get('/api/scripture-chapters/:bookName/:chapterNumber', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const { bookName, chapterNumber } = req.params;
      const chapter = await storage.getScriptureChapter(
        decodeURIComponent(bookName), 
        parseInt(chapterNumber)
      );
      res.json(chapter || null);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to get scripture chapter" });
    }
  });

  app.get('/api/scripture-chapters', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    
    try {
      const chapters = await storage.getAllScriptureChapters();
      res.json(chapters);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to get scripture chapters" });
    }
  });

  // Create/Update scripture chapter (Admin)
  app.post('/api/scripture-chapters', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    if (!user.isAdmin) return res.status(403).json({ message: "Forbidden" });
    
    try {
      const { bookName, chapterNumber, title, textContent } = req.body;
      const chapter = await storage.createScriptureChapter({
        bookName, chapterNumber, title, textContent
      });
      res.json(chapter);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to create scripture chapter" });
    }
  });

  app.patch('/api/scripture-chapters/:id', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    if (!user.isAdmin) return res.status(403).json({ message: "Forbidden" });
    
    try {
      const chapterId = parseInt(req.params.id);
      const chapter = await storage.updateScriptureChapter(chapterId, req.body);
      res.json(chapter);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to update scripture chapter" });
    }
  });

  // Seed Data
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
    // Check if courses exist
    const courses = await storage.getCourses();
    if (courses.length === 0) {
        await storage.createCourse({
            title: "Sacred Echoes: The Beginning",
            description: "A 4-week journey through the Psalms, learning to hear God's voice in silence.",
            price: 2999,
            imageUrl: "https://images.unsplash.com/photo-1507692049790-de58290a4334?w=800&q=80",
            isLocked: true
        });
        await storage.createCourse({
            title: "Voice of the Shepherd",
            description: "Advanced scripture study techniques for daily spiritual renewal.",
            price: 4999,
            imageUrl: "https://images.unsplash.com/photo-1491841550275-ad7854e35ca6?w=800&q=80",
            isLocked: true
        });
    }

    // Check if readings exist
    const readings = await storage.getAllReadings();
    if (readings.length === 0) {
        const today = format(new Date(), 'yyyy-MM-dd');
        await storage.createReading({
            date: today,
            title: "The Creation & The Fall",
            description: "Genesis 1-5. The beginning of everything, the creation of man, and the first sin.",
            chapters: ["Genesis 1", "Genesis 2", "Genesis 3", "Genesis 4", "Genesis 5"],
            audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3", // Placeholder
        });
    }

}

// Bible API Routes
export function registerBibleApiRoutes(app: Express) {
  // Get available Bible versions for a language
  app.get('/api/bible/versions', async (req, res) => {
    try {
      const language = (req.query.language as string) || 'en';
      const versions = await fetchBibleVersions(language);
      const defaultVersionId = getDefaultBibleIdForLanguage(language);
      res.json({ versions, defaultVersionId });
    } catch (error: any) {
      console.error('Bible API error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Get all Bible books
  app.get('/api/bible/books', async (req, res) => {
    try {
      const language = (req.query.language as string) || 'en';
      const books = await fetchBibleBooks(language);
      res.json(books);
    } catch (error: any) {
      console.error('Bible API error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Get chapters for a book
  app.get('/api/bible/books/:bookId/chapters', async (req, res) => {
    try {
      const { bookId } = req.params;
      const language = (req.query.language as string) || 'en';
      const chapters = await fetchBookChapters(bookId, language);
      res.json(chapters);
    } catch (error: any) {
      console.error('Bible API error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Get chapter content for Digital Bible reading
  // Uses IQ Bible for English/Spanish, Bolls.life for Italian
  app.get('/api/bible/chapters/:chapterId', async (req, res) => {
    try {
      const { chapterId } = req.params;
      const language = (req.query.language as string) || 'en';
      
      // Parse chapterId format "GEN.1" to get book name and chapter number
      const parts = chapterId.split('.');
      if (parts.length !== 2) {
        return res.status(400).json({ error: 'Invalid chapter ID format. Expected: BOOK.CHAPTER (e.g., GEN.1)' });
      }
      
      const bookCode = parts[0];
      const chapterNum = parseInt(parts[1]);
      
      // Map book codes to full names
      const bookNameMap: { [key: string]: string } = {
        'GEN': 'Genesis', 'EXO': 'Exodus', 'LEV': 'Leviticus', 'NUM': 'Numbers',
        'DEU': 'Deuteronomy', 'JOS': 'Joshua', 'JDG': 'Judges', 'RUT': 'Ruth',
        '1SA': '1 Samuel', '2SA': '2 Samuel', '1KI': '1 Kings', '2KI': '2 Kings',
        '1CH': '1 Chronicles', '2CH': '2 Chronicles', 'EZR': 'Ezra', 'NEH': 'Nehemiah',
        'EST': 'Esther', 'JOB': 'Job', 'PSA': 'Psalms', 'PRO': 'Proverbs',
        'ECC': 'Ecclesiastes', 'SNG': 'Song of Solomon', 'ISA': 'Isaiah', 'JER': 'Jeremiah',
        'LAM': 'Lamentations', 'EZK': 'Ezekiel', 'DAN': 'Daniel', 'HOS': 'Hosea',
        'JOL': 'Joel', 'AMO': 'Amos', 'OBA': 'Obadiah', 'JON': 'Jonah',
        'MIC': 'Micah', 'NAM': 'Nahum', 'HAB': 'Habakkuk', 'ZEP': 'Zephaniah',
        'HAG': 'Haggai', 'ZEC': 'Zechariah', 'MAL': 'Malachi',
        'MAT': 'Matthew', 'MRK': 'Mark', 'LUK': 'Luke', 'JHN': 'John',
        'ACT': 'Acts', 'ROM': 'Romans', '1CO': '1 Corinthians', '2CO': '2 Corinthians',
        'GAL': 'Galatians', 'EPH': 'Ephesians', 'PHP': 'Philippians', 'COL': 'Colossians',
        '1TH': '1 Thessalonians', '2TH': '2 Thessalonians', '1TI': '1 Timothy', '2TI': '2 Timothy',
        'TIT': 'Titus', 'PHM': 'Philemon', 'HEB': 'Hebrews', 'JAS': 'James',
        '1PE': '1 Peter', '2PE': '2 Peter', '1JN': '1 John', '2JN': '2 John',
        '3JN': '3 John', 'JUD': 'Jude', 'REV': 'Revelation'
      };
      
      const bookName = bookNameMap[bookCode];
      if (!bookName) {
        return res.status(400).json({ error: `Unknown book code: ${bookCode}` });
      }
      
      // Italian uses Bolls.life API (Nuova Riveduta 2006)
      if (language?.startsWith('it')) {
        const result = await bollsBible.getChapterText(bookName, chapterNum);
        if (!result) {
          return res.status(404).json({ error: 'Chapter not found' });
        }
        
        const versionInfo = bollsBible.getVersionInfo();
        return res.json({
          id: chapterId,
          content: result.text,
          reference: `${bookName} ${chapterNum}`,
          copyright: versionInfo.copyright
        });
      }
      
      // English & Spanish use IQ Bible API (unified text+audio source)
      const bookId = iqBible.getBookId(bookName);
      if (!bookId) {
        return res.status(400).json({ error: `Unknown book: ${bookName}` });
      }
      
      const versionId = iqBible.getVersionIdForLanguage(language);
      console.log(`[DigitalBible] Using IQ Bible ${versionId} for language ${language}`);
      
      let verses: Awaited<ReturnType<typeof iqBible.getChapter>> | null = null;
      try {
        verses = await iqBible.getChapter(bookId, chapterNum, versionId);
      } catch (iqError: any) {
        console.warn(`[DigitalBible] IQ Bible threw error: ${iqError.message}`);
      }

      if (verses && verses.length > 0) {
        const content = verses.map(v => `${v.v}. ${v.t}`).join('\n');
        const versionName = versionId === 'rv1909' ? 'Reina-Valera 1909' : 'King James Version';
        return res.json({
          id: chapterId,
          content,
          reference: `${bookName} ${chapterNum}`,
          copyright: `${versionName} - Public Domain`
        });
      }

      // IQ Bible unavailable (empty or threw) — fall back to Bolls.life
      // For Spanish: try RV1909 first, then RV1960. For English: use KJV.
      if (language?.startsWith('es')) {
        const rv1909 = await bollsBible.getChapterText(bookName, chapterNum, bollsBible.BOLLS_VERSION_ES_RV1909);
        if (rv1909) {
          console.log(`[DigitalBible] IQ Bible unavailable — serving Bolls.life fallback (${bollsBible.BOLLS_VERSION_ES_RV1909})`);
          return res.json({
            id: chapterId,
            content: rv1909.text,
            reference: `${bookName} ${chapterNum}`,
            copyright: 'Reina-Valera 1909 - Public Domain'
          });
        }
        const rv1960 = await bollsBible.getChapterText(bookName, chapterNum, bollsBible.BOLLS_VERSION_ES);
        if (rv1960) {
          console.log(`[DigitalBible] IQ Bible unavailable — serving Bolls.life fallback (${bollsBible.BOLLS_VERSION_ES})`);
          return res.json({
            id: chapterId,
            content: rv1960.text,
            reference: `${bookName} ${chapterNum}`,
            copyright: 'Reina-Valera 1960 - Public Domain'
          });
        }
      } else {
        const kjv = await bollsBible.getChapterText(bookName, chapterNum, bollsBible.BOLLS_VERSION_EN);
        if (kjv) {
          console.log(`[DigitalBible] IQ Bible unavailable — serving Bolls.life fallback (${bollsBible.BOLLS_VERSION_EN})`);
          return res.json({
            id: chapterId,
            content: kjv.text,
            reference: `${bookName} ${chapterNum}`,
            copyright: 'King James Version - Public Domain'
          });
        }
      }
      return res.status(404).json({ error: 'Chapter not found' });
    } catch (error: any) {
      console.error('Bible API error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Search Bible
  app.get('/api/bible/search', async (req, res) => {
    try {
      const query = req.query.q as string;
      const language = (req.query.language as string) || 'en';
      if (!query) {
        return res.status(400).json({ error: 'Search query required' });
      }
      const results = await searchBible(query, language);
      res.json(results);
    } catch (error: any) {
      console.error('Bible API error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Get audio narration for a Bible chapter (IQ Bible API)
  // Manual smoke-test matrix (run after any language-routing change):
  //
  //   English audio:
  //     curl "http://localhost:5000/api/bible/audio/Genesis/1?language=en"
  //     → expect versionId: "kjv", audioUrl: "/api/audio-proxy?url=..."
  //
  //   Spanish audio (RV1909):
  //     curl "http://localhost:5000/api/bible/audio/Genesis/1?language=es"
  //     → expect versionId: "rv1909", audioUrl: "/api/audio-proxy?url=..."
  //
  //   Italian audio (WordProject NR06):
  //     curl "http://localhost:5000/api/bible/audio/Genesis/1?language=it"
  //     → expect versionId: "NR06", audioUrl containing "wordproaudio.net/bibles/app/audio/10/1/1.mp3"
  //
  //   Combined chapter (preferred over this endpoint):
  //     curl "http://localhost:5000/api/bible/chapter/Genesis/1?language=en"
  //     curl "http://localhost:5000/api/bible/chapter/Genesis/1?language=es"
  //     curl "http://localhost:5000/api/bible/chapter/Genesis/1?language=it"
  app.get('/api/bible/audio/:bookName/:chapter', async (req, res) => {
    // DEPRECATION: This endpoint is not called by any frontend code — all callers use
    // /api/bible/chapter/:bookName/:chapter which returns audio + text together.
    // It is kept for backwards compatibility but logs a warning on every hit.
    console.warn('[AudioOnly] /api/bible/audio/ called — this endpoint is deprecated; prefer /api/bible/chapter/');
    try {
      const { bookName, chapter } = req.params;
      const language = (req.query.language as string) || 'en';
      const chapterNum = parseInt(chapter, 10);
      
      if (isNaN(chapterNum)) {
        return res.status(400).json({ error: 'Invalid chapter number' });
      }

      // Italian uses WordProject audio (same logic as the combined chapter route)
      if (language?.startsWith('it')) {
        const bookNumber = bollsBible.getBookNumber(bookName);
        if (!bookNumber) {
          return res.status(400).json({ error: `Unknown book: ${bookName}` });
        }
        const italianAudioUrl = `https://www.wordproaudio.net/bibles/app/audio/10/${bookNumber}/${chapterNum}.mp3`;
        const proxiedUrl = `/api/audio-proxy?url=${encodeURIComponent(italianAudioUrl)}`;
        console.log(`[AudioOnly] Italian audio (WordProject NR06): ${italianAudioUrl}`);
        return res.json({ audioUrl: proxiedUrl, bookId: String(bookNumber), bookName, chapter: chapterNum, language: 'it', versionId: 'NR06' });
      }

      // English & Spanish use IQ Bible
      const bookId = iqBible.getBookId(bookName);
      if (!bookId) {
        return res.status(400).json({ error: `Unknown book: ${bookName}` });
      }

      if (!iqBible.isConfigured()) {
        return res.status(503).json({ error: 'Audio Bible API not configured' });
      }

      const versionId = iqBible.getVersionIdForLanguage(language);
      console.log(`[AudioOnly] Using IQ Bible ${versionId} for language ${language}`);

      const rawAudioUrl = await iqBible.getAudioNarration(bookId, chapterNum, versionId);
      
      if (!rawAudioUrl) {
        return res.status(404).json({ error: 'Audio not available for this chapter' });
      }

      const audioUrl = `/api/audio-proxy?url=${encodeURIComponent(rawAudioUrl)}`;
      res.json({ audioUrl, bookId, chapter: chapterNum, language, versionId });
    } catch (error: any) {
      console.error('IQ Bible API error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Get audio AND text for a Bible chapter (Audio Bible)
  // Uses IQ Bible for English/Spanish (audio+text), Bolls.life for Italian (text only, audio coming soon)
  app.get('/api/bible/chapter/:bookName/:chapter', async (req, res) => {
    try {
      const { bookName, chapter } = req.params;
      const language = (req.query.language as string) || 'en';
      const chapterNum = parseInt(chapter, 10);
      
      if (isNaN(chapterNum)) {
        return res.status(400).json({ error: 'Invalid chapter number' });
      }

      // Italian uses Bolls.life API for text + WordProject for audio
      if (language?.startsWith('it')) {
        const result = await bollsBible.getChapterText(bookName, chapterNum);
        
        if (!result) {
          return res.status(404).json({ error: 'Chapter not found' });
        }
        
        const bookNumber = bollsBible.getBookNumber(bookName);
        const italianAudioUrl = bookNumber
          ? `https://www.wordproaudio.net/bibles/app/audio/10/${bookNumber}/${chapterNum}.mp3`
          : null;
        
        const versionInfo = bollsBible.getVersionInfo();
        const proxiedItalianAudioUrl = italianAudioUrl ? `/api/audio-proxy?url=${encodeURIComponent(italianAudioUrl)}` : null;
        return res.json({
          audioUrl: proxiedItalianAudioUrl,
          textContent: result.text,
          verses: result.verses.map(v => ({
            id: `it-${chapterNum}-${v.verse}`,
            b: String(bollsBible.getBookNumber(bookName)),
            c: String(chapterNum),
            v: String(v.verse),
            t: v.text
          })),
          bookId: String(bollsBible.getBookNumber(bookName)),
          bookName,
          chapter: chapterNum,
          language: 'it',
          versionId: 'NR06',
          copyright: versionInfo.copyright
        });
      }

      // English & Spanish use IQ Bible API
      const bookId = iqBible.getBookId(bookName);
      if (!bookId) {
        return res.status(400).json({ error: `Unknown book: ${bookName}` });
      }

      if (!iqBible.isConfigured()) {
        return res.status(503).json({ error: 'Bible API not configured' });
      }

      const versionId = iqBible.getVersionIdForLanguage(language);
      console.log(`[AudioBible] Using IQ Bible ${versionId} for language ${language}`);

      const [audioUrl, verses] = await Promise.all([
        iqBible.getAudioNarration(bookId, chapterNum, versionId),
        iqBible.getChapter(bookId, chapterNum, versionId)
      ]);
      
      let textContent = '';
      if (verses && verses.length > 0) {
        textContent = verses.map(v => `${v.v}. ${v.t}`).join('\n');
      }

      // IQ Bible text unavailable — fall back to bolls.life
      // For Spanish: try RV1909 first (matches IQ Bible audio version), fall back to RV1960 with warning
      // For English: use KJV
      let fallbackVerses: { id: string; b: string; c: string; v: string; t: string }[] | null = null;
      if (!textContent) {
        let bollsVersion: string;
        let usedFallbackVersion: string | null = null;

        if (language?.startsWith('es')) {
          bollsVersion = bollsBible.BOLLS_VERSION_ES_RV1909;
          console.log(`[AudioBible] IQ Bible text empty — fetching Spanish fallback from bolls.life (${bollsVersion})`);
          const fallbackRV1909 = await bollsBible.getChapterText(bookName, chapterNum, bollsVersion);
          if (fallbackRV1909) {
            textContent = fallbackRV1909.text;
            fallbackVerses = fallbackRV1909.verses.map(v => ({
              id: `${bollsVersion}-${chapterNum}-${v.verse}`,
              b: bookId,
              c: String(chapterNum),
              v: String(v.verse),
              t: v.text
            }));
          } else {
            // RV1909 not available on bolls.life — fall back to RV1960 with a clear warning
            usedFallbackVersion = bollsBible.BOLLS_VERSION_ES;
            console.warn(`[AudioBible] SPANISH VERSION MISMATCH: bolls.life RV1909 unavailable for ${bookName} ${chapterNum}. Audio is RV1909 but text will be RV1960.`);
            const fallbackRV1960 = await bollsBible.getChapterText(bookName, chapterNum, usedFallbackVersion);
            if (fallbackRV1960) {
              textContent = fallbackRV1960.text;
              fallbackVerses = fallbackRV1960.verses.map(v => ({
                id: `${usedFallbackVersion}-${chapterNum}-${v.verse}`,
                b: bookId,
                c: String(chapterNum),
                v: String(v.verse),
                t: v.text
              }));
            }
          }
        } else {
          bollsVersion = bollsBible.BOLLS_VERSION_EN;
          console.log(`[AudioBible] IQ Bible text empty — fetching English fallback from bolls.life (${bollsVersion})`);
          const fallback = await bollsBible.getChapterText(bookName, chapterNum, bollsVersion);
          if (fallback) {
            textContent = fallback.text;
            fallbackVerses = fallback.verses.map(v => ({
              id: `${bollsVersion}-${chapterNum}-${v.verse}`,
              b: bookId,
              c: String(chapterNum),
              v: String(v.verse),
              t: v.text
            }));
          }
        }
      }

      // Use proxied URL for external audio to avoid CORS issues on iOS
      const proxiedAudioUrl = audioUrl ? `/api/audio-proxy?url=${encodeURIComponent(audioUrl)}` : null;
      
      res.json({ 
        audioUrl: proxiedAudioUrl, 
        textContent,
        verses: fallbackVerses ?? (verses || []),
        bookId, 
        bookName,
        chapter: chapterNum,
        language,
        versionId
      });
    } catch (error: any) {
      console.error('Bible API error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // ===================== SOCIAL ROUTES =====================

  // Search for a user by name or email to add as friend
  app.get('/api/social/search', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const currentUserId = (req.user as any).claims.sub;
    const query = (req.query.q as string || '').trim();
    if (!query || query.length < 2) return res.status(400).json({ error: 'Query too short' });
    try {
      const result = await storage.searchUserByUsername(query);
      if (!result) return res.json(null);
      if (result.userId === currentUserId) return res.json(null);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Find users by email list (for contact sync)
  app.post('/api/social/search/emails', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const currentUserId = (req.user as any).claims.sub;
    const { emails } = req.body;
    if (!Array.isArray(emails) || emails.length === 0) return res.status(400).json({ error: 'Invalid email list' });
    if (emails.length > 100) return res.status(400).json({ error: 'Too many emails' });
    try {
      const results = await storage.searchUsersByEmails(emails, currentUserId);
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Push notification token registration
  app.post('/api/push/register', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { token, platform } = req.body;
    if (!token || typeof token !== 'string') return res.status(400).json({ error: 'token required' });
    if (!platform || !['ios', 'android'].includes(platform)) {
      console.warn(`[push] register rejected — userId=${userId} platform=${JSON.stringify(platform)} reason=missing or unrecognised platform`);
      return res.status(400).json({ error: 'platform must be "ios" or "android"' });
    }
    try {
      await storage.upsertDeviceToken(userId, token, platform);
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Push notification token removal (on logout / permission revoke)
  app.delete('/api/push/unregister', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'token required' });
    try {
      await storage.removeDeviceToken(token);
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  async function requirePushAdmin(req: any, res: any): Promise<boolean> {
    if (!req.isAuthenticated()) { res.status(401).json({ error: 'Unauthorized' }); return false; }
    const userId = req.user?.claims?.sub ?? req.user?.id;
    const userData = await storage.getUser(userId);
    if (!userData?.isAdmin) { res.status(403).json({ error: 'Forbidden' }); return false; }
    return true;
  }

  // Admin: send a push notification to a specific user (returns per-token delivery results)
  app.post('/api/push/send', async (req, res) => {
    if (!await requirePushAdmin(req, res)) return;
    const { userId, title, body, path } = req.body;
    if (!userId || !title || !body) return res.status(400).json({ error: 'userId, title, body required' });
    try {
      const { sendPushToUser } = await import('./pushNotifications');
      const results = await sendPushToUser(userId, { title, body, data: path ? { path } : undefined });
      res.json({ ok: true, results });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Self-serve test push: authenticated user sends a push to their own device(s)
  app.post('/api/push/test', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const user = req.user as any;
    const userId = (user?.claims?.sub ?? user?.id) as string | undefined;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const { sendPushToUser } = await import('./pushNotifications');
      const results = await sendPushToUser(userId, {
        title: 'Test Notification',
        body: 'Your push notifications are working.',
        data: { path: '/settings' },
      });
      if (!results.length) {
        return res.status(200).json({ ok: false, message: 'No device tokens registered for your account', results });
      }
      const anySuccess = results.some(r => r.success);
      res.json({ ok: anySuccess, results });
    } catch (err: any) {
      console.error('[push] /api/push/test error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // APNs/FCM status check (admin)
  app.get('/api/push/status', async (req, res) => {
    if (!await requirePushAdmin(req, res)) return;
    res.json({ apnsConfigured: isApnsConfigured(), fcmConfigured: isFcmConfigured() });
  });

  // Admin: search users by name/email for push diagnostics
  app.get('/api/admin/push/users/search', async (req, res) => {
    if (!await requirePushAdmin(req, res)) return;
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query || query.length < 2) return res.status(400).json({ error: 'q must be at least 2 characters' });
    try {
      const users = await storage.searchUsersForAdminPush(query);
      res.json({ users });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin: get device tokens for a user
  app.get('/api/admin/push/tokens/:userId', async (req, res) => {
    if (!await requirePushAdmin(req, res)) return;
    const { userId } = req.params;
    try {
      const tokens = await storage.getDeviceTokensWithPlatform(userId);
      const sanitized = tokens.map(t => ({
        platform: t.platform,
        tokenSuffix: t.token.slice(-8),
        updatedAt: t.updatedAt,
      }));
      res.json({ tokens: sanitized });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Privacy-safe contacts matching — accepts SHA-256 hashed emails, never stores raw contacts
  app.post('/api/social/contacts-match', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const currentUserId = (req.user as any).claims.sub;
    const { emailHashes, phoneHashes } = req.body;
    const safeEmailHashes: string[] = Array.isArray(emailHashes) ? emailHashes.slice(0, 500) : [];
    const safePhoneHashes: string[] = Array.isArray(phoneHashes) ? phoneHashes.slice(0, 500) : [];
    if (safeEmailHashes.length === 0 && safePhoneHashes.length === 0) return res.status(400).json({ error: 'emailHashes or phoneHashes must be provided' });
    try {
      const matched = await storage.matchContactsByHashes(safeEmailHashes, safePhoneHashes, currentUserId);
      res.json({ matched });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update last_listened_at for authenticated users (called from audio player)
  app.post('/api/progress/last-listened', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ ok: false });
    const userId = (req.user as any).claims.sub;
    try {
      await storage.updateLastListenedAt(userId);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  app.get('/api/social/friends', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const friendRows = await storage.getFriends(userId);
      const friendIds = friendRows.map(f => f.userId === userId ? f.friendId : f.userId);
      const progressList = await Promise.all(
        friendIds.map(fId => storage.getFriendProgressView(userId, fId))
      );
      res.json(progressList.filter(Boolean));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get pending friend requests
  app.get('/api/social/friends/pending', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const pending = await storage.getPendingFriendRequests(userId);
      const withNames = await Promise.all(pending.map(async (fr) => {
        const info = await storage.getFriendProgressView(userId, fr.userId);
        return { ...fr, senderName: info?.displayName || 'A user' };
      }));
      res.json(withNames);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Send a friend request
  app.post('/api/social/friends/request', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const fromUserId = (req.user as any).claims.sub;
    const { toUserId } = req.body;
    if (!toUserId || toUserId === fromUserId) return res.status(400).json({ error: 'Invalid target user' });
    try {
      const existing = await storage.getFriendship(fromUserId, toUserId);
      if (existing) return res.status(409).json({ error: 'Friend request already exists' });
      const friend = await storage.sendFriendRequest(fromUserId, toUserId);
      // Respond immediately so the UI never shows "Could not send request"
      res.json(friend);
      // Notify the receiver in the background — failures here must not affect the response
      if (toUserId !== fromUserId) {
        try {
          const senderInfo = await storage.getFriendProgressView(toUserId, fromUserId);
          const senderName = senderInfo?.displayName || 'Someone';
          await storage.createNotification(toUserId, 'friend_request', fromUserId, senderName);
          sendSocialNotification(toUserId, 'The Upper Room', `${senderName} sent you a friend request`, '/friends').catch((err: any) => { console.error('[push] friend_request notification failed — toUserId=%s error=%s', toUserId, err?.message || err); });
          sendToUser(toUserId, { type: 'friend_request', fromUserId, fromName: senderName });
        } catch (notifErr) {
          console.error('[friends] notification failed (request was saved):', notifErr);
        }
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Accept or decline a friend request
  app.post('/api/social/friends/respond', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const { friendId, status } = req.body;
    if (!friendId || !['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ error: 'Invalid request' });
    }
    try {
      const currentUserId = (req.user as any).claims.sub as string;
      const updated = await storage.respondToFriendRequest(Number(friendId), status);
      // Respond immediately before any notification work
      res.json(updated);
      // Notifications in background — failures must not affect the response
      try {
        if (status === 'accepted') {
          if (updated.userId !== updated.friendId) {
            const recipientInfo = await storage.getFriendProgressView(updated.friendId, updated.userId);
            const acceptorName = recipientInfo?.displayName || 'Someone';
            await storage.createNotification(updated.userId, 'friend_accepted', updated.friendId, acceptorName);
            sendSocialNotification(updated.userId, 'The Upper Room', `${acceptorName} accepted your friend request`, '/friends').catch((err: any) => { console.error('[push] friend_accepted notification failed — toUserId=%s error=%s', updated.userId, err?.message || err); });
            sendToUser(updated.userId, { type: 'friend_accepted', fromUserId: updated.friendId, fromName: acceptorName });
            sendToUser(currentUserId, { type: 'friend_accepted', fromUserId: updated.userId, fromName: '' });
          }
        } else {
          if (updated.userId !== updated.friendId) {
            sendToUser(updated.userId, { type: 'friend_declined', fromUserId: updated.friendId });
          }
        }
      } catch (notifErr) {
        console.error('[friends] respond notification failed (status was saved):', notifErr);
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Send encouragement to a friend
  app.post('/api/social/encourage', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const fromUserId = (req.user as any).claims.sub;
    const { toUserId, message } = req.body;
    const PRESET_MESSAGES = [
      'Keep going',
      'Stay faithful',
      'Return to the Word',
      'You are doing well',
      "Today's reading is waiting for you",
    ];
    if (!toUserId || !message || !PRESET_MESSAGES.includes(message)) {
      return res.status(400).json({ error: 'Invalid encouragement' });
    }
    const PUSH_MSG_TRANSLATIONS: Record<string, Record<string, string>> = {
      en: {
        'Keep going': 'Keep going',
        'Stay faithful': 'Stay faithful',
        'Return to the Word': 'Return to the Word',
        'You are doing well': 'You are doing well',
        "Today's reading is waiting for you": "Today's reading is waiting for you",
      },
      es: {
        'Keep going': 'Sigue adelante',
        'Stay faithful': 'Permanece fiel',
        'Return to the Word': 'Regresa a la Palabra',
        'You are doing well': 'Lo est\u00e1s haciendo bien',
        "Today's reading is waiting for you": 'La lectura de hoy te est\u00e1 esperando',
      },
      it: {
        'Keep going': 'Continua cos\u00ec',
        'Stay faithful': 'Rimani fedele',
        'Return to the Word': 'Torna alla Parola',
        'You are doing well': 'Stai andando bene',
        "Today's reading is waiting for you": 'La lettura di oggi ti sta aspettando',
      },
    };
    try {
      // Rate limiting: max 3 per friend per day, max 10 total per day
      const perFriend = await storage.getDailyEncouragementCount(fromUserId, toUserId);
      if (perFriend >= 3) return res.status(429).json({ error: 'Limit reached for this friend today' });
      const total = await storage.getTotalDailyEncouragementCount(fromUserId);
      if (total >= 10) return res.status(429).json({ error: 'Daily encouragement limit reached' });

      // Check if target allows encouragements
      const targetSettings = await storage.getUserSettings(toUserId);
      if (targetSettings?.allowEncouragement === false) {
        return res.status(403).json({ error: 'This user does not accept encouragements' });
      }

      const enc = await storage.sendEncouragement(fromUserId, toUserId, message);
      // Notify the receiver only - never notify the sender of their own encouragement
      if (toUserId !== fromUserId) {
        await storage.createNotification(toUserId, 'encouragement', fromUserId, message);
        const senderProfile = await storage.getFriendProgressView(toUserId, fromUserId);
        const senderName = senderProfile?.displayName || 'A friend';
        const lang = (targetSettings?.language || 'en').split('-')[0];
        const translatedMsg = (PUSH_MSG_TRANSLATIONS[lang] || PUSH_MSG_TRANSLATIONS.en)[message] || message;
        sendSocialNotification(toUserId, senderName, translatedMsg, '/friends').catch((err: any) => { console.error('[push] encouragement notification failed — toUserId=%s error=%s', toUserId, err?.message || err); });
        // Real-time: push encouragement event immediately
        sendToUser(toUserId, { type: 'encouragement', fromUserId, message });
      }
      checkAndUpdateAchievements(fromUserId).catch(() => {});
      res.json({ success: true, encouragement: enc });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get notifications
  app.get('/api/social/notifications', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const notifs = await storage.getNotifications(userId);
      const unreadCount = await storage.getUnreadNotificationCount(userId);

      // Enrich each notification with sender info and pending friend request id
      const uniqueSenderIds = Array.from(new Set(notifs.filter(n => n.fromUserId).map(n => n.fromUserId!)));
      const senderInfoMap: Record<string, { displayName: string; profileImage: string | null }> = {};
      await Promise.all(uniqueSenderIds.map(async (sid) => {
        const info = await storage.getBasicUserInfo(sid);
        if (info) senderInfoMap[sid] = info;
      }));

      // For friend_request notifications, look up the pending friendship id
      const pendingRequests = await storage.getPendingFriendRequests(userId);
      const pendingByUser: Record<string, number> = {};
      for (const pr of pendingRequests) {
        pendingByUser[pr.userId] = pr.id;
      }

      const enriched = notifs.map(n => ({
        ...n,
        senderName: n.fromUserId ? (senderInfoMap[n.fromUserId]?.displayName || null) : null,
        senderImage: n.fromUserId ? (senderInfoMap[n.fromUserId]?.profileImage || null) : null,
        pendingFriendId: n.type === 'friend_request' && n.fromUserId ? (pendingByUser[n.fromUserId] || null) : null,
      }));

      res.json({ notifications: enriched, unreadCount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Mark notifications as read
  app.post('/api/social/notifications/read', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      await storage.markNotificationsRead(userId);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update social/privacy settings
  app.patch('/api/social/privacy', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { allowFindByEmail, allowFindByPhone, allowFindByUsername, showProgressToFriends, allowEncouragement, muteEncouragements, socialFeaturesEnabled } = req.body;
    try {
      const updated = await storage.updateUserSettings(userId, {
        allowFindByEmail,
        allowFindByPhone,
        allowFindByUsername,
        showProgressToFriends,
        allowEncouragement,
        muteEncouragements,
        socialFeaturesEnabled,
      });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Public user profile — used by Friend Profile page
  app.get('/api/social/user/:userId', async (req, res) => {
    const targetId = req.params.userId;
    const viewerId = req.isAuthenticated() ? (req.user as any).claims.sub : null;
    try {
      const profile = await storage.getPublicUserProfile(targetId, viewerId);
      res.json(profile);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Remove a friend
  app.delete('/api/social/friends/:friendUserId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const myId = (req.user as any).claims.sub;
    const { friendUserId } = req.params;
    try {
      await storage.removeFriend(myId, friendUserId);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ===================== END SOCIAL ROUTES =====================

  // ===================== VERSE COLLECTIONS & SAVED VERSES =====================

  app.get('/api/verse-collections', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const collections = await storage.getOrCreateDefaultCollections(userId);
      // Attach verse counts
      const withCounts = await Promise.all(collections.map(async (c) => {
        const verses = await storage.getVersesByCollection(userId, c.id);
        return { ...c, verseCount: verses.length };
      }));
      res.json(withCounts);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/saved-verses', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { collectionId, verseText, bookName, chapter, verseReference } = req.body;
    if (!collectionId || !verseText || !bookName || !chapter || !verseReference) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    try {
      const verse = await storage.saveVerse(userId, Number(collectionId), String(verseText), String(bookName), Number(chapter), String(verseReference));
      res.json(verse);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/saved-verses/insight', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { verseText, bookName, chapter, verseReference, note, title, savedAt } = req.body;
    if (!verseText || !verseReference) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const resolvedBookName = bookName || verseReference.split(' ').slice(0, -1).join(' ') || 'Unknown';
    const resolvedChapter = chapter ? Number(chapter) : 1;
    const resolvedSavedAt = savedAt ? new Date(savedAt) : undefined;
    try {
      const collections = await storage.getOrCreateDefaultCollections(userId);
      const insightNames = ['HIS MESSAGE TO ME', 'His Messages to Me', 'His Message to Me', 'What God Showed Me'];
      const insightCol = collections.find(c => insightNames.includes(c.name)) ?? collections[collections.length - 1];
      const verse = await storage.saveVerse(
        userId, insightCol.id, String(verseText), resolvedBookName, resolvedChapter, String(verseReference),
        note ? String(note) : null,
        title ? String(title) : null,
        resolvedSavedAt,
      );
      res.json(verse);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/saved-verses/:id', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { note, title } = req.body as { note?: string | null; title?: string | null };
    const fields: { note?: string | null; title?: string | null } = {};
    if (note !== undefined) fields.note = note ?? null;
    if (title !== undefined) fields.title = title ?? null;
    try {
      const verse = await storage.updateVerseFields(userId, Number(req.params.id), fields);
      if (!verse) return res.status(404).json({ error: 'Not found' });
      res.json(verse);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/saved-verses/:id/note', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { note } = req.body;
    try {
      const verse = await storage.updateVerseNote(userId, Number(req.params.id), note ?? null);
      if (!verse) return res.status(404).json({ error: 'Not found' });
      res.json(verse);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/saved-verses/:collectionId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const verses = await storage.getVersesByCollection(userId, Number(req.params.collectionId));
      res.json(verses);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/saved-verses/:verseId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      await storage.deleteVerse(userId, Number(req.params.verseId));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/verse-messages', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const fromUserId = (req.user as any).claims.sub;
    const { toUserId, verseText, bookName, chapter, verseReference } = req.body;
    if (!toUserId || !verseText || !bookName || !chapter || !verseReference) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    try {
      let finalVerseText = String(verseText);
      let finalBookName = String(bookName);

      // Fetch sender and receiver language settings to determine if translation is needed
      const [senderSettings, receiverSettings] = await Promise.all([
        storage.getUserSettings(fromUserId),
        storage.getUserSettings(String(toUserId)),
      ]);
      const senderLang = senderSettings?.language ?? 'en';
      const receiverLang = receiverSettings?.language ?? 'en';

      // Map ISO language codes to explicit names for translation clarity
      const LANGUAGE_NAMES: Record<string, string> = {
        en: 'English', es: 'Spanish', it: 'Italian', fr: 'French', de: 'German',
        pt: 'Portuguese', nl: 'Dutch', ru: 'Russian', zh: 'Chinese', ja: 'Japanese',
        ko: 'Korean', ar: 'Arabic', hi: 'Hindi', sw: 'Swahili', pl: 'Polish',
        tr: 'Turkish', uk: 'Ukrainian', ro: 'Romanian', cs: 'Czech', hu: 'Hungarian',
      };

      if (receiverLang !== senderLang) {
        const targetLanguageName = LANGUAGE_NAMES[receiverLang] ?? receiverLang;
        try {
          const translationResponse = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            max_tokens: 1000,
            messages: [
              {
                role: 'system',
                content: `You are a faithful Bible translator. Translate the given scripture verse text and book name into ${targetLanguageName}. Preserve the sacred tone and meaning of the scripture exactly. Return a JSON object with two fields: "verseText" (the translated verse text) and "bookName" (the translated book name). Do not add any explanation or commentary.`,
              },
              {
                role: 'user',
                content: JSON.stringify({
                  targetLanguage: targetLanguageName,
                  verseText: finalVerseText,
                  bookName: finalBookName,
                }),
              },
            ],
            response_format: { type: 'json_object' },
          });
          const parsed = JSON.parse(translationResponse.choices[0].message.content ?? '{}');
          if (parsed.verseText) finalVerseText = parsed.verseText;
          if (parsed.bookName) finalBookName = parsed.bookName;
        } catch (translationErr) {
          console.error('[verse-messages] Translation failed, falling back to original text:', translationErr);
        }
      }

      const msg = await storage.sendVerseMessage(fromUserId, String(toUserId), finalVerseText, finalBookName, Number(chapter), String(verseReference));
      // Real-time: notify recipient of new verse message
      sendToUser(String(toUserId), { type: 'verse_message', fromUserId, verseReference: String(verseReference) });
      // Push notification: deliver to recipient on both Android and iOS
      const senderProfile = await storage.getBasicUserInfo(fromUserId);
      const senderName = senderProfile?.displayName || 'A friend';
      sendSocialNotification(String(toUserId), senderName, `shared ${String(verseReference)} with you`, '/friends').catch((err: any) => { console.error('[push] verse_share notification failed — toUserId=%s error=%s', toUserId, err?.message || err); });
      res.json(msg);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/verse-messages', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const result = await storage.getVerseMessages(userId);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/verse-messages/read', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      await storage.markVerseMessagesRead(userId);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/verse-messages/received', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const messages = await storage.getReceivedVerseMessages(userId);
      res.json(messages);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/verse-messages/sent', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const messages = await storage.getSentVerseMessages(userId);
      res.json(messages);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/verse-messages/thread/:friendId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { friendId } = req.params;
    try {
      const thread = await storage.getVerseThread(userId, friendId);
      await storage.markVerseThreadRead(userId, friendId);
      res.json(thread);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/verse-messages/:id/read', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      await storage.markSingleVerseMessageRead(userId, Number(req.params.id));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/verse-messages/:id', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      await storage.deleteVerseMessage(userId, Number(req.params.id));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/verse-messages/:id/react', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const { reaction } = req.body;
    const ALLOWED_REACTIONS = ['❤️', '🙏', '✨', '🔥'];
    if (!reaction || !ALLOWED_REACTIONS.includes(reaction)) {
      return res.status(400).json({ error: 'Invalid reaction' });
    }
    const REACTION_PUSH_TRANSLATIONS: Record<string, string> = {
      en: 'reacted {reaction} to your verse',
      es: 'reaccionó {reaction} a tu verso',
      it: 'ha reagito {reaction} al tuo verso',
    };
    try {
      const msg = await storage.reactToVerseMessage(userId, Number(req.params.id), reaction);
      if (!msg) return res.status(404).json({ error: 'Verse message not found' });
      // Notify the original sender (verse owner) that someone reacted to their verse
      const reactorProfile = await storage.getBasicUserInfo(userId);
      const reactorName = reactorProfile?.displayName || 'A friend';
      const recipientSettings = await storage.getUserSettings(msg.fromUserId);
      const lang = (recipientSettings?.language || 'en').split('-')[0];
      const template = REACTION_PUSH_TRANSLATIONS[lang] || REACTION_PUSH_TRANSLATIONS.en;
      const reactionBody = template.replace('{reaction}', reaction);
      sendSocialNotification(msg.fromUserId, reactorName, reactionBody, '/friends').catch((err: any) => { console.error('[push] verse_reaction notification failed — toUserId=%s error=%s', msg.fromUserId, err?.message || err); });
      storage.createNotification(msg.fromUserId, 'verse_reaction', userId, reaction).catch(() => {});
      res.json({ success: true, message: msg });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ===================== SCRIPTURE QUESTIONS =====================

  app.get('/api/scripture-questions', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = req.user.claims.sub;
    try {
      const questions = await storage.getScriptureQuestions(userId);
      res.json(questions);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/scripture-questions', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = req.user.claims.sub;
    const { scriptureReference, bookName, chapter, verseText, questionText } = req.body;
    if (!questionText) {
      return res.status(400).json({ error: 'questionText is required' });
    }
    try {
      const q = await storage.createScriptureQuestion(userId, {
        scriptureReference: scriptureReference || '',
        bookName: bookName || '',
        chapter: Number(chapter) || 0,
        verseText: verseText ? String(verseText) : null,
        questionText,
      });
      res.json(q);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/scripture-questions/:id', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = req.user.claims.sub;
    const { answerText, answerVerseReference, answerVerseText, receivedAt, questionText } = req.body;
    let rawStatus: string | undefined = req.body.status;
    if (rawStatus === 'waiting') rawStatus = 'seeking';
    else if (rawStatus === 'answered') rawStatus = 'received';
    else if (rawStatus !== undefined && rawStatus !== 'seeking' && rawStatus !== 'received') {
      return res.status(400).json({ error: `Invalid status value: ${rawStatus}` });
    }
    try {
      const q = await storage.updateScriptureQuestion(userId, Number(req.params.id), {
        answerText,
        answerVerseReference,
        answerVerseText,
        receivedAt: receivedAt ? new Date(receivedAt) : undefined,
        status: rawStatus,
        questionText,
      });
      if (!q) return res.status(404).json({ error: 'Not found' });
      res.json(q);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/scripture-questions/:id', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = req.user.claims.sub;
    try {
      await storage.deleteScriptureQuestion(userId, Number(req.params.id));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ===================== END VERSE ROUTES =====================

  // Audio proxy endpoint - streams external audio to avoid CORS issues
  app.get('/api/audio-proxy', async (req, res) => {
    try {
      const audioUrl = req.query.url as string;
      
      if (!audioUrl) {
        return res.status(400).json({ error: 'Missing url parameter' });
      }

      // Validate URL is from allowed domains
      const allowedDomains = ['2-us.com', 'audio.', 'wordproaudio.net'];
      const urlObj = new URL(audioUrl);
      const isAllowed = allowedDomains.some(domain => urlObj.hostname.includes(domain));
      
      if (!isAllowed) {
        console.log(`[AudioProxy] Blocked URL from: ${urlObj.hostname}`);
        return res.status(403).json({ error: 'Audio source not allowed' });
      }

      console.log(`[AudioProxy] Streaming: ${audioUrl}`);

      // Fetch the audio file
      const response = await fetch(audioUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; UpperRoom/1.0)',
          'Accept': 'audio/mpeg, audio/*'
        }
      });

      if (!response.ok) {
        console.error(`[AudioProxy] Upstream error: ${response.status}`);
        return res.status(response.status).json({ error: 'Audio not available' });
      }

      // Set headers for audio streaming
      res.setHeader('Content-Type', response.headers.get('content-type') || 'audio/mpeg');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
      
      const contentLength = response.headers.get('content-length');
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      // Stream the response
      const arrayBuffer = await response.arrayBuffer();
      res.send(Buffer.from(arrayBuffer));
    } catch (error: any) {
      console.error('[AudioProxy] Error:', error.message);
      res.status(500).json({ error: 'Failed to stream audio' });
    }
  });

  // ===================== SUNDAY ROOM ROUTES =====================

  // Verse lookup for Sunday Room — resolves a reference string using Bolls Bible API (KJV)
  app.get('/api/sunday-room/lookup', async (req, res) => {
    try {
      const ref = (req.query.ref as string || '').trim();
      if (!ref) return res.status(400).json({ error: 'Missing ref parameter' });

      // Parse reference: "John 3:16", "Romans 12", "Psalm 23:1-6"
      const match = ref.match(/^(.+?)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/i);
      if (!match) return res.status(400).json({ error: 'Could not parse reference' });

      const bookName = match[1].trim();
      const chapter = parseInt(match[2], 10);
      const verseStart = match[3] ? parseInt(match[3], 10) : null;
      const verseEnd = match[4] ? parseInt(match[4], 10) : null;

      // Accept a translation version param; whitelist to safe identifiers only
      const ALLOWED_VERSIONS = new Set(['KJV', 'NKJV', 'ASV', 'WEB', 'YLT', 'RV1960', 'NR06', 'DBY']);
      const rawVersion = (req.query.version as string || '').trim().toUpperCase();
      const version = ALLOWED_VERSIONS.has(rawVersion) ? rawVersion : 'KJV';

      const result = await bollsBible.getChapterText(bookName, chapter, version);
      if (!result) return res.status(404).json({ error: 'Chapter not found' });

      let verses = result.verses;
      if (verseStart !== null) {
        const end = verseEnd ?? verseStart;
        verses = verses.filter(v => v.verse >= verseStart && v.verse <= end);
      }

      const formatted = verses.map(v => {
        const clean = v.text
          .replace(/<S>\d+<\/S>/g, '')
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        return { verse: v.verse, text: clean };
      });

      res.json({
        book: bookName,
        chapter,
        verseStart,
        verseEnd,
        verses: formatted,
        reference: ref,
        version,
      });
    } catch (err: any) {
      console.error('[SundayRoom] Lookup error:', err.message);
      res.status(500).json({ error: 'Lookup failed' });
    }
  });

  // List sessions (supports ?category=Church&sort=newest|oldest)
  app.get('/api/sunday-room/sessions', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const category = (req.query.category as string | undefined) || undefined;
      const sort = (req.query.sort as string | undefined) === 'oldest' ? 'oldest' : 'newest';
      const sessions = await storage.getSundaySessions(userId, { category, sort });
      res.json(sessions);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create session
  app.post('/api/sunday-room/sessions', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const schema = z.object({
      churchName: z.string().max(200).optional().nullable().default(null),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      messageTitle: z.string().max(300).optional().nullable(),
      pastorName: z.string().max(200).optional().nullable(),
      category: z.string().max(100).optional().nullable(),
      groupName: z.string().max(200).optional().nullable(),
      theme: z.string().max(300).optional().nullable(),
      location: z.string().max(300).optional().nullable(),
      tags: z.string().max(500).optional().nullable(),
      notes: z.string().optional().nullable(),
      status: z.enum(['draft', 'saved']).optional().default('saved'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input', details: parsed.error.errors });
    try {
      const sentChurch = parsed.data.churchName;
      const sentPastor = parsed.data.pastorName ?? null;
      const session = await storage.createSundaySession(userId, { ...parsed.data, status: parsed.data.status ?? 'saved' });
      const defaultsUsed = {
        church: !sentChurch && !!session.churchName,
        pastor: !sentPastor && !!session.pastorName,
      };
      res.status(201).json({ ...session, defaultsUsed });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get single session
  app.get('/api/sunday-room/sessions/:id', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session id' });
    try {
      const session = await storage.getSundaySession(userId, sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });
      res.json(session);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update session (notes, end service, metadata, theme, keyVerseId, etc.)
  app.patch('/api/sunday-room/sessions/:id', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session id' });
    const schema = z.object({
      notes: z.string().optional().nullable(),
      endedAt: z.string().optional().nullable(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      churchName: z.string().max(200).optional().nullable(),
      pastorName: z.string().max(200).optional().nullable(),
      messageTitle: z.string().max(300).optional().nullable(),
      theme: z.string().max(300).optional().nullable(),
      location: z.string().max(300).optional().nullable(),
      tags: z.string().max(500).optional().nullable(),
      keyVerseId: z.number().int().optional().nullable(),
      category: z.string().max(100).optional().nullable(),
      groupName: z.string().max(200).optional().nullable(),
      status: z.enum(['draft', 'saved']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
    try {
      // Verify ownership first before any dependent lookups
      const existingSession = await storage.getSundaySession(userId, sessionId);
      if (!existingSession) return res.status(404).json({ error: 'Session not found' });
      const updates: any = {};
      if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
      if (parsed.data.endedAt !== undefined) updates.endedAt = parsed.data.endedAt ? new Date(parsed.data.endedAt) : null;
      if (parsed.data.date !== undefined) updates.date = parsed.data.date;
      if (parsed.data.churchName !== undefined) updates.churchName = parsed.data.churchName;
      if (parsed.data.pastorName !== undefined) updates.pastorName = parsed.data.pastorName;
      if (parsed.data.messageTitle !== undefined) updates.messageTitle = parsed.data.messageTitle;
      if (parsed.data.theme !== undefined) updates.theme = parsed.data.theme;
      if (parsed.data.location !== undefined) updates.location = parsed.data.location;
      if (parsed.data.tags !== undefined) updates.tags = parsed.data.tags;
      if (parsed.data.category !== undefined) updates.category = parsed.data.category;
      if (parsed.data.groupName !== undefined) updates.groupName = parsed.data.groupName;
      if (parsed.data.status !== undefined) updates.status = parsed.data.status;
      if (parsed.data.keyVerseId !== undefined) {
        if (parsed.data.keyVerseId !== null) {
          const verses = await storage.getSundaySavedVerses(sessionId);
          if (!verses.find(v => v.id === parsed.data.keyVerseId)) {
            return res.status(400).json({ error: 'keyVerseId does not belong to this session' });
          }
        }
        updates.keyVerseId = parsed.data.keyVerseId;
      }
      const session = await storage.updateSundaySession(userId, sessionId, updates);
      if (!session) return res.status(404).json({ error: 'Session not found' });
      res.json(session);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get Sunday Room preferences (default church/pastor/category)
  app.get('/api/sunday-room/preferences', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    try {
      const prefs = await storage.getSundayUserPreferences(userId);
      res.json(prefs ?? { userId, defaultChurchName: null, defaultPastorName: null, defaultCategory: null });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update Sunday Room preferences (default church/pastor/category)
  app.put('/api/sunday-room/preferences', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const schema = z.object({
      defaultChurchName: z.string().max(200).optional().nullable(),
      defaultPastorName: z.string().max(200).optional().nullable(),
      defaultCategory: z.string().max(100).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
    try {
      const prefs = await storage.upsertSundayUserPreferences(userId, parsed.data);
      res.json(prefs);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Delete session
  app.delete('/api/sunday-room/sessions/:id', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session id' });
    try {
      await storage.deleteSundaySession(userId, sessionId);
      res.status(204).end();
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get verses for a session
  app.get('/api/sunday-room/sessions/:id/verses', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session id' });
    try {
      const session = await storage.getSundaySession(userId, sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });
      const verses = await storage.getSundaySavedVerses(sessionId);
      res.json(verses);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Save a verse to a session
  app.post('/api/sunday-room/sessions/:id/verses', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session id' });
    const schema = z.object({
      reference: z.string().min(1).max(100),
      book: z.string().min(1).max(100),
      chapter: z.number().int().min(1),
      verseStart: z.number().int().min(1),
      verseEnd: z.number().int().min(1).optional().nullable(),
      text: z.string().min(1),
      note: z.string().optional().nullable(),
      tag: z.string().optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input', details: parsed.error.errors });
    try {
      const session = await storage.getSundaySession(userId, sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });
      const verse = await storage.addSundaySavedVerse(sessionId, parsed.data);
      res.status(201).json(verse);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update a saved verse (note) — verifies session ownership before mutating
  app.patch('/api/sunday-room/sessions/:id/verses/:verseId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    const verseId = parseInt(req.params.verseId, 10);
    if (isNaN(sessionId) || isNaN(verseId)) return res.status(400).json({ error: 'Invalid id' });
    const schema = z.object({
      note: z.string().optional().nullable(),
      tag: z.string().optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
    try {
      const session = await storage.getSundaySession(userId, sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });
      const verse = await storage.updateSundaySavedVerse(sessionId, verseId, parsed.data);
      if (!verse) return res.status(404).json({ error: 'Verse not found' });
      res.json(verse);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Delete a saved verse — verifies session ownership before mutating
  app.delete('/api/sunday-room/sessions/:id/verses/:verseId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    const verseId = parseInt(req.params.verseId, 10);
    if (isNaN(sessionId) || isNaN(verseId)) return res.status(400).json({ error: 'Invalid id' });
    try {
      const session = await storage.getSundaySession(userId, sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });
      await storage.deleteSundaySavedVerse(sessionId, verseId);
      res.status(204).end();
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Generate AI recap for a session
  app.post('/api/sunday-room/sessions/:id/recap', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const userId = (req.user as any).claims.sub;
    const sessionId = parseInt(req.params.id, 10);
    if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session id' });
    try {
      const session = await storage.getSundaySession(userId, sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });
      const verses = await storage.getSundaySavedVerses(sessionId);

      const versesSummary = verses.map(v => `${v.reference}: "${v.text}"${v.note ? ` (Note: ${v.note})` : ''}`).join('\n');
      const prompt = `You are a thoughtful, Spirit-led pastor's aide. A worshipper attended a church service${session.churchName ? ` at "${session.churchName}"` : ''}${session.messageTitle ? ` with message titled "${session.messageTitle}"` : ''}${session.pastorName ? ` by ${session.pastorName}` : ''} and saved the following verses:

${versesSummary}${session.notes ? `\n\nTheir personal notes: "${session.notes}"` : ''}

Please write a brief, warm, devotional recap of this service in exactly four sections. Format each section with a heading on its own line followed by the content. Use these exact headings:

WHAT WAS PREACHED
KEY THEMES
CARRY THIS INTO THE WEEK
PRAYER

Keep each section concise (2-4 sentences). Write in second person ("you", "your"). The tone should be reverent, warm, and encouraging.`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 600,
        temperature: 0.7,
      });

      const text = completion.choices[0]?.message?.content || '';

      // Parse sections
      const parseSection = (heading: string, next: string | null): string => {
        const pattern = new RegExp(`${heading}\\s*\\n([\\s\\S]*?)(?=${next ? next + '\\s*\\n' : '$'})`, 'i');
        const m = text.match(pattern);
        return m ? m[1].trim() : '';
      };

      const summary = parseSection('WHAT WAS PREACHED', 'KEY THEMES');
      const themes = parseSection('KEY THEMES', 'CARRY THIS INTO THE WEEK');
      const weeklyAction = parseSection('CARRY THIS INTO THE WEEK', 'PRAYER');
      const prayer = parseSection('PRAYER', null);

      const updated = await storage.updateSundaySession(userId, sessionId, { summary, themes, weeklyAction, prayer });
      res.json({ summary, themes, weeklyAction, prayer, session: updated });
    } catch (err: any) {
      console.error('[SundayRoom] Recap error:', err.message);
      res.status(500).json({ error: 'Failed to generate recap' });
    }
  });

  // ===================== END SUNDAY ROOM ROUTES =====================

}