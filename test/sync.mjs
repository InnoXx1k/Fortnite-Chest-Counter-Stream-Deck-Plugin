// Plugin <-> desktop app sync: two real processes on port 28999.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { peerRole } from "../src/sync.js";

// the test needs the port to itself and runs the peers as plain node processes (Linux / macOS CI)
if (process.platform === "win32" || (await peerRole(28999)) !== null) {
  console.log("sync: skipped (Windows or port 28999 busy)");
  process.exit(0);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ccsync-"));
const bundle = path.join(dir, "peer.mjs");
await build({ entryPoints: [fileURLToPath(new URL("./fixtures/sync-peer.mjs", import.meta.url))], bundle: true, platform: "node", target: "node20", format: "esm", outfile: bundle, loader: { ".html": "text", ".txt": "text", ".mp3": "binary" }, external: ["ws", "koffi"], logLevel: "error", banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function peer(role, data, env = {}) {
  const file = path.join(dir, role + ".json");
  if (data) fs.writeFileSync(file, JSON.stringify(data));
  const p = spawn(process.execPath, [bundle, role, file], { env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "inherit"] });
  const lines = [];
  let buf = "";
  p.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { lines.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
  const next = async (key, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const j = lines.findIndex((x) => x[key]); if (j >= 0) return lines.splice(j, 1)[0]; await sleep(20); } throw new Error(role + ": no " + key); };
  return {
    p, file, next,
    send: (c) => p.stdin.write(JSON.stringify(c) + "\n"),
    state: async function () { this.send({ cmd: "state" }); return next("state"); },
    quit: async function () { this.send({ cmd: "quit" }); await new Promise((r) => p.on("exit", r)); },
    data: () => JSON.parse(fs.readFileSync(file, "utf8")),
  };
}
const base = { total: 10, game: 0, days: { "2026-12-01": 10 }, games: [{ t: 1764583200000, n: 10 }] };

// 1) plugin alone, then the app starts: the plugin hands the port over and becomes the remote
const plug = peer("plugin", base);
let r = await plug.next("ready");
assert.equal(r.port, 28999);
assert.equal(r.remote, "");
const app = peer("app", base);
r = await app.next("ready");
await sleep(800);
let a = await app.state(), b = await plug.state();
assert.equal(a.port, 28999, "app got the port");
assert.equal(await peerRole(28999), "app");
assert.equal(b.remote, "app", "plugin is remote");
assert.equal(a.linked, 1, "plugin handed its data in");
// 2) plugin presses count in the app, and the plugin shows the app's numbers
plug.send({ cmd: "add", delta: 1 });
plug.send({ cmd: "add", delta: 1 });
await sleep(400);
a = await app.state(); b = await plug.state();
assert.equal(a.game, 2);
assert.equal(a.total, 12);
assert.equal(b.game, 2, "plugin shows the app's game");
app.send({ cmd: "add", delta: 1 });
await sleep(400);
b = await plug.state();
assert.equal(b.total, 13, "app changes reach the plugin");
plug.send({ cmd: "end" });
await sleep(400);
a = await app.state();
assert.equal(a.games, 2, "saving the game from the plugin saves it in the app");
// 2b) the Game Tag key switches the app's tag (after the last one, the first again)
plug.send({ cmd: "nextTag" });
r = await plug.next("nextTag");
assert.equal(r.ok, true, "the app took the tag");
assert.equal(r.tags.active, "duo");
assert.deepEqual(r.tags.list.map((t) => t.name), ["Solo", "Duo", "Squad"]);
plug.send({ cmd: "nextTag" }); await plug.next("nextTag");
plug.send({ cmd: "nextTag" });
r = await plug.next("nextTag");
assert.equal(r.tags.active, "solo", "wraps around");
const before = JSON.stringify(JSON.parse(fs.readFileSync(plug.file, "utf8")).games);
// 3) the app quits: the plugin takes the port back, with the app's data as its own
await app.quit();
await sleep(6500);
b = await plug.state();
assert.equal(b.remote, "");
assert.equal(b.port, 28999);
assert.equal(b.total, 13);
assert.equal(b.games, 2);
plug.send({ cmd: "flush" });
await sleep(200);
const pd = plug.data();
assert.notEqual(JSON.stringify(pd.games), before);
assert.equal(pd.total, 13);
assert.equal(pd.syncBase, pd.rev, "plugin's copy comes from the app's data");
// 4) the plugin counts alone, then the app comes back: the plugin's newer data reaches the app
plug.send({ cmd: "add", delta: 1 });
plug.send({ cmd: "flush" });
await sleep(400);
const app2 = peer("app", null, { LINK_TAKE: "1", NO_TAG_API: "1" });
await app2.next("ready");
await sleep(800);
a = await app2.state(); b = await plug.state();
assert.equal(b.remote, "app");
assert.equal(a.linked, 1);
assert.equal(a.total, 14, "app took the plugin's newer data");
// 5) a plugin that starts while the app runs goes remote right away
await plug.quit();
const plug2 = peer("plugin", null);
r = await plug2.next("ready");
assert.equal(r.remote, "app");
assert.equal(r.port, 28999);
plug2.send({ cmd: "add", delta: 1 });
await sleep(400);
a = await app2.state();
assert.equal(a.total, 15);
// 6) an app before 1.6.4 has no tag API: the key only alerts, nothing breaks
plug2.send({ cmd: "nextTag" });
r = await plug2.next("nextTag");
assert.equal(r.ok, false, "an old app refuses, so the key alerts");
assert.equal(r.tags.active, "solo", "its tag is still shown");
await plug2.quit();
await app2.quit();
fs.rmSync(dir, { recursive: true, force: true });
console.log("sync: ALL PASSED");
