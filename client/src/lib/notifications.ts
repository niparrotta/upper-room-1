export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) {
    console.log('This browser does not support notifications');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission === 'denied') {
    return false;
  }

  const permission = await Notification.requestPermission();
  return permission === 'granted';
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) {
    console.log('Service workers are not supported');
    return null;
  }

  try {
    // Add version parameter to force browser to treat as new file (bypasses all caching)
    const registration = await navigator.serviceWorker.register('/sw.js?v=12');
    console.log('Service worker registered:', registration);
    return registration;
  } catch (error) {
    console.error('Service worker registration failed:', error);
    return null;
  }
}

export async function scheduleLocalNotification(
  title: string,
  body: string,
  delay: number,
  notificationType: 'scripture' | 'meditation',
  url: string = '/'
): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  
  registration.active?.postMessage({
    type: 'SCHEDULE_NOTIFICATION',
    title,
    body,
    delay,
    notificationType,
    url
  });
}

export function calculateNextReminderDelay(reminderTime: string): number {
  const [hours, minutes] = reminderTime.split(':').map(Number);
  const now = new Date();
  const reminder = new Date();
  reminder.setHours(hours, minutes, 0, 0);
  
  if (reminder <= now) {
    reminder.setDate(reminder.getDate() + 1);
  }
  
  return reminder.getTime() - now.getTime();
}

export interface NotificationSettings {
  enabled: boolean;
  scriptureEnabled: boolean;
  meditationEnabled: boolean;
  scriptureTime: string;
  meditationTime: string;
}

export function getNotificationSettings(): NotificationSettings {
  const stored = localStorage.getItem('notificationSettings');
  if (stored) {
    return JSON.parse(stored);
  }
  return {
    enabled: false,
    scriptureEnabled: true,
    meditationEnabled: true,
    scriptureTime: '07:00',
    meditationTime: '20:00'
  };
}

export function saveNotificationSettings(settings: NotificationSettings): void {
  localStorage.setItem('notificationSettings', JSON.stringify(settings));
}

export async function setupDailyReminders(settings: NotificationSettings): Promise<void> {
  if (!settings.enabled) return;

  const registration = await navigator.serviceWorker.ready;
  
  if (settings.scriptureEnabled) {
    const scriptureDelay = calculateNextReminderDelay(settings.scriptureTime);
    registration.active?.postMessage({
      type: 'SCHEDULE_NOTIFICATION',
      title: 'Time for Scripture',
      body: "Start your day with God's word. Tap to listen.",
      delay: scriptureDelay,
      notificationType: 'scripture',
      url: '/'
    });
  }

  if (settings.meditationEnabled) {
    const meditationDelay = calculateNextReminderDelay(settings.meditationTime);
    registration.active?.postMessage({
      type: 'SCHEDULE_NOTIFICATION',
      title: 'Meditation Reminder',
      body: 'Take a moment to center yourself. Your meditation awaits.',
      delay: meditationDelay,
      notificationType: 'meditation',
      url: '/daily-meditations'
    });
  }
}
