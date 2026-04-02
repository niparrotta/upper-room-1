import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupWebSocketServer, sendToUser, sendToUsers, createWsToken } from "./ws";
import type { LeaderboardEntry } from "@shared/schema";
import { READING_PLAN, READING_PLAN_START_DATE } from "../client/src/lib/readingPlan";
import { notifications as notificationsTable, institutions as institutionsTable, institutionMemberships as institutionMembershipsTable, userSettings as userSettingsTable } from "@shared/schema";
import { db } from "./db";
import { sql, eq, and } from "drizzle-orm";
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
import { sendSocialNotification, isApnsConfigured } from "./pushNotifications";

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

// Session SSE clients: code -> Set of connected clients
const sessionClients = new Map<string, Set<import("express").Response>>();

function broadcastToSession(code: string, data: any) {
  const clients = sessionClients.get(code);
  if (!clients || clients.size === 0) return;
  const msg = `data: ${JSON.stringify(data)}\n\n`;
  for (const client of Array.from(clients)) {
    try {
      client.write(msg);
    } catch {
      clients.delete(client);
    }
  }
}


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
  planType: z.enum(['community', 'personal']).optional(),
  personalPlanStartBook: z.string().nullable().optional(),
  personalPlanStartChapter: z.number().int().min(1).optional(),
  personalPlanStartDate: z.string().nullable().optional(),
  personalPlanCurrentBook: z.string().nullable().optional(),
  personalPlanCurrentChapter: z.number().int().min(1).optional(),
  whatsappBannerDismissed: z.boolean().optional(),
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
    // TEMP: one-time cleanup of rapid-fire duplicate rows for user 56718826 (Mar 27 2026)
    return db.execute(sql`DELETE FROM scripture_progress WHERE id IN (21327,21328,21329,21330,21331,21332,21333,21334,21335,21336,21337,21338,21339)`).then(r => {
      const count = Number((r as any).rowCount ?? 0);
      if (count > 0) console.log(`[startup] One-time cleanup: removed ${count} duplicate rows for user 56718826`);
    });
  }).then(() => {
    // Clean up stuck-chapter rows from iOS screen-lock bug (Mar 2026) before backfill
    return storage.cleanupStuckChapterRows();
  }).then(result => {
    if (result.deletedCount > 0) {
      console.log(`[startup] Stuck-chapter cleanup: removed ${result.deletedCount} rows from iOS screen-lock bug`);
    }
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
    const { displayName, username, bio, profileImageUrl } = req.body;
    const profile = await storage.updateProfile(userId, {
      ...(displayName !== undefined && displayName !== '' && { displayName }),
      ...(username !== undefined && { username }),
      ...(bio !== undefined && { bio }),
      ...(profileImageUrl !== undefined && { profileImageUrl }),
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

      // When the user picks a new personal plan start book, stamp today as the
      // plan start date so the fixed daily schedule resets from today.
      // Use the client-supplied local date (req.body.localDate) to avoid UTC offset bugs.
      if (validatedData.personalPlanStartBook && !validatedData.personalPlanStartDate) {
        const rawLocalDate = (req.body as any).localDate;
        const today = (rawLocalDate && /^\d{4}-\d{2}-\d{2}$/.test(rawLocalDate))
          ? rawLocalDate
          : new Date().toISOString().split('T')[0];
        await storage.updateUserSettings(userId, { personalPlanStartDate: today });
        storage.syncCycleStartBook(userId, validatedData.personalPlanStartBook).catch(() => {});
      } else if (validatedData.personalPlanStartBook) {
        storage.syncCycleStartBook(userId, validatedData.personalPlanStartBook).catch(() => {});
      }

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

  // ==================== LISTEN TOGETHER SESSION ROUTES ====================

  // Participant count = host (1) + rows in session_participants table (excludes host).
  // SSE sessionClients is used only for broadcasting, never for counting.
  async function getSessionCount(session: { id: number }): Promise<number> {
    const participantRows = await storage.getSessionParticipantCount(session.id);
    return 1 + participantRows; // 1 for host, rest from DB
  }

  // POST /api/sessions — create a new listening session (host)
  app.post('/api/sessions', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: 'Unauthorized' });
    const userId = (req.user as any).claims.sub as string;
    const { currentTrack, isPlaying, positionSeconds } = req.body as {
      currentTrack?: Record<string, unknown> | null;
      isPlaying?: boolean;
      positionSeconds?: number;
    };
    try {
      const existing = await storage.getActiveSessionForHost(userId);
      if (existing) {
        broadcastToSession(existing.code, { type: 'ended' });
        sessionClients.delete(existing.code);
        await storage.deleteListeningSession(existing.code);
      }
      const session = await storage.createListeningSession(
        userId,
        currentTrack ?? null,
        isPlaying ?? false,
        positionSeconds ?? 0,
      );
      // Real-time: notify friends that a room is live (fire-and-forget)
      storage.getFriends(userId).then(async (friendRows) => {
        if (friendRows.length === 0) return;
        const hostInfo = await storage.getBasicUserInfo(userId);
        const friendIds = friendRows.map((f: any) => f.userId === userId ? f.friendId : f.userId);
        sendToUsers(friendIds, {
          type: 'session_live',
          hostUserId: userId,
          hostName: hostInfo?.displayName || 'Someone',
          code: session.code,
        });
      }).catch(() => {});
      res.json({ code: session.code, sessionId: session.id });
    } catch (err) {
      console.error('[sessions] create error:', err);
      res.status(500).json({ message: 'Failed to create session' });
    }
  });

  // GET /api/sessions/my — must come before /:code to avoid route shadowing
  app.get('/api/sessions/my', async (req, res) => {
    if (!req.isAuthenticated()) return res.json({ session: null });
    const userId = (req.user as any).claims.sub as string;
    try {
      const session = await storage.getActiveSessionForHost(userId);
      if (!session) return res.json({ session: null });
      const participantCount = await getSessionCount(session);
      res.json({
        session: {
          code: session.code,
          sessionId: session.id,
          currentTrack: session.currentTrack,
          isPlaying: session.isPlaying,
          positionSeconds: session.positionSeconds,
          participantCount,
        }
      });
    } catch {
      res.json({ session: null });
    }
  });

  // GET /api/sessions/friends-live — friends with active listening sessions
  app.get('/api/sessions/friends-live', async (req, res) => {
    if (!req.isAuthenticated()) return res.json([]);
    const userId = (req.user as any).claims.sub as string;
    try {
      const friendRows = await storage.getFriends(userId);
      const liveFriends: { userId: string; code: string; displayName: string }[] = [];
      for (const row of friendRows) {
        const friendUserId = row.userId === userId ? row.friendId : row.userId;
        const session = await storage.getActiveSessionForHost(friendUserId);
        if (session) {
          const profile = await storage.getBasicUserInfo(friendUserId);
          liveFriends.push({
            userId: friendUserId,
            code: session.code,
            displayName: (profile as any)?.displayName || (profile as any)?.username || 'Someone',
          });
        }
      }
      res.json(liveFriends);
    } catch {
      res.json([]);
    }
  });

  // GET /api/sessions/:code — get session state
  app.get('/api/sessions/:code', async (req, res) => {
    const { code } = req.params;
    try {
      const session = await storage.getListeningSession(code.toUpperCase());
      if (!session) return res.status(404).json({ message: 'Session not found or expired' });
      const hostInfo = await storage.getBasicUserInfo(session.hostUserId);
      const participantCount = await getSessionCount(session);
      res.json({
        code: session.code,
        sessionId: session.id,
        hostUserId: session.hostUserId,
        hostDisplayName: hostInfo?.displayName || 'Someone',
        hostAvatarUrl: hostInfo?.profileImage || null,
        currentTrack: session.currentTrack,
        isPlaying: session.isPlaying,
        positionSeconds: session.positionSeconds,
        participantCount,
      });
    } catch (err) {
      res.status(500).json({ message: 'Failed to get session' });
    }
  });

  // POST /api/sessions/:code/join — join as participant
  app.post('/api/sessions/:code/join', async (req, res) => {
    const { code } = req.params;
    const userId = req.isAuthenticated() ? ((req.user as any).claims.sub as string) : null;
    const guestToken = (req.body as { guestToken?: string }).guestToken;
    try {
      const session = await storage.getListeningSession(code.toUpperCase());
      if (!session) return res.status(404).json({ message: 'Session not found or expired' });
      await storage.addSessionParticipant(session.id, userId, guestToken);
      await storage.updateSessionState(code.toUpperCase(), {});
      const hostInfo = await storage.getBasicUserInfo(session.hostUserId);
      const participantCount = await getSessionCount(session);
      broadcastToSession(session.code, { type: 'participants', count: participantCount });
      res.json({
        code: session.code,
        sessionId: session.id,
        hostDisplayName: hostInfo?.displayName || 'Someone',
        hostAvatarUrl: hostInfo?.profileImage || null,
        currentTrack: session.currentTrack,
        isPlaying: session.isPlaying,
        positionSeconds: session.positionSeconds,
        participantCount,
      });
    } catch (err) {
      res.status(500).json({ message: 'Failed to join session' });
    }
  });

  // POST /api/sessions/:code/state — host updates play state
  app.post('/api/sessions/:code/state', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: 'Unauthorized' });
    const userId = (req.user as any).claims.sub as string;
    const { code } = req.params;
    const { currentTrack, isPlaying, positionSeconds } = req.body as {
      currentTrack?: Record<string, unknown> | null;
      isPlaying?: boolean;
      positionSeconds?: number;
    };
    try {
      const session = await storage.getListeningSession(code.toUpperCase());
      if (!session) return res.status(404).json({ message: 'Session not found' });
      if (session.hostUserId !== userId) return res.status(403).json({ message: 'Not the host' });
      const update: { currentTrack?: Record<string, unknown> | null; isPlaying?: boolean; positionSeconds?: number } = {};
      if (currentTrack !== undefined) update.currentTrack = currentTrack;
      if (isPlaying !== undefined) update.isPlaying = isPlaying;
      if (positionSeconds !== undefined) update.positionSeconds = Math.floor(positionSeconds);
      await storage.updateSessionState(code.toUpperCase(), update);
      const participantCount = await getSessionCount(session);
      broadcastToSession(code.toUpperCase(), {
        type: 'state',
        currentTrack: currentTrack ?? session.currentTrack,
        isPlaying: isPlaying ?? session.isPlaying,
        positionSeconds: update.positionSeconds ?? session.positionSeconds,
        participantCount,
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ message: 'Failed to update session state' });
    }
  });

  // GET /api/sessions/:code/stream — SSE for all session members (host + participants)
  app.get('/api/sessions/:code/stream', async (req, res) => {
    const { code } = req.params;
    const upperCode = code.toUpperCase();
    const session = await storage.getListeningSession(upperCode).catch(() => null);
    if (!session) {
      res.status(404).json({ message: 'Session not found' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    if (!sessionClients.has(upperCode)) sessionClients.set(upperCode, new Set());
    sessionClients.get(upperCode)!.add(res);

    // Compute count from DB (authoritative)
    const participantCount = await getSessionCount(session);
    res.write(`data: ${JSON.stringify({
      type: 'state',
      currentTrack: session.currentTrack,
      isPlaying: session.isPlaying,
      positionSeconds: session.positionSeconds,
      participantCount,
    })}\n\n`);
    broadcastToSession(upperCode, { type: 'participants', count: participantCount });

    const keepAlive = setInterval(() => {
      try { res.write(': ping\n\n'); } catch { clearInterval(keepAlive); }
    }, 25000);

    req.on('close', async () => {
      clearInterval(keepAlive);
      const clients = sessionClients.get(upperCode);
      if (clients) {
        clients.delete(res);
        if (clients.size === 0) sessionClients.delete(upperCode);
      }
      // Refresh count from DB after disconnect
      try {
        const freshSession = await storage.getListeningSession(upperCode);
        if (freshSession) {
          const newCount = await getSessionCount(freshSession);
          broadcastToSession(upperCode, { type: 'participants', count: newCount });
        }
      } catch { /* ignore */ }
    });
  });

  // DELETE /api/sessions/:code — host ends session
  app.delete('/api/sessions/:code', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: 'Unauthorized' });
    const userId = (req.user as any).claims.sub as string;
    const { code } = req.params;
    try {
      const session = await storage.getListeningSession(code.toUpperCase());
      if (!session) return res.status(404).json({ message: 'Session not found' });
      if (session.hostUserId !== userId) return res.status(403).json({ message: 'Not the host' });
      broadcastToSession(code.toUpperCase(), { type: 'ended' });
      sessionClients.delete(code.toUpperCase());
      await storage.deleteListeningSession(code.toUpperCase());
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ message: 'Failed to end session' });
    }
  });

  // POST /api/sessions/:code/ping — participant heartbeat to signal liveness
  app.post('/api/sessions/:code/ping', async (req, res) => {
    const { code } = req.params;
    const userId = req.isAuthenticated() ? ((req.user as any).claims.sub as string) : null;
    const guestToken = (req.body as { guestToken?: string } | undefined)?.guestToken;
    try {
      const session = await storage.getListeningSession(code.toUpperCase());
      if (session) {
        await storage.pingSessionParticipant(session.id, userId, guestToken);
        const count = await getSessionCount(session);
        broadcastToSession(code.toUpperCase(), { type: 'participants', count });
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  // POST /api/sessions/:code/leave — participant leaves
  app.post('/api/sessions/:code/leave', async (req, res) => {
    const { code } = req.params;
    const userId = req.isAuthenticated() ? ((req.user as any).claims.sub as string) : null;
    const guestToken = (req.body as { guestToken?: string } | undefined)?.guestToken;
    try {
      const session = await storage.getListeningSession(code.toUpperCase());
      if (session) {
        await storage.removeSessionParticipant(session.id, userId, guestToken);
        const newCount = await getSessionCount(session);
        broadcastToSession(code.toUpperCase(), { type: 'participants', count: newCount });
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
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
      
      const verses = await iqBible.getChapter(bookId, chapterNum, versionId);
      
      if (!verses || verses.length === 0) {
        return res.status(404).json({ error: 'Chapter not found' });
      }
      
      const content = verses.map(v => `${v.v}. ${v.t}`).join('\n');
      const versionName = versionId === 'rv1909' ? 'Reina-Valera 1909' : 'King James Version';
      
      res.json({
        id: chapterId,
        content,
        reference: `${bookName} ${chapterNum}`,
        copyright: `${versionName} - Public Domain`
      });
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
  app.get('/api/bible/audio/:bookName/:chapter', async (req, res) => {
    try {
      const { bookName, chapter } = req.params;
      const chapterNum = parseInt(chapter, 10);
      
      if (isNaN(chapterNum)) {
        return res.status(400).json({ error: 'Invalid chapter number' });
      }

      // Convert book name to IQ Bible book ID
      const bookId = iqBible.getBookId(bookName);
      if (!bookId) {
        return res.status(400).json({ error: `Unknown book: ${bookName}` });
      }

      // Check if IQ Bible API is configured
      if (!iqBible.isConfigured()) {
        return res.status(503).json({ error: 'Audio Bible API not configured' });
      }

      // Get audio URL from IQ Bible
      const rawAudioUrl = await iqBible.getAudioNarration(bookId, chapterNum);
      
      if (!rawAudioUrl) {
        return res.status(404).json({ error: 'Audio not available for this chapter' });
      }

      // Use proxied URL for external audio to avoid CORS issues on iOS
      const audioUrl = `/api/audio-proxy?url=${encodeURIComponent(rawAudioUrl)}`;
      
      res.json({ audioUrl, bookId, chapter: chapterNum });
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

      // Use proxied URL for external audio to avoid CORS issues on iOS
      const proxiedAudioUrl = audioUrl ? `/api/audio-proxy?url=${encodeURIComponent(audioUrl)}` : null;
      
      res.json({ 
        audioUrl: proxiedAudioUrl, 
        textContent,
        verses: verses || [],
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
    const { token, platform = 'ios' } = req.body;
    if (!token || typeof token !== 'string') return res.status(400).json({ error: 'token required' });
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

  // Admin: send a push notification to a specific user
  app.post('/api/push/send', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const requester = (req.user as any).claims;
    if (!requester.isAdmin) return res.status(403).json({ error: 'Forbidden' });
    const { userId, title, body, path } = req.body;
    if (!userId || !title || !body) return res.status(400).json({ error: 'userId, title, body required' });
    try {
      const { sendPushToUser } = await import('./pushNotifications');
      await sendPushToUser(userId, { title, body, data: path ? { path } : undefined });
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // APNs status check (admin)
  app.get('/api/push/status', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const requester = (req.user as any).claims;
    if (!requester.isAdmin) return res.status(403).json({ error: 'Forbidden' });
    res.json({ apnsConfigured: isApnsConfigured() });
  });

  // Privacy-safe contacts matching — accepts SHA-256 hashed emails, never stores raw contacts
  app.post('/api/social/contacts-match', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const currentUserId = (req.user as any).claims.sub;
    const { emailHashes } = req.body;
    if (!Array.isArray(emailHashes)) return res.status(400).json({ error: 'emailHashes must be an array' });
    if (emailHashes.length > 500) return res.status(400).json({ error: 'Too many hashes (max 500)' });
    try {
      const matched = await storage.matchContactsByEmailHashes(emailHashes, currentUserId);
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
      // Notify the receiver only - never notify the sender
      if (toUserId !== fromUserId) {
        const senderInfo = await storage.getFriendProgressView(toUserId, fromUserId);
        const senderName = senderInfo?.displayName || 'Someone';
        await storage.createNotification(toUserId, 'friend_request', fromUserId, senderName);
        sendSocialNotification(toUserId, 'The Upper Room', `${senderName} sent you a friend request`, '/friends').catch(() => {});
        // Real-time: push event to the recipient instantly
        sendToUser(toUserId, { type: 'friend_request', fromUserId, fromName: senderName });
      }
      res.json(friend);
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
      if (status === 'accepted') {
        // Notify the original requester only - never notify the person who just accepted
        if (updated.userId !== updated.friendId) {
          const recipientInfo = await storage.getFriendProgressView(updated.friendId, updated.userId);
          const acceptorName = recipientInfo?.displayName || 'Someone';
          await storage.createNotification(updated.userId, 'friend_accepted', updated.friendId, acceptorName);
          sendSocialNotification(updated.userId, 'The Upper Room', `${acceptorName} accepted your friend request`, '/friends').catch(() => {});
          // Real-time: notify requester of acceptance; also notify acceptor so their friends list refreshes
          sendToUser(updated.userId, { type: 'friend_accepted', fromUserId: updated.friendId, fromName: acceptorName });
          sendToUser(currentUserId, { type: 'friend_accepted', fromUserId: updated.userId, fromName: '' });
        }
      } else {
        // Notify the original requester that their request was declined
        if (updated.userId !== updated.friendId) {
          sendToUser(updated.userId, { type: 'friend_declined', fromUserId: updated.friendId });
        }
      }
      res.json(updated);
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
        sendSocialNotification(toUserId, senderName, translatedMsg, '/friends').catch(() => {});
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
    const { allowFindByEmail, allowFindByUsername, showProgressToFriends, allowEncouragement, muteEncouragements, socialFeaturesEnabled } = req.body;
    try {
      const updated = await storage.updateUserSettings(userId, {
        allowFindByEmail,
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
    const { verseText, bookName, chapter, verseReference, note } = req.body;
    if (!verseText || !bookName || !chapter || !verseReference) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    try {
      const collections = await storage.getOrCreateDefaultCollections(userId);
      const insightNames = ['HIS MESSAGE TO ME', 'His Messages to Me', 'His Message to Me', 'What God Showed Me'];
      const insightCol = collections.find(c => insightNames.includes(c.name)) ?? collections[collections.length - 1];
      const verse = await storage.saveVerse(userId, insightCol.id, String(verseText), String(bookName), Number(chapter), String(verseReference), note ? String(note) : null);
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
    const { scriptureReference, bookName, chapter, questionText } = req.body;
    if (!questionText) {
      return res.status(400).json({ error: 'questionText is required' });
    }
    try {
      const q = await storage.createScriptureQuestion(userId, {
        scriptureReference: scriptureReference || '',
        bookName: bookName || '',
        chapter: Number(chapter) || 0,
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
    const { answerText, status } = req.body;
    try {
      const q = await storage.updateScriptureQuestion(userId, Number(req.params.id), { answerText, status });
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

  // ─── Institution Routes ────────────────────────────────────────────────────

  const institutionRoomClients = new Map<number, Set<any>>(); // roomId -> SSE clients

  function broadcastToRoom(roomId: number, data: object) {
    const clients = institutionRoomClients.get(roomId);
    if (!clients) return;
    const payload = `data: ${JSON.stringify(data)}\n\n`;
    clients.forEach(res => { try { res.write(payload); } catch {} });
  }

  function slugify(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  }

  // List / search institutions
  app.get('/api/institutions', async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const list = await storage.listInstitutions(search, 40);
      res.json(list);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // My institutions
  app.get('/api/institutions/my', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const list = await storage.getMyInstitutions(userId);
      res.json(list);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Create institution
  app.post('/api/institutions', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const callingUser = await storage.getUser(userId);
      if (!callingUser?.isAdmin) {
        return res.status(403).json({ error: 'Institution creation is managed by the platform.' });
      }
      const { name, type, bio, location } = req.body;
      if (!name || !type) return res.status(400).json({ error: 'name and type are required' });
      let slug = slugify(name);
      const existing = await storage.getInstitutionBySlug(slug);
      if (existing) slug = slug + '-' + Date.now().toString(36);
      const inst = await storage.createInstitution({ name, slug, type, bio, location, createdByUserId: userId });
      const withStats = await storage.getInstitutionById(inst.id, userId);
      res.status(201).json(withStats);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Self-serve institution creation (called from onboarding)
  app.post('/api/institutions/self-serve', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const { name, type, location } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ error: 'Institution name is required' });
      }
      const VALID_TYPES = ['church', 'school', 'ministry', 'retreat', 'organization'];
      if (!type || !VALID_TYPES.includes(type)) {
        return res.status(400).json({ error: `Institution type must be one of: ${VALID_TYPES.join(', ')}` });
      }

      // Build initial slug; append timestamp if already taken
      let slug = slugify(name.trim()) || 'institution-' + Date.now().toString(36);
      if (await storage.getInstitutionBySlug(slug)) slug = slug + '-' + Date.now().toString(36);

      // Helper: run the full creation inside a DB transaction.
      // SELECT...FOR UPDATE on the user row serializes concurrent requests at the DB level.
      // Returns the new institution id.
      const runCreationTx = async (txSlug: string): Promise<number> => {
        let newInstId = 0;
        await db.transaction(async (tx) => {
          // Row-level lock — prevents TOCTOU race for same user
          await tx.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);
          // Authoritative ownership check inside the locked transaction
          const ownerRows = await tx.select({ id: institutionMembershipsTable.id })
            .from(institutionMembershipsTable)
            .where(and(eq(institutionMembershipsTable.userId, userId), eq(institutionMembershipsTable.role, 'owner')));
          if (ownerRows.length > 0) throw Object.assign(new Error('ALREADY_OWNER'), { status: 409 });
          const [inst] = await tx.insert(institutionsTable).values({
            name: name.trim(), slug: txSlug, type,
            location: location?.trim() || null, createdByUserId: userId,
          }).returning();
          newInstId = inst.id;
          await tx.insert(institutionMembershipsTable).values({ institutionId: inst.id, userId, role: 'owner' });
          await tx.update(users).set({ isInstitutional: true }).where(eq(users.id, userId));
          // Upsert user_settings — creates the row if it doesn't exist yet
          await tx.insert(userSettingsTable).values({ userId, onboardingComplete: true })
            .onConflictDoUpdate({ target: userSettingsTable.userId, set: { onboardingComplete: true, updatedAt: new Date() } });
        });
        return newInstId;
      };

      let instId: number;
      try {
        instId = await runCreationTx(slug);
      } catch (txErr: any) {
        if (txErr.status === 409 || txErr.message === 'ALREADY_OWNER') {
          return res.status(409).json({ error: 'You already own an institution.' });
        }
        // Unique slug constraint violation — retry once with a new suffix
        if (txErr.code === '23505') {
          slug = slug + '-' + Date.now().toString(36);
          instId = await runCreationTx(slug);
        } else {
          throw txErr;
        }
      }

      const withStats = await storage.getInstitutionById(instId, userId);
      res.status(201).json({ slug: withStats?.slug, ...withStats });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Get institution by slug
  app.get('/api/institutions/:slug', async (req: any, res) => {
    try {
      const userId = req.isAuthenticated() ? req.user.claims.sub : undefined;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Institution not found' });
      res.json(inst);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Update institution
  app.patch('/api/institutions/:slug', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      if (inst.userRole !== 'owner' && inst.userRole !== 'admin') return res.status(403).json({ error: 'Forbidden' });
      const { name, bio, location, type, profileImageUrl, coverImageUrl } = req.body;
      const updated = await storage.updateInstitution(inst.id, { name, bio, location, type, profileImageUrl, coverImageUrl });
      res.json(updated);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Join institution
  app.post('/api/institutions/:slug/join', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const membership = await storage.joinInstitution(inst.id, userId);
      res.json(membership);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Leave institution
  app.post('/api/institutions/:slug/leave', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      if (inst.userRole === 'owner') return res.status(400).json({ error: 'Owner cannot leave. Transfer ownership first.' });
      await storage.leaveInstitution(inst.id, userId);
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Get members
  app.get('/api/institutions/:slug/members', async (req: any, res) => {
    try {
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const members = await storage.getMembers(inst.id);
      res.json(members);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Update member role (owner/admin only)
  app.patch('/api/institutions/:slug/members/:targetUserId/role', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      if (inst.userRole !== 'owner' && inst.userRole !== 'admin') return res.status(403).json({ error: 'Forbidden' });
      const { role } = req.body;
      if (!['admin', 'member'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
      await storage.updateMemberRole(inst.id, req.params.targetUserId, role);
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── Institution Room routes ────────────────────────────────────────────────

  // Get active room
  app.get('/api/institutions/:slug/room', async (req: any, res) => {
    try {
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const room = await storage.getActiveRoom(inst.id);
      res.json(room ?? null);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Start a room (admin/owner only)
  app.post('/api/institutions/:slug/room', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      if (inst.userRole !== 'owner' && inst.userRole !== 'admin') return res.status(403).json({ error: 'Forbidden' });
      const { streamType, track } = req.body;
      const room = await storage.startRoom(inst.id, userId, streamType ?? 'today', track ?? null);
      broadcastToRoom(room.id, { type: 'started', room });
      res.status(201).json(room);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // End a room
  app.delete('/api/institutions/:slug/room', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      if (inst.userRole !== 'owner' && inst.userRole !== 'admin') return res.status(403).json({ error: 'Forbidden' });
      const room = await storage.getActiveRoom(inst.id);
      if (!room) return res.status(404).json({ error: 'No active room' });
      await storage.endRoom(room.id, inst.id);
      broadcastToRoom(room.id, { type: 'ended' });
      institutionRoomClients.delete(room.id);
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Join the live room
  app.post('/api/institutions/:slug/room/join', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const room = await storage.getActiveRoom(inst.id);
      if (!room) return res.status(404).json({ error: 'No active room' });
      await storage.joinRoom(room.id, userId);
      const participants = await storage.getActiveParticipants(room.id);
      broadcastToRoom(room.id, { type: 'participants', count: participants.length });
      res.json({ room, participantCount: participants.length });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Leave the live room
  app.post('/api/institutions/:slug/room/leave', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const room = await storage.getActiveRoom(inst.id);
      if (room) {
        await storage.leaveRoom(room.id, userId);
        const participants = await storage.getActiveParticipants(room.id);
        broadcastToRoom(room.id, { type: 'participants', count: participants.length });
      }
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Update room state (admin/owner only)
  app.post('/api/institutions/:slug/room/state', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      if (inst.userRole !== 'owner' && inst.userRole !== 'admin') return res.status(403).json({ error: 'Forbidden' });
      const room = await storage.getActiveRoom(inst.id);
      if (!room) return res.status(404).json({ error: 'No active room' });
      const { track, isPlaying, positionSeconds } = req.body;
      const updated = await storage.updateRoomState(room.id, track ?? null, !!isPlaying, positionSeconds ?? 0);
      broadcastToRoom(room.id, { type: 'state', track, isPlaying, positionSeconds });
      res.json(updated);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Ping (heartbeat to maintain presence)
  app.post('/api/institutions/:slug/room/ping', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const room = await storage.getActiveRoom(inst.id);
      if (room) await storage.pingRoom(room.id, userId);
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // SSE stream for room sync
  app.get('/api/institutions/:slug/room/stream', async (req: any, res) => {
    try {
      const userId = req.isAuthenticated() ? req.user.claims.sub : null;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const room = await storage.getActiveRoom(inst.id);
      if (!room) return res.status(404).json({ error: 'No active room' });

      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      });

      if (!institutionRoomClients.has(room.id)) institutionRoomClients.set(room.id, new Set());
      institutionRoomClients.get(room.id)!.add(res);

      // Send current state immediately
      res.write(`data: ${JSON.stringify({ type: 'state', track: room.currentTrack, isPlaying: room.isPlaying, positionSeconds: room.positionSeconds })}\n\n`);

      const keepAlive = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 25_000);

      req.on('close', () => {
        clearInterval(keepAlive);
        const clients = institutionRoomClients.get(room.id);
        if (clients) { clients.delete(res); if (clients.size === 0) institutionRoomClients.delete(room.id); }
        if (userId) storage.leaveRoom(room.id, userId).catch(() => {});
      });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Log institution listening time (separate from personal)
  app.post('/api/institutions/:slug/room/listening', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const room = await storage.getActiveRoom(inst.id);
      const { durationSeconds } = req.body;
      if (typeof durationSeconds !== 'number' || durationSeconds < 10) return res.json({ ok: true });
      await storage.logInstitutionListening(inst.id, room?.id ?? 0, userId, durationSeconds);
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Community Board — list posts
  app.get('/api/institutions/:slug/posts', async (req: any, res) => {
    try {
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const userId = req.isAuthenticated() ? req.user?.claims?.sub : undefined;
      const posts = await (storage as any).getInstitutionPosts(inst.id, userId);
      res.json(posts);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Community Board — create post
  app.post('/api/institutions/:slug/posts', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const membership = await storage.getMembership(inst.id, userId);
      if (!membership) return res.status(403).json({ error: 'Must be a member to post' });
      const { type, text, scriptureReference, scriptureText } = req.body;
      if (!text || typeof text !== 'string' || text.trim().length === 0) return res.status(400).json({ error: 'Text required' });
      // Only admins/owners can post announcements
      if (type === 'announcement' && membership.role !== 'owner' && membership.role !== 'admin') {
        return res.status(403).json({ error: 'Only admins can post announcements' });
      }
      const validTypes = ['announcement', 'scripture', 'encouragement'];
      const postType = validTypes.includes(type) ? type : 'encouragement';
      const post = await (storage as any).createInstitutionPost({ institutionId: inst.id, authorUserId: userId, type: postType, text: text.trim(), scriptureReference, scriptureText });
      // Real-time: notify other members that a new post was made (fire-and-forget)
      storage.getMembers(inst.id).then((members) => {
        const otherIds = members.filter((m) => m.userId !== userId).map((m) => m.userId);
        if (otherIds.length > 0) {
          sendToUsers(otherIds, { type: 'institution_post', institutionSlug: req.params.slug, institutionId: inst.id, postId: post.id });
        }
      }).catch(() => {});
      res.json(post);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Community Board — delete post
  app.delete('/api/institutions/:slug/posts/:postId', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug, userId);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const postId = parseInt(req.params.postId);
      const isAdminOrOwner = inst.userRole === 'owner' || inst.userRole === 'admin';
      // Fetch post to check ownership
      const posts = await (storage as any).getInstitutionPosts(inst.id, userId);
      const post = posts.find((p: any) => p.id === postId);
      if (!post) return res.status(404).json({ error: 'Post not found' });
      if (post.authorUserId !== userId && !isAdminOrOwner) return res.status(403).json({ error: 'Not allowed' });
      await (storage as any).deleteInstitutionPost(postId);
      res.json({ ok: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // Community Board — amen toggle
  app.post('/api/institutions/:slug/posts/:postId/amen', async (req: any, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const userId = req.user.claims.sub;
      const inst = await storage.getInstitutionBySlug(req.params.slug);
      if (!inst) return res.status(404).json({ error: 'Not found' });
      const postId = parseInt(req.params.postId);
      const result = await (storage as any).toggleInstitutionPostAmen(postId, userId);
      // Real-time: notify all members so amen counts refresh (fire-and-forget)
      storage.getMembers(inst.id).then((members) => {
        const otherIds = members.filter((m: any) => m.userId !== userId).map((m: any) => m.userId);
        if (otherIds.length > 0) {
          sendToUsers(otherIds, { type: 'institution_amen', institutionSlug: req.params.slug, institutionId: inst.id, postId });
        }
      }).catch(() => {});
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
}