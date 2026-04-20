import apn from "apn";
import admin from "firebase-admin";
import { db } from "./db";
import { deviceTokens, userSettings } from "../shared/schema";
import { eq, and } from "drizzle-orm";

const BUNDLE_ID = "com.nicolaparrotta.upperroom";

let apnProvider: apn.Provider | null = null;
let fcmApp: admin.app.App | null = null;
let fcmInitAttempted = false;

function getProvider(): apn.Provider | null {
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

function getFcmApp(): admin.app.App | null {
  if (fcmApp) return fcmApp;
  if (fcmInitAttempted) return null;
  fcmInitAttempted = true;

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!serviceAccountJson) {
    return null;
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountJson);
    fcmApp = admin.initializeApp(
      {
        credential: admin.credential.cert(serviceAccount),
      },
      "fcm",
    );
    return fcmApp;
  } catch (err) {
    console.error("[push] Failed to initialize Firebase app:", err);
    return null;
  }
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

  // Send to iOS via APNs
  const provider = getProvider();
  if (!provider) {
    if (iosTokens.length > 0) {
      console.warn(
        "[push] APNS not configured — skipping iOS push for user",
        userId,
      );
    }
  } else if (iosTokens.length > 0) {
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
          }
        }
      } catch (err) {
        console.error("[push] APNs send error for token:", err);
      }
    }
  }

  // Send to Android via FCM
  const fcmAppInstance = getFcmApp();
  if (!fcmAppInstance) {
    if (androidTokens.length > 0) {
      console.warn(
        "[push] FCM not configured — skipping Android push for user",
        userId,
      );
    }
  } else if (androidTokens.length > 0) {
    const messaging = fcmAppInstance.messaging();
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
      } catch (err: any) {
        const errorCode = err?.errorInfo?.code ?? err?.code ?? "";
        if (
          errorCode === "messaging/registration-token-not-registered" ||
          errorCode === "messaging/invalid-registration-token"
        ) {
          await db
            .delete(deviceTokens)
            .where(
              and(
                eq(deviceTokens.userId, userId),
                eq(deviceTokens.token, token),
              ),
            );
        } else {
          console.error("[push] FCM send error for token:", err);
        }
      }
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
      socialNotificationsEnabled: (userSettings as any)
        .socialNotificationsEnabled,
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
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return false;
  // Attempt a real initialization to confirm the credential is valid
  return getFcmApp() !== null;
}

export function logPushConfiguration(): void {
  if (isApnsConfigured()) {
    console.log("[push] APNs (iOS) configured — push notifications enabled");
  } else {
    console.warn(
      "[push] APNs (iOS) NOT configured — missing APNS_KEY_ID, APNS_TEAM_ID, or APNS_PRIVATE_KEY",
    );
  }

  if (isFcmConfigured()) {
    console.log(
      "[push] FCM (Android) configured — push notifications enabled",
    );
  } else {
    console.warn(
      "[push] FCM (Android) NOT configured — missing FIREBASE_SERVICE_ACCOUNT_JSON",
    );
  }
}
