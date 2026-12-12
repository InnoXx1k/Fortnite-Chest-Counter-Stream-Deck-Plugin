import streamDeck, { SingletonAction } from "@elgato/streamdeck";
import { Store } from "./state.js";
import { HotkeyListener } from "./hotkeys.js";
import { StatsServer } from "./server.js";
import { counterSvg, svgDataUrl, celebrateSvg, treasureSvg, chestTier } from "./image.js";
import { levelFor } from "./rewards.js";
import { TREASURES } from "./rewards.js";
import { PressTracker } from "./press.js";
import { effectiveLang } from "./lang.js";
import { Twitch } from "./twitch.js";

const UUID_COUNTER = "com.fonko.chestcounter.counter";
const UUID_STATS = "com.fonko.chestcounter.stats";
const UUID_TREASURE = "com.fonko.chestcounter.treasure";

const store = new Store();
const server = new StatsServer(store);
const twitch = new Twitch(store, {
  lang: () => (isCs() ? "cs" : "en"),
  treasures: TREASURES,
  level: () => levelFor(store.xp).level,
  log: (m, e) => streamDeck.logger.warn(m, e),
});
server.setTwitch(twitch);
const presses = new PressTracker(Number(process.env.CHEST_HOLD_MS) || 700);

// Tap +1 = one chest. Hold +1 = end the game (saved separately). Tap -1 = take one back.
function plusDown(src) {
  presses.down(src, () => store.add(1), finishGame);
}
function finishGame() {
  // a saved game flashes OK through store.onChange (also when saved from the dashboard)
  if (!store.endGame()) for (const a of counterAction.actions) a.showAlert().catch(() => {});
}
const hotkeys = new HotkeyListener((msg) => {
  const [tag, edge] = msg.split(" ");
  if (tag === "PLUS") {
    if (edge === "D") plusDown("hk:plus");
    else presses.up("hk:plus");
  } else if (edge === "D") store.add(-1);
});

let lastImage = new Map(); // context -> n

const animating = new Set(); // action ids that show the drop celebration right now

/** Plays the drop celebration on every counter key, then shows the count again. */
async function celebrate(id) {
  const cat = TREASURES.find((c) => c.id === id);
  if (!cat) return;
  await flashKeys(cat.color, (cat.scs || cat.cs).toUpperCase(), cat.rare ? 24 : 10, !!cat.rare);
}

