// Measures how loud each sound effect is at its loudest moment and writes level factors into
// src/sound-lib.txt so that every effect plays at about the same loudness.
// Needs Playwright + Chrome: PLAYWRIGHT=/path/to/playwright/index.mjs CHROME=/path/to/chrome node tools/level-sounds.mjs
import fs from "node:fs";
const { chromium } = await import(process.env.PLAYWRIGHT || "playwright");
const file = new URL("../src/sound-lib.txt", import.meta.url);
let lib = fs.readFileSync(file, "utf8");
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pg = await b.newPage();
await pg.setContent("<html></html>");
await pg.addScriptTag({ content: lib });
const loud = await pg.evaluate(async () => {
  const res = {};
  for (const id of CCSound.ids) {
    const sr = 44100, c = new OfflineAudioContext(1, sr * 12, sr);
    let s = 7;
    Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    CCSound.play(id, { ctx: c, vol: 1, raw: true });
    const d = (await c.startRendering()).getChannelData(0);
    // rough loudness weighting: a gentle high-pass (we hear deep bass as quieter), then the loudest 100 ms
    let y = 0, px = 0, best = 0;
    const a = Math.exp(-2 * Math.PI * 120 / sr), w = new Float32Array(d.length);
    for (let i = 0; i < d.length; i++) { y = a * (y + d[i] - px); px = d[i]; w[i] = y; }
    const win = 4410, step = 1100;
    for (let i = 0; i + win < w.length; i += step) { let e = 0; for (let j = i; j < i + win; j++) e += w[j] * w[j]; best = Math.max(best, Math.sqrt(e / win)); }
    res[id] = best;
  }
  return res;
});
await b.close();
const vals = Object.values(loud).sort((a, b) => a - b), target = vals[Math.floor(vals.length / 2)];
const level = {};
for (const [k, v] of Object.entries(loud)) level[k] = Math.round(Math.max(0.2, Math.min(6, target / v)) * 1000) / 1000;
lib = lib.replace(/\/\*LEVEL\*\/.*?\/\*END\*\//, "/*LEVEL*/" + JSON.stringify(level) + "/*END*/");
fs.writeFileSync(file, lib);
console.log("loudness", Object.fromEntries(Object.entries(loud).map(([k, v]) => [k, +v.toFixed(4)])));
console.log("levels", level);
