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

export async function initPushNotifications(): Promise<void> {
  if (!isNative()) return;

  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const platform = await getNativePushPlatform();

    const permResult = await PushNotifications.requestPermissions();
    if (permResult.receive !== "granted") {
      console.warn("[push] Permission not granted — receive:", permResult.receive);
      return;
    }

    await PushNotifications.register();

    PushNotifications.addListener("registration", async (token) => {
      console.log(`[push] Device registered, sending token to server (platform=${platform})`);
      savePushToken(token.value);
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
  } catch (err) {
    console.warn("[push] Init failed:", err);
  }
}

export async function recheckPushRegistration(): Promise<void> {
  if (!isNative()) return;
  const existingToken = getSavedPushToken();
  if (!existingToken) {
    await initPushNotifications();
    return;
  }
  const platform = await getNativePushPlatform();
  console.log(`[push] Rechecking token registration on app launch (platform=${platform})`);
  await registerTokenWithServer(existingToken, platform);
}
