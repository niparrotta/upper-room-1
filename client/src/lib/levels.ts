export interface Level {
  name: string;
  key: string;
  minScore: number;
  maxScore: number | null;
  color: string;
}

export interface FaithfulServantContext {
  bibleCompletions: number;
  totalHoursInWord: number;
  activeDays: number;
  longestStreak: number;
}

export const LEVELS: Level[] = [
  { key: 'seeker',          name: 'Seeker',          minScore: 0,    maxScore: 49,   color: 'text-slate-400' },
  { key: 'listener',        name: 'Listener',         minScore: 50,   maxScore: 149,  color: 'text-blue-400' },
  { key: 'rooted',          name: 'Rooted',           minScore: 150,  maxScore: 349,  color: 'text-green-400' },
  { key: 'disciple',        name: 'Disciple',         minScore: 350,  maxScore: 699,  color: 'text-teal-400' },
  { key: 'steward',         name: 'Steward',          minScore: 700,  maxScore: 1199, color: 'text-cyan-400' },
  { key: 'servant',         name: 'Servant',          minScore: 1200, maxScore: 1899, color: 'text-yellow-400' },
  { key: 'builder',         name: 'Builder',          minScore: 1900, maxScore: 2799, color: 'text-orange-400' },
  { key: 'shepherd',        name: 'Shepherd',         minScore: 2800, maxScore: 3999, color: 'text-amber-400' },
  { key: 'watchman',        name: 'Watchman',         minScore: 4000, maxScore: 5499, color: 'text-purple-400' },
  { key: 'ambassador',      name: 'Ambassador',       minScore: 5500, maxScore: 7499, color: 'text-rose-400' },
  { key: 'faithfulServant', name: 'Faithful Servant', minScore: 7500, maxScore: null, color: 'text-primary' },
];

export function checkFaithfulServant(ctx: FaithfulServantContext): boolean {
  return (
    ctx.bibleCompletions >= 2 &&
    ctx.totalHoursInWord >= 120 &&
    ctx.activeDays >= 90 &&
    ctx.longestStreak >= 30
  );
}

export function getLevel(journeyScore: number, ctx?: FaithfulServantContext): Level {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (journeyScore >= LEVELS[i].minScore) {
      if (LEVELS[i].key === 'faithfulServant' && ctx && !checkFaithfulServant(ctx)) {
        return LEVELS[LEVELS.length - 2];
      }
      return LEVELS[i];
    }
  }
  return LEVELS[0];
}

export function getLevelProgress(
  journeyScore: number,
  ctx?: FaithfulServantContext
): { level: Level; nextLevel: Level | null; progressPct: number } {
  const level = getLevel(journeyScore, ctx);
  const idx = LEVELS.indexOf(level);
  const nextLevel = idx < LEVELS.length - 1 ? LEVELS[idx + 1] : null;

  if (!nextLevel) {
    return { level, nextLevel: null, progressPct: 100 };
  }

  const range = nextLevel.minScore - level.minScore;
  const earned = journeyScore - level.minScore;
  const base = Math.min(100, Math.round((earned / range) * 100));

  if (nextLevel.key === 'faithfulServant' && ctx && !checkFaithfulServant(ctx)) {
    return { level, nextLevel, progressPct: Math.min(99, base) };
  }

  return { level, nextLevel, progressPct: base };
}
