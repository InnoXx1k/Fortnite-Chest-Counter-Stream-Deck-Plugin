import streamDeck, { SingletonAction } from "@elgato/streamdeck";
import { setHost } from "./host.js";
import { Deck } from "./deck.js";
import { Extras } from "./extras.js";
import { svgDataUrl, tagSvg, timerSvg, minusSvg } from "./image.js";

// Stream Deck side of the plugin: the shared logic lives in deck.js, this file only connects it
// to real Stream Deck keys, their settings and the property inspector.

const UUID_COUNTER = "com.fonko.chestcounter.counter";
const UUID_STATS = "com.fonko.chestcounter.stats";
const UUID_TREASURE = "com.fonko.chestcounter.treasure";
const UUID_TAG = "com.fonko.chestcounter.tag";
const UUID_TIMER = "com.fonko.chestcounter.timer";
const UUID_MINUS = "com.fonko.chestcounter.minus";

// the shared code keeps its data in Stream Deck's global settings and logs to the plugin log
setHost({
  log: { error: (m, e) => streamDeck.logger.error(m, e), warn: (m, e) => streamDeck.logger.warn(m, e) },
  load: async () => (await streamDeck.settings.getGlobalSettings()) || {},
  save: (d) => streamDeck.settings.setGlobalSettings(d),
});

const treasureIds = new Map(); // action id -> treasure id

const deck = new Deck({
  counterKeys: () => [...counterAction.actions].filter((a) => a.isKey()),
  treasureKeys: () => [...treasureAction.actions].filter((a) => a.isKey()),
  treasureOf: (action) => treasureIds.get(action.id),
  openUrl: (url) => streamDeck.system.openUrl(url),
  onState: (state) => streamDeck.ui.sendToPropertyInspector({ type: "state", ...state }).catch(() => {}),
});

// tags, looks, own sounds, Discord, backups and friends: the stats page's Settings tab (extras.js)
const extras = new Extras(deck, () => paintTags());
setHost(extras.hooks());

// ---- tag key: shows the tag the next saved game gets, a press picks the next one ----

const tagImg = new Map(); // action id -> what it shows
// while the desktop app keeps the data, the key shows and switches the app's tag ({ active, list })
let appTags = null, appTagsBusy = false, appTagsAgain = false;
function tagName() {
  if (deck.sync) return appTags?.list.find((t) => t.id === appTags.active)?.name || "";
  return extras.tagName;
}
async function refreshAppTags() {
  if (!deck.sync || ![...tagAction.actions].length) { appTags = null; return paintTags(); }
  if (appTagsBusy) { appTagsAgain = true; return; }
  appTagsBusy = true;
  try { appTags = (await deck.sync.tags()) || appTags; } catch {} finally { appTagsBusy = false; }
  await paintTags();
  if (appTagsAgain) { appTagsAgain = false; await refreshAppTags(); }
}
async function paintTag(action) {
  const img = svgDataUrl(tagSvg(tagName(), deck.isCs() ? "další ▸" : "next ▸"));
  if (tagImg.get(action.id) === img) return;
  tagImg.set(action.id, img);
  await action.setImage(img);
}
async function paintTags() {
  for (const a of tagAction.actions) if (a.isKey()) await paintTag(a).catch(() => {});
}
deck.store.onChange((info) => {
  // the app's data came in (its tag may have changed there too), or the plugin keeps the data again
  if (deck.sync) { if (info.remote || info.lang) refreshAppTags(); }
  else { appTags = null; paintTags(); }
});

class TagAction extends SingletonAction {
  manifestId = UUID_TAG;

  async onWillAppear(ev) {
    tagImg.delete(ev.action.id);
    if (ev.action.isKey()) await paintTag(ev.action);
    if (deck.sync) refreshAppTags();
  }

  async onWillDisappear(ev) {
    tagImg.delete(ev.action.id);
  }

  async onKeyDown(ev) {
    // while the desktop app keeps the data, the app's tag is switched (an app before 1.6.4 can't: alert)
    if (deck.sync) {
      if (await deck.sync.nextTag()) await refreshAppTags();
      else await ev.action.showAlert();
    } else extras.nextTag();
  }
}

// ---- game timer key: how long the current game runs, and chests per minute ----

