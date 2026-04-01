const STORAGE_KEY = 'upperroom_listening_progress';

function localYMD(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface ListeningProgress {
  readingDate: string;
  chapterIndex: number;
  timeSeconds: number;
  lastUpdated: number;
  bookName?: string;
  chapterNum?: number;
  wasPlaying?: boolean;
  restoredFromReload?: boolean;
}

export function saveListeningProgress(progress: ListeningProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {}
}

export function getListeningProgress(): ListeningProgress | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ListeningProgress;
    const today = localYMD();
    if (parsed.readingDate !== today) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearListeningProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export function markSessionRestored(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as ListeningProgress;
    parsed.wasPlaying = false;
    parsed.restoredFromReload = false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}
