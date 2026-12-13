// Daily backups: the same file as Export → Backup on the stats page, one per day, the newest 30 kept.
import fs from "node:fs";
import path from "node:path";
import { dayKey } from "./time.js";

const KEEP = 30;

/** Writes today's backup into dir. Returns the file path. */
export function writeBackup(store, dir, cs, tag = "") {
  fs.mkdirSync(dir, { recursive: true });
  const prefix = (cs ? "chestcounter-zaloha-" : "chestcounter-backup-") + (tag ? tag + "-" : "");
  const file = path.join(dir, `${prefix}${dayKey()}.json`);
  const { twitch, ...data } = store.data();
  fs.writeFileSync(file, JSON.stringify({ app: "chestcounter", version: 1, exported: new Date().toISOString(), data }, null, 1));
  // keep the newest 30
  const old = fs.readdirSync(dir).filter((f) => f.startsWith(prefix) && /^\d{4}-\d{2}-\d{2}\.json$/.test(f.slice(prefix.length))).sort((a, b) => b.slice(-15).localeCompare(a.slice(-15)));
  for (const f of old.slice(KEEP)) { try { fs.unlinkSync(path.join(dir, f)); } catch {} }
  return file;
}
