import { ACHIEVEMENTS } from "./achievements.js";
import { dayKey, dayStart, weekStart, weekDays } from "./time.js";

/**
 * Rare treasures that can drop from a chest. odds = "1 in N" as the game shows it
 * (null = unknown); the user can change odds in the dashboard when a season changes them.
 * items = how many different items the category has, so it can drop at most that many times
 * (0 = no limit, the gizmo). The token can drop only once: it is shown as dropped / not dropped.
 * The Pirate Shop Access drop is the token: 14 days of free item shop.
 */
export const TREASURES = [
  { id: "gold", cs: "Zlatý outfit", en: "Gold Outfit", odds: 195313, items: 5, color: "#facc15", icon: "👑", rare: true, scs: "Zlatý outfit", sen: "Gold Outfit" },
  { id: "shop", cs: "Pirate Shop Access (token)", en: "Pirate Shop Access (token)", odds: 137500, items: 1, token: true, color: "#38bdf8", icon: "🪙", rare: true, scs: "Token", sen: "Token" },
  { id: "vehicle", cs: "Vozidlo a polep", en: "Vehicle & Decal", odds: 3907, items: 5, color: "#a78bfa", icon: "🚗", rare: true, scs: "Vozidlo", sen: "Vehicle" },
  { id: "pickaxe", cs: "Krumpáč nebo batoh", en: "Pickaxe or Back Bling", odds: 568, items: 5, color: "#fb923c", icon: "⛏️", scs: "Krumpáč / batoh", sen: "Pickaxe / Bling" },
  { id: "jam", cs: "Jam Track", en: "Jam Track", odds: 391, items: 5, color: "#f472b6", icon: "🎵", scs: "Jam Track", sen: "Jam Track" },
  { id: "loading", cs: "Loading screen", en: "Loading Screen", odds: 272, items: 5, color: "#4ade80", icon: "🖼️", scs: "Loading screen", sen: "Loading Screen" },
  { id: "gizmo", cs: "Gizmo", en: "Gizmo", odds: 127, items: 0, color: "#f87171", icon: "🔺", scs: "Gizmo", sen: "Gizmo" },
];
/** "Any treasure" odds per chest, as the game shows it. */
export const ANY_TREASURE_ODDS = 62;

/**
 * Default "any treasure" odds, the way the game counts them: only treasures you can still get.
 * Categories you already have all of (e.g. 5 / 5 pickaxes) or the token once dropped no longer count,
 * so with all pickaxes, jam tracks and loading screens found it is 1:123 instead of 1:62.
 */
export function defaultAnyOdds(data) {
  const log = data.treasures || [];
  let p = 0;
  for (const c of TREASURES) {
    const odds = data.odds?.[c.id] ?? c.odds;
    if (!odds) continue;
    if (c.items && log.filter((x) => x.id === c.id).length >= c.items) continue;
    p += 1 / odds;
  }
  return p > 0 ? Math.round(1 / p) : ANY_TREASURE_ODDS;
}
export const TOKEN_DAYS = 14;

const DAY = 86400000;

/** Chance of at least one drop in n chests at 1-in-odds. */
export function chanceAtLeastOne(odds, n) {
  if (!odds || n <= 0) return 0;
  return 1 - Math.pow(1 - 1 / odds, n);
}

/** Chests needed for a drop with probability `p` at 1-in-odds (p = 0.5 gives the median). */
export function chestsForChance(odds, p) {
  if (!odds || odds < 2) return null;
  return Math.max(1, Math.ceil(Math.log(1 - p) / Math.log(1 - 1 / odds)));
}

/** Longest run of chests without a drop, from chest numbers of the drops (the current run counts too). */
export function longestDry(chests, total) {
  let prev = 0, best = 0;
  for (const c of [...chests].sort((a, b) => a - b)) {
    best = Math.max(best, c - prev);
    prev = c;
  }
  return Math.max(best, total - prev);
}

/** Luck numbers for one category: since = chests since the last drop, over = since minus the odds. */
function luck(odds, chests, total) {
  const since = Math.max(0, total - chests.reduce((m, c) => Math.max(m, c), 0));
  return {
    since,
    over: odds ? since - odds : null, // > 0 = unlucky (more chests than average without it)
    dry: longestDry(chests, total),
    median: chestsForChance(odds, 0.5),
    p90: chestsForChance(odds, 0.9),
  };
}

