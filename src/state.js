import { host } from "./host.js";
import { dayKey } from "./time.js";
import { records, weekKey, weekTotals, lootPerGame, gamePace, RECORD_MIN, PACE_MIN_GAMES } from "./records.js";
import { TREASURES, earnedRewards, questView, achView, levelFor, treasureView } from "./rewards.js";

export { dayKey };

const MAX = 999999;
const MAX_GAMES = 500;
const BIG = 1e9;
const MAX_TREASURES = 1000;
/** Totals that get a "1 000. chestka!" moment: 50, 100, 250, then every 500. */
export function isMilestone(n) {
  return n === 50 || n === 100 || n === 250 || (n > 0 && n % 500 === 0);
}

const ODDS_KEYS = [...TREASURES.map((c) => c.id), "any"];
const NOTE_MAX = 60;
const MAX_SEASONS = 40;

/** A short note on a game ("duo with Pepa", "new season"): one line, at most 60 characters. */
export function cleanNote(v) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
}

/** A game's tag (desktop app: solo / duo / trio / squad / own): a short id, or "" for none. */
export function cleanTag(v) {
  const t = String(v ?? "");
  return /^[a-z0-9]{1,12}$/.test(t) ? t : "";
}

/** A season picked by hand for one game: the season's start day "YYYY-MM-DD", or "" (season by the game's date). */
export function cleanSeasonKey(v) {
  const t = String(v ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : "";
}

/** The user's own seasons for the comparison chart: [{ name, start: "YYYY-MM-DD" }], sorted by start. */
export function cleanSeasons(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const x of v) {
    const name = cleanNote(x?.name).slice(0, 40);
    const start = String(x?.start || "");
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(start) || Number.isNaN(Date.parse(start))) continue;
    if (out.some((o) => o.start === start)) continue;
    out.push({ name, start });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start)).slice(-MAX_SEASONS);
}

function cleanHotkey(h) {
  if (!h || typeof h !== "object") return null;
  const vk = Number(h.vk);
  if (!Number.isInteger(vk) || vk < 1 || vk > 254) return null;
  // modifier-only keys are not allowed as the main key
  if ([0x10, 0x11, 0x12, 0x5b, 0x5c, 0xa0, 0xa1, 0xa2, 0xa3, 0xa4, 0xa5].includes(vk)) return null;
  return {
    vk,
    ctrl: !!h.ctrl,
    alt: !!h.alt,
    shift: !!h.shift,
    label: String(h.label || `VK${vk}`).slice(0, 40),
  };
}

function cleanTwitch(t) {
  if (!t || typeof t !== "object") return {};
  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const out = { token: str(t.token, 200), refresh: str(t.refresh, 200), login: str(t.login, 40).toLowerCase(), clientId: str(t.clientId, 60) };
  if (t.features && typeof t.features === "object") {
    out.features = {};
    for (const k of ["command", "drops", "records", "bets"]) if (typeof t.features[k] === "boolean") out.features[k] = t.features[k];
  }
  if (t.lang === "cs" || t.lang === "en") out.lang = t.lang;
  if (t.wins && typeof t.wins === "object") {
    out.wins = {};
    for (const [k, v] of Object.entries(t.wins).slice(0, 500)) if (Number.isInteger(v) && v > 0) out.wins[String(k).slice(0, 40)] = v;
  }
  for (const k of Object.keys(out)) if (out[k] === "") delete out[k];
  return out;
}

