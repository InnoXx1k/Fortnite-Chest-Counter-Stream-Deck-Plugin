// Stream Deck plugin only: what the desktop app keeps in its side panel, here on the stats page's
// Settings tab. Tags, looks (theme + accent), own sounds, Discord webhook, daily backups and the
// friends' leaderboard. The settings live in their own file (plugin.json), next to the own sounds,
// in %APPDATA%\Fortnite Chest Counter Plugin (the plugin folder itself is replaced on every update).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { host } from "./host.js";
import { DEFAULT_TAGS, MAX_TAGS, cleanTagList, cleanTagName, newTagId } from "./tags.js";
import { THEMES, ACCENTS, themeOf, statsCss } from "./theme.js";
import { SOUND_IDS, SOUND_EXT, saveSoundData, removeSound, soundInfo } from "./sounds.js";
import { cleanWebhook, postDiscord } from "./discord.js";
import { writeBackup } from "./backup.js";
import { FriendsHub, friendStats } from "./friends.js";
import { FIREBASE } from "./firebase-config.js";

export const pluginDir = () => path.resolve(process.env.CHESTCOUNTER_PLUGIN_DIR || path.join(process.env.APPDATA || os.homedir(), "Fortnite Chest Counter Plugin"));
export const defaultBackupDir = () => path.join(os.homedir(), "Documents", "Fortnite Chest Counter", "Backups");

/** plugin.json as saved, every value checked. */
export function cleanConfig(c) {
  c = c && typeof c === "object" ? c : {};
  const tags = cleanTagList(c.tags);
  const sounds = {};
  if (c.sounds && typeof c.sounds === "object")
    for (const id of SOUND_IDS) {
      const s = c.sounds[id];
      if (s && SOUND_EXT.includes(String(s.ext).slice(1)) && Number(s.v) > 0) sounds[id] = { ext: s.ext, v: Number(s.v) };
    }
  return {
    tags,
    tag: tags.some((t) => t.id === c.tag) ? c.tag : "main",
    theme: THEMES[c.theme] ? c.theme : "mica",
    accent: ACCENTS[c.accent] ? c.accent : "gold",
    sounds,
    discord: cleanWebhook(c.discord),
    backup: c.backup !== false,
    backupDir: typeof c.backupDir === "string" && path.isAbsolute(c.backupDir) ? c.backupDir : "",
    backupLast: typeof c.backupLast === "string" ? c.backupLast : "",
    friends: c.friends && typeof c.friends === "object" && !Array.isArray(c.friends) ? c.friends : {},
  };
}

export class Extras {
  /**
   * deck: the shared Deck (its store, server and whether the desktop app keeps the data right now)
   * onTag(): the chosen tag or the tag list changed (repaints the tag keys)
   */
  constructor(deck, onTag, dir = pluginDir()) {
    this.deck = deck;
    this.onTag = onTag;
    this.dir = dir;
    this.file = path.join(dir, "plugin.json");
    let saved = null;
    try { saved = JSON.parse(fs.readFileSync(this.file, "utf8")); } catch {}
    this.config = cleanConfig(saved);
    deck.store.gameTag = this.config.tag;
    this.backupTimer = null;
    this.friends = new FriendsHub({
      // tests run against the local Firebase emulator: CHESTCOUNTER_FIREBASE_EMULATOR=127.0.0.1:8085,127.0.0.1:9099
      cfg: process.env.CHESTCOUNTER_FIREBASE_EMULATOR
        ? (([emulator, authEmulator]) => ({ ...FIREBASE, projectId: "demo-cc", emulator, authEmulator }))(process.env.CHESTCOUNTER_FIREBASE_EMULATOR.split(","))
        : FIREBASE,
      conf: this.config.friends,
      save: () => this.save(),
      stats: (name) => friendStats(deck.store, name),
      log: { warn: (m) => host.log.warn(m), info: () => {} },
      onState: () => { deck.server.friendsBroadcast(); deck.server.broadcast(); },
    });
    deck.store.onChange(() => {
      this.friends.changed();
      this._backupSoon();
    });
  }

  /** Everything the shared code asks the plugin for (see host.js). */
  hooks() {
    const c = this.config;
    return {
      profiles: () => ({ active: c.tag, list: c.tags.map((t) => ({ id: t.id, name: t.name })) }),
      customSounds: () => Object.fromEntries(Object.entries(c.sounds).map(([id, v]) => [id, v.v])),
      soundFile: (id) => soundInfo(this.dir, c.sounds, id),
      discordReady: () => !!c.discord,
      discord: (png, text) => (c.discord ? postDiscord(c.discord, png, text) : false),
      statsCss: () => statsCss(themeOf(c)),
      settings: () => this.view(),
      setting: (p) => this.command(p),
      friends: () => this._friendsApi(),
    };
  }

