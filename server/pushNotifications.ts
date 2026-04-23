import apn from "@parse/node-apn";
import * as admin from "firebase-admin";
import { db } from "./db";
import { deviceTokens, userSettings } from "../shared/schema";
import { eq, and } from "drizzle-orm";

const BUNDLE_ID = "com.nicolaparrotta.upperroom";

let apnProvider: apn.Provider | null = null;

function isApnsProduction(): boolean {
  const explicit = process.env.APNS_PRODUCTION;
  if (explicit !== undefined) {
    return explicit === "true" || explicit === "1";
  }
  return process.env.NODE_ENV === "production";
}

function getApnsProvider(): apn.Provider | null {
  if (apnProvider) return apnProvider;
  const keyId = process.env.APNS_KEY_ID;
  const teamId = process.env.APNS_TEAM_ID;
  const privateKey = process.env.APNS_PRIVATE_KEY;
  if (!keyId || !teamId || !privateKey) {
    return null;
  }
  try {
    const production = isApnsProduction();
    // Normalize the key: handle both literal \n and space-separated PEM formats
    let keyPem = privateKey.replace(/\\n/g, "\n");
    // If still no newlines, the key was stored with spaces — reconstruct proper PEM
    if (!keyPem.includes("\n")) {
      const match = keyPem.match(/-----BEGIN PRIVATE KEY-----\s*(.*?)\s*-----END PRIVATE KEY-----/s);
      if (match) {
        const b64 = match[1].replace(/\s+/g, "");
        const lines = b64.match(/.{1,64}/g) ?? [];
        keyPem = "-----BEGIN PRIVATE KEY-----\n" + lines.join("\n") + "\n-----END PRIVATE KEY-----\n";
      }
    }
    apnProvider = new apn.Provider({
      token: {
        key: keyPem,
        keyId,
        teamId,
      },
      production,
    });
    console.log(`[push] APNs provider created (production=${production})`);
    return apnProvider;
  } catch (err) {
    console.error("[push] Failed to create APNs provider:", err);
    return null;
  }
}

let fcmInitialized = false;

function getFcmApp(): admin.app.App | null {
  if (fcmInitialized) {
    try {
      return admin.app("fcm");
    } catch {
      return null;
    }
  }

  const serviceAccountJson = process.env.FCM_SERVICE_ACCOUNT_JSON;
  if (!serviceAccountJson) {
    return null;
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountJson);
    const app = admin.initializeApp(
      { credential: admin.credential.cert(serviceAccount) },
      "fcm",
    );
    fcmInitialized = true;
    console.log("[push] Firebase Admin SDK initialized for FCM");
    return app;
  } catch (err) {
    console.error("[push] Failed to initialize Firebase Admin SDK:", err);
    return null;
  }
}

function fcmErrorCode(err: unknown): string {
  if (err !== null && typeof err === "object") {
    const e = err as Record<string, unknown>;
    if (typeof e.errorInfo === "object" && e.errorInfo !== null) {
      const info = e.errorInfo as Record<string, unknown>;
      if (typeof info.code === "string") return info.code;
    }
    if (typeof e.code === "string") return e.code;
  }
  return "";
}

function tokenSuffix(token: string): string {
  return token.slice(-8);
}

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  badge?: number;
}

export interface PushResult {
  platform: "ios" | "android";
  tokenSuffix: string;
  success: boolean;
  reason?: string;
}

