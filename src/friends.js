// Friends' leaderboards (1.6). Strictly opt-in: nothing leaves the computer until the player creates or joins
// a group. Uses Firebase (free plan) through its plain REST API, so no Firebase SDK is bundled:
//   - Anonymous sign-in: no e-mail, no password. The account is just a random id kept in app.json.
//   - Firestore: groups/{code} and groups/{code}/members/{uid}. Access is checked by firebase/firestore.rules.
// What is sent: the nickname the player types and the numbers from friendStats() below. Nothing else.
import { dayKey, weekStart, weekDays } from "./time.js";
import { records } from "./records.js";
import { levelFor } from "./rewards.js";

export const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1: easy to read out loud
export const MAX_GROUPS = 5;
export const PROTOCOL = 1;
/** The same limits as firestore.rules: the numbers are clamped to them, so a write is never refused for them. */
export const LIMITS = { total: 999999, today: 2000, week: 10000, games: 100000, best: 300, bestDay: 2000, tokens: 100, treasures: 1000, level: 1000 };
const STAT_KEYS = ["total", "today", "week", "games", "best", "bestDay", "tokens", "treasures", "level"];

export function cleanName(s, max = 20) {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().slice(0, max).trim();
}

/** "abcd-2345", " ABCD 2345 " -> "ABCD2345"; anything that can't be a code -> "". */
export function cleanCode(s) {
  const c = String(s ?? "").toUpperCase().replace(/[\s-]/g, "");
  return c.length === 8 && [...c].every((ch) => CODE_ABC.includes(ch)) ? c : "";
}
export const showCode = (c) => (c ? c.slice(0, 4) + "-" + c.slice(4) : "");

export function newCode(rand = (n) => crypto.getRandomValues(new Uint32Array(n))) {
  return [...rand(8)].map((x) => CODE_ABC[x % CODE_ABC.length]).join("");
}

const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

/** The numbers shared with the group: totals only, never single games, notes or times. */
export function friendStats(store, name, now = new Date()) {
  const r = records(store);
  const days = store.days || {};
  const week = weekDays(now).reduce((s, k) => s + (Number(days[k]) || 0), 0);
  const s = {
    v: PROTOCOL,
    name: cleanName(name) || "?",
    total: int(store.total, LIMITS.total),
    day: dayKey(now),
    today: int(days[dayKey(now)], LIMITS.today),
    wk: dayKey(weekStart(now)),
    week: int(week, LIMITS.week),
    games: int(store.games?.length, LIMITS.games),
    best: int(r.game?.n, LIMITS.best),
    bestDay: int(r.day?.n, LIMITS.bestDay),
    tokens: int(store.tokens, LIMITS.tokens),
    treasures: int(store.treasures?.length, LIMITS.treasures),
    level: int(levelFor(Number(store.xp) || 0).level, LIMITS.level),
  };
  // the rules want these to agree (hand-edited data may not)
  s.week = Math.min(s.week, s.total);
  s.today = Math.min(s.today, s.week);
  s.best = Math.min(s.best, s.total);
  s.bestDay = Math.min(s.bestDay, s.total);
  return s;
}

/** A member as the leaderboard shows it: today / this week only count when they are from today / this week. */
export function boardRow(m, now = new Date()) {
  const fresh = m.day === dayKey(now);
  const freshWk = m.wk === dayKey(weekStart(now));
  const row = { uid: m.uid, name: m.name, updated: m.updated || 0 };
  for (const k of STAT_KEYS) row[k] = Number(m[k]) || 0;
  if (!fresh) row.today = 0;
  if (!freshWk) row.week = 0;
  return row;
}

/** Sorted by one number (ties: whoever got there first, then by name). */
export function rank(rows, by) {
  return [...rows].sort((a, b) => b[by] - a[by] || b.total - a.total || String(a.name).localeCompare(String(b.name)));
}

// ---------- Firestore REST values ----------

