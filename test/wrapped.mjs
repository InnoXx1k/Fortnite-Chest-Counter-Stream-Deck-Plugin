import assert from "node:assert/strict";
import { wrapped, wrappedPeriods, periodRange } from "../src/wrapped.js";

const t = (k, h = 20) => new Date(k + `T${String(h).padStart(2, "0")}:00:00`).getTime();
const data = {
  days: { "2026-11-30": 10, "2026-12-01": 20, "2026-12-02": 30, "2026-12-03": 5, "2026-12-10": 70 },
  games: [
    { t: t("2026-12-01"), n: 12, d: 15 * 60000 },
    { t: t("2026-12-02"), n: 25, d: 25 * 60000 },
    { t: t("2026-12-10", 23), n: 40, d: 30 * 60000 },
    { t: t("2026-11-30"), n: 10 },
  ],
  treasures: [
    { t: t("2026-12-02"), id: "gizmo", chest: 40 },
    { t: t("2026-12-10"), id: "gizmo", chest: 100 },
    { t: t("2026-12-10"), id: "vehicle", chest: 120 },
    { t: t("2026-11-30"), id: "loading", chest: 5 },
  ],
  odds: {},
};
assert.deepEqual(wrappedPeriods(data), { months: ["2026-12", "2026-11"], years: ["2026"] });
assert.deepEqual(periodRange("2026-12"), { from: "2026-12-01", to: "2026-12-31" });
assert.deepEqual(periodRange("2026-02"), { from: "2026-02-01", to: "2026-02-28" });
assert.deepEqual(periodRange("2026"), { from: "2026-01-01", to: "2026-12-31" });
assert.deepEqual(periodRange(null, "2026-12-10", "2026-12-01"), { from: "2026-12-01", to: "2026-12-10" });
const w = wrapped(data, "2026-12-01", "2026-12-31");
assert.equal(w.chests, 125); assert.equal(w.days, 4); assert.equal(w.streak, 3);
assert.deepEqual(w.bestDay, { day: "2026-12-10", n: 70 });
assert.equal(w.games, 3); assert.equal(w.bestGame.n, 40);
assert.equal(w.playMs, 70 * 60000);
assert.deepEqual(w.drops, { gizmo: 2, vehicle: 1 }); assert.equal(w.found, 3); assert.equal(w.rarest, "vehicle");
assert.equal(w.luckPct, Math.round((3 / (125 / 62) - 1) * 100));
assert.equal(w.favDay, 3); // 2026-12-10 is a Thursday (Monday = 0)
assert.equal(w.prevChests, 10); // the 31 days before December hold 10 chests
assert.equal(w.persona, "lucky");
const nov = wrapped(data, "2026-11-01", "2026-11-30");
assert.equal(nov.chests, 10); assert.equal(nov.luckPct, null); assert.equal(nov.games, 1);
assert.equal(wrapped(data, "2025-01-01", "2025-01-31").persona, null);
console.log("wrapped tests passed");
