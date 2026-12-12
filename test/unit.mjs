import assert from "node:assert/strict";
import { PressTracker } from "../src/press.js";
import { KeyPoller, HotkeyListener } from "../src/hotkeys.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tap = 0, hold = 0;
const p = new PressTracker(100);
p.down("a", () => tap++, () => hold++); await wait(30); p.up("a");
assert.deepEqual([tap, hold], [1, 0]);
p.down("a", () => tap++, () => hold++); await wait(180); assert.equal(hold, 1); p.up("a");
assert.deepEqual([tap, hold], [1, 1]);
p.down("a", () => tap++, () => hold++); p.down("a", () => tap++, () => hold++); p.up("a"); assert.equal(tap, 2);
p.up("a"); assert.equal(tap, 2);
console.log("ok PressTracker tap / hold / double-down / stray up");
{
  // global hotkeys: key states -> press / release edges, exact modifiers
  const held = new Set(), ev = [];
  const kp = new KeyPoller([{ tag: "PLUS", vk: 119 }, { tag: "MINUS", vk: 120, ctrl: true, shift: true }], (vk) => held.has(vk), (m) => ev.push(m));
  kp.tick(); held.add(119); kp.tick(); kp.tick(); held.delete(119); kp.tick();
  assert.deepEqual(ev, ["PLUS D", "PLUS U"]);
  held.add(0x11); held.add(119); kp.tick(); assert.deepEqual(ev, ["PLUS D", "PLUS U"], "F8 with Ctrl is not the plain F8 hotkey");
  held.clear(); kp.tick(); held.add(0x11); held.add(0x10); held.add(120); kp.tick(); held.delete(120); kp.tick();
  assert.deepEqual(ev.slice(2), ["MINUS D", "MINUS U"]);
  console.log("ok hotkey poller: press / release edges, exact modifiers");
  // the listener polls the loaded Windows function and reports a load failure as an error
  const keys = new Set(), got = [];
  const hl = new HotkeyListener((m) => got.push(m), () => (vk) => (keys.has(vk) ? 0x8000 : 0));
  hl.supported = true;
  hl.update({ plus: { vk: 119 }, minus: null }); assert.equal(hl.status, "active");
  keys.add(119); await wait(60); keys.delete(119); await wait(60);
  assert.deepEqual(got, ["PLUS D", "PLUS U"]);
  hl.update({ plus: null, minus: null }); assert.equal(hl.status, "off"); hl.stop();
  const bad = new HotkeyListener(() => {}, () => { throw new Error("no koffi"); }); bad.supported = true;
  bad.update({ plus: { vk: 119 } }); assert.equal(bad.status, "error");
  console.log("ok hotkey listener: polls, stops, reports a missing native module");
}