/** Treasure overview for the dashboard. data: { total, treasures: [{t, id, chest}], odds: {id: n} } */
export function treasureView(data, now = Date.now()) {
  const log = data.treasures || [];
  const cats = TREASURES.map((c) => {
    const odds = data.odds?.[c.id] ?? c.odds;
    const mine = log.filter((x) => x.id === c.id);

    return {
      id: c.id, cs: c.cs, en: c.en, items: c.items, token: !!c.token, odds, color: c.color, icon: c.icon, rare: !!c.rare, scs: c.scs, sen: c.sen,
      found: mine.length,
      full: c.items > 0 && mine.length >= c.items,
      ...luck(odds, mine.map((x) => x.chest), data.total),
      expected: odds ? data.total / odds : null,
      chance: odds ? chanceAtLeastOne(odds, data.total) : null,
    };
  });
  const tokenDrops = log.filter((x) => x.id === "shop");
  // each token gives 14 days; a token dropped while one is active extends it
  let until = 0;
  for (const x of tokenDrops) until = Math.max(until, x.t) + TOKEN_DAYS * DAY;
  const anyOdds = data.odds?.any ?? defaultAnyOdds(data);
  const any = luck(anyOdds, log.map((x) => x.chest), data.total);
  // the newest drop by when it was logged (log is in game-time order)
  const last = log.reduce((m, x) => (!m || (x.added || x.t) >= (m.added || m.t) ? x : m), null);
  return {
    cats,
    anyOdds,
    anyFound: log.length,
    anySince: any.since,
    any,
    last,
    tokens: tokenDrops.length,
    tokenUntil: until > now ? until : 0,
    log: log.slice(-50),
  };
}

/**
 * Daily quests reset at local midnight, weekly quests on Monday.
 * kind: chests = chests counted in the period, games = saved games,
 * bestGame = best single saved game, days = days with at least one chest.
 */
export const QUESTS = [
  { id: "d10", period: "day", kind: "chests", goal: 10, xp: 150, cs: "Otevři 10 chestek", en: "Open 10 chests" },
  { id: "d25", period: "day", kind: "chests", goal: 25, xp: 400, cs: "Otevři 25 chestek", en: "Open 25 chests" },
  { id: "dg3", period: "day", kind: "games", goal: 3, xp: 150, cs: "Ulož 3 hry", en: "Save 3 games" },
  { id: "db8", period: "day", kind: "bestGame", goal: 8, xp: 300, cs: "Ulož hru s aspoň 8 chestkami", en: "Save a game with 8+ chests" },
  { id: "w100", period: "week", kind: "chests", goal: 100, xp: 1500, cs: "Otevři 100 chestek za týden", en: "Open 100 chests this week" },
  { id: "wg10", period: "week", kind: "games", goal: 10, xp: 800, cs: "Ulož 10 her za týden", en: "Save 10 games this week" },
  { id: "d50", period: "day", kind: "chests", goal: 50, xp: 1000, cs: "Otevři 50 chestek", en: "Open 50 chests" },
  { id: "dg5", period: "day", kind: "games", goal: 5, xp: 300, cs: "Ulož 5 her", en: "Save 5 games" },
  { id: "db12", period: "day", kind: "bestGame", goal: 12, xp: 600, cs: "Ulož hru s aspoň 12 chestkami", en: "Save a game with 12+ chests" },
  { id: "dt1", period: "day", kind: "treasures", goal: 1, xp: 250, cs: "Najdi poklad", en: "Find a treasure" },
  { id: "w250", period: "week", kind: "chests", goal: 250, xp: 3500, cs: "Otevři 250 chestek za týden", en: "Open 250 chests this week" },
  { id: "wb15", period: "week", kind: "bestGame", goal: 15, xp: 1500, cs: "Ulož hru s 15+ chestkami", en: "Save a game with 15+ chests" },
  { id: "wt3", period: "week", kind: "treasures", goal: 3, xp: 1200, cs: "Najdi 3 poklady za týden", en: "Find 3 treasures this week" },
  { id: "wd7", period: "week", kind: "days", goal: 7, xp: 2500, cs: "Hraj každý den v týdnu", en: "Play every day of the week" },
  { id: "wd5", period: "week", kind: "days", goal: 5, xp: 1000, cs: "Hraj 5 různých dní v týdnu", en: "Play on 5 different days" },
];

export function periodKey(period, now = new Date()) {
  return period === "day" ? dayKey(now) : "w" + dayKey(weekStart(now));
}

