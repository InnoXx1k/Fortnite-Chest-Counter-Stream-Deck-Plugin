import { dayKey } from "./time.js";
import { TREASURES, defaultAnyOdds } from "./rewards.js";

const DAY = 86400000;
const isKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k);
const keyDate = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = keyDate(k); d.setDate(d.getDate() + n); return dayKey(d); };

/** Months (YYYY-MM) and years that have any chests, newest first. */
export function wrappedPeriods(data) {
  const months = new Set(), years = new Set();
  for (const [k, v] of Object.entries(data.days || {})) if (isKey(k) && v > 0) { months.add(k.slice(0, 7)); years.add(k.slice(0, 4)); }
  return { months: [...months].sort().reverse(), years: [...years].sort().reverse() };
}

/** Day range for "2026-12" (a month), "2026" (a year) or from/to keys. */
export function periodRange(p, from, to) {
  if (/^\d{4}-\d{2}$/.test(p || "")) {
    const [y, m] = p.split("-").map(Number);
    return { from: `${p}-01`, to: dayKey(new Date(y, m, 0)) };
  }
  if (/^\d{4}$/.test(p || "")) return { from: `${p}-01-01`, to: `${p}-12-31` };
  if (isKey(from) && isKey(to)) return from <= to ? { from, to } : { from: to, to: from };
  return null;
}

/**
 * Everything the Wrapped cards show for the days from..to (inclusive, local days).
 * data = the store's data (days, games, treasures, odds).
 */
export function wrapped(data, from, to) {
  const inRange = (k) => k >= from && k <= to;
  const days = Object.entries(data.days || {}).filter(([k, v]) => isKey(k) && v > 0 && inRange(k)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const chests = days.reduce((s, [, v]) => s + v, 0);
  // longest run of days in a row with chests
  let streak = 0, run = 0, prev = null;
  for (const [k] of days) { run = prev && addDays(prev, 1) === k ? run + 1 : 1; streak = Math.max(streak, run); prev = k; }
  const bestDay = days.reduce((b, d) => (!b || d[1] > b[1] ? d : b), null);
  const games = (data.games || []).filter((g) => inRange(dayKey(new Date(g.t))));
  const bestGame = games.reduce((b, g) => (!b || g.n > b.n ? g : b), null);
  const timed = games.filter((g) => g.d > 0);
  const playMs = timed.reduce((s, g) => s + g.d, 0);
  const drops = {};
  const log = (data.treasures || []).filter((x) => inRange(dayKey(new Date(x.t))));
  for (const x of log) drops[x.id] = (drops[x.id] || 0) + 1;
  const odds = (id) => data.odds?.[id] ?? TREASURES.find((c) => c.id === id)?.odds ?? 0;
  const rarest = Object.keys(drops).sort((a, b) => odds(b) - odds(a))[0] || null;
  const anyOdds = data.odds?.any ?? defaultAnyOdds(data);
  const found = log.length, expected = chests / anyOdds;
  const luckPct = expected >= 1 ? Math.round((found / expected - 1) * 100) : null;
  // chests by weekday (0 = Monday) and by hour of the saved games
  const weekday = [0, 0, 0, 0, 0, 0, 0];
  for (const [k, v] of days) weekday[(keyDate(k).getDay() + 6) % 7] += v;
  const hours = new Array(24).fill(0);
  for (const g of games) hours[new Date(g.t - (g.d || 0) / 2).getHours()] += g.n;
  const favDay = chests ? weekday.indexOf(Math.max(...weekday)) : null;
  const favHour = games.length ? hours.indexOf(Math.max(...hours)) : null;
  // the same number of days just before, to compare
  const len = Math.round((keyDate(to) - keyDate(from)) / DAY) + 1;
  const pFrom = addDays(from, -len), pTo = addDays(from, -1);
  const prevChests = Object.entries(data.days || {}).filter(([k, v]) => isKey(k) && v > 0 && k >= pFrom && k <= pTo).reduce((s, [, v]) => s + v, 0);
  const change = prevChests ? Math.round((chests / prevChests - 1) * 100) : null;
  const avgGameMin = timed.length ? playMs / timed.length / 60000 : null;
  const perGame = games.length ? games.reduce((s, g) => s + g.n, 0) / games.length : null;
  // a fun "hunter personality", first match wins
  const night = favHour != null && (favHour >= 22 || favHour < 4);
  const persona =
    drops.shop || drops.gold ? "legend"
    : luckPct != null && luckPct >= 40 ? "lucky"
    : streak >= 7 ? "loyal"
    : night ? "night"
    : bestGame && bestGame.n >= 20 ? "cleaner"
    : avgGameMin != null && avgGameMin >= 20 ? "marathon"
    : perGame != null && perGame >= 10 ? "sprinter"
    : chests ? "explorer" : null;
  return {
    from, to, days: days.length, chests, streak,
    bestDay: bestDay ? { day: bestDay[0], n: bestDay[1] } : null,
    games: games.length, bestGame: bestGame ? { t: bestGame.t, n: bestGame.n } : null,
    playMs, avgGameMin, perGame,
    drops, found, rarest, expected, luckPct, anyOdds,
    weekday, favDay, favHour, prevChests, change, persona,
  };
}
