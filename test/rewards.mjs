import assert from "node:assert/strict";
import { chestsForChance, longestDry } from "../src/rewards.js";
import { QUESTS, questProgress, earnedRewards, questView, levelFor, periodKey, treasureView, chanceAtLeastOne } from "../src/rewards.js";
import { weekDays, dayKey } from "../src/time.js";

const now = new Date(2026, 11, 11, 20, 0); // Friday
const wk = weekDays(now);
assert.equal(wk[0], "2026-12-07"); assert.equal(wk[6], "2026-12-13");
assert.equal(weekDays(new Date(2026, 11, 13, 23, 59))[0], "2026-12-07", "Sunday belongs to the week starting Monday");
assert.equal(periodKey("week", now), "w2026-12-07");
console.log("ok week starts on Monday");

const base = (o) => ({ total: 0, days: {}, games: [], claimed: {}, achDone: [], ...o });
const t = now.getTime();
const d = base({
  total: 130,
  days: { "2026-12-11": 26, "2026-12-10": 40, "2026-12-08": 20, "2026-12-05": 99 },
  games: [{ t: t - 3600e3, n: 9 }, { t: t - 7200e3, n: 4 }, { t: t - 3 * 86400e3, n: 30 }, { t: new Date(2026, 11, 1).getTime(), n: 50 }],
});
const prog = Object.fromEntries(QUESTS.map((q) => [q.id, questProgress(q, d, now)]));
assert.deepEqual(prog, { d10: 26, d25: 26, d50: 26, dg3: 2, dg5: 2, db8: 9, db12: 9, dt1: 0, w100: 86, w250: 86, wg10: 3, wb15: 30, wt3: 0, wd5: 3, wd7: 3 });
console.log("ok quest progress (day / week windows, last week ignored)");

let got = earnedRewards(d, now);
assert.deepEqual(got.filter((r) => r.kind === "ach").map((r) => r.key).sort(), ["a1", "a10", "a100", "a25", "a50", "b10", "b15", "b25", "b40", "g1"]);
const qk = got.filter((r) => r.kind === "quest").map((r) => r.key).sort();
assert.deepEqual(qk, ["d10@2026-12-05", "d10@2026-12-08", "d10@2026-12-10", "d10@2026-12-11", "d25@2026-12-05", "d25@2026-12-10", "d25@2026-12-11", "d50@2026-12-05", "db12@2026-12-01", "db12@2026-12-08", "db8@2026-12-01", "db8@2026-12-08", "db8@2026-12-11", "wb15@w2026-11-30", "wb15@w2026-12-07"]);
assert.ok(!qk.some((k) => k.startsWith("w100")), "86 chests this week < 100");
const xp1 = got.reduce((s, r) => s + r.xp, 0);
// deleting the 9-chest game today takes away the best-game quest
const d2 = { ...d, games: d.games.filter((g) => g.n !== 9) };
const got2 = earnedRewards(d2, now);
assert.ok(!got2.some((r) => r.key === "db8@2026-12-11")); assert.equal(got2.reduce((s, r) => s + r.xp, 0), xp1 - 300);
// fewer chests -> achievements go away too
assert.equal(earnedRewards({ ...d, total: 0, days: {}, games: [] }, now).length, 0);
// seen times are kept
const seenT = 12345; assert.equal(earnedRewards({ ...d, seen: { a1: seenT } }, now).find((r) => r.key === "a1").t, seenT);
console.log("ok rewards are computed from data: past days, deleting a game removes XP");
d.days["2026-12-12"] = 10;
const v = questView(d, now);
assert.ok(v.find((q) => q.id === "d25").done); assert.ok(!v.find((q) => q.id === "w100").done); assert.equal(v.find((q) => q.id === "w100").progress, 96); // 86 + the 10 added on Saturday above
assert.equal(v.find((q) => q.id === "d10").progress, 10, "progress is capped at the goal");
console.log("ok quest view");

assert.deepEqual(levelFor(0), { level: 1, from: 0, to: 500 });
assert.deepEqual(levelFor(500), { level: 2, from: 500, to: 1500 });
assert.equal(levelFor(1499).level, 2); assert.equal(levelFor(1500).level, 3);
console.log("ok levels");

assert.ok(Math.abs(chanceAtLeastOne(127, 127) - 0.6337) < 0.001); assert.equal(chanceAtLeastOne(null, 50), 0);
const day = 86400000, t0 = Date.UTC(2026, 11, 1);
const tv = treasureView({ total: 500, odds: { gizmo: 100 }, treasures: [{ t: t0, id: "shop", chest: 100 }, { t: t0 + 10 * day, id: "shop", chest: 300 }, { t: t0 + 11 * day, id: "gizmo", chest: 400 }] }, t0 + 20 * day);
assert.equal(tv.tokens, 2); assert.equal(tv.tokenUntil, t0 + 28 * day, "second token extends the first by 14 days");
assert.equal(tv.anySince, 100); assert.equal(tv.cats.find((c) => c.id === "shop").since, 200); assert.equal(tv.cats.find((c) => c.id === "gizmo").odds, 100);
assert.equal(treasureView({ total: 0, treasures: [{ t: t0, id: "shop", chest: 0 }] }, t0 + 15 * day).tokenUntil, 0, "expired token");
console.log("ok treasures: chance, token 14 days stacking, since last drop");
assert.equal(chestsForChance(127, 0.5), 88); assert.equal(chestsForChance(62, 0.9), 142); assert.equal(chestsForChance(null, 0.5), null);
assert.equal(longestDry([120, 250, 330], 342), 130); assert.equal(longestDry([], 50), 50); assert.equal(longestDry([10], 200), 190);
console.log("ok drop estimate (50 % / 90 %) and longest run without a drop");
void dayKey;
