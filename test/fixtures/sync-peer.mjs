// One side of the sync test: a Deck with a file for data, as the plugin or the desktop app.
// argv: role dataFile. Commands come on stdin as JSON lines, state goes to stdout.
import fs from "node:fs";
import readline from "node:readline";
import { setHost } from "../../src/host.js";
import { Deck } from "../../src/deck.js";

const [role, file] = process.argv.slice(2);
const read = () => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return {}; } };
let linked = [];
// the app's tags (as in the desktop app); NO_TAG_API plays an app before 1.6.4
const tags = { active: "solo", list: [{ id: "solo", name: "Solo" }, { id: "duo", name: "Duo" }, { id: "squad", name: "Squad" }] };
setHost({
  profiles: role === "app" ? () => tags : undefined,
  setTag: role === "app" && !process.env.NO_TAG_API ? (p) => {
    const i = tags.list.findIndex((t) => t.id === tags.active);
    const id = p.cmd === "next" ? tags.list[(i + 1) % tags.list.length].id : String(p.id || "");
    if (!tags.list.some((t) => t.id === id)) return false;
    tags.active = id;
    return true;
  } : undefined,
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
  if (c.cmd === "nextTag") out({ nextTag: true, ok: await deck.sync.nextTag(), tags: await deck.sync.tags() });
  if (c.cmd === "quit") { await deck.store.flush(); deck.stop(); process.exit(0); }
});
