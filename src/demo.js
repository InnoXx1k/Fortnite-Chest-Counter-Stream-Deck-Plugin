import { Store } from "./state.js";
import { dayKey } from "./time.js";
import { TREASURES } from "./rewards.js";

/**
 * Random made-up data for the dashboard's preview mode. It lives only in a throwaway Store,
 * is never saved and never touches the real data.
 */
export function demoData(now = Date.now(), rnd = Math.random) {
  const day = 86400000;
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const days = {};
  const games = [];
  const treasures = [];
  let total = 0;
  const span = ri(20, 45);
  for (let i = span; i >= 0; i--) {
    if (i > 0 && rnd() < 0.25) continue; // days off
    const base = new Date(now - i * day);
    base.setHours(ri(14, 20), ri(0, 59), 0, 0);
    let t = Math.min(base.getTime(), now - 3600e3);
    const n = i === 0 ? ri(2, 4) : ri(2, 7);
    for (let g = 0; g < n; g++) {
      const chests = Math.max(1, Math.round(4 + rnd() * 12 + (rnd() < 0.1 ? ri(10, 25) : 0)));
      const d = ri(9, 26) * 60000;
      t += d + ri(2, 8) * 60000;
      if (t > now - 60000) break;
      games.push({ t, n: chests, d });
      days[dayKey(new Date(t))] = (days[dayKey(new Date(t))] || 0) + chests;
      total += chests;
      // drops a bit more often than the real odds, so the preview has something to show
      for (const c of TREASURES) {
        const p = c.id === "gizmo" || c.id === "loading" || c.id === "jam" || c.id === "pickaxe" ? 2 / c.odds : 1 / 3000;
        for (let k = 0; k < chests; k++) if (rnd() < p) treasures.push({ t: t - ri(0, d), id: c.id, chest: total - chests + k + 1, game: t });
      }
    }
  }
  const game = ri(1, 9);
  total += game;
  days[dayKey(new Date(now))] = (days[dayKey(new Date(now))] || 0) + game;
  treasures.sort((a, b) => a.t - b.t);
  return { total, days, games, treasures, game, gameStart: now - ri(4, 15) * 60000, odds: {}, seen: {} };
}

let lastDemo = null;
/** The data behind the last preview, so Wrapped in preview mode matches the page. */
export function lastDemoData() {
  return lastDemo || (lastDemo = demoData());
}

export function demoSnapshot() {
  const s = new Store();
  lastDemo = demoData();
  s._apply(lastDemo, false);
  s._sync();
  return { ...s.snapshot(), demo: true };
}