function clock(ms) {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
const timerImg = new Map();
let timerTick = null;
async function paintTimers() {
  const st = deck.store, cs = deck.isCs();
  const running = st.gameStart > 0;
  const pace = st.pace().now;
  const sub = !running ? (cs ? "žádná hra" : "no game") : pace == null ? "– / min" : pace.toFixed(1).replace(".", cs ? "," : ".") + " / min";
  const img = svgDataUrl(timerSvg(running ? clock(Date.now() - st.gameStart) : "0:00", sub, running));
  for (const a of timerAction.actions) {
    if (!a.isKey() || timerImg.get(a.id) === img) continue;
    timerImg.set(a.id, img);
    await a.setImage(img).catch(() => {});
  }
}

class TimerAction extends SingletonAction {
  manifestId = UUID_TIMER;

  async onWillAppear(ev) {
    timerImg.delete(ev.action.id);
    if (!timerTick) timerTick = setInterval(() => paintTimers(), 1000);
    await paintTimers();
  }

  async onWillDisappear(ev) {
    timerImg.delete(ev.action.id);
    if (![...timerAction.actions].some((a) => a.id !== ev.action.id)) {
      clearInterval(timerTick);
      timerTick = null;
    }
  }
}

// ---- remove chest key: −1 in the current game (with the desktop app running, in the app) ----

const minusImg = new Map();
async function paintMinus() {
  const cs = deck.isCs(), n = deck.store.game;
  const img = svgDataUrl(minusSvg(cs ? `ve hře: ${n}` : `this game: ${n}`));
  for (const a of minusAction.actions) {
    if (!a.isKey() || minusImg.get(a.id) === img) continue;
    minusImg.set(a.id, img);
    await a.setImage(img).catch(() => {});
  }
}
deck.store.onChange(() => paintMinus());

class MinusAction extends SingletonAction {
  manifestId = UUID_MINUS;

  async onWillAppear(ev) {
    minusImg.delete(ev.action.id);
    await paintMinus();
  }

  async onWillDisappear(ev) {
    minusImg.delete(ev.action.id);
  }

  async onKeyDown(ev) {
    // an empty game can't lose a chest
    if (deck.store.game <= 0) await ev.action.showAlert();
    else deck.store.add(-1);
  }
}

class CounterAction extends SingletonAction {
  manifestId = UUID_COUNTER;

  async onWillAppear(ev) {
    if (ev.action.isKey()) await deck.counterShown(ev.action);
  }

  async onWillDisappear(ev) {
    deck.counterHidden(ev.action);
  }

  async onKeyDown(ev) {
    deck.counterDown(ev.action);
  }

  async onKeyUp(ev) {
    deck.counterUp(ev.action);
  }

  async onPropertyInspectorDidAppear() {
    deck.pushState();
  }

  async onSendToPlugin(ev) {
    await deck.command(ev.payload || {});
  }
}

class TreasureAction extends SingletonAction {
  manifestId = UUID_TREASURE;

  async onPropertyInspectorDidAppear() {
    deck.pushState();
  }

  async onSendToPlugin(ev) {
    if (ev.payload?.cmd === "lang") await deck.command(ev.payload);
    else deck.pushState();
  }

  async onWillAppear(ev) {
    treasureIds.set(ev.action.id, ev.payload.settings?.treasure || "gizmo");
    if (ev.action.isKey()) await deck.treasureShown(ev.action);
  }

  async onWillDisappear(ev) {
    treasureIds.delete(ev.action.id);
    deck.treasureHidden(ev.action);
  }

  async onDidReceiveSettings(ev) {
    treasureIds.set(ev.action.id, ev.payload.settings?.treasure || "gizmo");
    if (ev.action.isKey()) await deck.treasureShown(ev.action);
  }

  async onKeyDown(ev) {
    deck.treasureDown(ev.action);
  }

  async onKeyUp(ev) {
    deck.treasureUp(ev.action);
  }
}

class StatsAction extends SingletonAction {
  manifestId = UUID_STATS;

  async onKeyDown() {
    await deck.openStats();
  }
}

const counterAction = new CounterAction();
const treasureAction = new TreasureAction();
const tagAction = new TagAction();
const timerAction = new TimerAction();
const minusAction = new MinusAction();
streamDeck.actions.registerAction(counterAction);
streamDeck.actions.registerAction(treasureAction);
streamDeck.actions.registerAction(new StatsAction());
streamDeck.actions.registerAction(tagAction);
streamDeck.actions.registerAction(timerAction);
streamDeck.actions.registerAction(minusAction);

async function main() {
  await streamDeck.connect();
  await deck.start();
}

process.on("exit", () => {
  extras.stop();
  deck.stop();
});
process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));

main().catch((e) => {
  streamDeck.logger.error("fatal", e);
});
