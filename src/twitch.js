/**
 * Optional Twitch chat integration. Off until the streamer connects their own Twitch account.
 *
 * Sign-in uses Twitch's Device Code flow for public apps: no secret and no redirect URL in the plugin.
 * The streamer opens twitch.tv/activate, types the short code, and the plugin gets a token with
 * chat:read + chat:edit only. The token stays in the plugin's local settings, never in backups.
 *
 * Chat goes through Twitch IRC over a secure WebSocket (wss). The bot is the streamer's own account
 * in their own channel. Features (each can be switched off):
 *   - !chests: today / this game / total / last treasure / level
 *   - drop announcements (and records / milestones)
 *   - !tip N: viewers guess in how many chests the next gizmo drops; the closest one wins
 */

// Built-in Twitch app Client ID (Public client). Left empty on purpose: every streamer creates their
// own Twitch app and pastes its Client ID on the stats page (the guide there walks through it).
export const TWITCH_CLIENT_ID = "";

const SCOPES = "chat:read chat:edit";
const IRC = "wss://irc-ws.chat.twitch.tv:443";
const TIP_WINDOW = 3; // tips are taken until this many chests are opened in the round
const COOLDOWN = 10000;

/** Chat text for a record or milestone event. */
export function eventText(e, cs) {
  if (e.kind !== "record") return cs ? `🎉 Milník: ${fmtN(e.n, cs)}. otevřená chestka!` : `🎉 Milestone: chest #${fmtN(e.n, cs)}!`;
  const n = e.rec === "pace" ? String(e.n).replace(".", cs ? "," : ".") : fmtN(e.n, cs);
  const p = e.rec === "pace" ? String(e.prev).replace(".", cs ? "," : ".") : fmtN(e.prev, cs);
  const T = cs
    ? { game: `🏆 Nový rekord hry: ${n} chestek v jedné hře (předtím ${p})!`, day: `🔥 Denní rekord: dnes už ${n} chestek (předtím ${p})!`, week: `📈 Týdenní rekord: ${n} chestek za tento týden (předtím ${p})!`, loot: `💰 Rekord v pokladech: ${n} pokladů v jedné hře (předtím ${p})!`, pace: `⚡ Nejrychlejší hra: ${n} chestek za minutu (předtím ${p})!` }
    : { game: `🏆 New game record: ${n} chests in one game (was ${p})!`, day: `🔥 Daily record: ${n} chests today (was ${p})!`, week: `📈 Weekly record: ${n} chests this week (was ${p})!`, loot: `💰 Treasure record: ${n} treasures in one game (was ${p})!`, pace: `⚡ Fastest game: ${n} chests per minute (was ${p})!` };
  return T[e.rec || "game"] || T.game;
}

export const DEFAULT_FEATURES = { command: true, drops: true, records: true, bets: false };

/** Parses one IRC line: tags, prefix, command, params, trailing text. */
export function parseIrc(line) {
  const m = { tags: {}, prefix: "", command: "", params: [], text: "" };
  let rest = line;
  if (rest.startsWith("@")) {
    const i = rest.indexOf(" ");
    for (const kv of rest.slice(1, i).split(";")) {
      const j = kv.indexOf("=");
      m.tags[j < 0 ? kv : kv.slice(0, j)] = j < 0 ? "" : kv.slice(j + 1).replace(/\\s/g, " ").replace(/\\:/g, ";").replace(/\\\\/g, "\\");
    }
    rest = rest.slice(i + 1);
  }
  if (rest.startsWith(":")) {
    const i = rest.indexOf(" ");
    m.prefix = rest.slice(1, i);
    rest = rest.slice(i + 1);
  }
  const t = rest.indexOf(" :");
  if (t >= 0) { m.text = rest.slice(t + 2); rest = rest.slice(0, t); }
  const parts = rest.split(" ").filter(Boolean);
  m.command = parts.shift() || "";
  m.params = parts;
  return m;
}

const fmtN = (n, cs) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, cs ? " " : ",");

export class Twitch {
  /**
   * store: the Store. opts: { clientId, fetch, WebSocket, lang: () => "cs" | "en", log, treasures, level: () => n }
   */
  constructor(store, opts = {}) {
    this.store = store;
    this.fetch = opts.fetch || globalThis.fetch;
    this.WS = opts.WebSocket || globalThis.WebSocket;
    this.lang = opts.lang || (() => "en");
    this.log = opts.log || (() => {});
    this.treasures = opts.treasures || [];
    this.level = opts.level || (() => 1);
    this.defaultClientId = opts.clientId ?? TWITCH_CLIENT_ID;
    this.state = "off"; // off | login | connecting | connected | error
    this.error = "";
    this.device = null; // { code, url, until }
    this.ws = null;
    this.retry = 0;
    this.last = {}; // command -> time (cooldowns)
    this.round = null; // { start, tips: Map(user -> { n, name }) }
    this.listeners = new Set();
  }

