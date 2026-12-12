import streamDeck, { SingletonAction } from "@elgato/streamdeck";
import { setHost } from "./host.js";
import { Deck } from "./deck.js";

// Stream Deck side of the plugin: the shared logic lives in deck.js, this file only connects it
// to real Stream Deck keys, their settings and the property inspector.

const UUID_COUNTER = "com.fonko.chestcounter.counter";
const UUID_STATS = "com.fonko.chestcounter.stats";
const UUID_TREASURE = "com.fonko.chestcounter.treasure";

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
streamDeck.actions.registerAction(counterAction);
streamDeck.actions.registerAction(treasureAction);
streamDeck.actions.registerAction(new StatsAction());

async function main() {
  await streamDeck.connect();
  await deck.start();
}

process.on("exit", () => deck.stop());
process.on("SIGTERM", () => process.exit(0));
process.on("SIGINT", () => process.exit(0));

main().catch((e) => {
  streamDeck.logger.error("fatal", e);
});