export function questProgress(q, data, now = new Date()) {
  const keys = q.period === "day" ? [dayKey(now)] : weekDays(now);
  const start = q.period === "day" ? dayStart(now) : weekStart(now);
  const from = start.getTime();
  const to = new Date(start.getFullYear(), start.getMonth(), start.getDate() + (q.period === "day" ? 1 : 7)).getTime();
  const games = (data.games || []).filter((g) => g.t >= from && g.t < to);
  switch (q.kind) {
    case "chests":
      return keys.reduce((s, k) => s + (data.days[k] || 0), 0);
    case "games":
      return games.length;
    case "bestGame":
      return games.reduce((m, g) => Math.max(m, g.n), 0);
    case "days":
      return keys.filter((k) => (data.days[k] || 0) > 0).length;
    case "treasures":
      return (data.treasures || []).filter((x) => x.t >= from && x.t < to).length;
  }
  return 0;
}

/** The number an achievement of this kind is measured by. */
export function achValue(kind, data) {
  const games = data.games || [];
  const tr = data.treasures || [];
  const days = Object.values(data.days || {});
  switch (kind) {
    case "chests": return data.total;
    case "games": return games.length;
    case "best": return games.reduce((m, g) => Math.max(m, g.n), 0);
    case "day": return days.reduce((m, v) => Math.max(m, v), 0);
    case "days": return days.filter((v) => v > 0).length;
    case "treasures": return tr.length;
    case "gizmo": return tr.filter((x) => x.id === "gizmo").length;
    case "rare": return tr.filter((x) => TREASURES.some((c) => c.id === x.id && c.rare)).length;
    case "full": return TREASURES.filter((c) => c.items >= 5 && tr.filter((x) => x.id === c.id).length >= c.items).length;
  }
  return 0;
}

/** Achievements with progress, for the dashboard. */
export function achView(data) {
  return ACHIEVEMENTS.map((a) => {
    const v = achValue(a.kind, data);
    return { ...a, value: Math.min(v, a.at), done: v >= a.at };
  });
}

/** Quests of the current day / week with progress, for the dashboard and the panel. */
export function questView(data, now = new Date()) {
  return QUESTS.map((q) => {
    const progress = questProgress(q, data, now);
    return { ...q, progress: Math.min(progress, q.goal), done: progress >= q.goal };
  });
}

/**
 * Every reward the current data earns: achievements by total chests, and the daily / weekly
 * quests of every day and week that has chests or saved games. Always computed from the data,
 * so deleting games or chests takes their XP away again. seen: key -> time first earned.
 */
export function earnedRewards(data, now = new Date()) {
  const seen = data.seen || {};
  const out = [];
  const add = (key, kind, o, fallback) =>
    out.push({ key, t: seen[key] || Math.min(now.getTime(), fallback), kind, id: key, cs: o.cs, en: o.en, xp: o.xp });
  for (const a of ACHIEVEMENTS) if (achValue(a.kind, data) >= a.at) add(a.id, "ach", a, now.getTime());
  // every day / week that has something in it
  const dayKeys = new Set(Object.keys(data.days).filter((k) => data.days[k] > 0));
  for (const g of data.games || []) dayKeys.add(dayKey(new Date(g.t)));
  for (const x of data.treasures || []) dayKeys.add(dayKey(new Date(x.t)));
  const weeks = new Set();
  for (const k of dayKeys) {
    const [y, m, d] = k.split("-").map(Number);
    const noon = new Date(y, m - 1, d, 12);
    weeks.add(dayKey(weekStart(noon)));
    for (const q of QUESTS) {
      if (q.period === "day" && questProgress(q, data, noon) >= q.goal)
        add(q.id + "@" + k, "quest", q, new Date(y, m - 1, d, 23, 59).getTime());
    }
  }
  for (const w of weeks) {
    const [y, m, d] = w.split("-").map(Number);
    const noon = new Date(y, m - 1, d, 12);
    for (const q of QUESTS) {
      if (q.period === "week" && questProgress(q, data, noon) >= q.goal)
        add(q.id + "@w" + w, "quest", q, new Date(y, m - 1, d + 6, 23, 59).getTime());
    }
  }
  return out.sort((x, y) => x.t - y.t);
}

/** Level from XP: level n needs 500 * n * (n + 1) / 2 XP in total. */
export function levelFor(xp) {
  let lvl = 1;
  while (xp >= 500 * lvl * (lvl + 1) / 2) lvl++;
  const from = 500 * (lvl - 1) * lvl / 2;
  const to = 500 * lvl * (lvl + 1) / 2;
  return { level: lvl, from, to };
}
