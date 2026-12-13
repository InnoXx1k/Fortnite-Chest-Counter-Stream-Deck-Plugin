// Plugin <-> desktop app sync. When both run, the desktop app keeps the data and the Stream Deck
// plugin becomes its remote: key presses go to the app, and the app's data shows on the keys.
// When the app closes, the plugin goes back to its own data. Only 127.0.0.1 is ever used.
import http from "node:http";

export const SYNC_PORT = 28999;

function request(port, method, path, body, timeout = 1500) {
  return new Promise((resolve) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({ host: "127.0.0.1", port, method, path, timeout, headers: data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {} }, (res) => {
      let out = "";
      res.setEncoding("utf8");
      res.on("data", (d) => { out += d; if (out.length > 20000000) req.destroy(); });
      res.on("end", () => resolve({ status: res.statusCode, body: out }));
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(null));
    if (data) req.write(data);
    req.end();
  });
}

/** Who runs the stats server on the port: "app", "plugin" or null (nobody / something else). */
export async function peerRole(port = SYNC_PORT) {
  const r = await request(port, "GET", "/api/hello");
  if (!r || r.status !== 200) return null;
  try {
    const j = JSON.parse(r.body);
    return j && j.app === "chestcounter" && (j.role === "app" || j.role === "plugin") ? j.role : null;
  } catch {
    return null;
  }
}

/** Asks a running plugin to hand the port (and the data) over to the desktop app. */
export async function askHandover(port = SYNC_PORT) {
  const r = await request(port, "POST", "/api/handover", {});
  return !!r && r.status === 204;
}

export class SyncClient {
  /** onData(data) gets the app's full data; onLost() runs when the app is gone. */
  constructor({ port = SYNC_PORT, onData, onLost, log }) {
    this.port = port;
    this.onData = onData;
    this.onLost = onLost;
    this.log = log || (() => {});
    this.req = null;
    this.stopped = false;
    this.pending = null;
  }

  start() {
    this.stopped = false;
    const req = http.get({ host: "127.0.0.1", port: this.port, path: "/api/events" }, (res) => {
      if (res.statusCode !== 200) { res.resume(); this._lost(); return; }
      res.setEncoding("utf8");
      res.on("data", (d) => { if (String(d).includes("data:")) this._pull(); });
      res.on("end", () => this._lost());
      res.on("error", () => this._lost());
    });
    req.on("error", () => this._lost());
    this.req = req;
  }

  stop() {
    this.stopped = true;
    try { this.req?.destroy(); } catch {}
    this.req = null;
  }

  _lost() {
    if (this.stopped) return;
    this.stop();
    this.onLost();
  }

  // many quick changes come as many events: fetch the data once they settle
  _pull() {
    if (this.pending) return;
    this.pending = setTimeout(async () => {
      this.pending = null;
      const r = await request(this.port, "GET", "/api/export?format=json", null, 5000);
      if (this.stopped || !r || r.status !== 200) return;
      try {
        const j = JSON.parse(r.body);
        if (j && j.data) this.onData(j.data);
      } catch (e) {
        this.log("sync data", e);
      }
    }, 60);
  }

  /** GET from the app, parsed JSON (null when it fails). */
  async get(path) {
    const r = await request(this.port, "GET", path);
    if (!r || r.status !== 200) return null;
    try { return JSON.parse(r.body); } catch { return null; }
  }

  /** The app's tags: { active, list: [{ id, name }] } (null when it has none or is gone). */
  async tags() {
    const s = await this.get("/api/state");
    const p = s && s.profiles;
    return p && Array.isArray(p.list) ? { active: String(p.active || ""), list: p.list } : null;
  }

  /** Game Tag key while the app keeps the data: the app picks its next tag. False on an app before 1.6.4. */
  nextTag() {
    return this.post("/api/tag", { cmd: "next" });
  }

  // ---- what the store forwards to the app ----
  post(path, body) {
    return request(this.port, "POST", path, body).then((r) => !!r && r.status >= 200 && r.status < 300);
  }
}
