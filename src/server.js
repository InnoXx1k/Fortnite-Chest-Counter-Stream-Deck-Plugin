import http from "node:http";
import { effectiveLang } from "./lang.js";
import { streamDeck } from "@elgato/streamdeck";
import statsHtml from "./stats.html";
import overlayHtml from "./overlay.html";
import soundJs from "./sound-lib.txt";
import { TREASURES } from "./rewards.js";
import { dayKey } from "./time.js";
import { demoSnapshot, lastDemoData } from "./demo.js";
import { wrapped, wrappedPeriods, periodRange } from "./wrapped.js";

const pad = (n) => String(n).padStart(2, "0");
const stamp = (t) => { const d = new Date(t); return `${dayKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// semicolons + BOM so Excel (also the Czech one) opens it right away
const csv = (rows) => "\ufeff" + rows.map((r) => r.map((v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(";")).join("\r\n") + "\r\n";

const PREFERRED_PORT = 28999;

export class StatsServer {
  constructor(store) {
    this.store = store;
    this.port = 0;
    this.clients = new Set();
    this.server = http.createServer((req, res) => this._handle(req, res));
    store.onChange(() => this.broadcast());
  }

  payload() {
    const s = this.store.snapshot();
    if (this.twitch) s.twitch = this.twitch.view();
    s.lang = effectiveLang(this.store);
    s.langSet = this.store.lang;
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

  start() {
    return new Promise((resolve) => {
      const listen = (port) => {
        const onErr = (e) => {
          if (e.code === "EADDRINUSE" && port !== 0) listen(0);
          else {
            streamDeck.logger.error("stats server failed", e);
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
      setInterval(() => this.clients.forEach((c) => c.write(": ping\n\n")), 20000).unref();
      // a new day / week resets quests even when nothing is pressed
      setInterval(() => this.broadcast(), 60000).unref();
    });
  }

  stop() {
    for (const c of this.clients) c.end();
    this.server.close();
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
      res.end(statsHtml);
    } else if (req.method === "GET" && url === "/sound.js") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
      res.end(soundJs);
    } else if (req.method === "GET" && url === "/overlay") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(overlayHtml);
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
    } else if (req.method === "POST" && (url === "/api/add" || url === "/api/treasure" || url === "/api/game" || url === "/api/import" || url === "/api/twitch" || url === "/api/lang")) {
      const origin = req.headers.origin;
      if (origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) {
        res.writeHead(403).end("forbidden");
        return;
      }
      let body = "";
      req.on("data", (d) => {
        body += d;
        if (body.length > (url === "/api/import" ? 5000000 : 1000)) req.destroy();
      });
      req.on("end", () => {
        let p = {};
        try {
          p = JSON.parse(body) || {};
        } catch {}
        let ok = true;
        if (url === "/api/lang") {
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