export class Store {
  constructor() {
    this.total = 0;
    this.days = {};
    this.hotkeys = { plus: null, minus: null };
    this.session = 0;
    this.game = 0;
    this.gameStart = 0;
    this.gameTag = ""; // tag the next saved game gets (set by the desktop app, not saved in the data)
    this.gameNote = ""; // note for the game being played, moves to the game when it is saved
    this.seasons = []; // the user's own seasons (the built-in ones live on the stats page)
    this.games = [];
    // rare drops the user logged: { t, id, chest, game } (chest = total at that moment;
    // game = time id of the saved game, -1 = the game being played now, absent = no game)
    this.treasures = [];
    this.odds = {}; // user's own "1 in N" per treasure id, overrides the defaults
    // XP, levels and the reward log are always computed from chests and games (earnedRewards),
    // so deleting games takes their XP away. seen only remembers when a reward was first earned.
    this.seen = {}; // reward key -> time
    // Twitch chat (optional): token, refresh, login, clientId, features, wins. Never exported in backups.
    this.twitch = {};
    // language of the whole plugin: "" = automatic (system language), "cs" or "en". Stays on this computer.
    this.lang = "";
    this._earned = [];
    // records and milestones of this run, for the key, the dashboard and the overlay (not saved)
    this.events = [];
    this._seq = 0;
    this._msFired = new Set();
    this._recFired = false;
    // day / week / loot records fire once per day, week and game
    this._recDone = { day: "", week: "", loot: false };
    this.listeners = new Set();
    this._timer = null;
    this._loaded = false;
  }

  async load() {
    try {
      const s = (await host.load()) || {};
      this._apply(s, true);
    } catch (e) {
      host.log.error("load failed", e);
    }
    this._loaded = true;
    this._sync();
  }

  /** All saved data, also used for the backup file. */
  data() {
    return {
      total: this.total,
      game: this.game,
      gameStart: this.gameStart,
      gameNote: this.gameNote,
      games: this.games,
      days: this.days,
      hotkeys: this.hotkeys,
      treasures: this.treasures,
      odds: this.odds,
      seen: this.seen,
      twitch: this.twitch,
      lang: this.lang,
      seasons: this.seasons,
      rev: this.rev || 0,
      syncBase: this.syncBase || 0,
    };
  }

  /** Restores a backup (from data()). Hotkeys stay as they are on this computer. Returns false if it isn't a backup. */
  importData(obj) {
    const d = obj && typeof obj === "object" && obj.data && typeof obj.data === "object" ? obj.data : obj;
    if (!d || typeof d !== "object" || !Number.isFinite(Number(d.total)) || !d.days || typeof d.days !== "object") return false;
    try {
      this._apply(d, false);
      this._forgetMilestones();
    } catch (e) {
      host.log.error("import failed", e);
      return false;
    }
    this._changed({ imported: true });
    return true;
  }

