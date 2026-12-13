import { WebSocketServer } from "ws";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PLUGIN = "com.fonko.chestcounter.sdPlugin";
const A_COUNTER = "com.fonko.chestcounter.counter";
const A_STATS = "com.fonko.chestcounter.stats";
// the plugin's own settings (plugin.json, own sounds) go to a throwaway folder
const PDIR = fs.mkdtempSync(path.join(os.tmpdir(), "cc-plugin-"));
const wss = new WebSocketServer({ port: 0 });
const port = wss.address().port;
const log = [];
let sock;
let globalSettings = { total: 5, game: 5, days: {}, hotkeys: { plus: null, minus: null } };
const waiters = [];

function onMsg(m) {
  if (process.env.DBG) console.log(Date.now() % 100000, m.event, JSON.stringify(m.payload || {}).slice(0, 60));
  log.push(m);
  if (m.event === "getGlobalSettings")
    sock.send(JSON.stringify({ event: "didReceiveGlobalSettings", payload: { settings: globalSettings }, id: m.id }));
  if (m.event === "setGlobalSettings") globalSettings = m.payload;
  for (const w of [...waiters]) if (w.fn(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); }
}
function waitFor(fn, ms = 4000, what = "message") {
  const old = log.find(fn);
  if (old) { log.splice(log.indexOf(old), 1); return Promise.resolve(old); }
  return new Promise((res, rej) => {
    const w = { fn, res };
    waiters.push(w);
    // only remove this waiter if it is still waiting (splice(-1) would drop another one)
    setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); rej(new Error("timeout waiting for " + what)); } }, ms);
  });
}
const send = (o) => sock.send(JSON.stringify(o));
const dec = (u) => decodeURIComponent(u.replace("data:image/svg+xml,", ""));

function req(method, path, { headers = {}, body } = {}) {
  return new Promise((res, rej) => {
    const r = http.request({ host: "127.0.0.1", port: 28999, method, path, headers }, (resp) => {
      let d = ""; resp.on("data", (c) => (d += c)); resp.on("end", () => res({ status: resp.statusCode, body: d }));
    });
    r.on("error", rej);
    if (body) r.write(body);
    r.end();
  });
}

const info = {
  application: { font: "Segoe UI", language: "en", platform: "windows", platformVersion: "10.0.19045", version: "7.1.0.22000" },
  plugin: { uuid: "com.fonko.chestcounter", version: "1.0.0.0" },
  devicePixelRatio: 1, colors: {},
  devices: [{ id: "DEV1", name: "SD", size: { columns: 5, rows: 3 }, type: 0 }],
};