export function toFields(obj) {
  const f = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "number") f[k] = { integerValue: String(Math.trunc(v)) };
    else if (typeof v === "boolean") f[k] = { booleanValue: v };
    else f[k] = { stringValue: String(v) };
  }
  return f;
}
export function fromFields(fields = {}) {
  const o = {};
  for (const [k, v] of Object.entries(fields)) {
    if ("integerValue" in v) o[k] = Number(v.integerValue);
    else if ("doubleValue" in v) o[k] = Number(v.doubleValue);
    else if ("stringValue" in v) o[k] = v.stringValue;
    else if ("booleanValue" in v) o[k] = v.booleanValue;
    else if ("timestampValue" in v) o[k] = Date.parse(v.timestampValue) || 0;
  }
  return o;
}

export class FriendsError extends Error {
  constructor(kind, message) {
    super(message || kind);
    this.kind = kind; // "offline", "notFound", "denied", "exists", "config", "auth", "other"
  }
}

/**
 * Talks to Firebase. `session` holds the anonymous account ({ uid, refresh }); onSession is called whenever
 * it changes, so the caller can save it. fetch can be swapped for tests (or the local emulator: cfg.emulator).
 */
export class FriendsApi {
  constructor({ cfg, session, onSession, fetch: f = globalThis.fetch }) {
    this.cfg = cfg || {};
    this.session = session?.uid && session?.refresh ? { uid: session.uid, refresh: session.refresh } : null;
    this.onSession = onSession || (() => {});
    this.fetch = f;
    this.token = null;
    this.tokenUntil = 0;
  }

  get ready() {
    return !!(this.cfg.apiKey && this.cfg.projectId);
  }
  get uid() {
    return this.session?.uid || "";
  }

  _authUrl(p) {
    return this.cfg.emulator ? `http://${this.cfg.authEmulator}/${p.replace(/^https:\/\//, "")}` : p;
  }
  get _db() {
    const base = this.cfg.emulator ? `http://${this.cfg.emulator}` : "https://firestore.googleapis.com";
    return `${base}/v1/projects/${this.cfg.projectId}/databases/(default)/documents`;
  }
  _name(path) {
    return `projects/${this.cfg.projectId}/databases/(default)/documents/${path}`;
  }

  async _json(url, opts) {
    let res;
    try {
      res = await this.fetch(url, { ...opts, signal: AbortSignal.timeout(15000) });
    } catch (e) {
      throw new FriendsError("offline", String(e?.message || e));
    }
    const text = await res.text();
    let j = null;
    try { j = text ? JSON.parse(text) : {}; } catch {}
    if (!res.ok) {
      const st = j?.error?.status || "";
      const msg = j?.error?.message || `HTTP ${res.status}`;
      if (res.status === 404 || st === "NOT_FOUND") throw new FriendsError("notFound", msg);
      if (res.status === 409 || st === "ALREADY_EXISTS" || st === "FAILED_PRECONDITION") throw new FriendsError("exists", msg);
      if (res.status === 403 || st === "PERMISSION_DENIED") throw new FriendsError("denied", msg);
      if (res.status === 400 && /TOKEN|API_KEY|USER_NOT_FOUND|USER_DISABLED|OPERATION_NOT_ALLOWED|ADMIN_ONLY/i.test(msg)) throw new FriendsError("auth", msg);
      if (res.status >= 500 || res.status === 429) throw new FriendsError("offline", msg);
      throw new FriendsError("other", msg);
    }
    return j || {};
  }

