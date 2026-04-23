const isNative = (): boolean =>
  (window as any).Capacitor?.isNativePlatform?.() === true;

const TOKEN_STORAGE_KEY = "ur_push_token";

export function getSavedPushToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function savePushToken(token: string) {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {}
}

async function registerTokenWithServer(
  token: string,
  platform: string,
): Promise<void> {
  try {
    const res = await fetch("/api/push/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, platform }),
      credentials: "include",
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn(`[push] Token registration failed: HTTP ${res.status} — ${text}`);
    } else {
      console.log(`[push] Token registered with server (platform=${platform})`);
    }
  } catch (err) {
    console.warn("[push] Token registration network error:", err);
  }
}

export async function unregisterPushToken(): Promise<void> {
  const token = getSavedPushToken();
  if (!token) return;
  try {
    await fetch("/api/push/unregister", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      credentials: "include",
    });
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {}
}

type NavigateFunction = (path: string) => void;

let navigateFn: NavigateFunction | null = null;
export function setPushNavigate(fn: NavigateFunction) {
  navigateFn = fn;
}

function handleDeepLink(data: Record<string, string> | undefined) {
  if (!navigateFn) return;
  const path = data?.path;
  if (path && path.startsWith("/")) {
    navigateFn(path);
  }
}

async function getNativePushPlatform(): Promise<"ios" | "android"> {
  const { Capacitor } = await import("@capacitor/core");
  return Capacitor.getPlatform() === "android" ? "android" : "ios";
}

let nativeListenersAttached = false;

/**
 * Registers with the OS push service, saves the token locally, and posts it to
 * the server. Safe to call on every app launch; listener setup runs only once.
 *
 * If the user is not yet authenticated when the native registration callback fires,
 * the token is saved locally and ensurePushTokenPostedToServer() should be called
 * once auth is confirmed to guarantee the server receives it.
 */
export async function initPushNotifications(): Promise<void> {
  if (!isNative()) return;

  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const platform = await getNativePushPlatform();
    console.log(`[push] initPushNotifications called — native platform=${platform}`);

    const permResult = await PushNotifications.requestPermissions();
    console.log(`[push] Permission result: receive=${permResult.receive}`);
    if (permResult.receive !== "granted") {
      console.warn("[push] Permission not granted — receive:", permResult.receive);
      return;
    }

    if (!nativeListenersAttached) {
      nativeListenersAttached = true;

      PushNotifications.addListener("registration", async (token) => {
        console.log(`[push] Device registered (platform=${platform}), token suffix=...${token.value.slice(-8)}`);
        savePushToken(token.value);
        // Post immediately — if auth is already in place this succeeds; if not,
        // ensurePushTokenPostedToServer() will retry on the next auth event.
        await registerTokenWithServer(token.value, platform);
      });

      PushNotifications.addListener("registrationError", (err) => {
        console.warn("[push] Registration error:", err.error);
      });

      PushNotifications.addListener(
        "pushNotificationReceived",
        (notification) => {
          console.log("[push] Foreground notification:", notification.title);
        },
      );

      PushNotifications.addListener(
        "pushNotificationActionPerformed",
        (action) => {
          const data = action.notification?.data as
            | Record<string, string>
            | undefined;
          handleDeepLink(data);
        },
      );
    }

    console.log(`[push] Calling PushNotifications.register() for platform=${platform}`);
    await PushNotifications.register();
  } catch (err) {
    console.warn("[push] Init failed:", err);
  }
}

/**
 * Posts the locally-saved device token to the server.
 * Call this after the user is authenticated to cover the race where auth
 * resolves before the native registration callback has fired.
 * Safe to call multiple times — /api/push/register is idempotent.
 */
export async function ensurePushTokenPostedToServer(): Promise<void> {
  if (!isNative()) return;
  const token = getSavedPushToken();
  if (!token) {
    console.log("[push] ensurePushTokenPostedToServer: no saved token yet — native registration still pending");
    return;
  }
  const platform = await getNativePushPlatform();
  console.log(`[push] Ensuring token is posted to server on auth (platform=${platform}), suffix=...${token.slice(-8)}`);
  await registerTokenWithServer(token, platform);
}

export async function recheckPushRegistration(): Promise<void> {
  if (!isNative()) return;
  await initPushNotifications();
  await ensurePushTokenPostedToServer();
}
