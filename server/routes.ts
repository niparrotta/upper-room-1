import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { z } from "zod";
import { format } from "date-fns";
import OpenAI from "openai";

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
}
