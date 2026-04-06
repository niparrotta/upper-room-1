import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { createHash, randomBytes } from "crypto";
import { authStorage } from "./storage";
import { storage } from "../../storage";

let onUserRegistered: (() => void) | null = null;
export function setOnUserRegistered(callback: () => void) {
  onUserRegistered = callback;
}

const mobileAuthCodes = new Map<string, { user: any; expiresAt: number }>();
const mobilePkceStates = new Map<string, { codeVerifier: string; expiresAt: number }>();

function generateMobileCode(): string {
  return randomBytes(36).toString('base64url');
}

function generateCodeVerifier(): string {
  return randomBytes(32).toString('base64url');
}

function generateCodeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

function hasMobileMarker(req: any): boolean {
  const cookieHeader: string = req.headers?.cookie || '';
  return cookieHeader.split(';').some((c: string) => c.trim() === 'cap_native=1');
}

function mobileBridgePage(deepLink: string): string {
  return `<!DOCTYPE html>
<html><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Signing in...</title>
  <style>
    body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;
    background:#0f172a;color:#e2e8f0;font-family:-apple-system,sans-serif;text-align:center}
    p{margin:8px 0;opacity:.6;font-size:14px}
    a{color:#d4af37;text-decoration:none}
  </style>
</head>
<body>
  <div>
    <p>Signing you in...</p>
    <p>If the app does not open, <a href="/">tap here</a>.</p>
  </div>
  <script>
    window.location.href = ${JSON.stringify(deepLink)};
    setTimeout(function(){ window.location.href = '/'; }, 3000);
  </script>
</body>
</html>`;
}

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