export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
): Promise<PushResult[]> {
  const tokens = await db
    .select({ token: deviceTokens.token, platform: deviceTokens.platform })
    .from(deviceTokens)
    .where(eq(deviceTokens.userId, userId));

  if (!tokens.length) {
    console.log(`[push] No device tokens for user ${userId} — skipping`);
    return [];
  }

  const iosTokens = tokens
    .filter((t) => t.platform === "ios")
    .map((t) => t.token);

  const androidTokens = tokens
    .filter((t) => t.platform === "android")
    .map((t) => t.token);

  const results: PushResult[] = [];

  // iOS via APNs
  if (iosTokens.length > 0) {
    const provider = getApnsProvider();
    if (provider) {
      const notification = new apn.Notification();
      notification.topic = BUNDLE_ID;
      notification.expiry = Math.floor(Date.now() / 1000) + 3600;
      notification.alert = { title: payload.title, body: payload.body };
      if (payload.badge !== undefined) notification.badge = payload.badge;
      if (payload.data) notification.payload = { data: payload.data };
      notification.sound = "default";

      for (const token of iosTokens) {
        const suffix = tokenSuffix(token);
        console.log(`[push] Sending iOS push to user ${userId} token=...${suffix}`);
        try {
          const result = await provider.send(notification, token);
          if (result.failed.length > 0) {
            const failure = result.failed[0] as Record<string, unknown>;
            const httpStatus = typeof failure.status === "number" ? failure.status : "n/a";
            const reason = (failure.reason as string | undefined)
              ?? (failure.error instanceof Error ? failure.error.message : undefined)
              ?? "Unknown";
            console.warn(
              `[push] APNs delivery failed for user ${userId} token=...${suffix}: status=${httpStatus} reason=${reason}`,
            );
            if (reason === "BadDeviceToken" || reason === "Unregistered") {
              await db
                .delete(deviceTokens)
                .where(
                  and(
                    eq(deviceTokens.userId, userId),
                    eq(deviceTokens.token, token),
                  ),
                );
              console.log(
                `[push] Removed stale iOS token for user ${userId} (reason: ${reason})`,
              );
            }
            results.push({ platform: "ios", tokenSuffix: suffix, success: false, reason });
          } else {
            console.log(
              `[push] APNs delivered to user ${userId} token=...${suffix} sent=${JSON.stringify(result.sent)} failed=${JSON.stringify(result.failed)}`,
            );
            results.push({ platform: "ios", tokenSuffix: suffix, success: true });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`[push] APNs send error for user ${userId} token=...${suffix}:`, err);
          results.push({ platform: "ios", tokenSuffix: suffix, success: false, reason: msg });
        }
      }
    } else {
      console.warn(
        "[push] APNs not configured — skipping iOS push for user",
        userId,
      );
      for (const token of iosTokens) {
        results.push({ platform: "ios", tokenSuffix: tokenSuffix(token), success: false, reason: "APNs not configured" });
      }
    }
  }

  // Android via FCM
  if (androidTokens.length > 0) {
    const fcmApp = getFcmApp();
    if (fcmApp) {
      const messaging = fcmApp.messaging();
      for (const token of androidTokens) {
        const suffix = tokenSuffix(token);
        console.log(`[push] Sending Android push to user ${userId} token=...${suffix}`);
        try {
          const messageId = await messaging.send({
            token,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: payload.data ?? {},
            android: {
              priority: "high",
              notification: {
                sound: "default",
              },
            },
          });
          console.log(`[push] FCM delivered to user ${userId} token=...${suffix} messageId=${messageId}`);
          results.push({ platform: "android", tokenSuffix: suffix, success: true });
        } catch (err: unknown) {
          const code = fcmErrorCode(err);
          const msg = err instanceof Error ? err.message : String(err);
          const errInfo = (err as any)?.errorInfo ? JSON.stringify((err as any).errorInfo) : null;
          console.warn(`[push] FCM delivery failed for user ${userId} token=...${suffix}: code=${code} msg=${msg}${errInfo ? ` errorInfo=${errInfo}` : ''}`);
          if (
            code === "messaging/registration-token-not-registered" ||
            code === "messaging/invalid-registration-token"
          ) {
            await db
              .delete(deviceTokens)
              .where(
                and(
                  eq(deviceTokens.userId, userId),
                  eq(deviceTokens.token, token),
                ),
              );
            console.log(
              `[push] Removed stale Android token for user ${userId} (code: ${code})`,
            );
          } else {
            console.error("[push] FCM send error for token:", err);
          }
          results.push({ platform: "android", tokenSuffix: suffix, success: false, reason: code || msg });
        }
      }
    } else {
      console.warn(
        "[push] FCM not configured — skipping Android push for user",
        userId,
      );
      for (const token of androidTokens) {
        results.push({ platform: "android", tokenSuffix: tokenSuffix(token), success: false, reason: "FCM not configured" });
      }
    }
  }

  return results;
}

export async function sendDailyReminder(
  userId: string,
  title: string,
  body: string,
): Promise<void> {
  const [settings] = await db
    .select({
      notificationsEnabled: userSettings.notificationsEnabled,
      scriptureReminderEnabled: userSettings.scriptureReminderEnabled,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));

  if (!settings?.notificationsEnabled || !settings?.scriptureReminderEnabled)
    return;

  await sendPushToUser(userId, {
    title,
    body,
    data: { path: "/" },
  });
}

export async function sendSocialNotification(
  userId: string,
  title: string,
  body: string,
  path = "/friends",
): Promise<void> {
  console.log(`[push] sendSocialNotification entered — userId=${userId} title="${title}"`);
  const [settings] = await db
    .select({
      notificationsEnabled: userSettings.notificationsEnabled,
      socialNotificationsEnabled: userSettings.socialNotificationsEnabled,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));

  if (!settings?.notificationsEnabled) {
    console.log(`[push] sendSocialNotification skipped — userId=${userId} reason=notificationsDisabled`);
    return;
  }
  if (settings?.socialNotificationsEnabled === false) {
    console.log(`[push] sendSocialNotification skipped — userId=${userId} reason=socialNotificationsDisabled`);
    return;
  }

  console.log(`[push] sendSocialNotification handing off to sendPushToUser — userId=${userId}`);
  await sendPushToUser(userId, { title, body, data: { path } });
}

export function isApnsConfigured(): boolean {
  return !!(
    process.env.APNS_KEY_ID &&
    process.env.APNS_TEAM_ID &&
    process.env.APNS_PRIVATE_KEY
  );
}

export function isFcmConfigured(): boolean {
  return !!process.env.FCM_SERVICE_ACCOUNT_JSON;
}

export function logPushCredentialStatus(): void {
  const apns = isApnsConfigured();
  const fcm = isFcmConfigured();
  const apnsProd = isApnsProduction();
  const apnsExplicit = process.env.APNS_PRODUCTION !== undefined;
  console.log(
    `[push] Credential status — APNs: ${apns ? "configured" : "MISSING"} (endpoint: ${apnsProd ? "production" : "sandbox"}${apnsExplicit ? ", explicit" : ", derived from NODE_ENV"}) | FCM: ${fcm ? "configured" : "MISSING"}`,
  );
  if (!apns) {
    const missing = [
      !process.env.APNS_KEY_ID && "APNS_KEY_ID",
      !process.env.APNS_TEAM_ID && "APNS_TEAM_ID",
      !process.env.APNS_PRIVATE_KEY && "APNS_PRIVATE_KEY",
    ].filter(Boolean).join(", ");
    console.warn(`[push] Missing APNs env vars: ${missing}`);
  } else {
    // Eagerly create the provider so key-format / credential errors surface at
    // startup rather than silently on first push attempt.
    const provider = getApnsProvider();
    if (!provider) {
      console.error("[push] APNs provider failed to initialize despite credentials being present — check APNS_PRIVATE_KEY format");
    } else {
      console.log(`[push] APNs provider initialized successfully at startup (production=${apnsProd})`);
    }
  }
  if (!fcm) {
    console.warn("[push] Missing env var: FCM_SERVICE_ACCOUNT_JSON");
  }
}