  save() {
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      fs.writeFileSync(this.file + ".tmp", JSON.stringify(this.config, null, 1));
      fs.renameSync(this.file + ".tmp", this.file);
    } catch (e) {
      host.log.error("plugin.json", e);
    }
  }

  /** What the Settings tab shows. */
  view() {
    const c = this.config;
    return {
      tags: c.tags,
      tag: c.tag,
      maxTags: MAX_TAGS,
      theme: c.theme,
      accent: c.accent,
      themes: Object.keys(THEMES),
      accents: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v[0]])),
      sounds: SOUND_IDS.map((id) => ({ id, own: !!c.sounds[id] })),
      soundExt: SOUND_EXT,
      discord: !!c.discord,
      backup: c.backup,
      backupDir: c.backupDir || defaultBackupDir(),
      backupLast: c.backupLast,
      dir: this.dir,
    };
  }

  _changed() {
    this.save();
    this.deck.server.broadcast();
    this.onTag();
  }

  // ---------- tags ----------

  setTag(id) {
    const c = this.config;
    if (!c.tags.some((t) => t.id === id)) return false;
    c.tag = id;
    this.deck.store.gameTag = id;
    this._changed();
    return true;
  }

  /** The tag key: the next tag in the list (after the last one, the first again). */
  nextTag() {
    const { tags, tag } = this.config;
    const i = tags.findIndex((t) => t.id === tag);
    return this.setTag(tags[(i + 1) % tags.length].id);
  }

  get tagName() {
    return this.config.tags.find((t) => t.id === this.config.tag)?.name || "";
  }

  // ---------- the Settings tab's commands ----------

  async command(p) {
    const c = this.config;
    switch (p?.cmd) {
      case "tag":
        return this.setTag(String(p.id || ""));
      case "tagAdd": {
        const name = cleanTagName(p.name);
        if (!name || c.tags.length >= MAX_TAGS) return false;
        c.tags.push({ id: newTagId(c.tags), name });
        break;
      }
      case "tagRename": {
        const t = c.tags.find((x) => x.id === p.id), name = cleanTagName(p.name);
        if (!t || !name) return false;
        t.name = name;
        break;
      }
      case "tagDel": {
        // games keep their tag id; Solo (main) always stays
        if (p.id === "main" || !c.tags.some((t) => t.id === p.id)) return false;
        c.tags = c.tags.filter((t) => t.id !== p.id);
        if (c.tag === p.id) return this.setTag("main");
        break;
      }
      case "tagsReset":
        c.tags = DEFAULT_TAGS.map((t) => ({ ...t }));
        if (!c.tags.some((t) => t.id === c.tag)) return this.setTag("main");
        break;
      case "theme":
        if (!THEMES[p.theme]) return false;
        c.theme = p.theme;
        break;
      case "accent":
        if (!ACCENTS[p.accent]) return false;
        c.accent = p.accent;
        break;
      case "sound": {
        // a file picked on the stats page: { id, ext: "mp3", data: base64 }
        const ext = "." + String(p.ext || "").toLowerCase();
        if (!SOUND_IDS.includes(p.id) || !SOUND_EXT.includes(ext.slice(1)) || typeof p.data !== "string") return false;
        saveSoundData(this.dir, p.id, ext, Buffer.from(p.data, "base64"));
        c.sounds[p.id] = { ext, v: Date.now() };
        break;
      }
      case "soundReset":
        if (!SOUND_IDS.includes(p.id)) return false;
        removeSound(this.dir, p.id);
        delete c.sounds[p.id];
        break;
      case "discord": {
        const u = cleanWebhook(p.url);
        if (p.url && !u) return false;
        c.discord = u;
        break;
      }
      case "backup":
        c.backup = !!p.on;
        break;
      case "backupDir": {
        const d = String(p.dir || "").trim();
        if (d && !path.isAbsolute(d)) return false;
        c.backupDir = d;
        c.backupLast = "";
        this._changed();
        return !!this.backupNow();
      }
      case "backupNow":
        return !!this.backupNow();
      default:
        return false;
    }
    this._changed();
    return true;
  }

  // ---------- daily backups ----------

  /** Today's backup file. Not while the desktop app keeps the data (it makes its own). */
  backupNow() {
    if (this.deck.sync) return null;
    try {
      const file = writeBackup(this.deck.store, this.config.backupDir || defaultBackupDir(), this.deck.isCs(), "");
      this.config.backupLast = new Date().toISOString();
      this.save();
      this.deck.server.broadcast();
      return file;
    } catch (e) {
      host.log.error("backup", e);
      return null;
    }
  }

  // one file per day (the newest 30 stay); today's file is refreshed a minute after the data changes
  _backupSoon() {
    if (!this.config.backup) return;
    clearTimeout(this.backupTimer);
    this.backupTimer = setTimeout(() => {
      const s = this.deck.store;
      if (s.total > 0 || s.games.length) this.backupNow();
    }, Number(process.env.CHESTCOUNTER_BACKUP_MS) || 60000);
    this.backupTimer.unref?.();
  }

  // ---------- friends' leaderboard ----------

  _friendsApi() {
    const hub = this.friends;
    return {
      payload: () => {
        const st = hub.state();
        return { ...st, me: friendStats(this.deck.store, st.name), theme: themeOf(this.config), lang: this.deck.isCs() ? "cs" : "en", back: true };
      },
      command: (p) => this._friendsCommand(p),
      watch: (on) => hub.watch(on),
    };
  }

  _friendsCommand(p) {
    const f = this.friends;
    if (!p || typeof p !== "object") return;
    const c = p.cmd;
    if (c === "name") f.setName(p.name);
    else if (c === "create") { if (p.name !== undefined) f.setName(p.name); f.create(p.group); }
    else if (c === "join") { if (p.name !== undefined) f.setName(p.name); f.join(p.code); }
    else if (c === "select") f.select(String(p.code || ""));
    else if (c === "refresh") f.refresh();
    else if (c === "leave") f.leave(String(p.code || ""));
    else if (c === "leaveAll") f.leaveAll();
    else if (c === "kick") f.kick(String(p.code || ""), String(p.uid || ""));
    else if (c === "rename") f.renameGroup(String(p.code || ""), p.name);
  }

  stop() {
    clearTimeout(this.backupTimer);
    this.friends.stop();
  }
}
