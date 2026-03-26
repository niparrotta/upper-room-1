import type { Express } from "express";
import bcrypt from "bcryptjs";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";
import { storage } from "../../storage";

const BCRYPT_ROUNDS = 12;

function getUserId(req: any): string {
  if (req.user?.emailAuth === true) {
    return req.user.id;
  }
  return req.user.claims.sub;
}

export function registerAuthRoutes(app: Express): void {
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const user = await authStorage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.post("/api/auth/touch", (req, res) => {
    if (req.isAuthenticated()) {
      req.session.touch();
      req.session.save((err) => {
        if (err) {
          console.error("[AUTH] Session touch save failed:", err);
        }
        res.json({ ok: true });
      });
    } else {
      res.json({ ok: false });
    }
  });

  app.post("/api/auth/email/login", async (req: any, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await authStorage.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({ error: "No account found with that email" });
    }

    if (!user.passwordHash) {
      return res.status(403).json({
        error: "NO_PASSWORD_SET",
        message: "This account was created with Replit. Visit upperroomlearning.com on a browser and set a password in Settings, then return here to sign in.",
      });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: "Incorrect password" });
    }

    const sessionUser = { emailAuth: true, id: user.id, email: user.email, claims: { sub: user.id } };
    req.logIn(sessionUser, (err: any) => {
      if (err) {
        console.error("[AUTH] Email login session error:", err);
        return res.status(500).json({ error: "Session error" });
      }
      req.session.save(() => {
        console.log(`[AUTH] Email login success: ${user.id} (${user.email})`);
        res.json({ ok: true, userId: user.id });
      });
    });
  });

  app.post("/api/auth/email/register", async (req: any, res) => {
    const { email, password, firstName } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const existing = await authStorage.getUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists. Try signing in instead." });
    }

    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await authStorage.createEmailUser(email, hash, firstName);

    try {
      await storage.upsertLeaderboardSettings(user.id, {
        displayName: firstName || email.split("@")[0],
        showOnLeaderboard: true,
        isAnonymous: false,
      });
    } catch (err) {
      console.error("[AUTH] Failed to create leaderboard settings for email user:", err);
    }

    const sessionUser = { emailAuth: true, id: user.id, email: user.email, claims: { sub: user.id } };
    req.logIn(sessionUser, (err: any) => {
      if (err) {
        console.error("[AUTH] Email register session error:", err);
        return res.status(500).json({ error: "Session error" });
      }
      req.session.save(() => {
        console.log(`[AUTH] Email registration success: ${user.id} (${user.email})`);
        res.json({ ok: true, userId: user.id });
      });
    });
  });

  app.post("/api/auth/email/set-password", isAuthenticated, async (req: any, res) => {
    const { password } = req.body || {};
    if (!password || password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const userId = getUserId(req);
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await authStorage.setPasswordHash(userId, hash);
    console.log(`[AUTH] Password set for user: ${userId}`);
    res.json({ ok: true });
  });
}
