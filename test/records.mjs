import assert from "node:assert/strict";
import { Store, dayKey } from "../src/state.js";
import { records, weekKey, gamePace } from "../src/records.js";

// the Stream Deck SDK swallows uncaught errors, so report them ourselves
try {
const day = 86400000, now = Date.now();
const k = (t) => dayKey(new Date(t));
const evs = [];
const s = new Store();
s.onChange((i) => { for (const e of i.events || []) evs.push(e); });
// history: best game 10, best day 12, best week = 12 + 8 (two days, at least 8 days ago so not this week)
const t1 = now - 20 * day, t2 = now - 19 * day;
s.games = [{ t: t1, n: 10, d: 10 * 60000 }, { t: t1 + 1, n: 2 }, { t: t2, n: 8, d: 4 * 60000 }];
s.days = { [k(t1)]: 12, [k(t2)]: 8 };
s.total = 20;
s.treasures = [{ t: t1, id: "gizmo", chest: 3, game: t1 }, { t: t1, id: "jam", chest: 4, game: t1 }];

let r = records(s);
assert.deepEqual([r.game.n, r.game.prev, r.day.n, r.day.at, r.week.n, r.loot.n], [10, 8, 12, k(t1), weekKey(k(t1)) === weekKey(k(t2)) ? 20 : 12, 2]);
assert.equal(r.pace.n, 1, "only the 10-minute game counts for pace");
console.log("ok records computed from the data");

// play today: 13 chests -> day record at 13 (beats 12), game record at 11 (beats 10)
for (let i = 0; i < 13; i++) s.add(1);
const kinds = evs.filter((e) => e.kind === "record").map((e) => e.rec + ":" + e.n + "/" + e.prev);
assert.ok(kinds.includes("game:11/10"), kinds.join());
assert.ok(kinds.includes("day:13/12"), kinds.join());
assert.equal(kinds.filter((x) => x.startsWith("day")).length, 1, "daily record once per day");
assert.equal(kinds.filter((x) => x.startsWith("game")).length, 1, "game record once per game");
console.log("ok game and daily record fire once");

// loot: 3 treasures in the live game beats 2
s.logTreasure("gizmo"); s.logTreasure("jam");
assert.ok(!evs.some((e) => e.rec === "loot"));
s.logTreasure("pickaxe");
assert.ok(evs.some((e) => e.rec === "loot" && e.n === 3 && e.prev === 2)); console.log("ok treasure record");

// deleting the record game lowers the record
const ended = s.games.length;
s.endGame(); assert.equal(s.games.length, ended + 1);
assert.equal(records(s).game.n, 13);
s.deleteGame(s.games.at(-1).t);
r = records(s); assert.equal(r.game.n, 10); assert.equal(r.loot.n, 2);
console.log("ok records recompute after a game is deleted");

// pace: needs 3 earlier qualifying games
assert.equal(gamePace({ n: 10, d: 5 * 60000 }), 2);
assert.equal(gamePace({ n: 10, d: 4 * 60000 }), null);
s.games.push({ t: now - 5 * day, n: 6, d: 6 * 60000 }, { t: now - 4 * day, n: 6, d: 6 * 60000 });
// 3 qualifying games now (10/10min, 6/6min, 6/6min) -> best 1/min
s.gameStart = Date.now() - 5 * 60000; for (let i = 0; i < 10; i++) s.add(1); s.gameStart = Date.now() - 5 * 60000;
s.endGame();
assert.ok(evs.some((e) => e.rec === "pace" && e.n === 2 && e.prev === 1), JSON.stringify(evs.at(-1)));
console.log("ok fastest game record");
// treasures always belong to a game: logged before the first chest, saved with it, deleted with it
{
  const t = new Store();
  t.logTreasure("gizmo"); assert.equal(t.treasures[0].game, -1, "drop before the first chest belongs to the current game");
  t.add(1); t.add(1); t.endGame();
  const g = t.games.at(-1).t; assert.equal(t.treasures[0].game, g);
  t.deleteGame(g); assert.equal(t.treasures.length, 0, "deleting the game deletes its drops");
  // old drops without a game are reported and can be removed
  t.treasures.push({ t: 1, id: "jam", chest: 3 }, { t: 2, id: "gizmo", chest: 4, game: 12345 });
  t.add(1); t.logTreasure("pickaxe");
  assert.equal(t.orphanTreasures().length, 2); assert.equal(t.snapshot().orphans, 2);
  assert.equal(t.deleteOrphanTreasures(), 2); assert.deepEqual(t.treasures.map((x) => x.id), ["pickaxe"]);
  console.log("ok treasures follow their game, orphans can be cleaned up");
}
// any-treasure odds skip what you already have all of (like in the game)
{
  const { defaultAnyOdds } = await import("../src/rewards.js");
  const tr = [];
  for (const id of ["pickaxe", "jam", "loading"]) for (let i = 0; i < 5; i++) tr.push({ id, chest: 1 });
  assert.equal(defaultAnyOdds({ treasures: [] }), 62);
  assert.equal(defaultAnyOdds({ treasures: tr }), 123);
  console.log("ok any-treasure odds: 1:62, 1:123 with pickaxes, jam tracks and loading screens complete");
}
console.log("records tests passed");
} catch (e) { console.error("FAILED:", e); process.exit(1); }
