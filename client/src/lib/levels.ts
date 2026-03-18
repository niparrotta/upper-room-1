export interface Level {
  name: string;
  key: string;
  minChapters: number;
  maxChapters: number | null;
  color: string;
}

export const LEVELS: Level[] = [
  { key: 'newChristian',  name: 'New Christian', minChapters: 0,   maxChapters: 9,   color: 'text-blue-400' },
  { key: 'disciple',     name: 'Disciple',       minChapters: 10,  maxChapters: 49,  color: 'text-green-400' },
  { key: 'follower',     name: 'Follower',       minChapters: 50,  maxChapters: 149, color: 'text-yellow-400' },
  { key: 'servant',      name: 'Servant',        minChapters: 150, maxChapters: 299, color: 'text-orange-400' },
  { key: 'teacher',      name: 'Teacher',        minChapters: 300, maxChapters: 499, color: 'text-purple-400' },
  { key: 'pastor',       name: 'Pastor',         minChapters: 500, maxChapters: null,color: 'text-primary' },
];

export function getLevel(chaptersCompleted: number): Level {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (chaptersCompleted >= LEVELS[i].minChapters) return LEVELS[i];
  }
  return LEVELS[0];
}

export function getLevelProgress(chaptersCompleted: number): { level: Level; nextLevel: Level | null; progressPct: number } {
  const level = getLevel(chaptersCompleted);
  const idx = LEVELS.indexOf(level);
  const nextLevel = idx < LEVELS.length - 1 ? LEVELS[idx + 1] : null;

  if (!nextLevel) {
    return { level, nextLevel: null, progressPct: 100 };
  }

  const range = nextLevel.minChapters - level.minChapters;
  const earned = chaptersCompleted - level.minChapters;
  const progressPct = Math.min(100, Math.round((earned / range) * 100));

  return { level, nextLevel, progressPct };
}