export function getSession() {
  const sessionMaxAgeMs = 365 * 24 * 60 * 60 * 1000;
  const sessionTtlSeconds = Math.floor(sessionMaxAgeMs / 1000);
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtlSeconds,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: sessionMaxAgeMs,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

function deriveDisplayName(claims: any): string {
  const fullName = [claims["first_name"], claims["last_name"]].filter(Boolean).join(" ");
  if (fullName) return fullName;
  const email = claims["email"];
  if (email && email.includes("@")) return email.split("@")[0];
  return "Walker";
}

async function upsertUser(claims: any) {
  const user = await authStorage.upsertUser({
    id: claims["sub"],
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
  });

  const userId = claims["sub"];
  const displayName = deriveDisplayName(claims);
  try {
    const existing = await storage.getLeaderboardSettings(userId);
    if (!existing) {
      await storage.upsertLeaderboardSettings(userId, {
        displayName,
        showOnLeaderboard: true,
        isAnonymous: false,
      });
    } else if (displayName !== "Walker" && (!existing.displayName || existing.displayName === "Walker")) {
      await storage.upsertLeaderboardSettings(userId, {
        displayName,
      });
    }
  } catch (err) {
    console.error("Failed to create leaderboard settings on login:", err);
  }

  if (onUserRegistered) onUserRegistered();
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback
  ) => {
    try {
      const user = {};
      updateUserSession(user, tokens);
      const claims = tokens.claims();
      console.log(`[AUTH] Login attempt for user: ${claims["sub"]} (${claims["email"] || "no email"})`);
      await upsertUser(claims);
      console.log(`[AUTH] Login successful for user: ${claims["sub"]}`);
      verified(null, user);
    } catch (err) {
      console.error(`[AUTH] Login FAILED during upsert:`, err);
      verified(err as Error);
    }
  };

  // Keep track of registered strategies
  const registeredStrategies = new Set<string>();

  // Helper function to ensure strategy exists for a domain
  const ensureStrategy = (domain: string) => {
    const strategyName = `replitauth:${domain}`;
    if (!registeredStrategies.has(strategyName)) {
      const strategy = new Strategy(
        {
          name: strategyName,
          config,
          scope: "openid email profile offline_access",
          callbackURL: `https://${domain}/api/callback`,
        },
        verify
      );
      passport.use(strategy);
      registeredStrategies.add(strategyName);
    }
  };

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", async (req, res, next) => {
    const returnTo = req.query.returnTo as string;
    if (returnTo && returnTo.startsWith("/")) {
      (req.session as any).returnTo = returnTo;
    }

    const isMobile = req.query.mobile === "1" || hasMobileMarker(req);

    if (isMobile) {
      try {
        const oidcConfig = await getOidcConfig();
        const state = 'm_' + generateMobileCode();
        const codeVerifier = generateCodeVerifier();
        const codeChallenge = generateCodeChallenge(codeVerifier);

        mobilePkceStates.set(state, { codeVerifier, expiresAt: Date.now() + 10 * 60 * 1000 });

        const authUrl = client.buildAuthorizationUrl(oidcConfig, {
          redirect_uri: `https://${req.hostname}/api/callback`,
          scope: 'openid email profile offline_access',
          state,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          prompt: 'login consent',
        } as any);

        const fromWebView = hasMobileMarker(req);
        console.log("[AUTH] Mobile PKCE login initiated, state:", state.slice(0, 10) + "...", fromWebView ? "(from WkWebView - serving bridge page)" : "(from Safari - redirecting)");

        if (req.query.format === 'json') {
          return res.json({ authUrl: authUrl.href });
        }

        if (fromWebView) {
          // replit.com is NOT in allowNavigation, so Capacitor intercepts any
          // navigation to that domain, opens it in Safari, and cancels the
          // WkWebView navigation. We use window.location.href (not window.open)
          // so the navigation goes through Capacitor's policy handler.
          // history.back() then returns the WkWebView to our app so our
          // appUrlOpen listener is alive when the deep link fires.
          const safeUrl = authUrl.href.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const html = [
            '<!DOCTYPE html><html><head><meta charset="utf-8">',
            '<meta name="viewport" content="width=device-width,initial-scale=1">',
            '</head><body><p style="font-family:sans-serif;padding:20px">Opening sign in...</p><script>',
            'window.location.href=\'' + safeUrl + '\';',
            '</script></body></html>'
          ].join('');
          return res.send(html);
        }

        return res.redirect(authUrl.href);
      } catch (err) {
        console.error("[AUTH] Mobile PKCE init failed:", err);
        return next(err);
      }
    }

    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    })(req, res, next);
  });

  app.get("/api/callback", async (req, res, next) => {
    const state = req.query.state as string;

    if (state?.startsWith('m_') && mobilePkceStates.has(state)) {
      const entry = mobilePkceStates.get(state)!;
      mobilePkceStates.delete(state);

      if (entry.expiresAt < Date.now()) {
        console.warn("[AUTH] Mobile PKCE state expired");
        return res.redirect('/api/login?mobile=1');
      }

      try {
        const oidcConfig = await getOidcConfig();
        const callbackUrl = new URL(`https://${req.hostname}${req.originalUrl}`);

        const tokens = await (client as any).authorizationCodeGrant(oidcConfig, callbackUrl, {
          pkceCodeVerifier: entry.codeVerifier,
          expectedState: state,
        });

        const userObj: any = {};
        updateUserSession(userObj, tokens);
        const claims = tokens.claims();
        console.log("[AUTH] Mobile PKCE: user authenticated:", claims["sub"]);
        await upsertUser(claims);

        req.logIn(userObj, (loginErr) => {
          if (loginErr) {
            console.error("[AUTH] Mobile PKCE logIn failed:", loginErr);
            return res.redirect('/api/login?mobile=1');
          }
          const code = generateMobileCode();
          mobileAuthCodes.set(code, { user: userObj, expiresAt: Date.now() + 5 * 60 * 1000 });
          console.log("[AUTH] Mobile PKCE: redirecting to app for user", claims["sub"]);
          req.session.save(() => res.redirect(`https://${req.hostname}/?mobile_auth_code=${encodeURIComponent(code)}`));
        });
      } catch (err) {
        console.error("[AUTH] Mobile PKCE callback failed:", err);
        return res.redirect('/api/login?mobile=1');
      }
      return;
    }

    ensureStrategy(req.hostname);
    passport.authenticate(
      `replitauth:${req.hostname}`,
      { failureRedirect: "/api/login" },
      (err: any, user: any) => {
        if (err || !user) return res.redirect("/api/login");

        req.logIn(user, (loginErr) => {
          if (loginErr) return res.redirect("/api/login");

          // Check if this is a recovery flow
          const recoveryToken = (req.session as any).recoveryToken as string | undefined;
          if (recoveryToken) {
            // Keep the recovery token in session so /set-password can use it
            req.session.save(() => res.redirect("/set-password"));
            return;
          }

          const returnTo = (req.session as any).returnTo as string | undefined;
          delete (req.session as any).returnTo;
          const safePath = returnTo?.startsWith("/") ? returnTo : "/";
          req.session.save(() => res.redirect(safePath));
        });
      }
    )(req, res, next);
  });

  app.get("/api/auth/mobile-exchange", (req, res) => {
    const code = req.query.code as string;
    console.log("[AUTH] Mobile exchange called, code present:", !!code, "map size:", mobileAuthCodes.size);
    if (!code) {
      console.warn("[AUTH] Mobile exchange: missing code");
      return res.status(400).json({ error: "Missing code" });
    }
    const entry = mobileAuthCodes.get(code);
    if (!entry || entry.expiresAt < Date.now()) {
      mobileAuthCodes.delete(code);
      console.warn("[AUTH] Mobile exchange: invalid or expired code");
      return res.status(400).json({ error: "Invalid or expired code" });
    }
    mobileAuthCodes.delete(code);
    req.logIn(entry.user, (err) => {
      if (err) {
        console.error("[AUTH] Mobile exchange: logIn failed", err);
        return res.status(500).json({ error: "Login failed" });
      }
      req.session.save(() => {
        console.log("[AUTH] Mobile exchange: session established for user", entry.user?.claims?.sub);
        res.json({ ok: true });
      });
    });
  });

  app.get("/api/logout", (req, res) => {
    const user = req.user as any;
    req.logout(() => {
      if (user?.emailAuth === true) {
        return res.redirect('/start');
      }
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (user?.emailAuth === true) {
    return next();
  }

  if (!user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  const bufferSeconds = 60;
  if (now <= user.expires_at - bufferSeconds) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    console.warn("[AUTH] Token expired and no refresh token available for user:", user.claims?.sub);
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  console.log("[AUTH] Token expired/expiring, refreshing for user:", user.claims?.sub);

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const config = await getOidcConfig();
      const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
      updateUserSession(user, tokenResponse);
      console.log("[AUTH] Token refreshed successfully for user:", user.claims?.sub);
      return req.session.save((err) => {
        if (err) {
          console.error("[AUTH] Failed to save refreshed session:", err);
        }
        return next();
      });
    } catch (error: any) {
      console.error(`[AUTH] Token refresh attempt ${attempt} failed for user ${user.claims?.sub}:`, error?.message || error);
      if (attempt < 2) {
        await new Promise(r => setTimeout(r, 500));
      }
    }
  }

  console.warn("[AUTH] All token refresh attempts failed for user:", user.claims?.sub);
  res.status(401).json({ message: "Unauthorized" });
};
