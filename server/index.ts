import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import path from "path";
import { storage } from "./storage";
import { sendPushToUser, isApnsConfigured, isFcmConfigured } from "./pushNotifications";
import { checkIQBibleHealth } from "./iq-bible-api";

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
  await registerRoutes(httpServer, app);

  // Daily reminder scheduler — runs every minute to check which users have
  // a reminder time matching the current UTC HH:MM and sends them a push.
  function startDailyReminderScheduler() {
    const TITLE = 'Time in the Word 📖';
    const BODY = 'Your daily reading is waiting for you.';

    function getCurrentUTCHHMM(): string {
      const now = new Date();
      const hh = String(now.getUTCHours()).padStart(2, '0');
      const mm = String(now.getUTCMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }

    async function fireReminders() {
      const currentTime = getCurrentUTCHHMM();
      try {
        const userIds = await storage.getUsersEligibleForReminder(currentTime);
        if (userIds.length === 0) return;
        log(`[reminder] Sending daily reminder to ${userIds.length} user(s) at UTC ${currentTime}`, 'scheduler');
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
      log(`[push] APNs configured: ${isApnsConfigured()} | FCM configured: ${isFcmConfigured()}`);
      if (!isFcmConfigured()) {
        log(`[push] WARNING: FCM_SERVICE_ACCOUNT_JSON not set — Android push notifications will not be delivered`);
      }
    },
  );
})();
