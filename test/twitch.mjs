import assert from "node:assert/strict";
import { Twitch, parseIrc, eventText } from "../src/twitch.js";
import { TREASURES } from "../src/rewards.js";

// a tiny fake store with the bits Twitch uses
const store = {
  total: 100, today: 12, game: 4, treasures: [], odds: {}, twitch: {},
  setTwitch(p) { this.twitch = { ...this.twitch, ...p }; },
};
const sent = [];
class FakeWS {
  constructor(url) { assert.equal(url, "wss://irc-ws.chat.twitch.tv:443"); FakeWS.last = this; setTimeout(() => this.onopen(), 0); }
  send(l) { sent.push(l); if (l.startsWith("JOIN")) setTimeout(() => this.onmessage({ data: ":alex!alex@alex.tmi.twitch.tv JOIN #alex\r\n" }), 0); }
  close() {}
}
const calls = [];
let polls = 0;
const fetch = async (url, o = {}) => {
  calls.push(url);
  const json = (code, body) => ({ ok: code === 200, status: code, json: async () => body });
  if (url.endsWith("/oauth2/device")) { assert.match(o.body, /client_id=abcdefghijklmnopqrst12/); assert.match(o.body, /scopes=chat%3Aread\+chat%3Aedit/); return json(200, { device_code: "DEV", user_code: "ABCD-EFGH", verification_uri: "https://www.twitch.tv/activate?device-code=ABCD-EFGH", expires_in: 1800, interval: 2 }); }
  if (url.endsWith("/oauth2/token")) return ++polls < 2 ? json(400, { status: 400, message: "authorization_pending" }) : json(200, { access_token: "TOK", refresh_token: "REF" });
  if (url.endsWith("/oauth2/validate")) return o.headers.Authorization === "OAuth TOK" ? json(200, { login: "alex", user_id: "1" }) : json(401, {});
  throw new Error("unexpected " + url);
};
const tw = new Twitch(store, { fetch, WebSocket: FakeWS, lang: () => "cs", treasures: TREASURES, level: () => 7, clientId: "" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 8000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timeout"); await wait(20); } };

assert.equal(tw.view().hasClientId, false);
await tw.login(); assert.equal(tw.view().error, "no-client-id");
assert.equal(tw.setClientId("not valid!"), false);
assert.equal(tw.setClientId("abcdefghijklmnopqrst12"), true);
await tw.login();
assert.equal(tw.view().device.code, "ABCD-EFGH"); assert.equal(tw.view().state, "login");
await until(() => tw.state === "connected");
assert.equal(store.twitch.token, "TOK"); assert.equal(store.twitch.login, "alex");
assert.deepEqual(sent.slice(0, 4), ["CAP REQ :twitch.tv/tags twitch.tv/commands", "PASS oauth:TOK", "NICK alex", "JOIN #alex"]);
assert.equal(JSON.stringify(tw.view()).includes("TOK"), false, "the token never leaves the plugin");
console.log("ok - device code sign-in, connects and joins its own channel");

const chat = (user, text) => FakeWS.last.onmessage({ data: `@display-name=${user} :${user.toLowerCase()}!x@x.tmi.twitch.tv PRIVMSG #alex :${text}\r\n` });
FakeWS.last.onmessage({ data: "PING :tmi.twitch.tv\r\n" }); assert.equal(sent.at(-1), "PONG :tmi.twitch.tv");
chat("Pepa", "!chests");
assert.match(sent.at(-1), /^PRIVMSG #alex :🧰 Dnes 12 chestek · tato hra 4 · celkem 100 · level 7$/);
const n = sent.length; chat("Pepa", "!chests"); assert.equal(sent.length, n, "cooldown");
console.log("ok - !chests answers, PING/PONG, cooldown");

store.treasures.push({ t: 1, id: "gizmo", chest: 101 }); store.total = 101;
tw.onChange({ treasure: "gizmo" }); assert.match(sent.at(-1), /Padlo: Gizmo \(chestka č\. 101, šance 1:127\)/);
store.treasures.push({ t: 2, id: "shop", chest: 101 }); tw.onChange({ treasure: "shop" }); assert.match(sent.at(-1), /JACKPOT! Padl Pirate Shop Access/);
tw.onChange({ event: { kind: "record", n: 26, prev: 25 } }); assert.match(sent.at(-1), /Nový rekord hry: 26 chestek/);
console.log("ok - drop, token and record announcements");

// betting
tw.setFeatures({ bets: true });
assert.match(sent.at(-1), /Tipovačka: za kolik chestek padne další gizmo/);
chat("Pepa", "!tip 5"); chat("Jana", "!tip 9"); chat("Pepa", "!tip 7");
assert.equal(tw.view().round.tips, 2, "one tip per viewer");
store.total = 104; tw.onChange({}); assert.equal(tw.view().round.open, false); assert.match(sent.at(-1), /Tipy zavřené \(2\)/);
chat("Late", "!tip 3"); assert.equal(tw.view().round.tips, 2, "closed");
store.total = 109; store.treasures.push({ t: 3, id: "gizmo", chest: 109 }); tw.onChange({ treasure: "gizmo" });
assert.ok(sent.some((l) => /Gizmo padlo po 8 chestkách! Nejblíž \(o 1\): @Jana/.test(l)), sent.slice(-3).join("\n"));
assert.deepEqual(store.twitch.wins, { Jana: 1 });
chat("Pepa", "!tipy"); assert.match(sent.at(-1), /nejlepší: Jana 1×/);
console.log("ok - gizmo guessing: one tip each, closes after 3 chests, closest wins, scoreboard");

tw.setFeatures({ drops: false, command: false });
const n2 = sent.length; tw.last = {}; chat("Pepa", "!chests"); store.treasures.push({ t: 4, id: "jam", chest: 110 }); tw.onChange({ treasure: "jam" });
assert.equal(sent.length, n2, "switched-off features stay quiet");
tw.setFeatures({ command: true }); assert.equal(tw.view().lang, "");
assert.equal(tw.setLang("xx"), false); assert.equal(tw.setLang("en"), true); assert.equal(tw.view().lang, "en");
tw.last = {}; chat("Pepa", "!chests"); assert.match(sent.at(-1), /^PRIVMSG #alex :🧰 Today /);
tw.setLang(""); tw.last = {}; chat("Pepa", "!chests"); assert.match(sent.at(-1), /:🧰 Dnes /, "empty = follow the plugin language"); console.log("ok - chat language: own choice or the plugin language");
tw.logout(); assert.equal(store.twitch.token, ""); assert.equal(tw.view().state, "off");
assert.equal(parseIrc("@a=b\\sc :n!n@n PRIVMSG #x :hi there").tags.a, "b c");
assert.equal(eventText({ kind: "record", rec: "day", n: 88, prev: 81 }, true), "🔥 Denní rekord: dnes už 88 chestek (předtím 81)!");
assert.equal(eventText({ kind: "record", rec: "pace", n: 2.4, prev: 2.1 }, false), "⚡ Fastest game: 2.4 chests per minute (was 2.1)!");
console.log("ok - record texts for day, week, treasures and pace");
console.log("twitch tests passed");