  /** Reads saved data, checking every value. */
  _apply(s, withHotkeys) {
    {
      this.total = Math.max(0, Math.min(MAX, Number(s.total) || 0));
      this.days = {};
      if (s.days && typeof s.days === "object") {
        for (const [k, v] of Object.entries(s.days)) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number(v) > 0) this.days[k] = Math.floor(Number(v));
        }
      }
      if (withHotkeys) this.hotkeys = { plus: cleanHotkey(s.hotkeys?.plus), minus: cleanHotkey(s.hotkeys?.minus) };
      if (withHotkeys) this.twitch = cleanTwitch(s.twitch);
      if (withHotkeys) this.lang = s.lang === "cs" || s.lang === "en" ? s.lang : "";
      this.game = Math.max(0, Math.min(MAX, Math.floor(Number(s.game) || 0)));
      this.gameStart = this.game > 0 && Number(s.gameStart) > 0 ? Number(s.gameStart) : 0;
      this.gameNote = cleanNote(s.gameNote);
      this.seasons = cleanSeasons(s.seasons);
      // sync.js: when the data last changed, and which desktop-app data the plugin's copy came from
      this.rev = Number(s.rev) > 0 ? Number(s.rev) : 0;
      this.syncBase = Number(s.syncBase) > 0 ? Number(s.syncBase) : 0;
      this.games = Array.isArray(s.games)
        ? s.games
            .map((g) => {
              const x = { t: Number(g?.t) || 0, n: Math.floor(Number(g?.n) || 0) };
              const d = Math.floor(Number(g?.d) || 0); // how long the game took, ms (0 = unknown)
              if (d > 0 && d < 86400000) x.d = d;
              const note = cleanNote(g?.note);
              if (note) x.note = note;
              const tag = cleanTag(g?.tag);
              if (tag) x.tag = tag;
              const season = cleanSeasonKey(g?.season);
              if (season) x.season = season;
              return x;
            })
            .filter((g) => g.t > 0 && g.n > 0)
            .slice(-MAX_GAMES)
        : [];
      const ids = TREASURES.map((c) => c.id);
      this.treasures = Array.isArray(s.treasures)
        ? s.treasures
            .filter((x) => x && ids.includes(x.id) && Number(x.t) > 0)
            .map((x) => {
              const e = { t: Number(x.t), id: x.id, chest: Math.max(0, Math.floor(Number(x.chest) || 0)) };
              if (Number.isFinite(Number(x.game)) && x.game != null) e.game = Number(x.game);
              if (Number(x.added) > 0) e.added = Number(x.added);
              return e;
            })
            .slice(-MAX_TREASURES)
        : [];
      // older versions had no limits: keep only the first drops up to the limit
      const cnt = {};
      this.treasures = this.treasures.filter((x) => {
        const lim = TREASURES.find((c) => c.id === x.id).items;
        cnt[x.id] = (cnt[x.id] || 0) + 1;
        return !lim || cnt[x.id] <= lim;
      });
      this.odds = {};
      if (s.odds && typeof s.odds === "object") for (const k of ODDS_KEYS) if (s.odds[k] != null) this.setOdds(k, s.odds[k], true);
      this.seen = {};
      const okKey = (k) => /^([a-z]\d+|[a-z0-9]+@w?\d{4}-\d{2}-\d{2})$/.test(k);
      if (s.seen && typeof s.seen === "object")
        for (const [k, v] of Object.entries(s.seen)) if (okKey(k) && Number(v) > 0) this.seen[k] = Number(v);
      // 1.1.0 - 1.1.3 kept a reward log: keep the times when those rewards were earned
      if (Array.isArray(s.rewards))
        for (const r of s.rewards) {
          const k = r?.kind === "ach" ? "a" + r.id : String(r?.id || "");
          if (okKey(k) && Number(r.t) > 0 && !this.seen[k]) this.seen[k] = Number(r.t);
        }
    }
  }

  /**
   * Pace: chests per minute in the game being played, the average over saved games that know
   * their length, and chests per game. Games under a minute are left out (just a quick fix-up).
   */
  pace(now = Date.now()) {
    const min = this.gameStart > 0 ? (now - this.gameStart) / 60000 : 0;
    const timed = this.games.filter((g) => g.d >= 60000);
    const tMin = timed.reduce((s, g) => s + g.d, 0) / 60000;
    const tN = timed.reduce((s, g) => s + g.n, 0);
    const all = this.games.reduce((s, g) => s + g.n, 0);
    return {
      minutes: min,
      now: min >= 1 ? this.game / min : null,
      avg: tMin > 0 ? tN / tMin : null,
      avgGameMin: timed.length ? tMin / timed.length : null,
      perGame: this.games.length ? all / this.games.length : null,
      timedGames: timed.length,
    };
  }

  /** 1 if the Pirate Shop Access token dropped, else 0. */
  get tokens() {
    return this.treasures.filter((x) => x.id === "shop").length;
  }

  treasureView() {
    return treasureView(this);
  }

  /**
   * Logs a rare drop. Without a game it belongs to the game being played now (if any).
   * With a saved game's id it is added to that game afterwards: the time is the game's time and
   * the chest number is where that game ended. Returns false for an unknown id or game.
   */
  logTreasure(id, game) {
    if (this.remote) { this.remote.post("/api/treasure", { cmd: "log", id, game }); return true; }
    const cat = TREASURES.find((c) => c.id === id);
    if (!cat) return false;
    // e.g. only 5 gold outfits and 1 token exist; gizmos have no limit
    if (cat.items && this.treasures.filter((x) => x.id === id).length >= cat.items) return false;
    let e;
    if (game != null) {
      const gi = this.games.findIndex((x) => x.t === Number(game));
      if (gi < 0) return false;
      const g = this.games[gi];
      const later = this.games.slice(gi + 1).reduce((s, x) => s + x.n, 0) + this.game;
      e = { t: g.t, id, chest: Math.max(0, this.total - later), game: g.t, added: Date.now() };
    } else {
      // always belongs to the current game (saved with it, deleted with it), even before its first chest
      e = { t: Date.now(), id, chest: this.total, game: -1 };
    }
    // keep the log in time order
    let i = this.treasures.length;
    while (i > 0 && this.treasures[i - 1].t > e.t) i--;
    this.treasures.splice(i, 0, e);
    if (this.treasures.length > MAX_TREASURES) this.treasures.splice(0, this.treasures.length - MAX_TREASURES);
    // most treasures in one game (live game only, once per game)
    let ev = null;
    if (e.game === -1 && !this._recDone.loot) {
      const now = this.treasures.filter((x) => x.game === -1).length;
      const best = Object.values(lootPerGame(this.treasures)).reduce((b, v) => Math.max(b, v), 0);
      if (best >= RECORD_MIN.loot && now === best + 1) {
        this._recDone.loot = true;
        ev = this._event("record", now, best, "loot");
      }
    }
    this._changed(ev ? { treasure: id, event: ev, events: [ev] } : { treasure: id });
    return true;
  }

  /** Removes the newest logged drop of that category, optionally only from one saved game. */
  undoTreasure(id, game) {
    if (this.remote) { this.remote.post("/api/treasure", { cmd: "undo", id, game }); return true; }
    for (let i = this.treasures.length - 1; i >= 0; i--) {
      if (this.treasures[i].id === id && (game == null || this.treasures[i].game === Number(game))) {
        this.treasures.splice(i, 1);
        this._changed();
        return true;
      }
    }
    return false;
  }

  /** Sets "1 in N" odds; null / empty restores the default. */
  setOdds(id, n, quiet = false) {
    if (!ODDS_KEYS.includes(id)) return false;
    const v = Math.floor(Number(n));
    if (n === null || n === "" || !Number.isFinite(v)) delete this.odds[id];
    else if (v >= 2 && v <= 100000000) this.odds[id] = v;
    else return false;
    if (!quiet) this._changed();
    return true;
  }

  /** Recomputes rewards from the data. Returns the rewards that are new since the last time. */
  _sync(now = new Date()) {
    this._earned = earnedRewards(this, now);
    const fresh = [];
    const keep = {};
    for (const r of this._earned) {
      if (!this.seen[r.key]) fresh.push(r);
      keep[r.key] = this.seen[r.key] || r.t;
    }
    this.seen = keep; // rewards that are no longer earned are forgotten
    return fresh;
  }

  get xp() {
    return Math.min(BIG, this._earned.reduce((s, r) => s + r.xp, 0));
  }

  get achDone() {
    return this._earned.filter((r) => r.kind === "ach").map((r) => r.key);
  }

  get today() {
    return this.days[dayKey()] || 0;
  }

  snapshot() {
    return {
      total: this.total,
      today: this.today,
      session: this.session,
      game: this.game,
      games: this.games.map((g) => {
        const drops = {};
        for (const x of this.treasures) if (x.game === g.t) drops[x.id] = (drops[x.id] || 0) + 1;
        return { ...g, drops };
      }),
      currentDrops: this.treasures.filter((x) => x.game === -1).map((x) => x.id),
      // drops per day (by the drop's time; drops added to a saved game use that game's time)
      dayDrops: this.treasures.reduce((m, x) => {
        const k = dayKey(new Date(x.t));
        (m[k] ||= {})[x.id] = (m[k][x.id] || 0) + 1;
        return m;
      }, {}),
      days: this.days,
      tokens: this.tokens,
      treasure: this.treasureView(),
      orphans: this.orphanTreasures().length,
      xp: this.xp,
      level: levelFor(this.xp),
      achDone: this.achDone,
      achievements: achView(this),
      gameStart: this.gameStart,
      gameNote: this.gameNote,
      seasons: this.seasons,
      pace: this.pace(),
      quests: questView(this),
      rewards: this._earned.slice(-50),
      events: this.events.slice(-5),
      records: records(this),
    };
  }

  /**
   * Sync: while a remote is set (Stream Deck plugin with the desktop app running), counting goes to
   * the app and applyRemote() shows the app's data here. Nothing is saved locally meanwhile.
   */
  setRemote(r) {
    this.remote = r || null;
    clearTimeout(this._timer);
  }

  applyRemote(d) {
    if (!d || typeof d !== "object") return;
    this._apply(d, false); // own hotkeys, Twitch and language stay
    this._changed({ remote: true });
  }

  add(delta) {
    if (this.remote) { this.remote.post("/api/add", { delta }); return; }
    // a game can't go below 0, so -1 with an empty game does nothing
    const nextGame = Math.max(0, Math.min(MAX, this.game + delta));
    const real = nextGame - this.game;
    if (real === 0) return;
    // the game's clock starts with its first chest
    if (this.game === 0 && nextGame > 0) this.gameStart = Date.now();
    if (nextGame === 0) this.gameStart = 0;
    const prevGame = this.game, prevTotal = this.total;
    this.game = nextGame;
    this.total = Math.max(0, Math.min(MAX, this.total + real));
    const evs = [];
    const k = dayKey();
    const dayBefore = this.days[k] || 0;
    if (real > 0) {
      for (let m = prevTotal + 1; m <= this.total; m++) {
        if (isMilestone(m) && !this._msFired.has(m)) { this._msFired.add(m); evs.push(this._event("milestone", m)); }
      }
      // a new best game, once per game; tiny records (under 5) don't count
      const best = this.games.reduce((b, g) => Math.max(b, g.n), 0);
      if (!this._recFired && best >= RECORD_MIN.game && prevGame <= best && this.game > best) {
        this._recFired = true;
        evs.push(this._event("record", this.game, best, "game"));
      }
      // best day and best week, once per day / week
      const dayAfter = dayBefore + real;
      const bestDay = Object.entries(this.days).reduce((b, [d, v]) => (d === k ? b : Math.max(b, v)), 0);
      if (this._recDone.day !== k && bestDay >= RECORD_MIN.day && dayBefore <= bestDay && dayAfter > bestDay) {
        this._recDone.day = k;
        evs.push(this._event("record", dayAfter, bestDay, "day"));
      }
      const wk = weekKey(k), weeks = weekTotals(this.days);
      const weekBefore = weeks[wk] || 0, weekAfter = weekBefore + real;
      const bestWeek = Object.entries(weeks).reduce((b, [w, v]) => (w === wk ? b : Math.max(b, v)), 0);
      if (this._recDone.week !== wk && bestWeek >= RECORD_MIN.week && weekBefore <= bestWeek && weekAfter > bestWeek) {
        this._recDone.week = wk;
        evs.push(this._event("record", weekAfter, bestWeek, "week"));
      }
    }
    if (this.game === 0) { this._recFired = false; this._recDone.loot = false; }
    this.session = Math.max(0, this.session + real);
    this.days[k] = Math.max(0, dayBefore + real);
    if (this.days[k] === 0) delete this.days[k];
    this._changed(evs.length ? { event: evs[0], events: evs } : {});
  }

  _event(kind, n, prev, rec) {
    const e = { seq: ++this._seq, kind, n, t: Date.now() };
    if (rec) e.rec = rec;
    if (prev != null) e.prev = prev;
    this.events.push(e);
    if (this.events.length > 10) this.events.shift();
    return e;
  }

  /** Saves the current game as a separate record and starts a new one. Returns false if the game was empty. */
  endGame() {
    if (this.game <= 0) return false;
    if (this.remote) { this.remote.post("/api/game", { cmd: "end" }); return true; }
    // the time is the game's id, so keep it unique
    const t = Math.max(Date.now(), (this.games.at(-1)?.t || 0) + 1);
    const g = { t, n: this.game };
    if (this.gameStart > 0 && t - this.gameStart < 86400000) g.d = t - this.gameStart;
    if (this.gameNote) g.note = this.gameNote;
    if (this.gameTag) g.tag = this.gameTag;
    this.gameNote = "";
    this.games.push(g);
    this.gameStart = 0;
    // drops logged while playing belong to this game now
    for (const x of this.treasures) if (x.game === -1) x.game = t;
    if (this.games.length > MAX_GAMES) this.games.splice(0, this.games.length - MAX_GAMES);
    this.game = 0;
    this._recFired = false;
    this._recDone.loot = false;
    // fastest game
    let ev = null;
    const p = gamePace(g);
    if (p != null) {
      const prev = this.games.filter((x) => x !== g).map(gamePace).filter((v) => v != null);
      const best = prev.reduce((b, v) => Math.max(b, v), 0);
      if (prev.length >= PACE_MIN_GAMES && p > best) ev = this._event("record", p, best, "pace");
    }
    this._changed(ev ? { ended: true, event: ev, events: [ev] } : { ended: true });
    return true;
  }

  /**
   * Changes the chest count of a saved game by +1 / -1. The total and the day of that game
   * change with it. A game can't go below 1 chest; delete it instead.
   */
  editGame(t, delta) {
    const g = this.games.find((x) => x.t === Number(t));
    if (!g || (delta !== 1 && delta !== -1)) return false;
    if (g.n + delta < 1 || g.n + delta > MAX) return false;
    g.n += delta;
    this._shiftDay(g.t, delta);
    this._changed();
    return true;
  }

  /** Sets the chest count of a saved game (at least 1); the total and that day change by the difference. */
  setGameCount(t, n) {
    const g = this.games.find((x) => x.t === Number(t));
    const v = Number(n);
    if (!g || !Number.isInteger(v) || v < 1 || v > MAX) return false;
    const delta = v - g.n;
    if (delta === 0) return true;
    g.n = v;
    this._shiftDay(g.t, delta);
    this._changed();
    return true;
  }

  /** Drops that belong to no game: logged before 1.5.1 outside a game, or left from a deleted game. */
  orphanTreasures() {
    const ids = new Set(this.games.map((g) => g.t));
    // drops of games that only fell off the end of the (500 game) history are kept
    const oldest = this.games.length >= MAX_GAMES ? this.games[0].t : 0;
    return this.treasures.filter((x) => x.game !== -1 && !(x.game > 0 && (ids.has(x.game) || x.game < oldest)));
  }

  /** Deletes the drops that belong to no game. Returns how many. */
  deleteOrphanTreasures() {
    const bad = new Set(this.orphanTreasures());
    if (!bad.size) return 0;
    this.treasures = this.treasures.filter((x) => !bad.has(x));
    this._changed();
    return bad.size;
  }

  /** Sets the note of a saved game (t) or of the game being played (t = -1). Empty removes it. */
  setGameNote(t, note) {
    const v = cleanNote(note);
    if (Number(t) === -1) {
      if (v === this.gameNote) return true;
      this.gameNote = v;
    } else {
      const g = this.games.find((x) => x.t === Number(t));
      if (!g) return false;
      if (v) g.note = v;
      else delete g.note;
    }
    this._changed({ note: true });
    return true;
  }

  /** Sets the tag of a saved game (solo / duo / …). Empty removes it. */
  setGameTag(t, tag) {
    const g = this.games.find((x) => x.t === Number(t));
    if (!g) return false;
    const v = cleanTag(tag);
    if ((g.tag || "") === v) return true;
    if (v) g.tag = v;
    else delete g.tag;
    this._changed({ note: true });
    return true;
  }

  /** Puts a saved game in another season by hand (its start day). Empty: the season comes from the game's date again. */
  setGameSeason(t, season) {
    const g = this.games.find((x) => x.t === Number(t));
    if (!g) return false;
    const v = cleanSeasonKey(season);
    if (!v && season) return false;
    if ((g.season || "") === v) return true;
    if (v) g.season = v;
    else delete g.season;
    this._changed({ note: true });
    return true;
  }

  /** Replaces the user's own seasons. */
  setSeasons(list) {
    this.seasons = cleanSeasons(list);
    this._changed({ seasons: true });
    return true;
  }

  /**
   * Takes a saved game out of this data, with its chests and treasures, to move it somewhere else
   * (desktop app: to another profile). Returns { game, treasures } or null.
   */
  takeGame(t) {
    const g = this.games.find((x) => x.t === Number(t));
    if (!g) return null;
    const treasures = this.treasures.filter((x) => x.game === g.t).map((x) => ({ ...x }));
    if (!this.deleteGame(g.t)) return null;
    return { game: { ...g }, treasures };
  }

  /** Puts a game from takeGame() into this data: its chests count for its day and the total, its treasures come along. */
  putGame(p) {
    const g0 = p?.game;
    const n = Math.floor(Number(g0?.n) || 0);
    if (!g0 || !(Number(g0.t) > 0) || n < 1 || n > MAX) return false;
    let t = Number(g0.t);
    while (this.games.some((x) => x.t === t)) t++; // ids stay unique
    const g = { t, n };
    if (g0.d > 0 && g0.d < 86400000) g.d = Math.floor(g0.d);
    const note = cleanNote(g0.note);
    if (note) g.note = note;
    const tag = cleanTag(g0.tag);
    if (tag) g.tag = tag;
    const season = cleanSeasonKey(g0.season);
    if (season) g.season = season;
    this.games.push(g);
    this.games.sort((a, b) => a.t - b.t);
    if (this.games.length > MAX_GAMES) this.games.splice(0, this.games.length - MAX_GAMES);
    this._shiftDay(t, n);
    const ids = TREASURES.map((c) => c.id);
    for (const x of p.treasures || []) {
      if (!ids.includes(x?.id) || !(Number(x.t) > 0)) continue;
      const lim = TREASURES.find((c) => c.id === x.id).items;
      if (lim && this.treasures.filter((y) => y.id === x.id).length >= lim) continue; // e.g. the token can drop only once
      this.treasures.push({ t: Number(x.t), id: x.id, chest: Math.max(0, Math.floor(Number(x.chest) || 0)), game: t });
    }
    this.treasures.sort((a, b) => a.t - b.t);
    if (this.treasures.length > MAX_TREASURES) this.treasures.splice(0, this.treasures.length - MAX_TREASURES);
    this._changed();
    return true;
  }

  /** Deletes a saved game together with its chests (total and that day go down). */
  deleteGame(t) {
    const i = this.games.findIndex((x) => x.t === Number(t));
    if (i < 0) return false;
    const [g] = this.games.splice(i, 1);
    this._shiftDay(g.t, -g.n);
    this.treasures = this.treasures.filter((x) => x.game !== g.t);
    this._changed();
    return true;
  }

  /** After the total goes down (a game deleted or edited, a backup restored, a reset), milestones above it can be celebrated again. */
  _forgetMilestones() {
    for (const m of this._msFired) if (m > this.total) this._msFired.delete(m);
  }

  _shiftDay(t, delta) {
    this.total = Math.max(0, Math.min(MAX, this.total + delta));
    if (delta < 0) this._forgetMilestones();
    const k = dayKey(new Date(t));
    this.days[k] = Math.max(0, (this.days[k] || 0) + delta);
    if (this.days[k] === 0) delete this.days[k];
  }

  reset() {
    this.game = 0;
    this.gameStart = 0;
    this.gameNote = "";
    this.games = [];
    this.total = 0;
    this.days = {};
    this.session = 0;
    this.treasures = [];
    this.seen = {};
    this._forgetMilestones();
    this._recFired = false;
    this._changed();
  }

  /** Changes the Twitch settings (merged). */
  setTwitch(patch) {
    this.twitch = cleanTwitch({ ...this.twitch, ...patch });
    this._changed({ twitch: true });
  }

  setHotkey(which, hk) {
    if (which !== "plus" && which !== "minus") return;
    this.hotkeys[which] = cleanHotkey(hk);
    this._changed({ hotkeys: true });
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Sets the plugin language ("cs", "en", or "" for automatic). */
  setLang(l) {
    const v = l === "cs" || l === "en" ? l : "";
    if (v === this.lang) return true;
    this.lang = v;
    this._changed({ lang: true });
    return true;
  }

  _changed(info = {}) {
    if (this._loaded && !info.hotkeys && !info.twitch && !info.lang) info.rewards = this._sync();
    this._scheduleSave();
    for (const fn of this.listeners) {
      try {
        fn(info);
      } catch (e) {
        host.log.error("listener failed", e);
      }
    }
  }

  _scheduleSave() {
    if (!this._loaded || this.remote) return;
    this.rev = Math.max(Date.now(), (this.rev || 0) + 1);
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 250);
  }

  async flush() {
    clearTimeout(this._timer);
    this._timer = null;
    // keep only the last 400 days
    const keys = Object.keys(this.days).sort();
    while (keys.length > 400) delete this.days[keys.shift()];
    try {
      await host.save(this.data());
    } catch (e) {
      host.log.error("save failed", e);
    }
  }
}
