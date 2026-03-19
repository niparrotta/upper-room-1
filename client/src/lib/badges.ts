export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  category: "consistency" | "time" | "progress" | "rhythm" | "community" | "completion" | "action";
  icon: string;
}

export const BADGE_DEFINITIONS: BadgeDef[] = [
  // Consistency
  { id: "streak_3",        name: "3 Day Streak",          description: "Active 3 days in a row",            category: "consistency", icon: "flame" },
  { id: "streak_7",        name: "7 Day Streak",           description: "Active 7 days in a row",            category: "consistency", icon: "flame" },
  { id: "streak_14",       name: "14 Day Streak",          description: "Active 14 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_33",       name: "33 Day Streak",          description: "Active 33 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_100",      name: "100 Day Streak",         description: "Active 100 days in a row",          category: "consistency", icon: "flame" },
  // Legacy streak badges — kept for backward compatibility, not shown in sections
  { id: "streak_30",       name: "30-Day Streak",          description: "Active 30 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_60",       name: "60-Day Streak",          description: "Active 60 days in a row",           category: "consistency", icon: "flame" },
  { id: "streak_90",       name: "90-Day Streak",          description: "Active 90 days in a row",           category: "consistency", icon: "flame" },
  // Time
  { id: "minutes_33",      name: "33 Minutes",             description: "Listened for 33 minutes total",     category: "time", icon: "clock" },
  { id: "minutes_100",     name: "100 Minutes",            description: "Listened for 100 minutes total",    category: "time", icon: "clock" },
  { id: "minutes_300",     name: "300 Minutes",            description: "Listened for 300 minutes total",    category: "time", icon: "clock" },
  { id: "minutes_1000",    name: "1,000 Minutes",          description: "Listened for 1,000 minutes total",  category: "time", icon: "clock" },
  { id: "minutes_10000",   name: "10,000 Minutes",         description: "Listened for 10,000 minutes total", category: "time", icon: "clock" },
  // Completion (books)
  { id: "books_1",         name: "First Book",             description: "Completed 1 book of the Bible",     category: "progress", icon: "book" },
  { id: "books_10",        name: "10 Books",               description: "Completed 10 books",                category: "progress", icon: "book" },
  { id: "books_33",        name: "33 Books",               description: "Completed 33 books",                category: "progress", icon: "book" },
  { id: "books_66",        name: "66 Books",               description: "Completed all 66 books",            category: "progress", icon: "book" },
  // Legacy rhythm badges — kept for backward compatibility
  { id: "chapters_33",     name: "33 Chapters",            description: "33 chapters heard",                 category: "rhythm", icon: "headphones" },
  { id: "chapters_333",    name: "333 Chapters",           description: "333 chapters heard",                category: "rhythm", icon: "headphones" },
  // Action
  { id: "encouraged_1",    name: "First Encouragement",    description: "Encouraged someone",                category: "action", icon: "heart" },
  { id: "encouraged_10",   name: "10 Encouragements",      description: "Encouraged 10 people",              category: "action", icon: "heart" },
  { id: "action_returned", name: "Returned After Absence", description: "Came back after 7+ days away",      category: "action", icon: "heart" },
  { id: "action_invited",  name: "Invited a Friend",       description: "Connected with a friend",           category: "action", icon: "heart" },
  // Legacy community badges — kept for backward compatibility
  { id: "encouraged_33",   name: "33 Encouragements",      description: "Encouraged 33 people",              category: "community", icon: "heart" },
  // Legacy completion badges — kept for backward compatibility
  { id: "completion_1",    name: "Bible Complete",         description: "Completed the full Bible once",     category: "completion", icon: "crown" },
  { id: "completion_3",    name: "3x Bible",               description: "Completed the full Bible 3 times",  category: "completion", icon: "crown" },
  { id: "completion_5",    name: "5x Bible",               description: "Completed the full Bible 5 times",  category: "completion", icon: "crown" },
  { id: "completion_10",   name: "10x Bible",              description: "Completed the full Bible 10 times", category: "completion", icon: "crown" },
  { id: "completion_33",   name: "33x Bible",              description: "Completed the full Bible 33 times", category: "completion", icon: "crown" },
];

export function getBadgeDef(id: string): BadgeDef | undefined {
  return BADGE_DEFINITIONS.find(b => b.id === id);
}