  /** A valid ID token; signs in anonymously the first time. */
  async _auth() {
    if (!this.ready) throw new FriendsError("config");
    if (this.token && Date.now() < this.tokenUntil) return this.token;
    const key = encodeURIComponent(this.cfg.apiKey);
    if (this.session) {
      try {
        const j = await this._json(this._authUrl(`https://securetoken.googleapis.com/v1/token?key=${key}`), {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(this.session.refresh),
        });
        this._took(j.id_token, j.refresh_token, j.user_id, j.expires_in);
        return this.token;
      } catch (e) {
        // the account is gone (deleted in the console, cleaned up): start with a new one
        if (e.kind !== "auth" && e.kind !== "other") throw e;
        this.session = null;
      }
    }
    const j = await this._json(this._authUrl(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${key}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true }),
    });
    this._took(j.idToken, j.refreshToken, j.localId, j.expiresIn);
    return this.token;
  }
  _took(token, refresh, uid, expires) {
    if (!token || !uid) throw new FriendsError("auth", "no token");
    this.token = token;
    this.tokenUntil = Date.now() + Math.max(60, (Number(expires) || 3600) - 300) * 1000;
    const changed = !this.session || this.session.uid !== uid || this.session.refresh !== refresh;
    this.session = { uid, refresh: refresh || this.session?.refresh };
    if (changed) this.onSession(this.session);
  }

  async _req(method, path, body) {
    const token = await this._auth();
    return this._json(`${this._db}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  _commit(writes) {
    return this._req("POST", ":commit", { writes });
  }
  _memberWrite(code, stats, mustExist) {
    return {
      update: { name: this._name(`groups/${code}/members/${this.uid}`), fields: toFields(stats) },
      updateTransforms: [{ fieldPath: "updated", setToServerValue: "REQUEST_TIME" }],
      ...(mustExist ? { currentDocument: { exists: true } } : {}),
    };
  }

  async getGroup(code) {
    const d = await this._req("GET", `/groups/${code}`);
    return { code, ...fromFields(d.fields) };
  }

  /** A new group with a fresh code (tries again if the code is taken). Returns { code, name }. */
  async createGroup(name, stats) {
    await this._auth();
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      try {
        await this._commit([{
          update: { name: this._name(`groups/${code}`), fields: toFields({ name, owner: this.uid }) },
          updateTransforms: [{ fieldPath: "created", setToServerValue: "REQUEST_TIME" }],
          currentDocument: { exists: false },
        }]);
      } catch (e) {
        if (e.kind === "exists" || e.kind === "notFound") continue; // that code is someone else's group
        throw e;
      }
      await this._commit([this._memberWrite(code, stats, false)]);
      return { code, name, owner: this.uid };
    }
    throw new FriendsError("other", "no free code");
  }

  /** Joins with a code. A wrong code gives FriendsError("notFound"). */
  async joinGroup(code, stats) {
    const g = await this.getGroup(code);
    await this._commit([this._memberWrite(code, stats, false)]);
    return { code, name: g.name || code, owner: g.owner || "" };
  }

  /** Updates our numbers. Refused (denied / notFound) also when we are no longer in the group. */
  pushStats(code, stats) {
    return this._commit([this._memberWrite(code, stats, true)]);
  }

  async members(code) {
    const j = await this._req("GET", `/groups/${code}/members?pageSize=100`);
    return (j.documents || []).map((d) => ({ uid: d.name.split("/").pop(), ...fromFields(d.fields) }));
  }

  /** Leaves (uid = ours) or, for the owner, removes someone. */
  removeMember(code, uid = this.uid) {
    return this._commit([{ delete: this._name(`groups/${code}/members/${uid}`) }]);
  }

  renameGroup(code, name) {
    return this._commit([{ update: { name: this._name(`groups/${code}`), fields: toFields({ name }) }, updateMask: { fieldPaths: ["name"] }, currentDocument: { exists: true } }]);
  }
}

/**
 * Everything the app or plugin does with friends: keeps its settings' `friends` part, sends our numbers a while after
 * they change (at most every PUSH_MS), and loads the leaderboard of the group that is open.
 * conf: { name, session, groups: [{ code, name, owner }], active }
 */
export class FriendsHub {
  constructor({ cfg, conf, save, stats, log, onState, fetch, session, onSession, pushMs = 20000, refreshMs = 60000 }) {
    this.conf = conf;
    this.save = save || (() => {});
    this.stats = stats; // (name) => friendStats(...)
    this.log = log || { warn() {}, info() {} };
    this.onState = onState || (() => {});
    this.pushMs = pushMs;
    this.refreshMs = refreshMs;
    // the account can be kept elsewhere (the app encrypts it); by default it sits in conf.session
    const keep = onSession || ((s) => { this.conf.session = s; this.save(); });
    this.api = new FriendsApi({ cfg, fetch, session: session !== undefined ? session : conf.session, onSession: keep });
    this.board = null; // { code, rows, at }
    this.busy = "";
    this.error = "";
    this.notice = "";
    this.lastSent = "";
    this.fails = 0;
    this.timer = null;
    this.watchTimer = null;
    this.stopped = false;
    this.clean();
  }

  /** Repairs what an old or hand-edited app.json holds. */
  clean() {
    const c = this.conf;
    c.name = cleanName(c.name);
    c.groups = (Array.isArray(c.groups) ? c.groups : [])
      .map((g) => ({ code: cleanCode(g?.code), name: cleanName(g?.name, 30) || showCode(cleanCode(g?.code)), owner: typeof g?.owner === "string" ? g.owner.slice(0, 128) : "" }))
      .filter((g, i, a) => g.code && a.findIndex((x) => x.code === g.code) === i)
      .slice(0, MAX_GROUPS);
    if (!c.groups.some((g) => g.code === c.active)) c.active = c.groups[0]?.code || "";
  }

  get on() {
    return this.conf.groups.length > 0;
  }

  state() {
    const b = this.board && this.board.code === this.conf.active ? this.board : null;
    return {
      ready: this.api.ready,
      name: this.conf.name,
      uid: this.api.uid,
      groups: this.conf.groups,
      active: this.conf.active,
      max: MAX_GROUPS,
      board: b,
      busy: this.busy,
      error: this.error,
      notice: this.notice,
    };
  }
  _emit() {
    try { this.onState(this.state()); } catch {}
  }

  async _do(kind, fn) {
    if (this.busy) return false;
    this.busy = kind;
    this.error = "";
    this.notice = "";
    this._emit();
    try {
      await fn();
      return true;
    } catch (e) {
      this.error = e instanceof FriendsError ? e.kind : "other";
      this.log.warn(`friends ${kind}: ${e?.message || e}`);
      return false;
    } finally {
      this.busy = "";
      this._emit();
    }
  }

  _mine() {
    return this.stats(this.conf.name);
  }

  setName(name) {
    const n = cleanName(name);
    if (!n) return false;
    this.conf.name = n;
    this.save();
    this.lastSent = "";
    this.changed(true);
    this._emit();
    return true;
  }

  create(groupName) {
    const n = cleanName(groupName, 30);
    if (!n || !this.conf.name || this.conf.groups.length >= MAX_GROUPS) return Promise.resolve(false);
    return this._do("create", async () => {
      const g = await this.api.createGroup(n, this._mine());
      this._addGroup(g);
    });
  }

  join(code) {
    const c = cleanCode(code);
    if (!c) { this.error = "badCode"; this._emit(); return Promise.resolve(false); }
    if (!this.conf.name || this.conf.groups.length >= MAX_GROUPS) return Promise.resolve(false);
    if (this.conf.groups.some((g) => g.code === c)) { this.select(c); return Promise.resolve(true); }
    return this._do("join", async () => {
      const g = await this.api.joinGroup(c, this._mine());
      this._addGroup(g);
    });
  }

  _addGroup(g) {
    this.conf.groups.push({ code: g.code, name: cleanName(g.name, 30) || showCode(g.code), owner: g.owner || "" });
    this.conf.active = g.code;
    this.save();
    this.board = null;
    this.lastSent = "";
    this.refresh();
  }

  select(code) {
    if (!this.conf.groups.some((g) => g.code === code)) return;
    this.conf.active = code;
    this.save();
    this.error = "";
    this._emit();
    this.refresh();
  }

  _dropGroup(code) {
    this.conf.groups = this.conf.groups.filter((g) => g.code !== code);
    if (this.conf.active === code) this.conf.active = this.conf.groups[0]?.code || "";
    if (this.board?.code === code) this.board = null;
    this.save();
  }

  leave(code) {
    if (!this.conf.groups.some((g) => g.code === code)) return Promise.resolve(false);
    return this._do("leave", async () => {
      try { await this.api.removeMember(code); } catch (e) { if (e.kind !== "notFound" && e.kind !== "denied") throw e; }
      this._dropGroup(code);
      if (this.conf.active) this.refresh();
    });
  }

  /** Turns sharing off: leaves every group. The anonymous account stays, so joining again is quick. */
  async leaveAll() {
    for (const g of [...this.conf.groups]) await this.leave(g.code);
    return !this.on;
  }

  kick(code, uid) {
    const g = this.conf.groups.find((x) => x.code === code);
    if (!g || g.owner !== this.api.uid || !uid || uid === this.api.uid) return Promise.resolve(false);
    return this._do("kick", async () => {
      await this.api.removeMember(code, uid);
      if (this.board?.code === code) this.board.rows = this.board.rows.filter((r) => r.uid !== uid);
    });
  }

  renameGroup(code, name) {
    const g = this.conf.groups.find((x) => x.code === code), n = cleanName(name, 30);
    if (!g || !n || g.owner !== this.api.uid) return Promise.resolve(false);
    return this._do("rename", async () => {
      await this.api.renameGroup(code, n);
      g.name = n;
      this.save();
    });
  }

  /** Loads the open group's leaderboard. */
  refresh() {
    if (!this._ref) this._ref = this._refresh().finally(() => { this._ref = null; });
    return this._ref;
  }
  async _refresh() {
    const code = this.conf.active;
    if (!code || !this.api.ready || this.stopped) { this._emit(); return; }
    try {
      const [list, g] = await Promise.all([this.api.members(code), this.api.getGroup(code).catch((e) => (e.kind === "notFound" ? null : Promise.reject(e)))]);
      if (!g) throw new FriendsError("notFound", "group deleted");
      const grp = this.conf.groups.find((x) => x.code === code);
      if (grp && g) {
        const n = cleanName(g.name, 30);
        if ((n && n !== grp.name) || (g.owner && g.owner !== grp.owner)) { grp.name = n || grp.name; grp.owner = g.owner || grp.owner; this.save(); }
      }
      this.board = { code, at: Date.now(), rows: list.map((m) => boardRow(m)) };
      if (this.error === "offline") this.error = "";
    } catch (e) {
      // removed from the group by its owner (the group is there, but we can't read it), or the group is gone
      if ((e.kind === "denied" || e.kind === "notFound") && (await this._gone(code))) {
        if (this.conf.groups.some((x) => x.code === code)) {
          this._dropGroup(code);
          this.notice = "removed";
        }
      } else {
        this.error = e.kind || "other";
      }
      this.log.warn(`friends refresh: ${e?.message || e}`);
    } finally {
      this._emit();
    }
  }

  /** True only when we surely are no longer in the group (never because of a network or rules problem). */
  async _gone(code) {
    try {
      await this.api.getGroup(code);
    } catch (e) {
      return e.kind === "notFound";
    }
    try {
      await this.api.members(code);
      return false;
    } catch (e) {
      return e.kind === "denied";
    }
  }

  /** The leaderboard window is open: reload every refreshMs. */
  watch(on) {
    clearInterval(this.watchTimer);
    this.watchTimer = null;
    if (on && !this.stopped) {
      this.refresh();
      this.watchTimer = setInterval(() => this.refresh(), this.refreshMs);
    }
  }

  /** Our numbers changed: send them a while later (now = as soon as allowed). */
  changed(now = false) {
    if (!this.on || !this.api.ready || this.stopped) return;
    if (now) { clearTimeout(this.timer); this.timer = null; }
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.push(); }, now ? 1000 : this.pushMs);
  }

  async push() {
    if (!this.on || !this.api.ready || this.stopped || !this.conf.name) return;
    const stats = this._mine();
    const key = JSON.stringify(stats);
    if (key === this.lastSent) return;
    let retry = 0;
    for (const g of [...this.conf.groups]) {
      try {
        await this.api.pushStats(g.code, stats);
      } catch (e) {
        if ((e.kind === "notFound" || e.kind === "denied") && (await this._gone(g.code))) { this._dropGroup(g.code); this.notice = "removed"; this._emit(); continue; }
        // too soon after the last write (denied), or no internet: try again later
        retry = Math.max(retry, Math.min(600000, (e.kind === "offline" ? 60000 : this.pushMs) * 2 ** Math.min(this.fails, 5)));
        this.log.warn(`friends push: ${e?.message || e}`);
      }
    }
    if (retry) {
      this.fails++;
      if (!this.timer && !this.stopped) this.timer = setTimeout(() => { this.timer = null; this.push(); }, retry);
      return;
    }
    this.lastSent = key;
    this.fails = 0;
    if (this.watchTimer && this.conf.active) this.refresh();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    clearInterval(this.watchTimer);
  }
}