  get cfg() {
    return this.store.twitch;
  }
  get clientId() {
    return this.cfg.clientId || this.defaultClientId || "";
  }
  get cs() {
    // chat language: chosen on the page (cs/en), otherwise the Stream Deck language
    const l = this.cfg.lang;
    return l === "cs" || l === "en" ? l === "cs" : this.lang() === "cs";
  }

  onStatus(fn) {
    this.listeners.add(fn);
  }
  _status() {
    for (const fn of this.listeners) try { fn(); } catch {}
  }

  /** What the dashboard may see (never the token). */
  view() {
    const c = this.cfg;
    const wins = Object.entries(c.wins || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n }));
    return {
      state: this.state,
      error: this.error,
      login: c.login || "",
      lang: c.lang || "",
      hasClientId: !!this.clientId,
      ownClientId: !!c.clientId,
      device: this.device,
      features: { ...DEFAULT_FEATURES, ...(c.features || {}) },
      round: this.round ? { open: this._tipsOpen(), tips: this.round.tips.size, left: Math.max(0, TIP_WINDOW - (this.store.total - this.round.start)) } : null,
      wins,
    };
  }

  start() {
    if (this.cfg.token) this.connect();
  }

  // ---------- sign-in (Device Code flow) ----------
  async login() {
    if (!this.clientId) { this.error = "no-client-id"; this.state = "error"; this._status(); return false; }
    this.stopLogin();
    try {
      const r = await this.fetch("https://id.twitch.tv/oauth2/device", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: this.clientId, scopes: SCOPES }).toString(),
      });
      const d = await r.json();
      if (!r.ok || !d.device_code) throw new Error(d.message || "device code failed");
      this.device = { code: d.user_code, url: d.verification_uri, until: Date.now() + d.expires_in * 1000 };
      this.state = "login";
      this.error = "";
      this._status();
      this._poll(d.device_code, Math.max(2, d.interval || 5));
      return true;
    } catch (e) {
      this.state = "error";
      this.error = String(e.message || e);
      this._status();
      return false;
    }
  }

  stopLogin() {
    clearTimeout(this._pollT);
    this._pollT = null;
    this.device = null;
    if (this.state === "login") this.state = "off";
  }

  _poll(deviceCode, every) {
    this._pollT = setTimeout(async () => {
      if (!this.device || Date.now() > this.device.until) { this.stopLogin(); this.error = "expired"; this._status(); return; }
      try {
        const r = await this.fetch("https://id.twitch.tv/oauth2/token", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ client_id: this.clientId, scopes: SCOPES, device_code: deviceCode, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }).toString(),
        });
        const d = await r.json();
        if (r.ok && d.access_token) {
          this.device = null;
          await this._gotToken(d);
          return;
        }
        if (d.message && !/pending/i.test(d.message)) { this.stopLogin(); this.state = "error"; this.error = d.message; this._status(); return; }
      } catch (e) {
        this.log("twitch poll", e);
      }
      this._poll(deviceCode, every);
    }, every * 1000);
  }

  async _gotToken(d) {
    const v = await this._validate(d.access_token);
    if (!v) { this.state = "error"; this.error = "token"; this._status(); return; }
    this.store.setTwitch({ token: d.access_token, refresh: d.refresh_token || "", login: v.login });
    this.connect();
  }

  async _validate(token) {
    try {
      const r = await this.fetch("https://id.twitch.tv/oauth2/validate", { headers: { Authorization: "OAuth " + token } });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  async _refresh() {
    const c = this.cfg;
    if (!c.refresh || !this.clientId) return false;
    try {
      const r = await this.fetch("https://id.twitch.tv/oauth2/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: this.clientId, grant_type: "refresh_token", refresh_token: c.refresh }).toString(),
      });
      const d = await r.json();
      if (!r.ok || !d.access_token) return false;
      this.store.setTwitch({ token: d.access_token, refresh: d.refresh_token || c.refresh });
      return true;
    } catch {
      return false;
    }
  }

  logout() {
    this.stopLogin();
    this._close();
    this.store.setTwitch({ token: "", refresh: "", login: "" });
    this.state = "off";
    this.error = "";
    this.round = null;
    this._status();
  }

  /** Chat language: "cs", "en", or "" to follow the plugin language. */
  setLang(l) {
    if (l !== "cs" && l !== "en" && l !== "") return false;
    this.store.setTwitch({ lang: l });
    this._status();
    return true;
  }

  setFeatures(f) {
    const cur = { ...DEFAULT_FEATURES, ...(this.cfg.features || {}) };
    for (const k of Object.keys(DEFAULT_FEATURES)) if (typeof f?.[k] === "boolean") cur[k] = f[k];
    this.store.setTwitch({ features: cur });
    if (cur.bets && !this.round && this.state === "connected") this._newRound();
    if (!cur.bets) this.round = null;
    this._status();
  }

  setClientId(id) {
    const v = String(id || "").trim();
    if (v && !/^[a-z0-9]{20,40}$/i.test(v)) return false;
    this.store.setTwitch({ clientId: v });
    this.error = "";
    if (this.state === "error") this.state = "off";
    this._status();
    return true;
  }

  // ---------- chat ----------
  async connect() {
    this._close();
    const c = this.cfg;
    if (!c.token || !this.WS) return;
    this.state = "connecting";
    this._status();
    let v = await this._validate(c.token);
    if (!v && (await this._refresh())) v = await this._validate(this.cfg.token);
    if (!v) { this.state = "error"; this.error = "token"; this._status(); return; }
    if (v.login && v.login !== c.login) this.store.setTwitch({ login: v.login });
    const ws = new this.WS(IRC);
    this.ws = ws;
    ws.onopen = () => {
      ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      ws.send("PASS oauth:" + this.cfg.token);
      ws.send("NICK " + this.cfg.login);
      ws.send("JOIN #" + this.cfg.login);
    };
    ws.onmessage = (ev) => {
      for (const line of String(ev.data).split("\r\n")) if (line) this._line(line);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.cfg.token) return;
      this.state = "connecting";
      this._status();
      const wait = Math.min(60000, 2000 * 2 ** this.retry++);
      this._reT = setTimeout(() => this.connect(), wait);
    };
    ws.onerror = () => {};
  }

  _close() {
    clearTimeout(this._reT);
    const ws = this.ws;
    this.ws = null;
    if (ws) try { ws.close(); } catch {}
  }

  stop() {
    this.stopLogin();
    this._close();
  }

  _send(text) {
    if (this.ws && this.state === "connected") this.ws.send(`PRIVMSG #${this.cfg.login} :${text.replace(/[\r\n]+/g, " ").slice(0, 480)}`);
  }

  _line(line) {
    const m = parseIrc(line);
    if (m.command === "PING") { this.ws?.send("PONG :" + m.text); return; }
    if (m.command === "JOIN" && m.prefix.startsWith(this.cfg.login + "!")) {
      if (this.state !== "connected") {
        this.state = "connected";
        this.error = "";
        this.retry = 0;
        if (this._f().bets && !this.round) this._newRound(true);
        this._status();
      }
      return;
    }
    if (m.command === "NOTICE" && /authentication failed|improperly formatted auth/i.test(m.text)) {
      this.state = "error";
      this.error = "token";
      this._close();
      this._status();
      return;
    }
    if (m.command === "RECONNECT") { this.connect(); return; }
    if (m.command === "PRIVMSG") this._chat(m);
  }

  _f() {
    return { ...DEFAULT_FEATURES, ...(this.cfg.features || {}) };
  }

  _cool(k) {
    const now = Date.now();
    if (now - (this.last[k] || 0) < COOLDOWN) return false;
    this.last[k] = now;
    return true;
  }

  _chat(m) {
    const text = m.text.trim();
    const name = m.tags["display-name"] || m.prefix.split("!")[0];
    const user = (m.prefix.split("!")[0] || name).toLowerCase();
    const f = this._f(), cs = this.cs;
    if (f.command && /^!(chests|chestky|truhly)\b/i.test(text) && this._cool("chests")) {
      const s = this.store;
      const lastT = s.treasures.length ? s.treasures[s.treasures.length - 1] : null;
      const cat = lastT && this.treasures.find((c) => c.id === lastT.id);
      const lt = cat ? ` · ${cs ? "poslední poklad" : "last treasure"}: ${cs ? cat.scs || cat.cs : cat.sen || cat.en}` : "";
      this._send(cs
        ? `🧰 Dnes ${fmtN(s.today, cs)} chestek · tato hra ${fmtN(s.game, cs)} · celkem ${fmtN(s.total, cs)} · level ${this.level()}${lt}`
        : `🧰 Today ${fmtN(s.today, cs)} chests · this game ${fmtN(s.game, cs)} · total ${fmtN(s.total, cs)} · level ${this.level()}${lt}`);
      return;
    }
    if (!f.bets) return;
    const tip = text.match(/^!tip\s+(\d{1,4})\b/i);
    if (tip) {
      if (!this.round || !this._tipsOpen() || this.round.tips.has(user)) return;
      this.round.tips.set(user, { n: Number(tip[1]), name });
      this._status();
      return;
    }
    if (/^!(tipy|tips)\b/i.test(text) && this._cool("tips")) {
      const top = Object.entries(this.cfg.wins || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, w]) => `${n} ${w}×`).join(", ");
      const open = this.round && this._tipsOpen();
      this._send(cs
        ? `🎯 Tipovačka na gizmo: ${open ? `tipy jsou otevřené (${this.round.tips.size}), napiš !tip číslo` : "tipy jsou zavřené, čeká se na gizmo"}${top ? ` · nejlepší: ${top}` : ""}`
        : `🎯 Gizmo guessing: ${open ? `open (${this.round.tips.size} tips), type !tip number` : "closed, waiting for the gizmo"}${top ? ` · top: ${top}` : ""}`);
    }
  }

  _tipsOpen() {
    return !!this.round && this.store.total - this.round.start < TIP_WINDOW;
  }

  _newRound(quiet) {
    this.round = { start: this.store.total, tips: new Map() };
    if (!quiet)
      this._send(this.cs
        ? `🎯 Tipovačka: za kolik chestek padne další gizmo? Napiš !tip číslo (tipy beru do ${TIP_WINDOW}. chestky).`
        : `🎯 Guess: in how many chests will the next gizmo drop? Type !tip number (open until chest ${TIP_WINDOW}).`);
  }

  /** Called on every store change. */
  onChange(info) {
    if (this.state !== "connected") return;
    const f = this._f(), cs = this.cs;
    if (info.treasure) {
      const cat = this.treasures.find((c) => c.id === info.treasure);
      const lastT = this.store.treasures.filter((x) => x.id === info.treasure).at(-1);
      if (f.drops && cat) {
        const nm = cs ? cat.cs : cat.en;
        const odds = this.store.odds[cat.id] || cat.odds;
        this._send(cat.token
          ? (cs ? `🏴‍☠️🪙 JACKPOT! Padl ${nm}! 14 dní free item shopu! Šance 1:${fmtN(odds, cs)}` : `🏴‍☠️🪙 JACKPOT! ${nm} dropped! 14 days of free item shop! Odds 1 in ${fmtN(odds, cs)}`)
          : cat.rare
            ? (cs ? `${cat.icon}🔥 VZÁCNÝ DROP: ${nm}! Šance 1:${fmtN(odds, cs)}` : `${cat.icon}🔥 RARE DROP: ${nm}! Odds 1 in ${fmtN(odds, cs)}`)
            : (cs ? `${cat.icon} Padlo: ${nm} (chestka č. ${fmtN(lastT?.chest || this.store.total, cs)}, šance 1:${fmtN(odds, cs)})` : `${cat.icon} Dropped: ${nm} (chest #${fmtN(lastT?.chest || this.store.total, cs)}, odds 1 in ${fmtN(odds, cs)})`));
      }
      if (info.treasure === "gizmo" && f.bets && this.round) this._settle(lastT ? lastT.chest : this.store.total);
    }
    if (f.records) for (const e of info.events || (info.event ? [info.event] : [])) this._send(eventText(e, cs));
    if (f.bets && this.round && this.store.total - this.round.start === TIP_WINDOW && !this.round.closedSaid) {
      this.round.closedSaid = true;
      if (this.round.tips.size) this._send(cs ? `🔒 Tipy zavřené (${this.round.tips.size}). Uvidíme, kdo trefí gizmo!` : `🔒 Tips closed (${this.round.tips.size}). Let's see who calls the gizmo!`);
    }
    if (f.bets && this.round && this.store.total < this.round.start) this.round.start = this.store.total; // -1 / reset
  }

  _settle(chest) {
    const r = this.round;
    const actual = Math.max(1, chest - r.start);
    const cs = this.cs;
    if (r.tips.size) {
      let best = Infinity;
      for (const t of r.tips.values()) best = Math.min(best, Math.abs(t.n - actual));
      const win = [...r.tips.values()].filter((t) => Math.abs(t.n - actual) === best);
      const wins = { ...(this.cfg.wins || {}) };
      for (const w of win) wins[w.name] = (wins[w.name] || 0) + 1;
      this.store.setTwitch({ wins });
      const names = win.map((w) => "@" + w.name).join(", ");
      this._send(cs
        ? `🎯 Gizmo padlo po ${actual} chestkách! ${best === 0 ? "Přesně trefil(a)" : `Nejblíž (o ${best})`}: ${names} 🎉`
        : `🎯 The gizmo dropped after ${actual} chests! ${best === 0 ? "Spot on" : `Closest (off by ${best})`}: ${names} 🎉`);
    }
    this._newRound();
  }
}
