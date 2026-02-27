const TRACKING_ENABLED = true;

export function trackEvent(event: string, properties?: Record<string, string>) {
  if (!TRACKING_ENABLED) return;
  console.log(`[track] ${event}`, properties || '');
}