let evQueue = Promise.resolve();
/** New best game or a milestone total: a gold flash on the counter keys. */
function celebrateEvent(e) {
  const n = String(e.n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const cs = isCs();
  const RL = cs ? { game: "REKORD", day: "DEN", week: "TÝDEN", loot: "POKLADY", pace: "TEMPO" } : { game: "RECORD", day: "DAY", week: "WEEK", loot: "LOOT", pace: "PACE" };
  const v = e.rec === "pace" ? String(e.n).replace(".", cs ? "," : ".") : n;
  const label = e.kind === "record" ? RL[e.rec || "game"] + " " + v : n + "!";
  return flashKeys("#facc15", label, 18, true);
}

function isCs() {
  return effectiveLang(store) === "cs";
}

async function flashKeys(color, label, frames, rare) {
  const cat = { color };
  const keys = [...counterAction.actions].filter((a) => a.isKey() && !animating.has(a.id));
  for (const a of keys) animating.add(a.id);
  for (let f = 0; f < frames; f++) {
    const img = svgDataUrl(celebrateSvg(cat.color, label, f, rare));
    for (const a of keys) a.setImage(img).catch(() => {});
    await new Promise((r) => setTimeout(r, 120));
  }
  for (const a of keys) {
    animating.delete(a.id);
    lastImage.delete(a.id);
    await paint(a);
  }
}

async function paint(action) {
  if (!action.isKey() || !store._loaded || animating.has(action.id)) return;
  const n = store.game;
  const tier = chestTier(levelFor(store.xp).level);
  const k = n + ":" + tier;
  if (lastImage.get(action.id) === k) return;
  lastImage.set(action.id, k);
  await action.setImage(svgDataUrl(counterSvg(n, tier)));
}

async function paintAll() {
  for (const a of counterAction.actions) await paint(a);
}

function piState() {
  const snap = store.snapshot();
  return {
    total: store.total,
    game: store.game,
    games: store.games.length,
    today: store.today,
    session: store.session,
    hotkeys: store.hotkeys,
    hotkeyStatus: hotkeys.status,
    platform: process.platform,
    port: server.port,
    tokens: store.tokens,
    tokenUntil: snap.treasure.tokenUntil,
    treasures: snap.treasure.anyFound,
    level: snap.level.level,
    questsDone: snap.quests.filter((q) => q.done).length,
    questsAll: snap.quests.length,
    lang: effectiveLang(store),
    langSet: store.lang,
  };
}

function pushPI() {
  streamDeck.ui.sendToPropertyInspector({ type: "state", ...piState() }).catch(() => {});
}

class CounterAction extends SingletonAction {
  manifestId = UUID_COUNTER;

  async onWillAppear(ev) {
    lastImage.delete(ev.action.id);
    await paint(ev.action);
  }

  async onWillDisappear(ev) {
    lastImage.delete(ev.action.id);
  }

  async onKeyDown(ev) {
    plusDown("sd:" + ev.action.id);
  }

  async onKeyUp(ev) {
    presses.up("sd:" + ev.action.id);
  }

  async onPropertyInspectorDidAppear() {
    pushPI();
  }

  async onSendToPlugin(ev) {
    const p = ev.payload || {};
    switch (p.cmd) {
      case "get":
        break;
      case "setHotkey":
        store.setHotkey(p.which, p.hotkey);
        break;
      case "reset":
        store.reset();
        break;
      case "openStats":
        await openStats();
        break;
      case "lang":
        store.setLang(p.lang);
        break;
    }
    pushPI();
  }
}

// Treasure key: tap = log that treasure in the current game, hold = take the last one back.
const treasureIds = new Map(); // action id -> treasure id
const treasureImg = new Map(); // action id -> last image key

function treasureOf(action) {
  const id = treasureIds.get(action.id);
  return TREASURES.find((c) => c.id === id) || TREASURES.find((c) => c.id === "gizmo");
}

async function paintTreasure(action) {
  if (!action.isKey() || !store._loaded) return;
  const cat = treasureOf(action);
  const found = store.treasures.filter((x) => x.id === cat.id).length;
  const cs = isCs();
  let count, sub = "";
  if (cat.token) count = found ? (cs ? "PADL" : "GOT IT") : (cs ? "NEPADL" : "NOT YET");
  else if (cat.items) count = `${found} / ${cat.items}`;
  else count = "×" + found;
  const full = !!cat.items && found >= cat.items;
  const label = (cs ? cat.scs || cat.cs : cat.sen || cat.en).toUpperCase();
  const n = store.odds[cat.id] || cat.odds;
  const odds = "1:" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const k = [cat.id, count, full, label, odds].join("|");
  if (treasureImg.get(action.id) === k) return;
  treasureImg.set(action.id, k);
  await action.setImage(svgDataUrl(treasureSvg(cat.color, label, count, sub, full, odds)));
}

async function paintTreasures() {
  for (const a of treasureAction.actions) await paintTreasure(a);
}

class TreasureAction extends SingletonAction {
  manifestId = UUID_TREASURE;

  async onPropertyInspectorDidAppear() {
    pushPI();
  }

  async onSendToPlugin(ev) {
    if (ev.payload?.cmd === "lang") store.setLang(ev.payload.lang);
    pushPI();
  }

  async onWillAppear(ev) {
    treasureIds.set(ev.action.id, ev.payload.settings?.treasure || "gizmo");
    treasureImg.delete(ev.action.id);
    await paintTreasure(ev.action);
  }

  async onWillDisappear(ev) {
    treasureIds.delete(ev.action.id);
    treasureImg.delete(ev.action.id);
  }

  async onDidReceiveSettings(ev) {
    treasureIds.set(ev.action.id, ev.payload.settings?.treasure || "gizmo");
    treasureImg.delete(ev.action.id);
    await paintTreasure(ev.action);
  }

  async onKeyDown(ev) {
    const action = ev.action;
    const cat = treasureOf(action);
    presses.down(
      "tr:" + action.id,
      () => {
        if (!store.logTreasure(cat.id)) action.showAlert().catch(() => {});
      },
      () => {
        if (store.undoTreasure(cat.id)) action.showOk().catch(() => {});
        else action.showAlert().catch(() => {});
      },
    );
  }

  async onKeyUp(ev) {
    presses.up("tr:" + ev.action.id);
  }
}

class StatsAction extends SingletonAction {
  manifestId = UUID_STATS;

  async onKeyDown() {
    await openStats();
  }
}

async function openStats() {
  if (!server.port) await server.start();
  await streamDeck.system.openUrl(`http://127.0.0.1:${server.port}/`);
}

const counterAction = new CounterAction();
const treasureAction = new TreasureAction();
streamDeck.actions.registerAction(counterAction);
streamDeck.actions.registerAction(treasureAction);
streamDeck.actions.registerAction(new StatsAction());

store.onChange((info) => {
  paintAll();
  paintTreasures();
  for (const e of info.events || (info.event ? [info.event] : [])) evQueue = evQueue.then(() => celebrateEvent(e)).catch(() => {});
  try { twitch.onChange(info); } catch (e) { streamDeck.logger.warn("twitch", e); }
  // a new achievement, finished quest or logged treasure flashes a check mark on the key
  if (info.treasure) celebrate(info.treasure).catch(() => {});
  else if (info.rewards?.length || info.ended) for (const a of counterAction.actions) a.showOk().catch(() => {});
  if (info.hotkeys) hotkeys.update(store.hotkeys);
  pushPI();
});

async function main() {
  await streamDeck.connect();
  await store.load();
  await server.start();
  hotkeys.update(store.hotkeys);
  await paintAll();
  await paintTreasures();
  twitch.start();
  pushPI();
}

const shutdown = () => {
  presses.clear();
  hotkeys.stop();
  twitch.stop();
  server.stop();
};
process.on("exit", shutdown);
process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));

main().catch((e) => {
  streamDeck.logger.error("fatal", e);
});
