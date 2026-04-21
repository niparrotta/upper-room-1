import apn from "apn";
import * as admin from "firebase-admin";
import { db } from "./db";
import { deviceTokens, userSettings } from "../shared/schema";
import { eq, and } from "drizzle-orm";

const BUNDLE_ID = "com.nicolaparrotta.upperroom";

let apnProvider: apn.Provider | null = null;

function getApnsProvider(): apn.Provider | null {
  if (apnProvider) return apnProvider;
  const keyId = process.env.APNS_KEY_ID;
  const teamId = process.env.APNS_TEAM_ID;
  const privateKey = process.env.APNS_PRIVATE_KEY;
  if (!keyId || !teamId || !privateKey) {
    return null;
  }
  try {
    apnProvider = new apn.Provider({
      token: {
        key: Buffer.from(privateKey.replace(/\\n/g, "\n")),
        keyId,
        teamId,
      },
      production: process.env.NODE_ENV === "production",
    });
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

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  badge?: number;
}

export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
): Promise<void> {
  const tokens = await db
    .select({ token: deviceTokens.token, platform: deviceTokens.platform })
    .from(deviceTokens)
    .where(eq(deviceTokens.userId, userId));

  if (!tokens.length) return;

  const iosTokens = tokens
    .filter((t) => t.platform === "ios")
    .map((t) => t.token);

  const androidTokens = tokens
    .filter((t) => t.platform === "android")
    .map((t) => t.token);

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
        try {
          const result = await provider.send(notification, token);
          if (result.failed.length > 0) {
            const failure = result.failed[0];
            const reason = (failure.response as any)?.reason;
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
          }
        } catch (err) {
          console.error("[push] APNs send error for token:", err);
        }
      }
    } else {
      console.warn(
        "[push] APNs not configured — skipping iOS push for user",
        userId,
      );
    }
  }

  // Android via FCM
  if (androidTokens.length > 0) {
    const fcmApp = getFcmApp();
    if (fcmApp) {
      const messaging = fcmApp.messaging();
      for (const token of androidTokens) {
        try {
          await messaging.send({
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
        } catch (err: unknown) {
          const code = fcmErrorCode(err);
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
        }
      }
    } else {
      console.warn(
        "[push] FCM not configured — skipping Android push for user",
        userId,
      );
    }
  }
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
  const [settings] = await db
    .select({
      notificationsEnabled: userSettings.notificationsEnabled,
      socialNotificationsEnabled: userSettings.socialNotificationsEnabled,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));

  if (!settings?.notificationsEnabled) return;
  if (settings?.socialNotificationsEnabled === false) return;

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
