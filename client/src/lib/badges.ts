export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  category: "consistency" | "time" | "completion" | "action";
  icon: string;
  imagePath?: string;
}

export const BADGE_DEFINITIONS: BadgeDef[] = [
  // Consistency
  { id: "streak_3",           name: "3 Days",                  description: "Active 3 days in a row",                   category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier1.png" },
  { id: "streak_7",           name: "7 Days",                  description: "Active 7 days in a row",                   category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier1.png" },
  { id: "streak_14",          name: "14 Days",                 description: "Active 14 days in a row",                  category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier1.png" },
  { id: "streak_21",          name: "21 Days",                 description: "Active 21 days in a row",                  category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier1.png" },
  { id: "streak_33",          name: "33 Days",                 description: "Active 33 days in a row",                  category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier2.png" },
  { id: "streak_66",          name: "66 Days",                 description: "Active 66 days in a row",                  category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier2.png" },
  { id: "streak_100",         name: "100 Days",                description: "Active 100 days in a row",                 category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier2.png" },
  { id: "streak_180",         name: "180 Days",                description: "Active 180 days in a row",                 category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier3.png" },
  { id: "streak_365",         name: "365 Days",                description: "Active 365 days in a row",                 category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier3.png" },
  { id: "identity_faithful",  name: "Faithful",                description: "Consistently faithful over the long term", category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier3.png" },
  { id: "identity_steadfast", name: "Steadfast",               description: "Unwavering in your commitment",            category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier3.png" },
  { id: "identity_rooted",    name: "Rooted",                  description: "Deeply rooted in the Word",                category: "consistency", icon: "flame", imagePath: "/badges/consistency/tier3.png" },
  // Time
  { id: "hours_1",            name: "1 Hour",                  description: "1 hour in the Word",                       category: "time", icon: "clock", imagePath: "/badges/time/tier1.png" },
  { id: "hours_3",            name: "3 Hours",                 description: "3 hours in the Word",                      category: "time", icon: "clock", imagePath: "/badges/time/tier1.png" },
  { id: "hours_10",           name: "10 Hours",                description: "10 hours in the Word",                     category: "time", icon: "clock", imagePath: "/badges/time/tier1.png" },
  { id: "hours_33",           name: "33 Hours",                description: "33 hours in the Word",                     category: "time", icon: "clock", imagePath: "/badges/time/tier2.png" },
  { id: "hours_66",           name: "66 Hours",                description: "66 hours in the Word",                     category: "time", icon: "clock", imagePath: "/badges/time/tier2.png" },
  { id: "hours_100",          name: "100 Hours",               description: "100 hours in the Word",                    category: "time", icon: "clock", imagePath: "/badges/time/tier2.png" },
  { id: "hours_300",          name: "300 Hours",               description: "300 hours in the Word",                    category: "time", icon: "clock", imagePath: "/badges/time/tier3.png" },
  { id: "hours_1000",         name: "1,000 Hours",             description: "1,000 hours in the Word",                  category: "time", icon: "clock", imagePath: "/badges/time/tier3.png" },
  // Completion — books (per-cycle: 66 books is excluded; that moment belongs to full Bible completion)
  { id: "books_1",            name: "First Book",              description: "Completed 1 book of the Bible",            category: "completion", icon: "book", imagePath: "/badges/completion/tier1.png" },
  { id: "books_10",           name: "10 Books",                description: "Completed 10 books of the Bible",          category: "completion", icon: "book", imagePath: "/badges/completion/tier1.png" },
  { id: "books_33",           name: "33 Books",                description: "Completed 33 books of the Bible",          category: "completion", icon: "book",  imagePath: "/badges/completion/tier2.png" },
  // Completion — full Bible cycles
  { id: "completion_1",       name: "First Completion",        description: "Completed the full Bible once",            category: "completion", icon: "crown", imagePath: "/badges/completion/tier2.png" },
  { id: "completion_3",       name: "3 Completions",           description: "Completed the full Bible 3 times",         category: "completion", icon: "crown", imagePath: "/badges/completion/tier2.png" },
  { id: "completion_5",       name: "5 Completions",           description: "Completed the full Bible 5 times",         category: "completion", icon: "crown", imagePath: "/badges/completion/tier3.png" },
  { id: "completion_10",      name: "10 Completions",          description: "Completed the full Bible 10 times",        category: "completion", icon: "crown", imagePath: "/badges/completion/tier3.png" },
  { id: "completion_33",      name: "33 Completions",          description: "Completed the full Bible 33 times",        category: "completion", icon: "crown", imagePath: "/badges/completion/tier3.png" },
  // Action
  { id: "encouraged_1",   name: "First Encouragement",   description: "Sent your first encouragement",    category: "action", icon: "heart", imagePath: "/badges/action/tier1.png" },
  { id: "encouraged_10",  name: "10 Encouragements",     description: "Encouraged 10 times",             category: "action", icon: "heart", imagePath: "/badges/action/tier1.png" },
  { id: "encouraged_33",  name: "33 Encouragements",     description: "Encouraged 33 times",             category: "action", icon: "heart", imagePath: "/badges/action/tier2.png" },
  { id: "invite_1",       name: "First Friend",          description: "Connected with a friend",          category: "action", icon: "heart", imagePath: "/badges/action/tier2.png" },
  { id: "invite_3",       name: "Three Friends",         description: "Three accepted connections",       category: "action", icon: "heart", imagePath: "/badges/action/tier2.png" },
  { id: "invite_10",      name: "Ten Friends",           description: "Ten accepted connections",         category: "action", icon: "heart", imagePath: "/badges/action/tier3.png" },
  { id: "invite_33",      name: "Thirty-Three Friends",  description: "Thirty-three accepted connections", category: "action", icon: "heart", imagePath: "/badges/action/tier3.png" },
  { id: "invite_66",      name: "Sixty-Six Friends",     description: "Sixty-six accepted connections",   category: "action", icon: "heart", imagePath: "/badges/action/tier3.png" },
  { id: "invite_100",     name: "One Hundred Friends",   description: "One hundred accepted connections", category: "action", icon: "heart", imagePath: "/badges/action/tier3.png" },
  // Legacy — backward compat only, not shown in sections
  { id: "streak_30",          name: "30 Days",                 description: "Active 30 days in a row",                  category: "consistency", icon: "flame" },
  { id: "streak_60",          name: "60 Days",                 description: "Active 60 days in a row",                  category: "consistency", icon: "flame" },
  { id: "streak_90",          name: "90 Days",                 description: "Active 90 days in a row",                  category: "consistency", icon: "flame" },
  { id: "minutes_33",         name: "33 Minutes",              description: "Listened for 33 minutes",                  category: "time", icon: "clock" },
  { id: "minutes_100",        name: "100 Minutes",             description: "Listened for 100 minutes",                 category: "time", icon: "clock" },
  { id: "minutes_300",        name: "300 Minutes",             description: "Listened for 300 minutes",                 category: "time", icon: "clock" },
  { id: "minutes_1000",       name: "1,000 Minutes",           description: "Listened for 1,000 minutes",               category: "time", icon: "clock" },
  { id: "minutes_10000",      name: "10,000 Minutes",          description: "Listened for 10,000 minutes",              category: "time", icon: "clock" },
  { id: "chapters_33",        name: "33 Chapters",             description: "33 chapters heard",                        category: "completion", icon: "book", imagePath: "/badges/completion/tier2.png" },
  { id: "chapters_333",       name: "333 Chapters",            description: "333 chapters heard",                       category: "completion", icon: "book", imagePath: "/badges/completion/tier2.png" },
];

export function getBadgeDef(id: string): BadgeDef | undefined {
  return BADGE_DEFINITIONS.find(b => b.id === id);
}

// ─── TITLE SYSTEM ─────────────────────────────────────────────────────────────

export const TITLE_ORDER = [
  "Seeker",
  "Listener",
  "Disciple",
  "Builder",
  "Shepherd",
  "Steward",
  "Elder",
  "Overcomer",
] as const;

export type TitleName = typeof TITLE_ORDER[number];

export interface TitleInfo {
  name: string;
  index: number;
  nextTitle: string | null;
  total: number;
}

export interface TitleStyle {
  borderColor: string;
  boxShadow?: string;
}

const TITLE_STYLE_DATA: Array<{ borderOp: number; glowOp: number }> = [
  { borderOp: 0.10, glowOp: 0.00 },
  { borderOp: 0.13, glowOp: 0.00 },
  { borderOp: 0.18, glowOp: 0.04 },
  { borderOp: 0.22, glowOp: 0.07 },
  { borderOp: 0.25, glowOp: 0.09 },
  { borderOp: 0.28, glowOp: 0.11 },
  { borderOp: 0.30, glowOp: 0.10 },
  { borderOp: 0.33, glowOp: 0.12 },
];

export function getTitleStyle(title: string): TitleStyle {
  const idx = TITLE_ORDER.indexOf(title as TitleName);
  const safeIdx = idx < 0 ? 0 : Math.min(idx, TITLE_STYLE_DATA.length - 1);
  const { borderOp, glowOp } = TITLE_STYLE_DATA[safeIdx];
  return {
    borderColor: `hsl(var(--primary) / ${borderOp})`,
    boxShadow: glowOp > 0 ? `0 0 20px hsl(var(--primary) / ${glowOp})` : undefined,
  };
}

export function getTitleInfo(name: string): TitleInfo {
  const idx = TITLE_ORDER.indexOf(name as TitleName);
  const safeIdx = idx === -1 ? 0 : idx;
  return {
    name: TITLE_ORDER[safeIdx],
    index: safeIdx,
    nextTitle: safeIdx < TITLE_ORDER.length - 1 ? TITLE_ORDER[safeIdx + 1] : null,
    total: TITLE_ORDER.length,
  };
}

export function getNextTitle(currentTitle: string): string | null {
  const idx = TITLE_ORDER.indexOf(currentTitle as TitleName);
  if (idx === -1 || idx >= TITLE_ORDER.length - 1) return null;
  return TITLE_ORDER[idx + 1];
}

export function getTitleI18nKey(name: string): string {
  const map: Record<string, string> = {
    Seeker:   "titles.seeker",
    Listener: "titles.listener",
    Disciple: "titles.disciple",
    Builder:  "titles.builder",
    Shepherd: "titles.shepherd",
    Steward:  "titles.steward",
    Elder:    "titles.elder",
    Overcomer:"titles.overcomer",
  };
  return map[name] ?? "titles.seeker";
}

// ─── MILESTONE SECTIONS ───────────────────────────────────────────────────────

export interface MilestoneSection {
  key: string;
  label: string;
  badgeIds: string[];
}

export const MILESTONE_SECTIONS: MilestoneSection[] = [
  {
    key: "consistency",
    label: "Consistency",
    badgeIds: [
      "streak_3", "streak_7", "streak_14", "streak_21", "streak_33", "streak_66",
      "streak_100", "streak_180", "streak_365",
      "identity_faithful", "identity_steadfast", "identity_rooted",
    ],
  },
  {
    key: "time",
    label: "Time",
    badgeIds: [
      "hours_1", "hours_3", "hours_10", "hours_33",
      "hours_66", "hours_100", "hours_300", "hours_1000",
    ],
  },
  {
    key: "completion",
    label: "Completion",
    badgeIds: [
      "books_1", "books_10", "books_33",
      "completion_1", "completion_3", "completion_5", "completion_10", "completion_33",
    ],
  },
  {
    key: "action",
    label: "Action",
    badgeIds: [
      "encouraged_1", "encouraged_10", "encouraged_33",
      "invite_1", "invite_3", "invite_10", "invite_33", "invite_66", "invite_100",
    ],
  },
];

// ─── BADGE ICON & SORT ────────────────────────────────────────────────────────

const CATEGORY_PRIORITY: Record<BadgeDef["category"], number> = {
  completion:  0,
  consistency: 1,
  time:        2,
  action:      3,
};

export function getBadgeCategoryIcon(category: BadgeDef["category"]): string {
  const map: Record<BadgeDef["category"], string> = {
    completion:  "Crown",
    consistency: "Flame",
    time:        "Clock",
    action:      "Heart",
  };
  return map[category];
}

export type StoredBadge = { id: string; unlockedAt: string };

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

export function getHighestEarnedPerCategory(earned: StoredBadge[]): { def: BadgeDef; unlockedAt: string }[] {
  const earnedIds = new Set(earned.map(b => b.id));
  const earnedMap = new Map(earned.map(b => [b.id, b.unlockedAt]));

  const result: { def: BadgeDef; unlockedAt: string }[] = [];

  for (const section of MILESTONE_SECTIONS) {
    const sectionBadges = section.badgeIds
      .filter(id => earnedIds.has(id))
      .map(id => {
        const def = BADGE_DEFINITIONS.find(d => d.id === id);
        return def ? { def, unlockedAt: earnedMap.get(id)! } : null;
      })
      .filter((b): b is { def: BadgeDef; unlockedAt: string } => b !== null && !!b.def.imagePath);

    if (sectionBadges.length > 0) {
      result.push(sectionBadges[sectionBadges.length - 1]);
    }
  }

  return result;
}
