import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { streamDeck } from "@elgato/streamdeck";

/**
 * Global hotkeys (Windows). Stream Deck has no API for them, so the plugin asks Windows
 * directly (user32.dll GetAsyncKeyState) whether the chosen keys are held, about 60 times
 * a second. It only ever checks the one or two keys the user picked, plus Ctrl / Alt / Shift.
 *
 * The call goes through Koffi (MIT, https://koffi.dev), a well-known Node.js FFI library;
 * its prebuilt Windows module ships in bin/koffi. No extra process, no script, nothing hidden.
 */
const VK_SHIFT = 0x10, VK_CONTROL = 0x11, VK_MENU = 0x12;
export const POLL_MS = 16;

/** Loads GetAsyncKeyState from user32.dll. Throws if it isn't available. */
export function loadGetAsyncKeyState(binDir = path.dirname(fileURLToPath(import.meta.url))) {
  const file = path.join(binDir, "koffi", `win32_${process.arch}`, "koffi.node");
  const koffi = createRequire(import.meta.url)(file);
  const user32 = koffi.load("user32.dll");
  return user32.func("__stdcall", "GetAsyncKeyState", "short", ["int"]);
}

/**
 * Turns key states into press / release edges ("PLUS D", "PLUS U", ...).
 * isDown(vk) -> boolean. A binding counts as held only with exactly its modifiers.
 */
export class KeyPoller {
  constructor(binds, isDown, onKey) {
    this.binds = binds;
    this.isDown = isDown;
    this.onKey = onKey;
    this.was = {};
  }

  tick() {
    const c = this.isDown(VK_CONTROL), a = this.isDown(VK_MENU), s = this.isDown(VK_SHIFT);
    for (const b of this.binds) {
      const down = this.isDown(b.vk) && c === !!b.ctrl && a === !!b.alt && s === !!b.shift;
      if (down && !this.was[b.tag]) this.onKey(b.tag + " D");
      if (!down && this.was[b.tag]) this.onKey(b.tag + " U");
      this.was[b.tag] = down;
    }
  }
}

export class HotkeyListener {
  constructor(onKey, load = loadGetAsyncKeyState) {
    this.onKey = onKey;
    this._load = load;
    this.supported = process.platform === "win32";
    this.status = this.supported ? "off" : "unsupported";
    this._fn = null;
    this._timer = null;
    this._sig = "";
  }

  update(hotkeys) {
    if (!this.supported) return;
    const binds = [];
    if (hotkeys.plus) binds.push({ tag: "PLUS", ...hotkeys.plus });
    if (hotkeys.minus) binds.push({ tag: "MINUS", ...hotkeys.minus });
    const sig = JSON.stringify(binds);
    if (sig === this._sig && (this._timer || binds.length === 0)) return;
    this._sig = sig;
    this.stop();
    if (binds.length === 0) {
      this.status = "off";
      return;
    }
    try {
      this._fn ||= this._load();
    } catch (e) {
      this.status = "error";
      streamDeck.logger.error("global hotkeys unavailable", e);
      return;
    }
    const fn = this._fn;
    const poller = new KeyPoller(binds, (vk) => (fn(vk | 0) & 0x8000) !== 0, this.onKey);
    this._timer = setInterval(() => {
      try {
        poller.tick();
      } catch (e) {
        this.stop();
        this.status = "error";
        streamDeck.logger.error("global hotkeys stopped", e);
      }
    }, POLL_MS);
    this.status = "active";
  }

  stop() {
    clearInterval(this._timer);
    this._timer = null;
  }
}
