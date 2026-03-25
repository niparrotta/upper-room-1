export function isUnauthorizedError(error: Error): boolean {
  return /^401: .*Unauthorized/.test(error.message);
}

export function savePlayerStateBeforeAuth() {
  try {
    const audioEl = document.querySelector('audio');
    const trackData = sessionStorage.getItem('__current_track');
    if (trackData) {
      const track = JSON.parse(trackData);
      sessionStorage.setItem('__pre_auth_player', JSON.stringify({
        track,
        currentTime: audioEl ? audioEl.currentTime : 0,
        timestamp: Date.now(),
      }));
    }
  } catch {}
}

export function getPreAuthPlayerState() {
  try {
    const data = sessionStorage.getItem('__pre_auth_player');
    if (!data) return null;
    const parsed = JSON.parse(data);
    if (Date.now() - parsed.timestamp > 300000) {
      sessionStorage.removeItem('__pre_auth_player');
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPreAuthPlayerState() {
  sessionStorage.removeItem('__pre_auth_player');
}

export function getLoginUrl() {
  savePlayerStateBeforeAuth();
  const returnTo = encodeURIComponent(window.location.pathname);
  return `/api/login?returnTo=${returnTo}`;
}

export async function triggerLogin(returnPath?: string) {
  savePlayerStateBeforeAuth();
  const returnTo = encodeURIComponent(returnPath ?? window.location.pathname);
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({
        url: `https://upperroomlearning.com/api/login?returnTo=${returnTo}&mobile=1`,
        presentationStyle: 'popover',
      });
      return;
    }
  } catch {}
  window.location.href = `/api/login?returnTo=${returnTo}`;
}

export function redirectToLogin(toast?: (options: { title: string; description: string; variant: string }) => void) {
  if (toast) {
    toast({
      title: "Unauthorized",
      description: "You are logged out. Logging in again...",
      variant: "destructive",
    });
  }
  setTimeout(() => {
    triggerLogin().catch(() => {
      window.location.href = getLoginUrl();
    });
  }, 500);
}
