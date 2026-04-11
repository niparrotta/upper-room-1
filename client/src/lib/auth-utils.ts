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

/** True when running inside the Capacitor iOS/Android shell (not mobile Safari). */
export function isCapacitorNative(): boolean {
  try {
    return (window as any).Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

export function getLoginUrl(_returnPath?: string) {
  savePlayerStateBeforeAuth();
  return '/start';
}

export function triggerLogin(_returnPath?: string) {
  savePlayerStateBeforeAuth();
  window.location.href = '/start';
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
    triggerLogin();
  }, 500);
}
