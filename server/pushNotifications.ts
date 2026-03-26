import apn from 'apn';
import { db } from './db';
import { deviceTokens, userSettings } from '../shared/schema';
import { eq, and } from 'drizzle-orm';

const BUNDLE_ID = 'com.theupperroom.app';

let apnProvider: apn.Provider | null = null;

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
        key: Buffer.from(privateKey.replace(/\\n/g, '\n')),
        keyId,
        teamId,
      },
      production: process.env.NODE_ENV === 'production',
    });
    return apnProvider;
  } catch (err) {
    console.error('[push] Failed to create APNs provider:', err);
    return null;
  }
}

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  badge?: number;
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  const provider = getProvider();
  if (!provider) return;

  const tokens = await db.select({ token: deviceTokens.token, platform: deviceTokens.platform })
    .from(deviceTokens)
    .where(eq(deviceTokens.userId, userId));

  if (!tokens.length) return;

  const iosTokens = tokens.filter(t => t.platform === 'ios').map(t => t.token);
  if (!iosTokens.length) return;

  const notification = new apn.Notification();
  notification.topic = BUNDLE_ID;
  notification.expiry = Math.floor(Date.now() / 1000) + 3600;
  notification.alert = { title: payload.title, body: payload.body };
  if (payload.badge !== undefined) notification.badge = payload.badge;
  if (payload.data) notification.payload = { data: payload.data };
  notification.sound = 'default';

  for (const token of iosTokens) {
    try {
      const result = await provider.send(notification, token);
      if (result.failed.length > 0) {
        const failure = result.failed[0];
        const reason = (failure.response as any)?.reason;
        if (reason === 'BadDeviceToken' || reason === 'Unregistered') {
          await db.delete(deviceTokens).where(
            and(eq(deviceTokens.userId, userId), eq(deviceTokens.token, token))
          );
        }
      }
    } catch (err) {
      console.error('[push] Send error for token:', err);
    }
  }
}

export async function sendDailyReminder(userId: string, title: string, body: string): Promise<void> {
  const [settings] = await db.select({
    notificationsEnabled: userSettings.notificationsEnabled,
    scriptureReminderEnabled: userSettings.scriptureReminderEnabled,
  }).from(userSettings).where(eq(userSettings.userId, userId));

  if (!settings?.notificationsEnabled || !settings?.scriptureReminderEnabled) return;

  await sendPushToUser(userId, {
    title,
    body,
    data: { path: '/' },
  });
}

export async function sendSocialNotification(userId: string, title: string, body: string, path = '/friends'): Promise<void> {
  const [settings] = await db.select({
    notificationsEnabled: userSettings.notificationsEnabled,
    socialNotificationsEnabled: (userSettings as any).socialNotificationsEnabled,
  }).from(userSettings).where(eq(userSettings.userId, userId));

  if (!settings?.notificationsEnabled) return;
  if (settings?.socialNotificationsEnabled === false) return;

  await sendPushToUser(userId, { title, body, data: { path } });
}

export async function sendMilestoneNotification(userId: string, title: string, body: string): Promise<void> {
  const [settings] = await db.select({
    notificationsEnabled: userSettings.notificationsEnabled,
    milestoneNotificationsEnabled: (userSettings as any).milestoneNotificationsEnabled,
  }).from(userSettings).where(eq(userSettings.userId, userId));

  if (!settings?.notificationsEnabled) return;
  if (settings?.milestoneNotificationsEnabled === false) return;

  await sendPushToUser(userId, { title, body, data: { path: '/profile' } });
}

export function isApnsConfigured(): boolean {
  return !!(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && process.env.APNS_PRIVATE_KEY);
}
