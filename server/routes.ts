import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { objectStorageClient } from "./replit_integrations/object_storage";
import { z } from "zod";
import { format } from "date-fns";
import OpenAI from "openai";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fetchBibleBooks, fetchBookChapters, fetchChapterContent, searchBible, fetchBibleVersions, getDefaultBibleIdForLanguage } from "./bible-api";
import * as elevenlabs from "./elevenlabs";
import * as iqBible from "./iq-bible-api";
import * as youversion from "./youversion-api";
import * as bollsBible from "./bolls-bible-api";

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

// Helper to list user meditation files in Object Storage
async function listUserMeditationFiles(userId: string): Promise<string[]> {
  try {
    const bucketName = getObjectStorageBucketName();
    const bucket = objectStorageClient.bucket(bucketName);
    const prefix = `user-meditations/${userId}/`;
    
    const [files] = await bucket.getFiles({ prefix });
    return files.map(f => f.name.replace(prefix, ''));
  } catch (err) {
    console.error('Error listing user meditation files:', err);
    return [];
  }
}

// Helper to delete user meditation files from Object Storage
async function deleteUserMeditationFiles(userId: string): Promise<void> {
  try {
    const bucketName = getObjectStorageBucketName();
    const bucket = objectStorageClient.bucket(bucketName);
    const prefix = `user-meditations/${userId}/`;
    
    const [files] = await bucket.getFiles({ prefix });
    for (const file of files) {
      await file.delete();
      console.log(`[ObjectStorage] Deleted: ${file.name}`);
    }
  } catch (err) {
    console.error('Error deleting user meditation files:', err);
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

// Configure multer for voice sample uploads
const voiceUploadStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads', 'voice-samples');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const user = req.user as any;
    const userId = user?.claims?.sub || 'unknown';
    const ext = path.extname(file.originalname);
    cb(null, `${userId}-${Date.now()}${ext}`);
  }
});

const voiceUpload = multer({
  storage: voiceUploadStorage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit for voice samples
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/mp3', 'audio/ogg',
      'audio/x-m4a', 'audio/mp4', 'audio/m4a', 'audio/aac', 'audio/x-wav',
      'audio/wave', 'audio/x-pn-wav', 'audio/flac', 'audio/x-flac'
    ];
    console.log('[VoiceUpload] Received file:', file.originalname, 'mimetype:', file.mimetype);
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      console.error('[VoiceUpload] Rejected file type:', file.mimetype);
      cb(new Error(`Invalid audio file type: ${file.mimetype}. Supported: mp3, wav, webm, m4a, ogg, aac, flac`));
    }
  }
});


