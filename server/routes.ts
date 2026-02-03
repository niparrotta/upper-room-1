import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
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
import { generateMissingMeditations } from "./generate-missing-meditations";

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

// Configure multer for admin meditation audio uploads
const meditationAudioStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads', 'admin-meditations');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `meditation-${Date.now()}${ext}`);
  }
});

const meditationAudioUpload = multer({
  storage: meditationAudioStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit for audio files
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/ogg', 'audio/mp4', 'audio/x-m4a'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid audio file type. Supported: mp3, wav, ogg, m4a'));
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

const generateVoiceMeditationSchema = z.object({
  scriptId: z.number()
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

  // Meditations
  app.get(api.meditations.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;
    
    const meditations = await storage.getUserMeditations(userId);
    res.json(meditations);
  });

  app.post(api.meditations.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
        const { topic } = api.meditations.create.input.parse(req.body);

        // 1. Generate Script with OpenAI
        const prompt = `Write a short, biblically based meditation script about: ${topic}. 
        It should be soothing, encouraging, and include 1-2 scripture references. 
        Keep it under 200 words. Format as plain text.`;

        const completion = await openai.chat.completions.create({
            model: "gpt-5.1",
            messages: [{ role: "user", content: prompt }],
        });

        const script = completion.choices[0].message.content || "Could not generate script.";

        // 2. (Future) Generate Audio with ElevenLabs or OpenAI TTS
        // For now, we'll just save the script.
        
        const meditation = await storage.createMeditation(userId, {
            topic,
            script,
            // audioUrl: ... 
        });

        res.status(201).json(meditation);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Failed to generate meditation" });
    }
  });

  app.get(api.meditations.get.path, async (req, res) => {
    const meditation = await storage.getMeditation(Number(req.params.id));
    if (!meditation) return res.status(404).json({ message: "Not found" });
    res.json(meditation);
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
      
      if (data.type === 'meditation') {
        await storage.logMeditationProgress(userId, data.durationSeconds, data.meditationId);
      } else if (data.type === 'scripture') {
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

  // Admin Meditations Routes
  app.get(api.admin.meditations.list.path, requireAdmin, async (req, res) => {
    const meditations = await storage.getAdminMeditations();
    res.json(meditations);
  });

  app.post(api.admin.meditations.create.path, requireAdmin, async (req, res) => {
    try {
      const data = api.admin.meditations.create.input.parse(req.body);
      const meditation = await storage.createAdminMeditation(data);
      res.status(201).json(meditation);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.patch('/api/admin/meditations/:id', requireAdmin, async (req, res) => {
    try {
      const data = api.admin.meditations.update.input.parse(req.body);
      const meditation = await storage.updateAdminMeditation(Number(req.params.id), data);
      res.json(meditation);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid request" });
    }
  });

  app.delete('/api/admin/meditations/:id', requireAdmin, async (req, res) => {
    await storage.deleteAdminMeditation(Number(req.params.id));
    res.json({ success: true });
  });

  // Generate all meditation variants (3 languages x 2 genders = 6 versions)
  app.post('/api/admin/meditations/:id/generate-variants', requireAdmin, async (req, res) => {
    try {
      const meditationId = Number(req.params.id);
      const meditations = await storage.getAdminMeditations();
      const original = meditations.find(m => m.id === meditationId);
      
      if (!original) {
        return res.status(404).json({ message: "Meditation not found" });
      }

      const languages = ['en', 'es', 'it'];
      const genders = ['male', 'female'];
      const languageNames: Record<string, string> = { en: 'English', es: 'Spanish', it: 'Italian' };
      const genderNames: Record<string, string> = { male: 'male', female: 'female' };

      const variants: any[] = [];

      // Update original to mark as parent
      await storage.updateAdminMeditation(meditationId, { 
        isOriginal: true,
        parentId: null
      });

      for (const lang of languages) {
        for (const gender of genders) {
          // Skip if this is the same as original
          if (lang === original.language && gender === original.gender) {
            continue;
          }

          let finalScript: string;
          let finalTitle: string;
          
          // For same language, use exact original text (no AI changes)
          if (lang === original.language) {
            finalScript = original.script;
            finalTitle = original.title;
          } else {
            // For different languages, only translate literally - no adaptation
            const prompt = `Translate this meditation script to ${languageNames[lang]}. 
Translate EXACTLY and LITERALLY - do not change, adapt, or modify the meaning, pronouns, or tone in any way.
Keep the exact same sentence structure and wording, just in ${languageNames[lang]}.

Original script:
"${original.script}"

Provide ONLY the translated text, nothing else. Do not add quotes around the text.`;

            const completion = await openai.chat.completions.create({
              model: "gpt-4o",
              messages: [{ role: "user", content: prompt }],
            });

            finalScript = (completion.choices[0].message.content || original.script).replace(/^["']|["']$/g, '');

            // Translate title too
            const titlePrompt = `Translate this meditation title to ${languageNames[lang]}: "${original.title}". Provide ONLY the translated title, nothing else. Do not add quotes.`;
            const titleCompletion = await openai.chat.completions.create({
              model: "gpt-4o",
              messages: [{ role: "user", content: titlePrompt }],
            });
            finalTitle = (titleCompletion.choices[0].message.content || original.title).replace(/^["']|["']$/g, '');
          }

          // Create the variant
          const variant = await storage.createAdminMeditation({
            title: finalTitle,
            description: original.description,
            script: finalScript,
            category: original.category,
            gender: gender,
            language: lang,
            parentId: meditationId,
            isOriginal: false,
            isPublished: false,
          });

          variants.push(variant);
        }
      }

      res.json({ 
        message: `Generated ${variants.length} variants`,
        variants 
      });
    } catch (err) {
      console.error('Error generating variants:', err);
      res.status(500).json({ message: "Failed to generate variants" });
    }
  });

  // Quick Add: Simple meditation creation - just title + English script, auto-generates all 6 variants
  app.post('/api/admin/meditations/quick-add', requireAdmin, async (req, res) => {
    try {
      const inputSchema = z.object({
        title: z.string().min(1),
        script: z.string().min(1),
        category: z.string().optional(),
        publishAll: z.boolean().optional().default(false),
      });
      
      const { title, script, category, publishAll } = inputSchema.parse(req.body);
      
      const languages = ['en', 'es', 'it'] as const;
      const genders = ['male', 'female'] as const;
      const languageNames: Record<string, string> = { en: 'English', es: 'Spanish', it: 'Italian' };
      
      console.log('[QuickAdd] Creating meditation:', title);
      
      // Step 1: Translate to Spanish and Italian in parallel (only script + title for each)
      console.log('[QuickAdd] Translating to Spanish and Italian in parallel...');
      
      const translatePromise = async (lang: string) => {
        const scriptPrompt = `Translate this meditation script to ${languageNames[lang]}. 
Translate EXACTLY and LITERALLY - do not change, adapt, or modify the meaning, pronouns, or tone in any way.
Keep the exact same sentence structure and wording, just in ${languageNames[lang]}.

Original script:
"${script}"

Provide ONLY the translated text, nothing else. Do not add quotes around the text.`;

        const titlePrompt = `Translate this meditation title to ${languageNames[lang]}: "${title}". Provide ONLY the translated title, nothing else. Do not add quotes.`;

        const [scriptResult, titleResult] = await Promise.all([
          openai.chat.completions.create({
            model: "gpt-4o",
            messages: [{ role: "user", content: scriptPrompt }],
          }),
          openai.chat.completions.create({
            model: "gpt-4o",
            messages: [{ role: "user", content: titlePrompt }],
          })
        ]);

        return {
          lang,
          script: (scriptResult.choices[0].message.content || script).replace(/^["']|["']$/g, ''),
          title: (titleResult.choices[0].message.content || title).replace(/^["']|["']$/g, '')
        };
      };

      // Translate Spanish and Italian in parallel
      const [spanishResult, italianResult] = await Promise.all([
        translatePromise('es'),
        translatePromise('it')
      ]);

      const translations: Record<string, { title: string; script: string }> = {
        en: { title, script },
        es: { title: spanishResult.title, script: spanishResult.script },
        it: { title: italianResult.title, script: italianResult.script }
      };

      console.log('[QuickAdd] Translations complete, creating database entries...');

      // Step 2: Create all 6 variants in the database
      const createdMeditations: any[] = [];
      let originalId: number | null = null;
      
      for (const lang of languages) {
        for (const gender of genders) {
          const isFirstOne = lang === 'en' && gender === 'male';
          const meditation = await storage.createAdminMeditation({
            title: translations[lang].title,
            description: `${languageNames[lang]} - ${gender === 'male' ? 'Male' : 'Female'} version`,
            script: translations[lang].script,
            category: category || 'general',
            gender: gender,
            language: lang,
            parentId: isFirstOne ? null : originalId,
            isOriginal: isFirstOne,
            isPublished: publishAll,
          });
          
          if (isFirstOne) {
            originalId = meditation.id;
          }
          
          createdMeditations.push(meditation);
          console.log(`[QuickAdd] Created variant: ${lang}/${gender} - ID: ${meditation.id}`);
        }
      }
      
      // Step 3: Update all variants to point to original
      if (originalId) {
        await Promise.all(
          createdMeditations
            .filter(m => m.id !== originalId)
            .map(m => storage.updateAdminMeditation(m.id, { parentId: originalId }))
        );
      }
      
      console.log(`[QuickAdd] Successfully created ${createdMeditations.length} meditation variants`);
      
      res.status(201).json({ 
        message: `Created ${createdMeditations.length} meditation variants (3 languages × 2 genders)`,
        meditations: createdMeditations,
        originalId
      });
    } catch (err) {
      console.error('[QuickAdd] Error:', err);
      res.status(500).json({ message: "Failed to create meditation variants" });
    }
  });

  // Generate missing Spanish translations and audio for meditations
  app.post('/api/admin/meditations/generate-missing', requireAdmin, async (req, res) => {
    try {
      console.log('[GenerateMissing] Starting generation of missing meditation translations and audio...');
      const result = await generateMissingMeditations();
      res.json(result);
    } catch (err) {
      console.error('[GenerateMissing] Error:', err);
      res.status(500).json({ message: "Failed to generate missing meditations", error: String(err) });
    }
  });

  // Generate audio for a meditation script using ElevenLabs TTS
  app.post('/api/admin/meditations/:id/generate-audio', requireAdmin, async (req, res) => {
    try {
      const meditationId = Number(req.params.id);
      
      // Validate optional voiceId parameter
      const inputSchema = z.object({
        voiceId: z.string().optional(),
      });
      const { voiceId } = inputSchema.parse(req.body || {});

      const meditations = await storage.getAdminMeditations();
      const meditation = meditations.find(m => m.id === meditationId);
      
      if (!meditation) {
        return res.status(404).json({ message: "Meditation not found" });
      }

      if (!meditation.script) {
        return res.status(400).json({ message: "Meditation has no script text" });
      }

      // Check if ElevenLabs is configured
      if (!elevenlabs.isConfigured()) {
        return res.status(400).json({ message: "ElevenLabs is not configured. Please add ELEVENLABS_API_KEY." });
      }

      // If no voiceId provided, get default voices and use the first one
      let selectedVoiceId = voiceId;
      if (!selectedVoiceId) {
        const voices = await elevenlabs.getDefaultVoices();
        if (voices.length === 0) {
          return res.status(400).json({ message: "No voices available in ElevenLabs account" });
        }
        // Try to match gender - look for voices with male/female in the name
        const genderMatch = voices.find(v => 
          v.name.toLowerCase().includes(meditation.gender || 'male')
        );
        selectedVoiceId = genderMatch?.voice_id || voices[0].voice_id;
      }

      // Generate audio using ElevenLabs TTS
      const result = await elevenlabs.textToSpeech(
        meditation.script,
        selectedVoiceId
      );

      // Save audio file
      const audioDir = path.join(process.cwd(), 'uploads', 'admin-meditations');
      if (!fs.existsSync(audioDir)) {
        fs.mkdirSync(audioDir, { recursive: true });
      }
      const audioFileName = `meditation-${meditationId}-${Date.now()}.mp3`;
      const audioFilePath = path.join(audioDir, audioFileName);
      fs.writeFileSync(audioFilePath, result.audioBuffer);

      // Update meditation with audioUrl
      const audioUrl = `/uploads/admin-meditations/${audioFileName}`;
      const updated = await storage.updateAdminMeditation(meditationId, { audioUrl });

      res.json({ 
        success: true, 
        message: "Audio generated successfully",
        audioUrl,
        meditation: updated
      });
    } catch (err) {
      console.error('Error generating meditation audio:', err);
      res.status(500).json({ message: "Failed to generate audio" });
    }
  });

  // Get available ElevenLabs voices
  app.get('/api/admin/elevenlabs/voices', requireAdmin, async (req, res) => {
    try {
      if (!elevenlabs.isConfigured()) {
        return res.status(400).json({ message: "ElevenLabs is not configured" });
      }
      const voices = await elevenlabs.getDefaultVoices();
      res.json(voices);
    } catch (err) {
      console.error('Error getting voices:', err);
      res.status(500).json({ message: "Failed to get voices" });
    }
  });

  // Upload default audio file for a meditation
  app.post('/api/admin/meditations/:id/upload-audio', requireAdmin, meditationAudioUpload.single('audio'), async (req, res) => {
    try {
      const meditationId = Number(req.params.id);
      
      if (!req.file) {
        return res.status(400).json({ message: "No audio file uploaded" });
      }

      const meditations = await storage.getAdminMeditations();
      const meditation = meditations.find(m => m.id === meditationId);
      
      if (!meditation) {
        return res.status(404).json({ message: "Meditation not found" });
      }

      // Delete old audio file if exists
      if (meditation.audioUrl && meditation.audioUrl.startsWith('/uploads/')) {
        const oldPath = path.join(process.cwd(), meditation.audioUrl);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }

      // Update meditation with new audioUrl
      const audioUrl = `/uploads/admin-meditations/${req.file.filename}`;
      const updated = await storage.updateAdminMeditation(meditationId, { audioUrl });

      // Auto-generate variants in background if this is an original meditation
      // and has no existing variants
      if (meditation.isOriginal !== false && !meditation.parentId) {
        const allMeditations = await storage.getAdminMeditations();
        const existingVariants = allMeditations.filter(m => m.parentId === meditationId);
        
        if (existingVariants.length === 0) {
          // Use setImmediate to properly detach from request lifecycle
          setImmediate(() => {
            generateVariantsWithAudio(meditationId, { ...meditation, audioUrl }).catch(err => {
              console.error('Background variant generation failed:', err);
            });
          });
        }
      }

      res.json({ 
        success: true, 
        message: "Audio uploaded successfully. Variants are being generated in the background.",
        audioUrl,
        meditation: updated
      });
    } catch (err) {
      console.error('Error uploading meditation audio:', err);
      res.status(500).json({ message: "Failed to upload audio" });
    }
  });

  // Helper function to generate variants with audio
  async function generateVariantsWithAudio(originalId: number, original: any) {
    const languages = ['en', 'es', 'it'];
    const genders = ['male', 'female'];
    const languageNames: Record<string, string> = { en: 'English', es: 'Spanish', it: 'Italian' };
    const genderNames: Record<string, string> = { male: 'male', female: 'female' };

    console.log(`[AutoGen] Starting auto-generation of variants for meditation ${originalId}`);

    // Mark original as parent
    await storage.updateAdminMeditation(originalId, { 
      isOriginal: true,
      parentId: null
    });

    // Get available voices for audio generation
    let voices: Array<{ voice_id: string; name: string }> = [];
    if (elevenlabs.isConfigured()) {
      try {
        voices = await elevenlabs.getDefaultVoices();
      } catch (err) {
        console.error('[AutoGen] Failed to get ElevenLabs voices:', err);
      }
    }

    // Helper to find voice by gender preference
    const getVoiceForGender = (gender: string) => {
      if (voices.length === 0) return null;
      // Common male voice names in ElevenLabs
      const maleNames = ['adam', 'antoni', 'arnold', 'josh', 'sam', 'michael', 'clyde', 'dave', 'fin', 'daniel'];
      // Common female voice names in ElevenLabs
      const femaleNames = ['rachel', 'domi', 'bella', 'elli', 'nicole', 'sarah', 'charlotte', 'jessica', 'lily', 'alice'];
      
      const targetNames = gender === 'female' ? femaleNames : maleNames;
      const voice = voices.find(v => targetNames.some(n => v.name.toLowerCase().includes(n)));
      return voice || voices[0];
    };

    for (const lang of languages) {
      for (const gender of genders) {
        // Skip if this is the same as original
        if (lang === original.language && gender === original.gender) {
          console.log(`[AutoGen] Skipping original combination: ${lang}/${gender}`);
          continue;
        }

        try {
          console.log(`[AutoGen] Generating variant: ${lang}/${gender}`);
          
          let finalScript: string;
          let finalTitle: string;
          
          // For same language, use exact original text (no AI changes)
          if (lang === original.language) {
            finalScript = original.script;
            finalTitle = original.title;
            console.log(`[AutoGen] Using exact original text for ${lang}/${gender}`);
          } else {
            // For different languages, only translate literally - no adaptation
            const prompt = `Translate this meditation script to ${languageNames[lang]}. 
Translate EXACTLY and LITERALLY - do not change, adapt, or modify the meaning, pronouns, or tone in any way.
Keep the exact same sentence structure and wording, just in ${languageNames[lang]}.

Original script:
"${original.script}"

Provide ONLY the translated text, nothing else. Do not add quotes around the text.`;

            const completion = await openai.chat.completions.create({
              model: "gpt-4o",
              messages: [{ role: "user", content: prompt }],
            });

            finalScript = (completion.choices[0].message.content || original.script).replace(/^["']|["']$/g, '');

            // Translate title too
            const titlePrompt = `Translate this meditation title to ${languageNames[lang]}: "${original.title}". Provide ONLY the translated title, nothing else. Do not add quotes.`;
            const titleCompletion = await openai.chat.completions.create({
              model: "gpt-4o",
              messages: [{ role: "user", content: titlePrompt }],
            });
            finalTitle = (titleCompletion.choices[0].message.content || original.title).replace(/^["']|["']$/g, '');
          }

          // Create the variant (inherit publish status from original)
          const variant = await storage.createAdminMeditation({
            title: finalTitle,
            description: original.description,
            script: finalScript,
            category: original.category,
            gender: gender,
            language: lang,
            parentId: originalId,
            isOriginal: false,
            isPublished: original.isPublished ?? true, // Inherit from original
          });

          console.log(`[AutoGen] Created variant ${variant.id}: ${lang}/${gender}`);

          // Generate audio for the variant using ElevenLabs
          if (elevenlabs.isConfigured() && voices.length > 0) {
            try {
              const voice = getVoiceForGender(gender);
              if (voice) {
                console.log(`[AutoGen] Generating audio for variant ${variant.id} with voice: ${voice.name}`);
                
                const result = await elevenlabs.textToSpeech(
                  finalScript,
                  voice.voice_id
                );

                // Save audio file
                const audioDir = path.join(process.cwd(), 'uploads', 'admin-meditations');
                if (!fs.existsSync(audioDir)) {
                  fs.mkdirSync(audioDir, { recursive: true });
                }
                const audioFileName = `meditation-${variant.id}-${Date.now()}.mp3`;
                const audioFilePath = path.join(audioDir, audioFileName);
                fs.writeFileSync(audioFilePath, result.audioBuffer);

                // Update variant with audioUrl
                const variantAudioUrl = `/uploads/admin-meditations/${audioFileName}`;
                await storage.updateAdminMeditation(variant.id, { audioUrl: variantAudioUrl });
                console.log(`[AutoGen] Audio generated for variant ${variant.id}`);
              }
            } catch (audioErr) {
              console.error(`[AutoGen] Failed to generate audio for variant ${variant.id}:`, audioErr);
            }
          }
        } catch (err) {
          console.error(`[AutoGen] Failed to generate variant ${lang}/${gender}:`, err);
        }
      }
    }

    console.log(`[AutoGen] Completed auto-generation for meditation ${originalId}`);
  }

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
  app.get(api.publicMeditations.list.path, async (req, res) => {
    const meditations = await storage.getPublishedMeditations();
    res.json(meditations);
  });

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

      // After successful voice cloning, generate personalized audio for all meditation scripts
      // This runs in the background after we send the response
      setImmediate(async () => {
        try {
          console.log(`[VoiceCloning] Starting auto-generation for user ${userId}`);
          
          // Get user's preferences to filter meditations (same logic as /api/meditation-scripts)
          const userSettings = await storage.getUserSettings(userId);
          // Normalize language code (e.g., 'en-US' -> 'en', 'es-MX' -> 'es')
          const rawLanguage = userSettings?.language || 'en';
          const userLanguage = rawLanguage.split('-')[0]; // Take first part before hyphen
          // Use the user's selected gender. If not set, prefer neutral for English
          // or default to male for Spanish/Italian (which have no neutral variants)
          let userGender = userSettings?.gender;
          if (!userGender) {
            userGender = userLanguage === 'en' ? 'neutral' : 'male';
          }
          
          // Get published meditations
          const allMeditations = await storage.getPublishedMeditations();
          
          // Group by parent (or self if no parent) - same logic as meditation-scripts endpoint
          const byOriginal = new Map<number, typeof allMeditations>();
          allMeditations.forEach(m => {
            const key = m.parentId || m.id;
            if (!byOriginal.has(key)) {
              byOriginal.set(key, []);
            }
            byOriginal.get(key)!.push(m);
          });
          
          // For each original, pick the best variant for user's preferences
          const filtered: typeof allMeditations = [];
          byOriginal.forEach((variants) => {
            // Filter to user's language first
            let langMatches = variants.filter(m => m.language === userLanguage);
            
            // If no language match, try english as fallback
            if (langMatches.length === 0) {
              langMatches = variants.filter(m => m.language === 'en');
            }
            
            // If still no match, use all variants
            if (langMatches.length === 0) {
              langMatches = variants;
            }
            
            // Now pick best gender match from language matches
            let bestMatch = langMatches.find(m => m.gender === userGender);
            if (!bestMatch) {
              bestMatch = langMatches.find(m => m.gender === 'neutral');
            }
            if (!bestMatch) {
              bestMatch = langMatches[0];
            }
            
            if (bestMatch) {
              filtered.push(bestMatch);
            }
          });
          
          console.log(`[VoiceCloning] Found ${filtered.length} meditations to generate for user ${userId} (language: ${userLanguage}, gender: ${userGender})`);
          
          // Get existing voice meditations to avoid regenerating
          const existingVoiceMeditations = await storage.getVoiceMeditations(userId);
          // Only skip if the voice meditation exists AND is ready with an audioUrl
          const completedScriptIds = new Set(
            existingVoiceMeditations
              .filter(vm => vm.status === 'ready' && vm.audioUrl)
              .map(vm => vm.scriptId)
          );
          
          for (const script of filtered) {
            // Skip if already successfully generated
            if (completedScriptIds.has(script.id)) {
              console.log(`[VoiceCloning] Skipping script ${script.id} - already generated`);
              continue;
            }
            
            try {
              // Create voice meditation entry
              const meditation = await storage.createVoiceMeditation(userId, script.id);
              
              // Generate audio using ElevenLabs TTS
              const ttsResult = await elevenlabs.textToSpeech(
                script.script,
                result.voiceId
              );
              
              // Save audio file
              const audioDir = path.join(process.cwd(), 'uploads', 'meditations');
              if (!fs.existsSync(audioDir)) {
                fs.mkdirSync(audioDir, { recursive: true });
              }
              const audioFileName = `meditation-${meditation.id}-${Date.now()}.mp3`;
              const audioFilePath = path.join(audioDir, audioFileName);
              fs.writeFileSync(audioFilePath, ttsResult.audioBuffer);
              
              // Update meditation with audioUrl
              const audioUrl = `/uploads/meditations/${audioFileName}`;
              await storage.updateVoiceMeditation(meditation.id, { 
                status: 'ready',
                audioUrl
              });
              
              console.log(`[VoiceCloning] Generated personalized audio for script ${script.id} -> ${audioUrl}`);
            } catch (genErr) {
              console.error(`[VoiceCloning] Failed to generate audio for script ${script.id}:`, genErr);
            }
          }
          
          console.log(`[VoiceCloning] Completed auto-generation for user ${userId}`);
        } catch (bgErr) {
          console.error(`[VoiceCloning] Background generation error for user ${userId}:`, bgErr);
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
      
      // Get profile to delete from ElevenLabs if needed
      const profile = await storage.getVoiceProfile(userId);
      if (profile) {
        // Also delete from ElevenLabs if voice was cloned there
        if (profile.elevenLabsVoiceId && profile.elevenLabsVoiceId !== 'placeholder_voice_id') {
          try {
            const elevenlabs = await import('./elevenlabs');
            await elevenlabs.deleteVoice(profile.elevenLabsVoiceId);
          } catch (e) {
            console.error('Failed to delete voice from ElevenLabs:', e);
          }
        }
        
        // Actually delete the voice profile from database
        await storage.deleteVoiceProfile(userId);
      }
      
      res.json({ success: true, message: "Voice profile deleted" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to reset voice profile" });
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

  // Meditation Scripts Routes
  app.get('/api/meditation-scripts', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    // Get user's preferences
    const userSettings = await storage.getUserSettings(userId);
    // Normalize language code (e.g., 'en-US' -> 'en', 'es-MX' -> 'es')
    const rawLanguage = userSettings?.language || 'en';
    const userLanguage = rawLanguage.split('-')[0]; // Take first part before hyphen
    // Use the user's selected gender. If not set (legacy users), prefer neutral for English
    // or default to male for Spanish/Italian (which have no neutral variants)
    let userGender = userSettings?.gender;
    if (!userGender) {
      // Check if language has neutral variants (only English does)
      userGender = userLanguage === 'en' ? 'neutral' : 'male';
    }
    
    console.log('[MeditationScripts] User preferences:', { userId, rawLanguage, userLanguage, userGender });

    // Get published meditations from admin_meditations
    const allMeditations = await storage.getPublishedMeditations();
    console.log('[MeditationScripts] Total published meditations:', allMeditations.length);
    
    // Filter by user's language, then pick best gender match per original meditation
    // First, group by parent (or self if no parent)
    const byOriginal = new Map<number, typeof allMeditations>();
    allMeditations.forEach(m => {
      const key = m.parentId || m.id;
      if (!byOriginal.has(key)) {
        byOriginal.set(key, []);
      }
      byOriginal.get(key)!.push(m);
    });
    
    // For each original, pick the best variant for user's preferences
    const filtered: typeof allMeditations = [];
    byOriginal.forEach((variants, key) => {
      // Filter to user's language first
      let langMatches = variants.filter(m => m.language === userLanguage);
      
      // If no language match, try english as fallback
      if (langMatches.length === 0) {
        langMatches = variants.filter(m => m.language === 'en');
      }
      
      // If still no match, use all variants
      if (langMatches.length === 0) {
        langMatches = variants;
      }
      
      // Now pick best gender match from language matches
      let bestMatch = langMatches.find(m => m.gender === userGender);
      if (!bestMatch) {
        bestMatch = langMatches.find(m => m.gender === 'neutral');
      }
      if (!bestMatch) {
        bestMatch = langMatches[0]; // Just take the first one
      }
      
      if (bestMatch) {
        filtered.push(bestMatch);
      }
    });
    
    console.log('[MeditationScripts] Filtered meditations:', filtered.length);

    // Sort by displayOrder
    filtered.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

    // Get user's voice meditations
    const voiceMeditations = await storage.getVoiceMeditations(userId);
    
    // Merge with user's generated audios
    const result = filtered.map(script => {
      const generated = voiceMeditations.find(vm => vm.scriptId === script.id);
      return {
        ...script,
        audioUrl: generated?.audioUrl || script.audioUrl || null,
        generationStatus: generated?.status || null
      };
    });
    
    // Prevent browser caching to ensure fresh content
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.json(result);
  });

  // Voice Meditations Routes
  app.post('/api/voice-meditations/generate', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const userId = user.claims.sub;

    try {
      // Validate request body
      const { scriptId } = generateVoiceMeditationSchema.parse(req.body);

      // Check if user has a ready voice profile
      const voiceProfile = await storage.getVoiceProfile(userId);
      if (!voiceProfile || voiceProfile.status !== 'ready') {
        return res.status(400).json({ message: "Voice profile not ready" });
      }

      // Get the script text
      const scripts = await storage.getAdminMeditations();
      const script = scripts.find(s => s.id === scriptId);
      if (!script) {
        return res.status(404).json({ message: "Script not found" });
      }

      // Create voice meditation entry
      const meditation = await storage.createVoiceMeditation(userId, scriptId);

      // Check if ElevenLabs is configured and user has a real voice ID
      if (!elevenlabs.isConfigured() || !voiceProfile.elevenLabsVoiceId || voiceProfile.elevenLabsVoiceId === 'placeholder_voice_id') {
        // Fallback to placeholder
        await storage.updateVoiceMeditation(meditation.id, { 
          status: 'ready',
          audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
        });
        return res.json({ success: true, meditation, message: "Generated (demo mode)" });
      }

      // Generate audio using ElevenLabs TTS
      const result = await elevenlabs.textToSpeech(
        script.script,
        voiceProfile.elevenLabsVoiceId
      );

      // Save audio file
      const audioDir = path.join(process.cwd(), 'uploads', 'meditations');
      if (!fs.existsSync(audioDir)) {
        fs.mkdirSync(audioDir, { recursive: true });
      }
      const audioFileName = `meditation-${meditation.id}-${Date.now()}.mp3`;
      const audioFilePath = path.join(audioDir, audioFileName);
      fs.writeFileSync(audioFilePath, result.audioBuffer);

      // Update meditation with audioUrl
      const audioUrl = `/uploads/meditations/${audioFileName}`;
      await storage.updateVoiceMeditation(meditation.id, { 
        status: 'ready',
        audioUrl
      });

      res.json({ success: true, meditation: { ...meditation, audioUrl, status: 'ready' } });
    } catch (err) {
      console.error('Voice meditation generation error:', err);
      res.status(500).json({ message: "Failed to generate meditation" });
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
}
