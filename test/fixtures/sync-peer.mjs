// One side of the sync test: a Deck with a file for data, as the plugin or the desktop app.
// argv: role dataFile. Commands come on stdin as JSON lines, state goes to stdout.
import fs from "node:fs";
import readline from "node:readline";
import { setHost } from "../../src/host.js";
import { Deck } from "../../src/deck.js";

const [role, file] = process.argv.slice(2);
const read = () => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return {}; } };
let linked = [];
setHost({
  role,
  log: { error: () => {}, warn: () => {} },
  load: async () => read(),
  save: async (d) => fs.writeFileSync(file, JSON.stringify(d)),
  onLink: role === "app" ? (d) => { linked.push(d); if (process.env.LINK_TAKE && d.total > 0) deck.store.importData(d); return true; } : undefined,
});
const deck = new Deck({ counterKeys: () => [], treasureKeys: () => [], treasureOf: () => "", openUrl: async () => {}, loadHotkeys: () => null });
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");
await deck.start();
out({ ready: true, port: deck.server.port, remote: deck.remoteOf });
readline.createInterface({ input: process.stdin }).on("line", async (l) => {
  const c = JSON.parse(l);
  if (c.cmd === "add") deck.store.add(c.delta);
  if (c.cmd === "end") deck._finishGame();
  if (c.cmd === "flush") await deck.store.flush();
  if (c.cmd === "state") out({ state: true, total: deck.store.total, game: deck.store.game, games: deck.store.games.length, port: deck.server.port, remote: deck.remoteOf, linked: linked.length });
  if (c.cmd === "quit") { await deck.store.flush(); deck.stop(); process.exit(0); }
});