wss.on("connection", (s) => { sock = s; s.on("message", (d) => onMsg(JSON.parse(d.toString()))); });
const child = spawn(process.execPath, ["bin/plugin.js", "-port", String(port), "-pluginUUID", "PLUGINUUID", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { cwd: PLUGIN, env: { ...process.env, CHEST_HOLD_MS: "400", CHESTCOUNTER_PLUGIN_DIR: PDIR, CHESTCOUNTER_BACKUP_MS: "300", HOME: PDIR, USERPROFILE: PDIR }, stdio: ["ignore", "pipe", "pipe"] });
let out = "";
child.stdout.on("data", (d) => (out += d)); child.stderr.on("data", (d) => (out += d));

let step = 0;
const ok = (m) => console.log(`ok ${++step} - ${m}`);
try {
  const reg = await waitFor((m) => m.event === "registerPlugin", 5000, "register");
  assert.equal(reg.uuid, "PLUGINUUID"); ok("plugin registers");
  send({ event: "deviceDidConnect", device: "DEV1", deviceInfo: info.devices[0] });
  const appear = (ctx, action) => send({ event: "willAppear", action, context: ctx, device: "DEV1", payload: { settings: {}, coordinates: { column: 0, row: 0 }, controller: "Keypad", isInMultiAction: false, state: 0 } });
  await waitFor((m) => m.event === "getGlobalSettings", 4000, "getGlobalSettings");
  appear("CTX1", A_COUNTER);
  let m = await waitFor((m) => m.event === "setImage" && m.context === "CTX1", 4000, "first image");
  assert.ok(dec(m.payload.image).includes(">5</text>")); ok("initial image shows stored total 5");

  const kp = { settings: {}, coordinates: { column: 0, row: 0 }, state: 0, isInMultiAction: false };
  send({ event: "keyDown", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(!log.some((x) => x.event === "setImage" && dec(x.payload.image).includes(">6</text>")), "must not count before release");
  send({ event: "keyUp", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  m = await waitFor((m) => m.event === "setImage" && dec(m.payload.image).includes(">6</text>"), 3000, "image 6");
  ok("short press (release) -> +1, image shows 6");
  m = await waitFor((m) => m.event === "setGlobalSettings", 3000, "save");
  assert.equal(m.payload.total, 6); assert.equal(Object.values(m.payload.days)[0], 1); ok("persisted total=6, today=1");

  let r = await req("GET", "/api/state");
  const st = JSON.parse(r.body);
  assert.equal(st.total, 6); assert.equal(st.xp, 100 + 0); assert.equal(st.achievements.length, 29); assert.ok(st.achievements.find((a) => a.id === "a10").value === 6); ok("GET /api/state");
  assert.equal(st.tokens, 0, "chests alone never give tokens"); assert.deepEqual(st.achDone, ["a1"]);
  assert.equal(st.rewards.length, 1); assert.equal(st.rewards[0].kind, "ach"); assert.equal(st.quests.length, 15);
  assert.equal(st.level.level, 1); assert.ok(st.quests.every((q) => !q.done)); ok("old save gets First Loot reward (XP), 0 tokens, 7 quests open");
  r = await req("GET", "/"); for (const w of ['data-tab="treasure"', 'data-tab="quests"', 'data-tab="rewards"', "p-history"]) assert.ok(r.body.includes(w), w); ok("dashboard has tabs");
  r = await req("GET", "/"); assert.equal(r.status, 200); assert.ok(r.body.includes("<title>Fortnite Chest Counter")); ok("GET / serves dashboard");
  r = await req("POST", "/api/add", { headers: { "content-type": "application/json", origin: "http://evil.example" }, body: '{"delta":1}' });
  assert.equal(r.status, 403); ok("foreign Origin rejected");
  r = await req("GET", "/api/state", { headers: { host: "evil.example" } });
  assert.equal(r.status, 403); ok("foreign Host rejected");

  // SSE
  const sse = await new Promise((res, rej) => {
    const events = [];
    const rq = http.get({ host: "127.0.0.1", port: 28999, path: "/api/events" }, (resp) => {
      resp.on("data", (c) => { for (const l of c.toString().split("\n")) if (l.startsWith("data: ")) events.push(JSON.parse(l.slice(6))); });
      setTimeout(async () => {
        await req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":-1}' });
        setTimeout(() => { rq.destroy(); res(events); }, 400);
      }, 300);
    });
    rq.on("error", () => {});
    setTimeout(() => rej(new Error("sse timeout")), 4000);
  });
  assert.equal(sse[0].total, 6); assert.equal(sse.at(-1).total, 5); ok("SSE pushes live update (6 -> 5)");
  await waitFor((m) => m.event === "setImage" && dec(m.payload.image).includes(">5</text>"), 3000, "image back to 5");
  ok("HTTP -1 also updates key image");

  // PI messages
  send({ event: "propertyInspectorDidAppear", action: A_COUNTER, context: "CTX1", device: "DEV1" });
  m = await waitFor((m) => m.event === "sendToPropertyInspector", 3000, "PI state");
  assert.equal(m.payload.type, "state"); assert.equal(m.payload.total, 5); ok("PI receives state");
  const hk = { vk: 119, ctrl: false, alt: false, shift: false, label: "F8" };
  send({ event: "sendToPlugin", action: A_COUNTER, context: "CTX1", payload: { cmd: "setHotkey", which: "plus", hotkey: hk } });
  m = await waitFor((m) => m.event === "sendToPropertyInspector" && m.payload.hotkeys.plus, 3000, "PI hotkey echo");
  assert.equal(m.payload.hotkeys.plus.vk, 119); ok("hotkey stored via PI");
  m = await waitFor((m) => m.event === "setGlobalSettings" && m.payload.hotkeys.plus, 3000, "hotkey save");
  ok("hotkey persisted in global settings");
  send({ event: "sendToPlugin", action: A_COUNTER, context: "CTX1", payload: { cmd: "setHotkey", which: "minus", hotkey: { vk: 17, label: "Ctrl" } } });
  m = await waitFor((m) => m.event === "sendToPropertyInspector" && m.payload.hotkeys.minus === null, 3000, "reject modifier-only");
  ok("modifier-only hotkey rejected");

  appear("CTX2", A_STATS);
  send({ event: "keyDown", action: A_STATS, context: "CTX2", device: "DEV1", payload: { settings: {}, coordinates: { column: 1, row: 0 }, state: 0, isInMultiAction: false } });
  m = await waitFor((m) => m.event === "openUrl", 3000, "openUrl");
  assert.match(m.payload.url, /^http:\/\/127\.0\.0\.1:\d+\/$/); ok("stats key opens " + m.payload.url);

  // HOLD: ends the game, saved separately, key goes back to 0
  send({ event: "keyDown", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  await waitFor((m) => m.event === "setImage" && dec(m.payload.image).includes(">0</text>"), 3000, "image 0 after hold");
  await waitFor((m) => m.event === "showOk", 3000, "showOk");
  send({ event: "keyUp", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  m = await waitFor((m) => m.event === "setGlobalSettings" && m.payload.games?.length === 1, 3000, "game saved");
  assert.equal(m.payload.games[0].n, 5); assert.equal(m.payload.game, 0); assert.equal(m.payload.total, 5);
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(!log.some((x) => x.event === "setImage" && dec(x.payload.image).includes(">1</text>")), "release after hold must not add +1");
  ok("hold -> game of 5 saved separately, key shows 0, release adds nothing");
  r = await req("GET", "/api/state"); let s2 = JSON.parse(r.body);
  assert.equal(s2.games.length, 1); assert.equal(s2.game, 0); assert.equal(s2.total, 5); ok("API shows games[1], game 0, total 5");
  // holding on an empty game -> alert, nothing saved
  send({ event: "keyDown", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  await waitFor((m) => m.event === "showAlert", 3000, "showAlert");
  send({ event: "keyUp", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  r = await req("GET", "/api/state"); assert.equal(JSON.parse(r.body).games.length, 1); ok("hold on empty game -> alert, nothing saved");
  // minus never goes below 0 for the game
  await req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":-1}' });
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body); assert.equal(s2.total, 5); assert.equal(s2.game, 0); ok("-1 at empty game ignored");
  send({ event: "keyDown", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  send({ event: "keyUp", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  await waitFor((m) => m.event === "setImage" && dec(m.payload.image).includes(">1</text>"), 3000, "new game +1");
  ok("new game counts from 1");

  // reaching 10 chests unlocks Explorer: +10 tokens, +250 XP, key flashes OK
  log.length = 0;
  for (let i = 0; i < 4; i++) await req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":1}' });
  await waitFor((m) => m.event === "showOk", 3000, "showOk for reward");
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.total, 10); assert.equal(s2.tokens, 0); assert.equal(s2.xp, 450, "a1 + a10 + first saved game"); assert.deepEqual([...s2.achDone].sort(), ["a1", "a10", "g1"]);
  assert.equal(s2.rewards.at(-1).cs, "Průzkumník"); ok("10 chests -> Explorer reward, 450 XP, still 0 tokens");
  m = await waitFor((m) => m.event === "setGlobalSettings" && m.payload.total === 10, 3000, "save rewards");
  assert.ok(m.payload.seen.a1 > 0 && m.payload.seen.a10 > 0); assert.equal(m.payload.xp, undefined, "XP is computed, not stored"); ok("reward times persisted");
  await req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":-1}' });
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.total, 9); assert.equal(s2.xp, 200); assert.deepEqual([...s2.achDone].sort(), ["a1", "g1"]); assert.ok(!s2.rewards.some((r) => r.key === "a10")); ok("-1 below 10 takes Explorer and its XP away");

  // treasures: log a Pirate Shop Access (token) and a gizmo, undo the gizmo, change odds
  const T = (p) => req("POST", "/api/treasure", { headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
  log.length = 0;
  r = await T({ cmd: "log", id: "shop" }); assert.equal(r.status, 204);
  await waitFor((m) => m.event === "setImage" && dec(m.payload.image).includes(">TOKEN</text>"), 3000, "celebration on the key");
  // after the celebration (24 frames) the key shows the count again
  await waitFor((m) => m.event === "setImage" && />\d+<\/text>/.test(dec(m.payload.image)), 6000, "count again after celebration");
  ok("token drop plays the celebration on the key, then shows the count");
  assert.equal((await T({ cmd: "log", id: "shop" })).status, 400, "the token drops only once");
  await T({ cmd: "log", id: "gizmo" }); await T({ cmd: "log", id: "gizmo" }); await T({ cmd: "undo", id: "gizmo" });
  assert.equal((await T({ cmd: "log", id: "nope" })).status, 400);
  assert.equal((await T({ cmd: "odds", id: "vehicle", odds: 1 })).status, 400);
  assert.equal((await T({ cmd: "odds", id: "vehicle", odds: 4000 })).status, 204);
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  const tv = s2.treasure, cat = (id) => tv.cats.find((c) => c.id === id);
  assert.equal(s2.tokens, 1); assert.equal(tv.tokens, 1); assert.equal(tv.anyFound, 2);
  assert.equal(cat("gizmo").found, 1); assert.equal(cat("shop").found, 1); assert.equal(cat("vehicle").odds, 4000);
  assert.equal(tv.log[0].chest, 9, "drop remembers the chest number");
  const days14 = tv.tokenUntil - tv.log[0].t; assert.equal(days14, 14 * 86400000);
  assert.ok(Math.abs(cat("gizmo").chance - (1 - Math.pow(1 - 1 / 127, 9))) < 1e-9); assert.ok(Math.abs(cat("jam").chance - (1 - Math.pow(1 - 1 / 391, 9))) < 1e-9);
  ok("treasure log: token = free shop for 14 days, undo, odds override, chance");
  // 3 more chests -> "since last treasure" counts from the drop
  for (let i = 0; i < 3; i++) await req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":1}' });
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.treasure.anySince, 3); assert.equal(s2.treasure.cats.find((c) => c.id === "gold").since, 12); ok("chests since last drop");
  m = await waitFor((m) => m.event === "setGlobalSettings" && m.payload.total === 12, 3000, "save treasures");
  assert.equal(m.payload.treasures.length, 2); assert.equal(m.payload.odds.vehicle, 4000); ok("treasures and odds persisted");
  send({ event: "propertyInspectorDidAppear", action: A_COUNTER, context: "CTX1", device: "DEV1" });
  m = await waitFor((m) => m.event === "sendToPropertyInspector" && m.payload.tokens === 1, 3000, "PI tokens");
  assert.equal(m.payload.questsAll, 15); assert.ok(m.payload.tokenUntil > Date.now()); ok("PI shows 1 token, active");

  // edit saved games: +1 / -1 change the game, the total and that day; delete removes the chests too
  const G = (p) => req("POST", "/api/game", { headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  const g0 = s2.games[0], dk = Object.keys(s2.days)[0], day0 = s2.days[dk];
  assert.equal(g0.n, 5); assert.equal(s2.total, 12);
  assert.equal((await G({ cmd: "edit", t: g0.t, delta: 1 })).status, 204);
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.games[0].n, 6); assert.equal(s2.total, 13); assert.equal(s2.days[dk], day0 + 1); ok("game +1 -> game 6, total 13");
  await G({ cmd: "edit", t: g0.t, delta: -1 });
  for (let i = 0; i < 4; i++) await G({ cmd: "edit", t: g0.t, delta: -1 });
  assert.equal((await G({ cmd: "edit", t: g0.t, delta: -1 })).status, 400, "a game can't go below 1");
  assert.equal((await G({ cmd: "edit", t: 123, delta: 1 })).status, 400);
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.games[0].n, 1); assert.equal(s2.total, 8); ok("game -1 down to 1, not below");
  assert.equal((await G({ cmd: "set", t: g0.t, n: 0 })).status, 400); assert.equal((await G({ cmd: "set", t: g0.t, n: 2.5 })).status, 400);
  assert.equal((await G({ cmd: "set", t: g0.t, n: 11 })).status, 204);
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.games[0].n, 11); assert.equal(s2.total, 18); assert.equal(s2.days[dk], day0 + 10 - 4 - 1 + 1);
  await G({ cmd: "set", t: g0.t, n: 1 });
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body); assert.equal(s2.total, 8); ok("typed count: game 1 -> 11 -> 1, total follows");
  // treasures per game: add a gizmo to the saved game afterwards
  assert.deepEqual(s2.currentDrops, ["shop", "gizmo"], "drops logged while playing belong to the current game");
  assert.equal((await T({ cmd: "log", id: "gizmo", game: g0.t })).status, 204);
  assert.equal((await T({ cmd: "log", id: "gizmo", game: 42 })).status, 400);
  await T({ cmd: "log", id: "jam", game: g0.t }); await T({ cmd: "undo", id: "jam", game: g0.t });
  assert.equal((await T({ cmd: "undo", id: "jam", game: g0.t })).status, 400, "nothing left to undo");
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.deepEqual(s2.games[0].drops, { gizmo: 1 }); assert.equal(s2.treasure.anyFound, 3);
  assert.deepEqual(s2.dayDrops[dk], { shop: 1, gizmo: 2 }, "drops per day for the colour dots");
  assert.ok(s2.treasure.cats.every((c) => /^#[0-9a-f]{6}$/.test(c.color) && c.icon), "every treasure has a colour and icon");
  assert.equal(new Set(s2.treasure.cats.map((c) => c.color)).size, 7, "colours are all different");
  const gz = s2.treasure.log.find((x) => x.id === "gizmo" && x.game === g0.t); assert.equal(gz.t, g0.t); assert.equal(gz.chest, 1, "chest number = where that game ended");
  ok("popup: gizmo added to a saved game, game time + chest number kept");
  assert.equal((await G({ cmd: "delete", t: g0.t })).status, 204);
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.games.length, 0); assert.equal(s2.total, 7); assert.equal(s2.game, 7, "current game is untouched"); assert.equal(s2.treasure.anyFound, 2, "the game's gizmo went with it"); assert.equal(s2.xp, 100 + 300 + 5000 + 250, "7 chests: First Loot + First Treasure + Rare Catch (token) + quest Find a treasure"); assert.deepEqual([...s2.achDone].sort(), ["a1", "r1", "t1"]); ok("delete game removes it and its chests");
  // ending the current game moves its drops (the token) to the saved game
  send({ event: "keyDown", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  await waitFor((m) => m.event === "setImage" && dec(m.payload.image).includes(">0</text>"), 3000, "image 0 after hold");
  send({ event: "keyUp", action: A_COUNTER, context: "CTX1", device: "DEV1", payload: kp });
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.games.length, 1); assert.equal(s2.games[0].n, 7); assert.deepEqual(s2.games[0].drops, { shop: 1, gizmo: 1 }); assert.deepEqual(s2.currentDrops, []);
  ok("hold saves the game with the drops logged while playing");
  // limits: 5 vehicles at most, gizmos without limit
  for (let i = 0; i < 5; i++) assert.equal((await T({ cmd: "log", id: "vehicle" })).status, 204);
  assert.equal((await T({ cmd: "log", id: "vehicle" })).status, 400, "only 5 vehicles exist");
  assert.equal((await T({ cmd: "log", id: "vehicle", game: s2.games[0].t })).status, 400, "also not in a game");
  for (let i = 0; i < 8; i++) assert.equal((await T({ cmd: "log", id: "gizmo" })).status, 204);
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  const cv = s2.treasure.cats.find((c) => c.id === "vehicle"), cg = s2.treasure.cats.find((c) => c.id === "gizmo"), cs = s2.treasure.cats.find((c) => c.id === "shop");
  assert.ok(cv.full); assert.equal(cv.found, 5); assert.ok(!cg.full); assert.equal(cg.found, 9); assert.ok(cs.full); assert.equal(s2.tokens, 1);
  ok("limits: token once, 5 vehicles, gizmos unlimited");
  // save button in the dashboard: empty game -> 400, otherwise saved like a hold
  assert.equal((await G({ cmd: "end" })).status, 400, "nothing to save");
  for (let i = 0; i < 2; i++) await req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":1}' });
  log.length = 0;
  assert.equal((await G({ cmd: "end" })).status, 204);
  await waitFor((m) => m.event === "showOk", 3000, "showOk after dashboard save");
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.equal(s2.games.length, 2); assert.equal(s2.games[1].n, 2); assert.equal(s2.game, 0); ok("dashboard Save button saves the current game");
  assert.equal(s2.treasure.anyOdds, 63, "the token already dropped, so it no longer counts in any-treasure odds"); assert.equal(s2.treasure.cats.find((c) => c.id === "jam").odds, 391); ok("default odds from the game page");

  // 1.2.0: pace, luck, overlay, export / import
  r = await req("GET", "/api/state"); s2 = JSON.parse(r.body);
  assert.ok("pace" in s2 && s2.pace.perGame > 0); assert.ok(s2.treasure.any.dry >= s2.treasure.any.since);
  const gzc = s2.treasure.cats.find((c) => c.id === "gizmo"); assert.equal(gzc.median, 88); assert.equal(gzc.p90, 292); assert.equal(gzc.over, gzc.since - 127);
  r = await req("GET", "/overlay"); assert.equal(r.status, 200); assert.ok(r.body.includes("background:transparent")); ok("overlay page served, luck + estimate numbers");
  r = await req("GET", "/sound.js"); assert.equal(r.status, 200); assert.ok(r.body.includes("var CCSound") && /"token":\d/.test(r.body)); ok("shared sound library served with loudness levels");
  r = await req("GET", "/api/demo"); const dm = JSON.parse(r.body);
  assert.equal(dm.demo, true); assert.ok(dm.total > 0 && dm.games.length > 0 && dm.achievements.length > 0);
  for (const c of dm.treasure.cats) if (c.items) assert.ok(c.found <= c.items);
  r = await req("GET", "/api/state"); const sx = JSON.parse(r.body);
  assert.equal(sx.total, s2.total); assert.equal(sx.games.length, s2.games.length); assert.equal(sx.xp, s2.xp); ok("preview data is random and leaves the real data alone");
  r = await req("GET", "/api/export?format=json"); const backup = JSON.parse(r.body);
  assert.equal(backup.app, "chestcounter"); assert.equal(backup.data.total, s2.total); assert.equal(backup.data.treasures.length, s2.treasure.anyFound);
  // language: CZ / EN switch for the whole plugin
  const setLang = (l) => req("POST", "/api/lang", { headers: { "content-type": "application/json" }, body: JSON.stringify({ lang: l }) });
  assert.equal((await setLang("de")).status, 400);
  assert.equal((await setLang("en")).status, 204);
  let ls = JSON.parse((await req("GET", "/api/state")).body); assert.equal(ls.lang, "en"); assert.equal(ls.langSet, "en");
  r = await req("GET", "/api/export?format=csv"); assert.ok(r.body.startsWith("\ufeffdate;chests"), "English CSV");
  m = await waitFor((m) => m.event === "setGlobalSettings" && m.payload.lang === "en", 3000, "language saved");
  await setLang("cs"); ls = JSON.parse((await req("GET", "/api/state")).body); assert.equal(ls.lang, "cs");
  ok("CZ / EN switch: saved, sent to the page, CSV follows it");
  r = await req("GET", "/api/export?format=csv"); assert.ok(r.body.startsWith("\ufeffdatum;chestky")); assert.equal(r.body.trim().split("\r\n").length, s2.games.length + 1);
  r = await req("GET", "/api/export?format=drops"); assert.equal(r.body.trim().split("\r\n").length, s2.treasure.anyFound + 1); ok("export JSON + CSV (games, drops)");
  // change something, then restore the backup
  await req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":1}' });
  assert.equal((await req("POST", "/api/import", { headers: { "content-type": "application/json" }, body: '{"nope":1}' })).status, 400);
  r = await req("POST", "/api/import", { headers: { "content-type": "application/json" }, body: JSON.stringify(backup) }); assert.equal(r.status, 204);
  r = await req("GET", "/api/state"); const s3 = JSON.parse(r.body);
  assert.equal(s3.total, s2.total); assert.equal(s3.game, s2.game); assert.equal(s3.treasure.anyFound, s2.treasure.anyFound); assert.equal(s3.xp, s2.xp);
  r = await req("GET", "/api/export?format=json"); assert.equal(JSON.parse(r.body).data.hotkeys.plus.vk, 119, "hotkeys stay"); ok("import restores the backup");

  // wrapped + twitch endpoints
  r = await req("GET", "/api/wrapped"); const wr = JSON.parse(r.body);
  assert.equal(r.status, 200); assert.ok(wr.periods.months.length > 0 && wr.periods.years.length > 0); assert.ok(wr.w && typeof wr.w.chests === "number");
  const dsum = Object.values(JSON.parse((await req("GET", "/api/export?format=json")).body).data.days || {}).reduce((a, b) => a + b, 0);
  r = await req("GET", "/api/wrapped?from=2020-01-01&to=2099-12-31"); assert.equal(JSON.parse(r.body).w.chests, dsum);
  ok("wrapped summary served for a period and a custom range");
  r = await req("POST", "/api/twitch", { headers: { "content-type": "application/json" }, body: '{"cmd":"features","features":{"bets":true}}' });
  assert.ok(r.status < 300, "twitch features " + r.status);
  let tws = JSON.parse((await req("GET", "/api/state")).body).twitch;
  assert.ok(tws && tws.features.bets === true && !("token" in tws));
  r = await req("POST", "/api/twitch", { headers: { "content-type": "application/json" }, body: '{"cmd":"clientId","clientId":"bad id!"}' }); assert.ok(r.status >= 400);
  r = await req("GET", "/api/export?format=json"); assert.ok(!("twitch" in JSON.parse(r.body).data), "export has no twitch");
  ok("twitch settings saved, token never exposed, not in backups");

  // treasure key: tap logs, hold takes back
  const A_TREASURE = "com.fonko.chestcounter.treasure";
  const tp = { settings: { treasure: "gizmo" }, coordinates: { column: 1, row: 0 }, controller: "Keypad", isInMultiAction: false, state: 0 };
  let sq = JSON.parse((await req("GET", "/api/state")).body);
  const gz0 = sq.treasure.cats.find((c) => c.id === "gizmo").found;
  send({ event: "willAppear", action: A_TREASURE, context: "CTXT", device: "DEV1", payload: tp });
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXT", 4000, "treasure key image");
  assert.ok(dec(m.payload.image).includes("GIZMO") && dec(m.payload.image).includes("×" + gz0)); ok("treasure key shows its treasure and count");
  send({ event: "keyDown", action: A_TREASURE, context: "CTXT", device: "DEV1", payload: tp });
  send({ event: "keyUp", action: A_TREASURE, context: "CTXT", device: "DEV1", payload: tp });
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXT" && dec(m.payload.image).includes("×" + (gz0 + 1)), 4000, "treasure +1");
  send({ event: "keyDown", action: A_TREASURE, context: "CTXT", device: "DEV1", payload: tp });
  await new Promise((r) => setTimeout(r, 550));
  send({ event: "keyUp", action: A_TREASURE, context: "CTXT", device: "DEV1", payload: tp });
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXT" && dec(m.payload.image).includes("×" + gz0), 4000, "treasure undo");
  ok("treasure key: tap logs a gizmo, hold takes it back");
  send({ event: "didReceiveSettings", action: A_TREASURE, context: "CTXT", device: "DEV1", payload: { settings: { treasure: "shop" }, coordinates: { column: 1, row: 0 }, isInMultiAction: false } });
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXT" && dec(m.payload.image).includes("TOKEN"), 4000, "token key");
  ok("treasure key follows its settings (token)");
  // record and milestone
  sq = JSON.parse((await req("GET", "/api/state")).body);
  const best = sq.games.reduce((b, g) => Math.max(b, g.n), 0);
  const addOne = () => req("POST", "/api/add", { headers: { "content-type": "application/json" }, body: '{"delta":1}' });
  for (let i = sq.game; i <= best; i++) await addOne();
  sq = JSON.parse((await req("GET", "/api/state")).body);
  assert.ok(sq.events.some((e) => e.kind === "record" && e.n === best + 1 && e.prev === best), "record event " + JSON.stringify(sq.events));
  const evN = sq.events.length;
  await addOne(); sq = JSON.parse((await req("GET", "/api/state")).body);
  assert.ok(!sq.events.slice(evN).some((e) => e.kind === "record"), "record fires once per game"); ok("new best game -> record event (once)");
  let next = sq.total + 1; while (!(next === 50 || next === 100 || next === 250 || next % 500 === 0)) next++;
  for (let i = sq.total; i < next; i++) await addOne();
  sq = JSON.parse((await req("GET", "/api/state")).body);
  assert.ok(sq.events.some((e) => e.kind === "milestone" && e.n === next)); ok("milestone event at chest " + next);
  // delete the game that crossed the milestone, play again: the milestone is celebrated again
  const msCount = () => sq.events.filter((e) => e.kind === "milestone" && e.n === next).length;
  const ms1 = msCount();
  await req("POST", "/api/game", { headers: { "content-type": "application/json" }, body: '{"cmd":"end"}' });
  sq = JSON.parse((await req("GET", "/api/state")).body);
  const lastG = sq.games.at(-1);
  await req("POST", "/api/game", { headers: { "content-type": "application/json" }, body: JSON.stringify({ cmd: "delete", t: lastG.t }) });
  sq = JSON.parse((await req("GET", "/api/state")).body); assert.ok(sq.total < next, "deleted game takes the total below the milestone");
  for (let i = sq.total; i < next; i++) await addOne();
  sq = JSON.parse((await req("GET", "/api/state")).body);
  assert.equal(msCount(), ms1 + 1, "milestone fires again after the game was deleted"); ok("deleting a game rolls milestones back");

  // ---- 1.6.1: Settings tab, tag key, game timer key, own sounds, backups ----
  const S = (p) => req("POST", "/api/settings", { headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
  const st7 = () => req("GET", "/api/state").then((x) => JSON.parse(x.body));
  let s7 = await st7();
  assert.equal(s7.settings.tag, "main"); assert.deepEqual(s7.settings.tags.map((t) => t.name), ["Solo", "Duo", "Trio", "Squad"]);
  assert.equal(s7.profiles.active, "main"); assert.equal(s7.friends, true); assert.equal(s7.discord, false);
  const page = (await req("GET", "/")).body;
  assert.ok(page.includes('<style id="theme">') && page.includes("--gold:#f5c542"), "Mica theme served with the page"); ok("settings in /api/state, theme CSS in the page");
  assert.equal((await S({ cmd: "accent", accent: "blue" })).status, 204);
  assert.ok((await req("GET", "/")).body.includes("--gold:#38bdf8")); assert.equal((await S({ cmd: "theme", theme: "nope" })).status, 400); ok("accent changes the page CSS, unknown theme refused");
  const A_TAG = "com.fonko.chestcounter.tag", A_TIMER = "com.fonko.chestcounter.timer";
  appear("CTXG", A_TAG);
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXG", 3000, "tag key image");
  assert.ok(dec(m.payload.image).includes(">Solo</text>"), dec(m.payload.image)); ok("tag key shows Solo");
  send({ event: "keyDown", action: A_TAG, context: "CTXG", device: "DEV1", payload: kp });
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXG" && dec(m.payload.image).includes(">Duo</text>"), 3000, "tag Duo");
  s7 = await st7(); assert.equal(s7.settings.tag, "duo"); assert.equal(s7.profiles.active, "duo"); ok("tag key press -> Duo");
  assert.equal((await S({ cmd: "tagAdd", name: "  Ranked  " })).status, 204);
  s7 = await st7(); const rk = s7.settings.tags.at(-1); assert.equal(rk.name, "Ranked");
  assert.equal((await S({ cmd: "tag", id: rk.id })).status, 204);
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXG" && dec(m.payload.image).includes(">Ranked</text>"), 3000, "tag Ranked");
  await addOne(); await req("POST", "/api/game", { headers: { "content-type": "application/json" }, body: '{"cmd":"end"}' });
  s7 = await st7(); assert.equal(s7.games.at(-1).tag, rk.id); ok("own tag from the Settings tab, saved game carries it");
  assert.equal((await S({ cmd: "tagDel", id: "main" })).status, 400);
  assert.equal((await S({ cmd: "tagDel", id: rk.id })).status, 204);
  s7 = await st7(); assert.equal(s7.settings.tag, "main"); assert.ok(!s7.settings.tags.some((t) => t.id === rk.id)); ok("deleting the tag in use -> back to Solo, Solo can't be deleted");
  appear("CTXM", A_TIMER);
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXM", 3000, "timer image");
  assert.ok(dec(m.payload.image).includes(">0:00</text>")); 
  await addOne();
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXM" && />0:0[1-9]</.test(dec(m.payload.image)), 4000, "timer ticking");
  ok("game timer key ticks once the game has a chest");
  const A_MINUS = "com.fonko.chestcounter.minus";
  appear("CTXR", A_MINUS);
  let g7 = (await st7()).game;
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXR" && dec(m.payload.image).includes(`: ${g7}<`), 3000, "minus key image");
  send({ event: "keyDown", action: A_MINUS, context: "CTXR", device: "DEV1", payload: kp });
  m = await waitFor((m) => m.event === "setImage" && m.context === "CTXR" && dec(m.payload.image).includes(`: ${g7 - 1}<`), 3000, "minus key -1");
  s7 = await st7(); assert.equal(s7.game, g7 - 1); ok("remove chest key takes one chest off the game");
  while ((await st7()).game > 0) { send({ event: "keyDown", action: A_MINUS, context: "CTXR", device: "DEV1", payload: kp }); await new Promise((r) => setTimeout(r, 150)); }
  send({ event: "keyDown", action: A_MINUS, context: "CTXR", device: "DEV1", payload: kp });
  await waitFor((m) => m.event === "showAlert" && m.context === "CTXR", 3000, "minus alert on empty game");
  assert.equal((await st7()).game, 0); ok("remove chest key on an empty game -> alert");
  assert.equal((await S({ cmd: "discord", url: "https://example.com/x" })).status, 400);
  assert.equal((await S({ cmd: "discord", url: "https://discord.com/api/webhooks/123/abc_DEF" })).status, 204);
  assert.equal((await st7()).discord, true);
  assert.equal((await S({ cmd: "discord", url: "" })).status, 204); assert.equal((await st7()).discord, false); ok("Discord webhook checked, saved and removed");
  assert.equal((await S({ cmd: "sound", id: "tick", ext: "exe", data: "AAAA" })).status, 400);
  assert.equal((await S({ cmd: "sound", id: "tick", ext: "mp3", data: Buffer.from("ID3fake").toString("base64") })).status, 204);
  const snd = await req("GET", "/sounds/tick"); assert.equal(snd.status, 200); assert.equal(snd.body, "ID3fake");
  assert.ok((await req("GET", "/sound.js")).body.includes('"tick":'));
  assert.equal((await S({ cmd: "soundReset", id: "tick" })).status, 204); assert.equal((await req("GET", "/sounds/tick")).status, 404); ok("own sound: upload, served, reset");
  const BDIR = path.join(PDIR, "backups");
  assert.equal((await S({ cmd: "backupDir", dir: "relative/dir" })).status, 400);
  assert.equal((await S({ cmd: "backupDir", dir: BDIR })).status, 204);
  const bf = fs.readdirSync(BDIR); assert.equal(bf.length, 1); assert.ok(JSON.parse(fs.readFileSync(path.join(BDIR, bf[0]), "utf8")).data.total > 0);
  assert.ok((await st7()).settings.backupLast); ok("backup folder: relative path refused, backup written");
  const cfg = JSON.parse(fs.readFileSync(path.join(PDIR, "plugin.json"), "utf8")); assert.equal(cfg.accent, "blue"); assert.equal(cfg.backupDir, BDIR); ok("plugin.json keeps the settings");
  assert.equal((await req("GET", "/friends")).status, 200); assert.ok((await req("GET", "/friends")).body.includes("/api/friends/events")); ok("friends page served");

  send({ event: "sendToPlugin", action: A_COUNTER, context: "CTX1", payload: { cmd: "reset" } });
  await waitFor((m) => m.event === "setImage" && dec(m.payload.image).includes(">0</text>"), 3000, "reset image");
  m = await waitFor((m) => m.event === "setGlobalSettings" && m.payload.total === 0, 3000, "reset save");
  assert.equal(m.payload.games.length, 0); assert.equal(m.payload.treasures.length, 0); assert.deepEqual(m.payload.seen, {});
  ok("reset -> 0, games, treasures and rewards cleared");
  console.log("\nALL PASSED");
} catch (e) {
  console.error("\nFAILED:", e.message, "\n--- plugin output ---\n" + out); console.error(log.slice(-8).map((m) => m.event + " " + JSON.stringify(m.payload || {}).slice(0, 160)).join("\n"));
  process.exitCode = 1;
} finally {
  child.kill(); wss.close(); setTimeout(() => process.exit(process.exitCode || 0), 100);
}
