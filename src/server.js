import http from "node:http";
import fs from "node:fs";
import { effectiveLang } from "./lang.js";
import { host } from "./host.js";
import statsHtml from "./stats.html";
import overlayHtml from "./overlay.html";
import friendsHtml from "./friends.html";
import soundJs from "./sound-lib.txt";
import sfxReward from "./sfx/reward.mp3";
import sfxBonus from "./sfx/bonus.mp3";
import sfxToken from "./sfx/token.mp3";
const SFX = { reward: sfxReward, bonus: sfxBonus, token: sfxToken };
import { TREASURES } from "./rewards.js";
import { xlsx } from "./xlsx.js";
import { dayKey } from "./time.js";
import { demoSnapshot, lastDemoData } from "./demo.js";
import { wrapped, wrappedPeriods, periodRange } from "./wrapped.js";

const pad = (n) => String(n).padStart(2, "0");
const stamp = (t) => { const d = new Date(t); return `${dayKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// semicolons + BOM so Excel (also the Czech one) opens it right away
const csv = (rows) => "\ufeff" + rows.map((r) => r.map((v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(";")).join("\r\n") + "\r\n";

export const PREFERRED_PORT = 28999;

export class StatsServer {
  constructor(store) {
    this.store = store;
    this.port = 0;
    this.clients = new Set();
    this.friendClients = new Set();
    this.server = http.createServer((req, res) => this._handle(req, res));
    store.onChange(() => this.broadcast());
  }

  payload() {
    const s = this.store.snapshot();
    if (this.twitch) s.twitch = this.twitch.view();
    s.lang = effectiveLang(this.store);
    s.langSet = this.store.lang;
    // desktop app extras (the Stream Deck plugin has none of these)
    try { s.profiles = host.profiles ? host.profiles() : null; } catch { s.profiles = null; }
    try { s.discord = host.discordReady ? !!host.discordReady() : null; } catch { s.discord = null; }
    // plugin extras: its Settings tab and the friends' leaderboard
    try { s.settings = host.settings ? host.settings() : null; } catch { s.settings = null; }
    s.friends = !!(host.friends && host.friends());
    return s;
  }

  /** The optional Twitch chat integration; its status goes to the dashboard live. */
  setTwitch(tw) {
    this.twitch = tw;
    tw.onStatus(() => this.broadcast());
  }

  broadcast() {
    if (!this.clients.size) return;
    const msg = `data: ${JSON.stringify(this.payload())}\n\n`;
    for (const c of this.clients) c.write(msg);
  }

  /** The friends' leaderboard changed: send it to every open leaderboard page. */
  friendsBroadcast() {
    const f = host.friends && host.friends();
    if (!f || !this.friendClients.size) return;
    const msg = `data: ${JSON.stringify(f.payload())}\n\n`;
    for (const c of this.friendClients) c.write(msg);
  }

  start() {
    if (!this._timers) {
      this._timers = true;
      setInterval(() => [...this.clients, ...this.friendClients].forEach((c) => c.write(": ping\n\n")), 20000).unref();
      // a new day / week resets quests even when nothing is pressed
      setInterval(() => this.broadcast(), 60000).unref();
    }
    return new Promise((resolve) => {
      const listen = (port) => {
        const onErr = (e) => {
          if (e.code === "EADDRINUSE" && port !== 0) listen(0);
          else {
            host.log.error("stats server failed", e);
            resolve(0);
          }
        };
        this.server.once("error", onErr);
        this.server.listen(port, "127.0.0.1", () => {
          this.server.off("error", onErr);
          this.port = this.server.address().port;
          resolve(this.port);
        });
      };
      listen(PREFERRED_PORT);
    });
  }

  stop() {
    for (const c of [...this.clients, ...this.friendClients]) c.end();
    this.clients.clear();
    this.friendClients.clear();
    return new Promise((resolve) => {
      if (!this.server.listening) return resolve();
      this.server.close(() => resolve());
      this.server.closeAllConnections?.();
    });
  }

  /** Backup / export downloads: ?format=json (full backup), csv (games), drops (treasures). */
  _export(req, res) {
    const format = new URL(req.url, "http://x").searchParams.get("format") || "json";
    const day = dayKey();
    const cs = effectiveLang(this.store) === "cs";
    const name = (cat) => TREASURES.find((c) => c.id === cat)?.[cs ? "cs" : "en"] || cat;
    let body, type, file;
    if (format === "csv") {
      const st = this.store;
      const rows = [cs ? ["datum", "chestky", "délka (min)", "poklady"] : ["date", "chests", "length (min)", "treasures"]];
      for (const g of st.games) {
        const drops = st.treasures.filter((x) => x.game === g.t).map((x) => name(x.id));
        rows.push([stamp(g.t), g.n, g.d ? Math.round(g.d / 6000) / 10 : "", drops.join(", ")]);
      }
      body = csv(rows); type = "text/csv; charset=utf-8"; file = `chestcounter-${cs ? "hry" : "games"}-${day}.csv`;
    } else if (format === "xlsx") {
      // one Excel file: games, days and treasures (with the tag names the app gives)
      const st = this.store;
      let tags = {};
      try { for (const p of (host.profiles && host.profiles().list) || []) tags[p.id] = p.name; } catch {}
      const games = [cs ? ["Konec hry", "Chestky", "Délka (min)", "Chestek/min", "Tag", "Poznámka", "Poklady"] : ["Game ended", "Chests", "Length (min)", "Chests/min", "Tag", "Note", "Treasures"]];
      for (const g of [...st.games].reverse()) {
        const drops = st.treasures.filter((x) => x.game === g.t).map((x) => name(x.id));
        const min = g.d ? Math.round(g.d / 6000) / 10 : "";
        games.push([{ date: g.t }, g.n, min, g.d >= 60000 ? Math.round((g.n / (g.d / 60000)) * 100) / 100 : "", tags[g.tag] || g.tag || "", g.note || "", drops.join(", ")]);
      }
      const days = [cs ? ["Den", "Chestky"] : ["Day", "Chests"]];
      for (const d of Object.keys(st.days).sort().reverse()) { const [y, m, dd] = d.split("-").map(Number); days.push([{ date: new Date(y, m - 1, dd).getTime(), dayOnly: true }, st.days[d]]); }
      const drops = [cs ? ["Kdy", "Poklad", "Chestka č.", "Hra"] : ["When", "Treasure", "Chest #", "Game"]];
      for (const x of [...st.treasures].reverse()) drops.push([{ date: x.t }, name(x.id), x.chest, x.game > 0 ? { date: x.game } : x.game === -1 ? (cs ? "aktuální" : "current") : ""]);
      body = xlsx([
        { name: cs ? "Hry" : "Games", rows: games, widths: [18, 10, 12, 12, 12, 30, 40] },
        { name: cs ? "Dny" : "Days", rows: days, widths: [14, 10] },
        { name: cs ? "Poklady" : "Treasures", rows: drops, widths: [18, 30, 12, 18] },
      ]);
      type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"; file = `chestcounter-${day}.xlsx`;
    } else if (format === "drops") {
      const rows = [cs ? ["datum", "poklad", "chestka č.", "ve hře"] : ["date", "treasure", "chest #", "in game"]];
      for (const x of this.store.treasures) rows.push([stamp(x.t), name(x.id), x.chest, x.game > 0 ? stamp(x.game) : x.game === -1 ? (cs ? "aktuální" : "current") : ""]);
      body = csv(rows); type = "text/csv; charset=utf-8"; file = `chestcounter-${cs ? "poklady" : "treasures"}-${day}.csv`;
    } else {
      body = JSON.stringify({ app: "chestcounter", version: 1, exported: new Date().toISOString(), data: (({ twitch, ...d }) => d)(this.store.data()) }, null, 1);
      type = "application/json; charset=utf-8"; file = `chestcounter-${cs ? "zaloha" : "backup"}-${day}.json`;
    }
    res.writeHead(200, { "content-type": type, "content-disposition": `attachment; filename="${file}"`, "cache-control": "no-store" });
    res.end(body);
  }

  _hostOk(req) {
    const h = String(req.headers.host || "");
    return /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(h);
  }

  _handle(req, res) {
    if (!this._hostOk(req)) {
      res.writeHead(403).end("forbidden");
      return;
    }
    const url = (req.url || "/").split("?")[0];
    if (req.method === "GET" && (url === "/" || url === "/index.html")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      let css = "";
      try { css = host.statsCss ? host.statsCss() || "" : ""; } catch {}
      res.end(css ? statsHtml.replace("</head>", `<style id="theme">${css}</style>\n</head>`) : statsHtml);
    } else if (req.method === "GET" && url === "/sound.js") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
      let custom = {};
      try { custom = (host.customSounds && host.customSounds()) || {}; } catch {}
      res.end(soundJs + `\nif(window.CCSound&&CCSound.custom)CCSound.custom(${JSON.stringify(custom)});\n`);
    } else if (req.method === "GET" && /^\/sfx\/[a-z]+\.mp3$/.test(url) && SFX[url.slice(5, -4)]) {
      // built-in treasure sounds
      const buf = Buffer.from(SFX[url.slice(5, -4)]);
      res.writeHead(200, { "content-type": "audio/mpeg", "content-length": buf.length, "cache-control": "max-age=86400" });
      res.end(buf);
    } else if (req.method === "GET" && url.startsWith("/sounds/")) {
      // the user's own sound files (desktop app)
      const id = url.slice(8);
      let f = null;
      try { f = /^[a-z]{2,12}$/.test(id) && host.soundFile ? host.soundFile(id) : null; } catch {}
      if (!f) { res.writeHead(404).end("not found"); return; }
      fs.readFile(f.file, (err, buf) => {
        if (err) { res.writeHead(404).end("not found"); return; }
        res.writeHead(200, { "content-type": f.type, "cache-control": "no-store" });
        res.end(buf);
      });
    } else if (req.method === "GET" && url === "/overlay") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(overlayHtml);
    } else if (req.method === "GET" && url === "/friends") {
      if (!(host.friends && host.friends())) { res.writeHead(404).end("not found"); return; }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(friendsHtml);
    } else if (req.method === "GET" && url === "/api/friends/events") {
      const f = host.friends && host.friends();
      if (!f) { res.writeHead(404).end("not found"); return; }
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      res.write(`retry: 2000\ndata: ${JSON.stringify(f.payload())}\n\n`);
      this.friendClients.add(res);
      // the leaderboard is only loaded while a page shows it
      if (this.friendClients.size === 1) f.watch(true);
      req.on("close", () => {
        this.friendClients.delete(res);
        if (!this.friendClients.size) f.watch(false);
      });
    } else if (req.method === "GET" && url === "/api/export") {
      this._export(req, res);
    } else if (req.method === "GET" && url === "/api/wrapped") {
      // Wrapped: stats for a month, a year or any from..to range (from=YYYY-MM-DD&to=YYYY-MM-DD)
      const q = new URLSearchParams((req.url || "").split("?")[1] || "");
      const data = q.get("demo") === "1" ? lastDemoData() : this.store.data();
      const periods = wrappedPeriods(data);
      const range = periodRange(q.get("p") || periods.months[0], q.get("from"), q.get("to"));
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify({ periods, range, w: range ? wrapped(data, range.from, range.to) : null }));
    } else if (req.method === "GET" && url === "/api/demo") {
      // preview mode: random data from a throwaway store, nothing is saved
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify(demoSnapshot()));
    } else if (req.method === "GET" && url === "/api/hello") {
      // lets the plugin and the desktop app find each other (sync.js)
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify({ app: "chestcounter", role: host.role }));
    } else if (req.method === "POST" && url === "/api/handover") {
      // the desktop app asks a running plugin for the port; never from a web page (those send an Origin)
      if (req.headers.origin || host.role !== "plugin" || !this.onHandover) { res.writeHead(403).end("forbidden"); return; }
      req.resume();
      res.writeHead(204).end();
      setTimeout(() => this.onHandover(), 50);
    } else if (req.method === "POST" && url === "/api/link") {
      // the plugin became the app's remote and hands in its own data, so nothing it counted alone gets lost
      if (req.headers.origin || host.role !== "app" || !host.onLink) { req.resume(); res.writeHead(403).end("forbidden"); return; }
      let body = "";
      req.on("data", (d) => { body += d; if (body.length > 8000000) req.destroy(); });
      req.on("end", () => {
        let p = null;
        try { p = JSON.parse(body); } catch {}
        if (!p || typeof p !== "object") { res.writeHead(400).end(); return; }
        Promise.resolve()
          .then(() => host.onLink(p))
          .then((r) => res.writeHead(r === false ? 400 : 204).end(), (e) => { host.log.warn("link", e); res.writeHead(500).end(); });
      });
    } else if (req.method === "GET" && url === "/api/state") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify(this.payload()));
    } else if (req.method === "GET" && url === "/api/events") {
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-store",
        connection: "keep-alive",
      });
      res.write(`retry: 2000\ndata: ${JSON.stringify(this.payload())}\n\n`);
      this.clients.add(res);
      req.on("close", () => this.clients.delete(res));
    } else if (req.method === "POST" && (url === "/api/add" || url === "/api/treasure" || url === "/api/game" || url === "/api/import" || url === "/api/twitch" || url === "/api/lang" || url === "/api/seasons" || url === "/api/discord" || url === "/api/settings" || url === "/api/friends" || url === "/api/tag")) {
      const origin = req.headers.origin;
      if (origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) {
        res.writeHead(403).end("forbidden");
        return;
      }
      let body = "";
      req.on("data", (d) => {
        body += d;
        if (body.length > (url === "/api/import" || url === "/api/discord" || url === "/api/settings" ? 8000000 : url === "/api/seasons" ? 10000 : 1000)) req.destroy();
      });
      req.on("end", () => {
        let p = {};
        try {
          p = JSON.parse(body) || {};
        } catch {}
        let ok = true;
        if (url === "/api/discord") {
          const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(p.png || ""));
          if (!m || !host.discord) { res.writeHead(400).end(); return; }
          Promise.resolve(host.discord(Buffer.from(m[1], "base64"), String(p.text || "").slice(0, 300)))
            .then((r) => res.writeHead(r ? 204 : 502).end(), () => res.writeHead(502).end());
          return;
        }
        if (url === "/api/settings") {
          if (!host.setting) { res.writeHead(400).end(); return; }
          Promise.resolve(host.setting(p)).then((r) => res.writeHead(r ? 204 : 400).end(), (e) => { host.log.warn("setting", e); res.writeHead(400).end(); });
          return;
        }
        if (url === "/api/tag") {
          if (!host.setTag) { res.writeHead(400).end(); return; }
          Promise.resolve(host.setTag(p)).then((r) => res.writeHead(r ? 204 : 400).end(), (e) => { host.log.warn("tag", e); res.writeHead(400).end(); });
          return;
        }
        if (url === "/api/friends") {
          const f = host.friends && host.friends();
          if (!f) { res.writeHead(400).end(); return; }
          f.command(p);
          res.writeHead(204).end();
          return;
        }
        if (url === "/api/game" && p.cmd === "move") {
          if (!host.moveGame) { res.writeHead(400).end(); return; }
          Promise.resolve(host.moveGame(p.t, String(p.to || ""))).then((r) => res.writeHead(r ? 204 : 400).end(), () => res.writeHead(400).end());
          return;
        }
        if (url === "/api/seasons") {
          ok = Array.isArray(p.seasons) && this.store.setSeasons(p.seasons);
        } else if (url === "/api/lang") {
          ok = p.lang === "cs" || p.lang === "en" || p.lang === "";
          if (ok) this.store.setLang(p.lang);
        } else if (url === "/api/twitch") {
          const tw = this.twitch;
          if (!tw) ok = false;
          else if (p.cmd === "login") tw.login();
          else if (p.cmd === "lang") ok = tw.setLang(p.lang);
          else if (p.cmd === "cancel") { tw.stopLogin(); tw._status(); }
          else if (p.cmd === "logout") tw.logout();
          else if (p.cmd === "features") tw.setFeatures(p.features);
          else if (p.cmd === "clientId") ok = tw.setClientId(p.clientId);
          else ok = false;
        } else if (url === "/api/import") {
          ok = this.store.importData(p);
        } else if (url === "/api/add") {
          const delta = Number(p.delta);
          if (delta === 1 || delta === -1) this.store.add(delta);
        } else if (url === "/api/game") {
          if (p.cmd === "edit") ok = this.store.editGame(p.t, Number(p.delta));
          else if (p.cmd === "set") ok = this.store.setGameCount(p.t, p.n);
          else if (p.cmd === "delete") ok = this.store.deleteGame(p.t);
          else if (p.cmd === "end") ok = this.store.endGame();
          else if (p.cmd === "note") ok = this.store.setGameNote(p.t, p.note);
          else if (p.cmd === "season") ok = this.store.setGameSeason(p.t, p.season);
          else if (p.cmd === "tag") {
            let list = [];
            try { list = host.profiles ? host.profiles().list.map((x) => x.id) : []; } catch {}
            const tag = String(p.tag || "");
            ok = (tag === "" || list.includes(tag)) && this.store.setGameTag(p.t, tag);
          }
          else ok = false;
        } else if (p.cmd === "log") ok = this.store.logTreasure(p.id, p.game);
        else if (p.cmd === "undo") ok = this.store.undoTreasure(p.id, p.game);
        else if (p.cmd === "odds") ok = this.store.setOdds(p.id, p.odds);
        else if (p.cmd === "orphans") this.store.deleteOrphanTreasures();
        else ok = false;
        res.writeHead(ok ? 204 : 400).end();
      });
    } else {
      res.writeHead(404).end("not found");
    }
  }
}
