import assert from "node:assert/strict";
import { cleanCode, showCode, newCode, cleanName, friendStats, boardRow, toFields, fromFields, FriendsHub, LIMITS, CODE_ABC } from "../src/friends.js";

assert.equal(cleanCode(" abcd-2345 "), "ABCD2345");
assert.equal(cleanCode("ABCD 2345"), "ABCD2345");
assert.equal(cleanCode("ABCD-234O"), ""); // O is not in the alphabet
assert.equal(cleanCode("ABC"), "");
assert.equal(showCode("ABCD2345"), "ABCD-2345");
for (let i = 0; i < 50; i++) { const c = newCode(); assert.equal(c.length, 8); assert.equal(cleanCode(c), c); }
assert.ok(!/[IO01]/.test(CODE_ABC));
assert.equal(cleanName("  Pepa \n  Novák  "), "Pepa Novák");
assert.equal(cleanName("x".repeat(40)).length, 20);
assert.equal(cleanName("a‮b"), "ab");

const now = new Date(2026, 11, 12, 20, 0); // Saturday
const store = {
  total: 412,
  days: { "2026-12-12": 31, "2026-12-10": 44, "2026-12-03": 57 },
  games: [{ t: 1, n: 18 }, { t: 2, n: 999 }],
  treasures: [{ id: "shop", t: 1, game: 1 }, { id: "gizmo", t: 2, game: 1 }],
  tokens: 1,
  xp: 2600,
};
const s = friendStats(store, "Alex", now);
assert.deepEqual(s, { v: 1, name: "Alex", total: 412, day: "2026-12-12", today: 31, wk: "2026-12-07", week: 75, games: 2, best: LIMITS.best, bestDay: 57, tokens: 1, treasures: 2, level: 3 });
// hand-edited data that doesn't add up is clamped so the server never refuses it
const odd = friendStats({ total: 5, days: { "2026-12-12": 40 }, games: [], treasures: [] }, "", now);
assert.equal(odd.today, 5); assert.equal(odd.week, 5); assert.equal(odd.bestDay, 5); assert.equal(odd.name, "?");

// yesterday's "today" and last week's "week" count as 0
const row = boardRow({ uid: "u", name: "P", day: "2026-12-11", today: 9, wk: "2026-11-30", week: 50, total: 100 }, now);
assert.equal(row.today, 0); assert.equal(row.week, 0); assert.equal(row.total, 100);
assert.equal(boardRow({ day: "2026-12-12", today: 9, wk: "2026-12-07", week: 20 }, now).today, 9);

assert.deepEqual(fromFields(toFields({ a: 3, b: "x", c: true })), { a: 3, b: "x", c: true });
assert.equal(fromFields({ t: { timestampValue: "2026-12-12T20:00:00Z" } }).t, Date.parse("2026-12-12T20:00:00Z"));

// hub: repairs app.json, never sends without a group, maps server answers
const conf = { name: " Alex ", groups: [{ code: "abcd-2345", name: "Squad" }, { code: "bad" }, { code: "ABCD2345" }], active: "nope" };
const calls = [];
const fakeFetch = async (url, o) => {
  calls.push(url);
  if (url.includes("accounts:signUp")) return new Response(JSON.stringify({ idToken: "t", refreshToken: "r", localId: "me", expiresIn: "3600" }));
  if (url.includes("/members?")) return new Response(JSON.stringify({ documents: [{ name: "x/members/me", fields: toFields({ name: "Alex", total: 3, today: 1, week: 1, day: "2026-12-12", wk: "2026-12-07" }) }] }));
  if (url.endsWith("/groups/ABCD2345")) return new Response(JSON.stringify({ fields: toFields({ name: "Squad 2", owner: "me" }) }));
  if (url.endsWith("/groups/ZZZZ2222")) return new Response(JSON.stringify({ error: { status: "NOT_FOUND", message: "no" } }), { status: 404 });
  return new Response("{}");
};
let saved = 0;
const hub = new FriendsHub({ cfg: { apiKey: "k", projectId: "p" }, conf, save: () => saved++, stats: (n) => friendStats(store, n, now), fetch: fakeFetch, pushMs: 10 });
assert.equal(conf.name, "Alex");
assert.deepEqual(conf.groups.map((g) => g.code), ["ABCD2345"]);
assert.equal(conf.active, "ABCD2345");
await hub.refresh();
assert.equal(hub.state().board.rows[0].total, 3);
assert.equal(conf.groups[0].name, "Squad 2"); assert.equal(conf.groups[0].owner, "me");
assert.equal(await hub.join("zzzz-2222"), false);
assert.equal(hub.state().error, "notFound");
assert.equal(await hub.join("nonsense"), false);
assert.equal(hub.state().error, "badCode");
await hub.push();
assert.ok(calls.some((u) => u.endsWith(":commit")));
const n = calls.length; await hub.push(); assert.equal(calls.length, n, "same numbers are not sent twice");
hub.stop();
// without a config (or without groups) nothing goes out
const quiet = [];
const off = new FriendsHub({ cfg: {}, conf: {}, stats: (x) => friendStats(store, x, now), fetch: async (u) => { quiet.push(u); return new Response("{}"); } });
off.changed(true); await off.push(); await off.refresh(); off.stop();
assert.equal(quiet.length, 0);
console.log("friends tests passed");