export interface TitleInfo {
  name: string;
  index: number;
  nextTitle: string | null;
  total: number;
}

export const TITLE_ORDER = ["Seeker", "Listener", "Disciple", "Builder", "Shepherd", "Overcomer"];

export const TITLE_THRESHOLDS: { name: string; minPct: number; minActiveDays: number }[] = [
  { name: "Seeker",    minPct:   0, minActiveDays:  0 },
  { name: "Listener",  minPct:   5, minActiveDays:  3 },
  { name: "Disciple",  minPct:  15, minActiveDays:  7 },
  { name: "Builder",   minPct:  30, minActiveDays: 14 },
  { name: "Shepherd",  minPct:  60, minActiveDays: 30 },
  { name: "Overcomer", minPct: 100, minActiveDays:  0 },
];

export function getTitleInfo(name: string): TitleInfo {
  const idx = TITLE_ORDER.indexOf(name);
  const safeIdx = idx === -1 ? 0 : idx;
  return {
    name: TITLE_ORDER[safeIdx],
    index: safeIdx,
    nextTitle: safeIdx < TITLE_ORDER.length - 1 ? TITLE_ORDER[safeIdx + 1] : null,
    total: TITLE_ORDER.length,
  };
}

export function getNextTitleThreshold(currentTitle: string): { nextTitle: string; nextPct: number } | null {
  const idx = TITLE_ORDER.indexOf(currentTitle);
  if (idx === -1 || idx >= TITLE_ORDER.length - 1) return null;
  const next = TITLE_THRESHOLDS[idx + 1];
  return { nextTitle: next.name, nextPct: next.minPct };
}

export function getTitleI18nKey(name: string): string {
  const map: Record<string, string> = {
    Seeker:    "titles.seeker",
    Listener:  "titles.listener",
    Disciple:  "titles.disciple",
    Builder:   "titles.builder",
    Shepherd:  "titles.shepherd",
    Overcomer: "titles.overcomer",
  };
  return map[name] ?? "titles.seeker";
}

// The 4 milestone sections shown on the Profile page
export interface MilestoneSection {
  key: string;
  label: string;
  badgeIds: string[];
}

export const MILESTONE_SECTIONS: MilestoneSection[] = [
  {
    key: "consistency",
    label: "Consistency",
    badgeIds: ["streak_3", "streak_7", "streak_14", "streak_33", "streak_100"],
  },
  {
    key: "time",
    label: "Time",
    badgeIds: ["minutes_33", "minutes_100", "minutes_300", "minutes_1000", "minutes_10000"],
  },
  {
    key: "completion",
    label: "Completion",
    badgeIds: ["books_1", "books_10", "books_33", "books_66"],
  },
  {
    key: "action",
    label: "Action",
    badgeIds: ["encouraged_1", "encouraged_10", "action_returned", "action_invited"],
  },
];

// Priority order for "most meaningful" badge sort (lower = higher priority)
const CATEGORY_PRIORITY: Record<BadgeDef["category"], number> = {
  completion:  0,
  progress:    1,
  consistency: 2,
  time:        3,
  rhythm:      4,
  community:   5,
  action:      6,
};

// Returns the lucide icon name for a badge category
export function getBadgeCategoryIcon(category: BadgeDef["category"]): string {
  const map: Record<BadgeDef["category"], string> = {
    completion:  "Crown",
    progress:    "BookOpen",
    consistency: "Flame",
    time:        "Clock",
    rhythm:      "Headphones",
    community:   "Heart",
    action:      "Heart",
  };
  return map[category];
}

export type StoredBadge = { id: string; unlockedAt: string };

// Returns up to `limit` badges sorted by category priority, then most recent
export function getTopBadges(earned: StoredBadge[], limit: number): { def: BadgeDef; unlockedAt: string }[] {
  const resolved = earned
    .map(b => ({ def: BADGE_DEFINITIONS.find(d => d.id === b.id), unlockedAt: b.unlockedAt }))
    .filter((b): b is { def: BadgeDef; unlockedAt: string } => !!b.def);

  resolved.sort((a, b) => {
    const pa = CATEGORY_PRIORITY[a.def.category];
    const pb = CATEGORY_PRIORITY[b.def.category];
    if (pa !== pb) return pa - pb;
    return new Date(b.unlockedAt).getTime() - new Date(a.unlockedAt).getTime();
  });

  return resolved.slice(0, limit);
}
