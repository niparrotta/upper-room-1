import type { Express } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";
import { storage } from "../../storage";
import { sendRecoveryEmail } from "./email";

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
        message: "This account was created with Replit. Use the 'Can't sign in?' link to recover your account.",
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

  // ─── Recovery Flow ───────────────────────────────────────────────────────────

  // Step 1: User submits email → generate token → send email
  app.post("/api/auth/recovery/request", async (req: any, res) => {
    const { email } = req.body || {};
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({ error: "Valid email is required" });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Always respond with success to avoid leaking which emails exist
    const user = await authStorage.getUserByEmail(normalizedEmail);
    if (!user) {
      console.log(`[RECOVERY] No account found for email: ${normalizedEmail}`);
      return res.json({ ok: true });
    }

    const token = randomBytes(48).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await authStorage.createRecoveryToken(normalizedEmail, token, expiresAt);

    // Prefer APP_BASE_URL or REPLIT_DOMAINS over req.hostname to avoid host-header spoofing
    const baseUrl =
      process.env.APP_BASE_URL ||
      (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(",")[0].trim()}` : null) ||
      `https://${req.hostname}`;
    const recoveryUrl = `${baseUrl}/recover?token=${token}`;
    console.log(`[RECOVERY] Sending recovery link to ${normalizedEmail}`);

    const sent = await sendRecoveryEmail(normalizedEmail, recoveryUrl);
    if (!sent) {
      console.error(`[RECOVERY] Failed to send recovery email to ${normalizedEmail} — SMTP may be misconfigured`);
    }

    res.json({ ok: true });
  });

  // Step 2: /recover?token=... validates the token then redirects to Replit OIDC
  // The OIDC callback will check for recovery mode and redirect to /set-password
  app.get("/api/auth/recovery/validate", async (req: any, res) => {
    const { token } = req.query as { token?: string };
    if (!token) {
      return res.redirect("/start?recovery=invalid");
    }

    const record = await authStorage.getValidRecoveryToken(token);
    if (!record) {
      return res.redirect("/start?recovery=invalid");
    }

    // Store the recovery token in session so we can use it after OIDC callback
    (req.session as any).recoveryToken = token;
    (req.session as any).recoveryEmail = record.email;

    req.session.save(() => {
      // Redirect to Replit OIDC login (recovery mode)
      res.redirect(`/api/login?returnTo=/set-password&recovery=1`);
    });
  });

  // Step 3: After Replit auth, user sets a password on the /set-password page
  // This endpoint saves the password and marks the token as used
  app.post("/api/auth/recovery/complete", isAuthenticated, async (req: any, res) => {
    const { password } = req.body || {};
    if (!password || password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const recoveryToken = (req.session as any).recoveryToken as string | undefined;
    if (!recoveryToken) {
      return res.status(400).json({ error: "No active recovery session" });
    }

    // Validate the token is still valid
    const record = await authStorage.getValidRecoveryToken(recoveryToken);
    if (!record) {
      return res.status(400).json({ error: "Recovery link has expired or already been used" });
    }

    // Enforce identity binding: the authenticated user's email must match the token's email
    const authenticatedEmail: string | undefined =
      req.user?.emailAuth === true
        ? req.user.email
        : req.user?.claims?.email;

    if (!authenticatedEmail || authenticatedEmail.toLowerCase().trim() !== record.email) {
      console.warn(`[RECOVERY] Identity mismatch: token email=${record.email}, auth email=${authenticatedEmail}`);
      return res.status(403).json({ error: "Authenticated account does not match the recovery email" });
    }

    // Find the user by the recovery token's email to ensure we update the correct account
    const targetUser = await authStorage.getUserByEmail(record.email);
    if (!targetUser) {
      return res.status(400).json({ error: "Account not found" });
    }

    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await authStorage.setPasswordHash(targetUser.id, hash);
    await authStorage.markRecoveryTokenUsed(recoveryToken);

    // Clear recovery state from session
    delete (req.session as any).recoveryToken;
    delete (req.session as any).recoveryEmail;

    req.session.save(() => {
      console.log(`[RECOVERY] Password set successfully for user: ${targetUser.id}`);
      res.json({ ok: true });
    });
  });

  // Check if we're in recovery mode (for the /set-password page)
  app.get("/api/auth/recovery/status", isAuthenticated, async (req: any, res) => {
    const recoveryToken = (req.session as any).recoveryToken as string | undefined;
    res.json({ inRecovery: !!recoveryToken });
  });
}