// Zod schemas for validation
const userSettingsUpdateSchema = z.object({
  language: z.string().optional(),
  gender: z.string().optional(),
  bibleVersionId: z.string().optional(),
  notificationsEnabled: z.boolean().optional(),
  scriptureReminderEnabled: z.boolean().optional(),
  scriptureReminderTime: z.string().optional(),
  meditationReminderEnabled: z.boolean().optional(),
  meditationReminderTime: z.string().optional(),
  onboardingComplete: z.boolean().optional()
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
    
    const profile = await storage.updateProfile(userId, req.body);
    res.json(profile);
  });

  // Readings
  app.get(api.readings.today.path, async (req, res) => {
    const today = format(new Date(), 'yyyy-MM-dd');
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
    const username = user.claims.first_name || user.claims.email.split('@')[0] || "Anonymous";

    const { content } = api.messages.send.input.parse(req.body);
    const message = await storage.createMessage(userId, username, content);
    res.status(201).json(message);
  });

  // Courses
  app.get(api.courses.list.path, async (req, res) => {
    const courses = await storage.getCourses();
    res.json(courses);
  });

  // Progress Tracking
  app.post(api.progress.log.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      const data = api.progress.log.input.parse(req.body);
      
      if (data.type === 'scripture') {
        await storage.logScriptureProgress(userId, data.chapter || 'Unknown', data.durationSeconds);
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

    const progress = await storage.getUserProgress(userId);
    res.json(progress);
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

  // Public Events Route (no auth required)
  app.get(api.publicEvents.list.path, async (req, res) => {
    const events = await storage.getActiveWalkEvents();
    res.json(events);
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

  // Leaderboard (public)
  app.get('/api/leaderboard', async (req, res) => {
    try {
      const entries = await storage.getLeaderboard();
      res.json(entries);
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

  // Admin Voice Profile Management
  app.get('/api/admin/voice-profiles', requireAdmin, async (req, res) => {
    try {
      const profiles = await storage.getAllVoiceProfiles();
      res.json(profiles);
    } catch (err) {
      console.error('Error getting voice profiles:', err);
      res.status(500).json({ message: "Failed to get voice profiles" });
    }
  });

  app.delete('/api/admin/voice-profiles/:userId', requireAdmin, async (req, res) => {
    const { userId } = req.params;
    try {
      const profile = await storage.getVoiceProfile(userId);
      if (!profile) {
        return res.status(404).json({ message: "Voice profile not found" });
      }

      // Delete from ElevenLabs if cloned
      if (profile.elevenLabsVoiceId && profile.elevenLabsVoiceId !== 'placeholder_voice_id') {
        try {
          await elevenlabs.deleteVoice(profile.elevenLabsVoiceId);
        } catch (e) {
          console.error('Failed to delete voice from ElevenLabs:', e);
        }
      }

      // Delete voice sample files from disk
      const uploadDir = path.join(process.cwd(), 'uploads', 'voice-samples');
      if (fs.existsSync(uploadDir)) {
        const files = fs.readdirSync(uploadDir);
        for (const file of files) {
          if (file.startsWith(userId)) {
            fs.unlinkSync(path.join(uploadDir, file));
          }
        }
      }
      
      // Delete user's personalized meditation audio files from Object Storage
      console.log(`[Admin] Deleting meditation files from Object Storage for user ${userId}`);
      await deleteUserMeditationFiles(userId);

      // Delete the voice profile from database (also resets attempts since profile is deleted)
      await storage.deleteVoiceProfile(userId);

      res.json({ message: "Voice profile deleted successfully" });
    } catch (err) {
      console.error('Error deleting voice profile:', err);
      res.status(500).json({ message: "Failed to delete voice profile" });
    }
  });

  app.post('/api/admin/voice-profiles/:userId/reset-attempts', requireAdmin, async (req, res) => {
    const { userId } = req.params;
    try {
      const profile = await storage.getVoiceProfile(userId);
      if (!profile) {
        // No profile exists - nothing to reset, but allow admin to "pre-create" a fresh profile
        // This lets admins give users fresh attempts even if they never tried before
        return res.json({ message: "User has no voice profile yet. They can start fresh when they upload." });
      }

      // Reset the clone attempts to 0 only
      await storage.updateVoiceProfile(userId, { cloneAttempts: 0 });
      res.json({ message: "Voice clone attempts reset successfully" });
    } catch (err) {
      console.error('Error resetting voice attempts:', err);
      res.status(500).json({ message: "Failed to reset voice attempts" });
    }
  });

  // Public Library Routes (published content)
  app.get(api.publicVideos.list.path, async (req, res) => {
    try {
      // Get chapter videos for the Audio Bible library
      const chapterVideos = await storage.getAllChapterVideos();
      res.json(chapterVideos);
    } catch (err: any) {
      console.error('[library/videos] Error:', err);
      res.status(500).json({ message: "Failed to get library videos" });
    }
  });

  // User Inbox Routes
  app.get(api.userMessages.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    const messages = await storage.getUserMessages(userId);
    res.json(messages);
  });

  app.patch('/api/messages/:id/read', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    
    await storage.markMessageRead(Number(req.params.id));
    res.json({ success: true });
  });

  // Debug endpoint to check ElevenLabs API status
  app.get('/api/elevenlabs-status', async (req, res) => {
    try {
      const apiKey = process.env.ELEVENLABS_API_KEY;
      if (!apiKey) {
        return res.json({ configured: false, error: 'No API key found' });
      }
      
      const response = await fetch('https://api.elevenlabs.io/v1/user', {
        headers: { 'xi-api-key': apiKey }
      });
      
      if (!response.ok) {
        return res.json({ configured: true, valid: false, error: `API returned ${response.status}` });
      }
      
      const data = await response.json() as any;
      res.json({
        configured: true,
        valid: true,
        tier: data.subscription?.tier,
        characterCount: data.subscription?.character_count,
        characterLimit: data.subscription?.character_limit,
        keyPrefix: apiKey.substring(0, 10) + '...'
      });
    } catch (err: any) {
      res.json({ configured: true, valid: false, error: err.message });
    }
  });

  // Voice Profile Routes
  app.get('/api/voice-profile', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    const profile = await storage.getVoiceProfile(userId);
    res.json(profile || null);
  });

  app.post('/api/voice-profile/upload', voiceUpload.single('voiceSample'), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    const MAX_CLONE_ATTEMPTS = 2;

    try {
      if (!req.file) {
        return res.status(400).json({ message: "No audio file uploaded" });
      }

      // Check if profile exists, create if not
      let profile = await storage.getVoiceProfile(userId);
      if (!profile) {
        profile = await storage.createVoiceProfile(userId);
      }

      // Check if user has exceeded maximum clone attempts
      if ((profile.cloneAttempts ?? 0) >= MAX_CLONE_ATTEMPTS) {
        return res.status(403).json({ 
          message: "Maximum voice cloning attempts reached. Please contact support for help.",
          attemptsRemaining: 0
        });
      }

      // Increment clone attempts and update status to processing
      const newAttemptCount = (profile.cloneAttempts ?? 0) + 1;
      await storage.updateVoiceProfile(userId, { 
        status: 'processing',
        cloneAttempts: newAttemptCount
      });

      // Check if ElevenLabs is configured
      if (!elevenlabs.isConfigured()) {
        // Fallback to placeholder if not configured
        await storage.updateVoiceProfile(userId, { 
          status: 'ready',
          elevenLabsVoiceId: 'placeholder_voice_id' 
        });
        return res.json({ 
          success: true, 
          message: "Voice sample uploaded (demo mode).",
          attemptsRemaining: MAX_CLONE_ATTEMPTS - newAttemptCount
        });
      }

      // Clone voice using ElevenLabs API
      const userData = await storage.getUser(userId);
      const voiceName = `${userData?.firstName || 'User'} ${userId.slice(0, 6)}`;
      
      const result = await elevenlabs.cloneVoice(
        voiceName,
        req.file.path,
        `Cloned voice for The Upper Room user ${userId}`
      );

      await storage.updateVoiceProfile(userId, { 
        status: 'ready',
        elevenLabsVoiceId: result.voiceId 
      });

      // Voice cloning complete - meditation generation will be rebuilt
      setImmediate(async () => {
        try {
          console.log(`[VoiceCloning] Voice cloning complete for user ${userId}`);
        } catch (bgErr) {
          console.error(`[VoiceCloning] Background error for user ${userId}:`, bgErr);
        }
      });

      res.json({ 
        success: true, 
        message: "Voice cloned successfully!",
        attemptsRemaining: MAX_CLONE_ATTEMPTS - newAttemptCount
      });
    } catch (err) {
      console.error('Voice cloning error:', err);
      await storage.updateVoiceProfile(userId, { status: 'failed' });
      res.status(500).json({ message: "Failed to clone voice. Please try again." });
    }
  });

  // Delete voice profile to re-record (preserves clone attempts count)
  app.delete('/api/voice-profile', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      // Delete voice sample files from disk (files named userId-timestamp.ext)
      const uploadDir = path.join(process.cwd(), 'uploads', 'voice-samples');
      if (fs.existsSync(uploadDir)) {
        const files = fs.readdirSync(uploadDir);
        files.forEach(file => {
          if (file.startsWith(`${userId}-`)) {
            fs.unlinkSync(path.join(uploadDir, file));
          }
        });
      }
      
      // Delete user's personalized meditation audio files from Object Storage
      console.log(`[VoiceProfile] Deleting meditation files from Object Storage for user ${userId}`);
      await deleteUserMeditationFiles(userId);
      
      // Get profile to delete from ElevenLabs if needed
      const profile = await storage.getVoiceProfile(userId);
      if (profile) {
        // Try to delete from ElevenLabs but don't fail if voice doesn't exist
        if (profile.elevenLabsVoiceId && profile.elevenLabsVoiceId !== 'placeholder_voice_id') {
          try {
            const elevenlabs = await import('./elevenlabs');
            await elevenlabs.deleteVoice(profile.elevenLabsVoiceId);
          } catch (e) {
            console.log('[VoiceProfile] ElevenLabs voice may not exist, continuing with deletion');
          }
        }
        
        // Actually delete the voice profile from database
        await storage.deleteVoiceProfile(userId);
        console.log(`[VoiceProfile] Deleted profile for user ${userId}`);
      }
      
      res.json({ success: true, message: "Voice profile deleted" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to reset voice profile" });
    }
  });

  // Force reset voice profile - skips ElevenLabs API call entirely
  app.delete('/api/voice-profile/force-reset', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      console.log(`[VoiceProfile] Force reset for user ${userId}`);
      
      // Delete from Object Storage
      await deleteUserMeditationFiles(userId);
      
      // Delete from database directly without calling ElevenLabs
      await storage.deleteVoiceProfile(userId);
      
      console.log(`[VoiceProfile] Force reset complete for user ${userId}`);
      res.json({ success: true, message: "Voice profile force reset complete" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to force reset voice profile" });
    }
  });

  // Generate personalized meditation audio with SSE progress streaming
  app.get('/api/generate-my-voice-meditations-stream', async (req, res) => {
    console.log('[GenerateMeditations] SSE Stream endpoint called');
    if (!req.isAuthenticated()) {
      console.log('[GenerateMeditations] Unauthorized request');
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    const user = req.user as any;
    const userId = user.claims.sub;
    console.log(`[GenerateMeditations] User ${userId} requesting meditation generation via SSE`);

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendEvent = (event: string, data: any) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const voiceProfile = await storage.getVoiceProfile(userId);
      console.log(`[GenerateMeditations] Voice profile:`, { 
        hasProfile: !!voiceProfile, 
        voiceId: voiceProfile?.elevenLabsVoiceId,
        status: voiceProfile?.status 
      });
      
      if (!voiceProfile || !voiceProfile.elevenLabsVoiceId || voiceProfile.elevenLabsVoiceId === 'placeholder_voice_id') {
        console.log('[GenerateMeditations] No valid voice profile found');
        sendEvent('error', { message: "Please upload your voice first in Settings" });
        res.end();
        return;
      }

      const userSettings = await storage.getUserSettings(userId);
      const language = (userSettings?.language || 'en') as 'en' | 'es' | 'it';

      const { MEDITATION_SCRIPTS } = await import('@shared/meditationScripts');
      
      // Use Object Storage for persistent file storage
      console.log(`[GenerateMeditations] Checking Object Storage for user ${userId}`);
      const existingFiles = await listUserMeditationFiles(userId);
      console.log(`[GenerateMeditations] Existing files in Object Storage: ${existingFiles.length}`);
      const existingIds = new Set(existingFiles.map(f => parseInt(f.split('_')[0])));
      const scriptsToGenerate = MEDITATION_SCRIPTS.filter(s => !existingIds.has(s.id));
      console.log(`[GenerateMeditations] Scripts to generate: ${scriptsToGenerate.length}`);

      if (scriptsToGenerate.length === 0) {
        console.log(`[GenerateMeditations] All meditations already generated`);
        sendEvent('complete', { 
          message: "All meditation audio already generated!",
          generated: 0,
          total: MEDITATION_SCRIPTS.length
        });
        res.end();
        return;
      }

      // Send initial status
      sendEvent('start', { 
        message: `Starting generation of ${scriptsToGenerate.length} meditations...`,
        toGenerate: scriptsToGenerate.length,
        total: MEDITATION_SCRIPTS.length
      });

      let generated = 0;
      let failed = 0;
      
      for (const meditation of scriptsToGenerate) {
        try {
          const script = meditation[language];
          const filename = `${meditation.id}_${language}.mp3`;
          const objectPath = `user-meditations/${userId}/${filename}`;

          sendEvent('progress', { 
            status: 'generating',
            meditationId: meditation.id,
            meditationTitle: meditation.title,
            current: generated + failed + 1,
            total: scriptsToGenerate.length
          });

          console.log(`[PersonalizedAudio] Generating ${filename} for user ${userId} to Object Storage...`);
          const result = await elevenlabs.textToSpeech(script, voiceProfile.elevenLabsVoiceId!);
          await uploadToObjectStorage(result.audioBuffer, objectPath);
          generated++;
          console.log(`[PersonalizedAudio] Uploaded to Object Storage: ${objectPath}`);
          
          sendEvent('progress', { 
            status: 'success',
            meditationId: meditation.id,
            meditationTitle: meditation.title,
            generated,
            failed,
            total: scriptsToGenerate.length
          });
          
          console.log(`[PersonalizedAudio] Generated ${filename} (${generated}/${scriptsToGenerate.length})`);
          
          await new Promise(resolve => setTimeout(resolve, 300));
        } catch (err: any) {
          failed++;
          const errorMessage = err?.message || 'Unknown error';
          console.error(`[PersonalizedAudio] Failed to generate meditation ${meditation.id}:`, errorMessage);
          
          sendEvent('progress', { 
            status: 'failed',
            meditationId: meditation.id,
            meditationTitle: meditation.title,
            error: errorMessage,
            generated,
            failed,
            total: scriptsToGenerate.length
          });
        }
      }
      
      console.log(`[PersonalizedAudio] Completed: ${generated} generated, ${failed} failed for user ${userId}`);
      sendEvent('complete', { 
        message: `Generation complete! ${generated} meditations created.`,
        generated,
        failed,
        total: scriptsToGenerate.length
      });
      res.end();

    } catch (err: any) {
      console.error('Error generating personalized audio:', err);
      sendEvent('error', { message: err?.message || "Failed to start audio generation" });
      res.end();
    }
  });

  // Legacy endpoint - redirect to use SSE version
  app.post('/api/generate-my-voice-meditations', async (req, res) => {
    res.json({ 
      success: false, 
      message: "Please use the new streaming generation. Refresh the page and try again.",
      useStream: true
    });
  });

  // Check personalized meditation audio status
  app.get('/api/my-voice-meditation-status', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      const voiceProfile = await storage.getVoiceProfile(userId);
      const hasVoice = voiceProfile?.elevenLabsVoiceId && voiceProfile.elevenLabsVoiceId !== 'placeholder_voice_id';

      // Check Object Storage for user meditation files
      const availableFiles = await listUserMeditationFiles(userId);
      const generatedCount = availableFiles.filter(f => f.endsWith('.mp3')).length;

      res.json({
        hasVoice,
        generatedCount,
        totalMeditations: 14,
        isComplete: generatedCount >= 14,
        availableFiles
      });
    } catch (err) {
      console.error('Error checking voice meditation status:', err);
      res.status(500).json({ message: "Failed to check status" });
    }
  });

  // Serve personalized meditation audio from Object Storage
  app.get('/api/user-meditation-audio/:meditationId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    const { meditationId } = req.params;
    
    try {
      const userSettings = await storage.getUserSettings(userId);
      const language = (userSettings?.language || 'en') as 'en' | 'es' | 'it';
      const objectPath = `user-meditations/${userId}/${meditationId}_${language}.mp3`;
      
      const success = await streamFromObjectStorage(objectPath, res);
      if (!success) {
        res.status(404).json({ message: "Audio file not found" });
      }
    } catch (err) {
      console.error('Error serving user meditation audio:', err);
      res.status(500).json({ message: "Failed to serve audio" });
    }
  });

  // Download full meditation loop (all 14 meditations, each repeated 3 times) 
  app.get('/api/download-full-loop', async (req, res) => {
    const { lang, gender } = req.query;
    const language = (lang as string) || 'en';
    const voiceGender = (gender as string) || 'male';
    
    // Validate parameters
    if (!['en', 'es', 'it'].includes(language)) {
      return res.status(400).json({ message: "Invalid language" });
    }
    if (!['male', 'female'].includes(voiceGender)) {
      return res.status(400).json({ message: "Invalid gender" });
    }

    // Check if user has personalized audio
    let usePersonalized = false;
    let userId: string | undefined;
    
    if (req.isAuthenticated()) {
      const user = req.user as any;
      userId = user.claims.sub as string;
      const userAudioDir = path.join(process.cwd(), 'public', 'audio', 'user-meditations', userId as string);
      
      if (fs.existsSync(userAudioDir)) {
        const files = fs.readdirSync(userAudioDir).filter(f => f.endsWith('.mp3') && f.includes(`_${language}.mp3`));
        usePersonalized = files.length >= 14;
      }
    }

    try {
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      // Create temp directory for this request
      const tempDir = path.join(process.cwd(), 'temp', `loop-${Date.now()}`);
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      // Build file list: each meditation repeated 3 times, all 14 in order
      const fileListPath = path.join(tempDir, 'filelist.txt');
      let fileListContent = '';

      for (let meditationId = 1; meditationId <= 14; meditationId++) {
        let audioPath: string;
        
        if (usePersonalized && userId) {
          audioPath = path.join(process.cwd(), 'public', 'audio', 'user-meditations', userId, `${meditationId}_${language}.mp3`);
        } else {
          audioPath = path.join(process.cwd(), 'public', 'audio', 'meditations', `${meditationId}_${language}_${voiceGender}.mp3`);
        }

        // Check if file exists
        if (!fs.existsSync(audioPath)) {
          console.error(`[FullLoop] Missing audio file: ${audioPath}`);
          // Clean up temp dir
          fs.rmSync(tempDir, { recursive: true, force: true });
          return res.status(404).json({ message: `Meditation ${meditationId} audio not found` });
        }

        // Add file 3 times for the 3x repeat
        for (let repeat = 0; repeat < 3; repeat++) {
          fileListContent += `file '${audioPath}'\n`;
        }
      }

      fs.writeFileSync(fileListPath, fileListContent);

      // Output file
      const outputPath = path.join(tempDir, `full_meditation_loop_${language}.mp3`);

      // Use FFmpeg to concatenate all files
      const ffmpegCmd = `ffmpeg -f concat -safe 0 -i "${fileListPath}" -c copy "${outputPath}" -y`;
      
      console.log('[FullLoop] Starting FFmpeg concatenation...');
      await execAsync(ffmpegCmd, { timeout: 300000 }); // 5 minute timeout

      // Check output exists
      if (!fs.existsSync(outputPath)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        return res.status(500).json({ message: "Failed to create loop file" });
      }

      // Stream the file to the user
      const stat = fs.statSync(outputPath);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Content-Disposition', `attachment; filename="meditation_loop_${language}.mp3"`);

      const readStream = fs.createReadStream(outputPath);
      readStream.pipe(res);

      // Clean up temp files after sending
      readStream.on('end', () => {
        setTimeout(() => {
          fs.rmSync(tempDir, { recursive: true, force: true });
        }, 1000);
      });

      readStream.on('error', (err: Error) => {
        console.error('[FullLoop] Stream error:', err);
        fs.rmSync(tempDir, { recursive: true, force: true });
      });

    } catch (err: any) {
      console.error('[FullLoop] Error creating loop:', err);
      res.status(500).json({ message: "Failed to create meditation loop" });
    }
  });

  // Serve user-specific meditation audio (authenticated users can only access their own audio)
  app.get('/audio/user-meditations/:userId/:filename', async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    const user = req.user as any;
    const authenticatedUserId = user.claims.sub;
    const { userId, filename } = req.params;
    
    // Security: Users can only access their own personalized audio
    if (authenticatedUserId !== userId) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    // Validate filename format to prevent path traversal
    if (!filename.match(/^\d+_(en|es|it)\.mp3$/)) {
      return res.status(400).json({ message: "Invalid filename format" });
    }
    
    // Additional security: validate userId doesn't contain path traversal
    if (userId.includes('..') || userId.includes('/') || userId.includes('\\')) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const filePath = path.join(process.cwd(), 'public', 'audio', 'user-meditations', userId, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: "Audio not found" });
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'private, max-age=31536000');
    fs.createReadStream(filePath).pipe(res);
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
      settings = await storage.createUserSettings(userId);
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
      
      let settings = await storage.getUserSettings(userId);
      if (!settings) {
        settings = await storage.createUserSettings(userId);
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
      
      // Delete voice from ElevenLabs if user has a voice profile
      const voiceProfile = await storage.getVoiceProfile(userId);
      if (voiceProfile?.elevenLabsVoiceId) {
        try {
          await elevenlabs.deleteVoice(voiceProfile.elevenLabsVoiceId);
          console.log(`[DeleteAccount] Deleted ElevenLabs voice: ${voiceProfile.elevenLabsVoiceId}`);
        } catch (e) {
          console.error(`[DeleteAccount] Failed to delete ElevenLabs voice:`, e);
        }
      }
      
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
  
  // Static reading plan configuration (matching client/src/lib/readingPlan.ts)
  const READING_PLAN_START_DATE = new Date('2025-12-16');
  const READING_PLAN = [
    { day: 1, readings: [{ book: "Genesis", startChapter: 1, endChapter: 5 }] },
    { day: 2, readings: [{ book: "Genesis", startChapter: 6, endChapter: 10 }] },
    { day: 3, readings: [{ book: "Genesis", startChapter: 11, endChapter: 15 }] },
    { day: 4, readings: [{ book: "Genesis", startChapter: 16, endChapter: 20 }] },
    { day: 5, readings: [{ book: "Genesis", startChapter: 21, endChapter: 25 }] },
    { day: 6, readings: [{ book: "Genesis", startChapter: 26, endChapter: 30 }] },
    { day: 7, readings: [{ book: "Genesis", startChapter: 31, endChapter: 35 }] },
    { day: 8, readings: [{ book: "Genesis", startChapter: 36, endChapter: 40 }] },
    { day: 9, readings: [{ book: "Genesis", startChapter: 41, endChapter: 45 }] },
    { day: 10, readings: [{ book: "Genesis", startChapter: 46, endChapter: 50 }] },
    { day: 11, readings: [{ book: "Exodus", startChapter: 1, endChapter: 5 }] },
    { day: 12, readings: [{ book: "Exodus", startChapter: 6, endChapter: 10 }] },
    { day: 13, readings: [{ book: "Exodus", startChapter: 11, endChapter: 15 }] },
    { day: 14, readings: [{ book: "Exodus", startChapter: 16, endChapter: 20 }] },
    { day: 15, readings: [{ book: "Exodus", startChapter: 21, endChapter: 25 }] },
    { day: 16, readings: [{ book: "Exodus", startChapter: 26, endChapter: 30 }] },
    { day: 17, readings: [{ book: "Exodus", startChapter: 31, endChapter: 35 }] },
    { day: 18, readings: [{ book: "Exodus", startChapter: 36, endChapter: 40 }] },
    { day: 19, readings: [{ book: "Leviticus", startChapter: 1, endChapter: 5 }] },
    { day: 20, readings: [{ book: "Leviticus", startChapter: 6, endChapter: 10 }] },
    { day: 21, readings: [{ book: "Leviticus", startChapter: 11, endChapter: 15 }] },
    { day: 22, readings: [{ book: "Leviticus", startChapter: 16, endChapter: 20 }] },
    { day: 23, readings: [{ book: "Leviticus", startChapter: 21, endChapter: 27 }] },
    { day: 24, readings: [{ book: "Numbers", startChapter: 1, endChapter: 5 }] },
    { day: 25, readings: [{ book: "Numbers", startChapter: 6, endChapter: 10 }] },
    { day: 26, readings: [{ book: "Numbers", startChapter: 11, endChapter: 15 }] },
    { day: 27, readings: [{ book: "Numbers", startChapter: 16, endChapter: 20 }] },
    { day: 28, readings: [{ book: "Numbers", startChapter: 21, endChapter: 25 }] },
    { day: 29, readings: [{ book: "Numbers", startChapter: 26, endChapter: 30 }] },
    { day: 30, readings: [{ book: "Numbers", startChapter: 31, endChapter: 36 }] },
    { day: 31, readings: [{ book: "Deuteronomy", startChapter: 1, endChapter: 5 }] },
    { day: 32, readings: [{ book: "Deuteronomy", startChapter: 6, endChapter: 10 }] },
    { day: 33, readings: [{ book: "Deuteronomy", startChapter: 11, endChapter: 15 }] },
    { day: 34, readings: [{ book: "Deuteronomy", startChapter: 16, endChapter: 20 }] },
    { day: 35, readings: [{ book: "Deuteronomy", startChapter: 21, endChapter: 25 }] },
    { day: 36, readings: [{ book: "Deuteronomy", startChapter: 26, endChapter: 30 }] },
    { day: 37, readings: [{ book: "Deuteronomy", startChapter: 31, endChapter: 34 }] },
    { day: 38, readings: [{ book: "Joshua", startChapter: 1, endChapter: 5 }] },
    { day: 39, readings: [{ book: "Joshua", startChapter: 6, endChapter: 10 }] },
    { day: 40, readings: [{ book: "Joshua", startChapter: 11, endChapter: 15 }] },
    { day: 41, readings: [{ book: "Joshua", startChapter: 16, endChapter: 20 }] },
    { day: 42, readings: [{ book: "Joshua", startChapter: 21, endChapter: 24 }] },
    { day: 43, readings: [{ book: "Judges", startChapter: 1, endChapter: 5 }] },
    { day: 44, readings: [{ book: "Judges", startChapter: 6, endChapter: 10 }] },
    { day: 45, readings: [{ book: "Judges", startChapter: 11, endChapter: 15 }] },
    { day: 46, readings: [{ book: "Judges", startChapter: 16, endChapter: 21 }] },
    { day: 47, readings: [{ book: "Ruth", startChapter: 1, endChapter: 4 }] },
    { day: 48, readings: [{ book: "1 Samuel", startChapter: 1, endChapter: 5 }] },
    { day: 49, readings: [{ book: "1 Samuel", startChapter: 6, endChapter: 10 }] },
    { day: 50, readings: [{ book: "1 Samuel", startChapter: 11, endChapter: 15 }] },
  ];
  
  function formatReadingReference(reading: { readings: { book: string; startChapter: number; endChapter: number }[] }): string {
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
      const today = new Date();
      const startDate = new Date(READING_PLAN_START_DATE);
      today.setHours(0, 0, 0, 0);
      startDate.setHours(0, 0, 0, 0);
      
      const diffTime = today.getTime() - startDate.getTime();
      const dayNumber = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
      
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
        reference: formatReadingReference(todaysReading)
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
            description: "Advanced meditation techniques for daily spiritual renewal.",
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

    // Seed meditation scripts for voice cloning
    const scripts = await storage.getMeditationScripts();
    if (scripts.length === 0) {
        await storage.createMeditationScript({
            title: "Morning Gratitude",
            script: "I am grateful for this new day. I am blessed with life, health, and opportunity. I release all worry and embrace peace. I am worthy of love and success. Today, I choose joy. I am guided by wisdom and surrounded by grace. I breathe in calm, I breathe out tension. I am exactly where I need to be.",
            category: "morning"
        });
        await storage.createMeditationScript({
            title: "Evening Peace",
            script: "I release the day with gratitude. I forgive myself for any mistakes. I am at peace with who I am. My body rests, my mind is calm. I trust God's plan for my life. Tomorrow brings new blessings. I am safe, I am loved, I am whole. I surrender my worries and embrace restful sleep.",
            category: "evening"
        });
        await storage.createMeditationScript({
            title: "Anxiety Release",
            script: "I am calm and centered. Fear has no power over me. I breathe deeply and feel peace wash over me. God is with me in this moment. I release what I cannot control. My thoughts are peaceful, my heart is steady. I am stronger than my anxiety. I choose peace over worry.",
            category: "healing"
        });
        await storage.createMeditationScript({
            title: "Confidence Builder",
            script: "I am capable and strong. I believe in my abilities. I am worthy of success and happiness. I speak with confidence and act with courage. I trust myself to make good decisions. I am becoming the best version of myself. My voice matters, my presence is valued.",
            category: "empowerment"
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
      if (language === 'it') {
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

      // Italian uses Bolls.life API (text only - no audio available yet)
      if (language === 'it') {
        const result = await bollsBible.getChapterText(bookName, chapterNum);
        
        if (!result) {
          return res.status(404).json({ error: 'Chapter not found' });
        }
        
        const versionInfo = bollsBible.getVersionInfo();
        return res.json({
          audioUrl: null,
          audioComingSoon: true,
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

  // Audio proxy endpoint - streams external audio to avoid CORS issues
  app.get('/api/audio-proxy', async (req, res) => {
    try {
      const audioUrl = req.query.url as string;
      
      if (!audioUrl) {
        return res.status(400).json({ error: 'Missing url parameter' });
      }

      // Validate URL is from allowed domains
      const allowedDomains = ['2-us.com', 'audio.'];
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

  // ElevenLabs voice IDs for meditation audio generation
  const MEDITATION_VOICES = {
    male: {
      en: 'TxGEqnHWrfWFTfGW9XjX', // Josh - American male
      es: 'VR6AewLTigWG4xSOukaG', // Arnold - works well for Spanish
      it: 'VR6AewLTigWG4xSOukaG', // Arnold - works well for Italian
    },
    female: {
      en: 'EXAVITQu4vr4xnSDxMaL', // Bella - American female
      es: 'jBpfuIE2acCO8z3wKNLl', // Gigi - works well for Spanish
      it: 'jBpfuIE2acCO8z3wKNLl', // Gigi - works well for Italian
    }
  };

  // Meditation scripts for audio generation
  const MEDITATION_SCRIPTS = [
    { id: 1, title: "He Will Not Leave Me", en: "God will never leave me and He will never forsake me, so I am not alone and I am not afraid, because His presence surrounds me at all times. God will never leave me and He will never forsake me.", es: "Dios nunca me dejará y nunca me abandonará, así que no estoy solo y no tengo miedo, porque Su presencia me rodea en todo momento. Dios nunca me dejará y nunca me abandonará.", it: "Dio non mi lascerà mai e non mi abbandonerà mai, quindi non sono solo e non ho paura, perché la Sua presenza mi circonda in ogni momento. Dio non mi lascerà mai e non mi abbandonerà mai." },
    { id: 2, title: "Perfect Love Casts Out Fear", en: "There is no fear in perfect love, because perfect love casts out all my fear, and I live fearless because I am in perfect love, free from torment and fear. There is no fear in perfect love because perfect love casts out all my fear.", es: "No hay temor en el amor perfecto, porque el amor perfecto echa fuera todo mi temor, y vivo sin miedo porque estoy en el amor perfecto, libre de tormento y temor. No hay temor en el amor perfecto porque el amor perfecto echa fuera todo mi temor.", it: "Non c'è paura nell'amore perfetto, perché l'amore perfetto scaccia ogni mia paura, e vivo senza paura perché sono nell'amore perfetto, libero dal tormento e dalla paura. Non c'è paura nell'amore perfetto perché l'amore perfetto scaccia ogni mia paura." },
    { id: 3, title: "Peace Guards My Mind", en: "I am still because I know God is with me, I am anxious for nothing, my Father provides everything I need, I lack nothing, and my mind rests in peace. I am still because I know God is with me.", es: "Estoy tranquilo porque sé que Dios está conmigo, no estoy ansioso por nada, mi Padre provee todo lo que necesito, nada me falta, y mi mente descansa en paz. Estoy tranquilo porque sé que Dios está conmigo.", it: "Sono tranquillo perché so che Dio è con me, non sono ansioso per nulla, il mio Padre provvede a tutto ciò di cui ho bisogno, non mi manca nulla, e la mia mente riposa in pace. Sono tranquillo perché so che Dio è con me." },
    { id: 4, title: "God Provides for Me", en: "I do not worry about what I will eat or what I will wear, because my Father feeds the birds of the air, clothes the lilies of the field, and as my Shepherd He provides for me. I do not worry about what I will eat or what I will wear.", es: "No me preocupo por lo que comeré o lo que vestiré, porque mi Padre alimenta a las aves del cielo, viste a los lirios del campo, y como mi Pastor Él provee para mí. No me preocupo por lo que comeré o lo que vestiré.", it: "Non mi preoccupo di cosa mangerò o di cosa indosserò, perché il mio Padre nutre gli uccelli del cielo, veste i gigli del campo, e come mio Pastore provvede per me. Non mi preoccupo di cosa mangerò o di cosa indosserò." },
    { id: 5, title: "Yesterday Is Gone", en: "One day with the Lord is as a thousand years and a thousand years are as one day, so yesterday is gone, I do not rush, I forgive and forget, and I walk forward in peace. Yesterday is gone and I forgive and forget.", es: "Un día con el Señor es como mil años y mil años son como un día, así que el ayer se fue, no me apresuro, perdono y olvido, y camino hacia adelante en paz. El ayer se fue y perdono y olvido.", it: "Un giorno con il Signore è come mille anni e mille anni sono come un giorno, quindi ieri è passato, non mi affretto, perdono e dimentico, e cammino avanti in pace. Ieri è passato e perdono e dimentico." },
    { id: 6, title: "Strength in Christ", en: "I have strength in Christ, because Jesus has suffered through every tribulation for me, conquered the darkness for me, and strengthens me from within, so I do not break and I do not quit. I have strength in Christ.", es: "Tengo fortaleza en Cristo, porque Jesús ha sufrido cada tribulación por mí, conquistó la oscuridad por mí, y me fortalece desde adentro, así que no me quiebro y no me rindo. Tengo fortaleza en Cristo.", it: "Ho forza in Cristo, perché Gesù ha sofferto ogni tribolazione per me, ha conquistato le tenebre per me, e mi rafforza dal di dentro, quindi non mi spezzo e non mi arrendo. Ho forza in Cristo." },
    { id: 7, title: "Love God First", en: "I love the Lord my God with all my heart, all my understanding, all my soul, and all my strength, and from that love I love my neighbor as myself. I love the Lord my God with all my heart.", es: "Amo al Señor mi Dios con todo mi corazón, todo mi entendimiento, toda mi alma, y toda mi fuerza, y de ese amor amo a mi prójimo como a mí mismo. Amo al Señor mi Dios con todo mi corazón.", it: "Amo il Signore mio Dio con tutto il mio cuore, tutta la mia comprensione, tutta la mia anima, e tutta la mia forza, e da quell'amore amo il mio prossimo come me stesso. Amo il Signore mio Dio con tutto il mio cuore." },
    { id: 8, title: "God's Love in Me", en: "God and I love all people, we accept everyone as they are, we have compassion for all, we do not judge anyone, and God's love flows through me to all people. God and I love all people.", es: "Dios y yo amamos a todas las personas, aceptamos a todos como son, tenemos compasión por todos, no juzgamos a nadie, y el amor de Dios fluye a través de mí hacia todas las personas. Dios y yo amamos a todas las personas.", it: "Dio e io amiamo tutte le persone, accettiamo tutti come sono, abbiamo compassione per tutti, non giudichiamo nessuno, e l'amore di Dio scorre attraverso di me verso tutte le persone. Dio e io amiamo tutte le persone." },
    { id: 9, title: "Love My Enemies", en: "God and I love my enemies, I bless those who curse me, I do good to those who hate me, and I pray for those who use me and persecute me, because God and I love my enemies. God and I love my enemies.", es: "Dios y yo amamos a mis enemigos, bendigo a los que me maldicen, hago bien a los que me odian, y oro por los que me usan y me persiguen, porque Dios y yo amamos a mis enemigos. Dios y yo amamos a mis enemigos.", it: "Dio e io amiamo i miei nemici, benedico coloro che mi maledicono, faccio del bene a coloro che mi odiano, e prego per coloro che mi usano e mi perseguitano, perché Dio e io amiamo i miei nemici. Dio e io amiamo i miei nemici." },
    { id: 10, title: "The Golden Rule", en: "I treat others the way I want to be treated, choosing kindness, respect, and brotherly love, giving what I would want to receive, and serving with humility rather than seeking status. I treat others the way I want to be treated.", es: "Trato a los demás como quiero ser tratado, eligiendo bondad, respeto, y amor fraternal, dando lo que quisiera recibir, y sirviendo con humildad en lugar de buscar estatus. Trato a los demás como quiero ser tratado.", it: "Tratto gli altri come voglio essere trattato, scegliendo gentilezza, rispetto, e amore fraterno, dando ciò che vorrei ricevere, e servendo con umiltà invece di cercare status. Tratto gli altri come voglio essere trattato." },
    { id: 11, title: "I Forgive Everyone", en: "I forgive all, I forgive everyone for everything, I release every offense, my heart becomes light and free, and compassion fills me completely. I forgive all and I let it go.", es: "Perdono a todos, perdono a todos por todo, libero toda ofensa, mi corazón se vuelve ligero y libre, y la compasión me llena por completo. Perdono a todos y lo dejo ir.", it: "Perdono tutti, perdono tutti per tutto, rilascio ogni offesa, il mio cuore diventa leggero e libero, e la compassione mi riempie completamente. Perdono tutti e lascio andare." },
    { id: 12, title: "I Am Slow to Anger", en: "I am slow to anger, I do not stir up strife, I choose peace, I respond with wisdom, and calm guides my reactions. I am slow to anger and peace leads me.", es: "Soy lento para la ira, no provoco conflictos, elijo la paz, respondo con sabiduría, y la calma guía mis reacciones. Soy lento para la ira y la paz me guía.", it: "Sono lento all'ira, non suscito conflitti, scelgo la pace, rispondo con saggezza, e la calma guida le mie reazioni. Sono lento all'ira e la pace mi guida." },
    { id: 13, title: "Love Is of God", en: "God and I love all people because love is of God, and everyone who loves is born of God and knows God, therefore love flows naturally through me to all people. God and I love all people because love is of God.", es: "Dios y yo amamos a todas las personas porque el amor es de Dios, y todo el que ama ha nacido de Dios y conoce a Dios, por lo tanto el amor fluye naturalmente a través de mí hacia todas las personas. Dios y yo amamos a todas las personas porque el amor es de Dios.", it: "Dio e io amiamo tutte le persone perché l'amore è di Dio, e chiunque ama è nato da Dio e conosce Dio, quindi l'amore scorre naturalmente attraverso di me verso tutte le persone. Dio e io amiamo tutte le persone perché l'amore è di Dio." },
    { id: 14, title: "I Have the Fruit of the Spirit", en: "The fruit of the Spirit lives in me as love, joy, peace, gentleness, goodness, faith, humility, and self-control, shaping who I am from the inside out. The fruit of the Spirit lives in me.", es: "El fruto del Espíritu vive en mí como amor, gozo, paz, mansedumbre, bondad, fe, humildad, y dominio propio, moldeando quién soy desde adentro hacia afuera. El fruto del Espíritu vive en mí.", it: "Il frutto dello Spirito vive in me come amore, gioia, pace, mitezza, bontà, fede, umiltà, e autocontrollo, plasmando chi sono dall'interno verso l'esterno. Il frutto dello Spirito vive in me." },
  ];

  // Serve meditation audio files
  app.get('/audio/meditations/:filename', (req, res) => {
    const { filename } = req.params;
    const filePath = path.join(process.cwd(), 'public', 'audio', 'meditations', filename);
    
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(filePath);
    } else {
      res.status(404).json({ error: 'Audio file not found' });
    }
  });

  // Admin endpoint to generate meditation audio (single meditation)
  app.post('/api/admin/generate-meditation-audio', async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      const user = req.user as any;
      const userRecord = await storage.getUser(user.claims.sub);
      if (!userRecord?.isAdmin) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const { meditationId, language, gender } = req.body;
      
      if (!meditationId || !language || !gender) {
        return res.status(400).json({ message: "meditationId, language, and gender are required" });
      }

      if (!elevenlabs.isConfigured()) {
        return res.status(500).json({ message: "ElevenLabs API is not configured" });
      }

      const meditation = MEDITATION_SCRIPTS.find(m => m.id === meditationId);
      if (!meditation) {
        return res.status(404).json({ message: "Meditation not found" });
      }

      const script = meditation[language as 'en' | 'es' | 'it'];
      const voiceId = MEDITATION_VOICES[gender as 'male' | 'female'][language as 'en' | 'es' | 'it'];

      console.log(`[MeditationAudio] Generating: ${meditation.title} - ${language} - ${gender}`);

      const result = await elevenlabs.textToSpeech(script, voiceId);
      
      const filename = `${meditationId}_${language}_${gender}.mp3`;
      const filePath = path.join(process.cwd(), 'public', 'audio', 'meditations', filename);
      
      fs.writeFileSync(filePath, result.audioBuffer);
      console.log(`[MeditationAudio] Saved: ${filename}`);

      res.json({ 
        success: true, 
        filename,
        audioUrl: `/audio/meditations/${filename}`
      });
    } catch (error: any) {
      console.error('[MeditationAudio] Error:', error.message);
      res.status(500).json({ message: error.message });
    }
  });

  // Admin endpoint to generate ALL meditation audio files
  app.post('/api/admin/generate-all-meditation-audio', async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      const user = req.user as any;
      const userRecord = await storage.getUser(user.claims.sub);
      if (!userRecord?.isAdmin) {
        return res.status(403).json({ message: "Admin access required" });
      }

      if (!elevenlabs.isConfigured()) {
        return res.status(500).json({ message: "ElevenLabs API is not configured" });
      }

      const languages = ['en', 'es', 'it'] as const;
      const genders = ['male', 'female'] as const;
      const results: { filename: string; success: boolean; error?: string }[] = [];
      
      console.log('[MeditationAudio] Starting batch generation of all meditation audio...');
      
      for (const meditation of MEDITATION_SCRIPTS) {
        for (const language of languages) {
          for (const gender of genders) {
            const filename = `${meditation.id}_${language}_${gender}.mp3`;
            const filePath = path.join(process.cwd(), 'public', 'audio', 'meditations', filename);
            
            // Skip if file already exists
            if (fs.existsSync(filePath)) {
              console.log(`[MeditationAudio] Skipping (exists): ${filename}`);
              results.push({ filename, success: true });
              continue;
            }

            try {
              const script = meditation[language];
              const voiceId = MEDITATION_VOICES[gender][language];
              
              console.log(`[MeditationAudio] Generating: ${meditation.title} - ${language} - ${gender}`);
              
              const result = await elevenlabs.textToSpeech(script, voiceId);
              fs.writeFileSync(filePath, result.audioBuffer);
              
              results.push({ filename, success: true });
              console.log(`[MeditationAudio] Saved: ${filename}`);
              
              // Small delay to avoid rate limiting
              await new Promise(resolve => setTimeout(resolve, 500));
            } catch (error: any) {
              console.error(`[MeditationAudio] Failed: ${filename}`, error.message);
              results.push({ filename, success: false, error: error.message });
            }
          }
        }
      }

      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;
      
      console.log(`[MeditationAudio] Batch complete: ${successful} successful, ${failed} failed`);

      res.json({
        message: `Generated ${successful} audio files, ${failed} failed`,
        results
      });
    } catch (error: any) {
      console.error('[MeditationAudio] Batch error:', error.message);
      res.status(500).json({ message: error.message });
    }
  });

  // Get status of meditation audio files
  app.get('/api/admin/meditation-audio-status', async (req, res) => {
    try {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
      const user = req.user as any;
      const userRecord = await storage.getUser(user.claims.sub);
      if (!userRecord?.isAdmin) {
        return res.status(403).json({ message: "Admin access required" });
      }

      const languages = ['en', 'es', 'it'];
      const genders = ['male', 'female'];
      const status: { meditationId: number; language: string; gender: string; exists: boolean }[] = [];
      
      for (const meditation of MEDITATION_SCRIPTS) {
        for (const language of languages) {
          for (const gender of genders) {
            const filename = `${meditation.id}_${language}_${gender}.mp3`;
            const filePath = path.join(process.cwd(), 'public', 'audio', 'meditations', filename);
            status.push({
              meditationId: meditation.id,
              language,
              gender,
              exists: fs.existsSync(filePath)
            });
          }
        }
      }

      const existing = status.filter(s => s.exists).length;
      const missing = status.filter(s => !s.exists).length;

      res.json({
        total: status.length,
        existing,
        missing,
        status
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
}
