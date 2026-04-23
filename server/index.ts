import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import path from "path";
import { storage } from "./storage";
import { sendPushToUser, logPushCredentialStatus } from "./pushNotifications";
import { checkIQBibleHealth } from "./iq-bible-api";
import { Pool } from "pg";

async function ensureDatabaseColumns() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(`
      ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS timezone text
    `);
    console.log('[db] user_settings.timezone column ensured');

    // Ensure columns added by Task #219 (phone contact sync) exist in DB
    await pool.query(`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone text`);
    await pool.query(`ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS allow_find_by_phone boolean DEFAULT true`);

    // Update the column default so new inserts get 7:33 PM without relying on app-level defaults
    await pool.query(`
      ALTER TABLE user_settings
      ALTER COLUMN scripture_reminder_time SET DEFAULT '19:33'
    `);
    console.log('[db] user_settings.scripture_reminder_time column default set to 19:33');

    // Migrate existing users still on the old 6:33 AM default to the new 7:33 PM default
    const { rowCount: migratedReminders } = await pool.query(`
      UPDATE user_settings
      SET scripture_reminder_time = '19:33'
      WHERE scripture_reminder_time = '06:33'
    `);
    if (migratedReminders && migratedReminders > 0) {
      console.log(`[db] Migrated ${migratedReminders} user(s) from 06:33 to 19:33 reminder time`);
    } else {
      console.log('[db] Reminder time migration: no users on old default (06:33)');
    }

    // Post-migration verification: confirm zero rows remain on the old default
    const { rows: verifyRows } = await pool.query<{ remaining: string }>(`
      SELECT COUNT(*) AS remaining FROM user_settings WHERE scripture_reminder_time = '06:33'
    `);
    const remaining = parseInt(verifyRows[0]?.remaining ?? '0', 10);
    if (remaining === 0) {
      console.log('[db] Reminder migration verified: 0 rows remain on old default (06:33)');
    } else {
      console.warn(`[db] WARNING: ${remaining} row(s) still have old reminder time 06:33 after migration`);
    }

    // Safety net: ensure every user has a profile row so the app never breaks
    // when profiles table data is lost (e.g. after a bad migration).
    const { rowCount } = await pool.query(`
      INSERT INTO profiles (user_id, subscription_status, has_voice_cloning)
      SELECT u.id, 'free', true
      FROM users u
      WHERE NOT EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = u.id)
    `);
    if (rowCount && rowCount > 0) {
      console.log(`[db] Profile backfill: created ${rowCount} missing profile rows`);
    } else {
      console.log('[db] Profile rows verified (no gaps found)');
    }
  } catch (err) {
    console.error('[db] Failed to ensure database columns:', err);
  } finally {
    await pool.end();
  }
}

const app = express();
const httpServer = createServer(app);

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await ensureDatabaseColumns();
  await registerRoutes(httpServer, app);

  function getCurrentUTCHHMM(): string {
    const now = new Date();
    const hh = String(now.getUTCHours()).padStart(2, '0');
    const mm = String(now.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  // Daily reminder scheduler — runs every minute to check which users have
  // a reminder time matching the current local time (per their stored timezone,
  // falling back to UTC for users without a valid timezone) and sends them a push.
  function startDailyReminderScheduler() {
    const TITLE = 'Time in the Word 📖';
    const BODY = 'Your daily reading is waiting for you.';

    async function fireReminders() {
      try {
        const userIds = await storage.getUsersEligibleForReminder();
        if (userIds.length === 0) return;
        log(`[reminder] Sending daily reminder to ${userIds.length} user(s) (local-time match)`, 'scheduler');
        for (const userId of userIds) {
          try {
            await sendPushToUser(userId, { title: TITLE, body: BODY, data: { path: '/' } });
          } catch (err) {
            console.error(`[reminder] Failed to send to user ${userId}:`, err);
          }
        }
      } catch (err) {
        console.error('[reminder] Scheduler error:', err);
      }
    }

    // Schedule to fire at the start of every minute
    const now = new Date();
    const msUntilNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();

    setTimeout(() => {
      fireReminders();
      setInterval(fireReminders, 60_000);
    }, msUntilNextMinute);

    log(`Daily reminder scheduler started (fires every minute, next tick in ${Math.round(msUntilNextMinute / 1000)}s)`, 'scheduler');
  }

  startDailyReminderScheduler();

  // Streak-at-risk evening reminder — fires every minute, sends push at 18:33 local time
  // to users who have an active streak but haven't completed today's reading yet.
  function startStreakReminderScheduler() {
    const STREAK_TITLES: Record<string, string> = {
      en: "Don't break your streak! 🔥",
      es: "¡No rompas tu racha! 🔥",
      it: "Non spezzare la tua striscia! 🔥",
    };
    const STREAK_BODIES: Record<string, string> = {
      en: "You're {{n}}-days strong — finish today's reading to keep it alive!",
      es: "Llevas {{n}} días seguidos — ¡termina la lectura de hoy para mantenerla!",
      it: "Hai {{n}} giorni di fila — finisci la lettura di oggi per mantenerla!",
    };

    function buildBody(lang: string, streak: number): string {
      const template = STREAK_BODIES[lang] ?? STREAK_BODIES.en;
      return template.replace('{{n}}', String(streak));
    }

    async function fireStreakReminders() {
      const currentTime = getCurrentUTCHHMM();
      try {
        const eligible = await storage.getUsersEligibleForStreakReminder();
        if (eligible.length === 0) return;
        log(`[streak-reminder] Sending streak-at-risk push to ${eligible.length} user(s) at UTC ${currentTime}`, 'scheduler');
        for (const { userId, currentStreak, language } of eligible) {
          try {
            const lang = language in STREAK_TITLES ? language : 'en';
            const title = STREAK_TITLES[lang];
            const body = buildBody(lang, currentStreak);
            await sendPushToUser(userId, { title, body, data: { path: '/' } });
          } catch (err) {
            console.error(`[streak-reminder] Failed to send to user ${userId}:`, err);
          }
        }
      } catch (err) {
        console.error('[streak-reminder] Scheduler error:', err);
      }
    }

    const now = new Date();
    const msUntilNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();
    setTimeout(() => {
      fireStreakReminders();
      setInterval(fireStreakReminders, 60_000);
    }, msUntilNextMinute);

    log(`Streak reminder scheduler started (fires every minute, next tick in ${Math.round(msUntilNextMinute / 1000)}s)`, 'scheduler');
  }

  startStreakReminderScheduler();

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    async () => {
      log(`serving on port ${port}`);
      // Audio API health check on startup
      const audioHealth = await checkIQBibleHealth();
      if (audioHealth.status === 'OK') {
        log(`[AudioAPI] IQ Bible API is healthy`);
      } else if (audioHealth.ok) {
        log(`[AudioAPI] IQ Bible is down but WordProject fallback is active — audio working via backup`);
      } else {
        log(`[AudioAPI] WARNING: Audio not working — status=${audioHealth.status} — ${audioHealth.detail}`);
      }
      // Push notification config check
      logPushCredentialStatus();
    },
  );
})();
