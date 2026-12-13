// The user's own sound files: any built-in effect can be replaced with an mp3 / wav / ogg file.
// They are copied into the program's own folder (dir/sounds), so they still work if the original moves.
import fs from "node:fs";
import path from "node:path";

export const SOUND_IDS = ["tick", "minus", "drop", "rare", "fanfare", "vehicle", "gold", "token"];
const TYPES = { ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".webm": "audio/webm" };
export const SOUND_EXT = Object.keys(TYPES).map((e) => e.slice(1));
export const SOUND_MAX = 5 * 1024 * 1024;

export function soundPath(dir, id, ext) {
  return path.join(dir, "sounds", id + ext);
}

/** Saves a sound's bytes (ext like ".mp3"). Throws on an unknown id or type or a file over 5 MB. */
export function saveSoundData(dir, id, ext, buf) {
  if (!SOUND_IDS.includes(id) || !TYPES[ext]) throw new Error("bad type");
  if (buf.length > SOUND_MAX) throw new Error("too big");
  fs.mkdirSync(path.join(dir, "sounds"), { recursive: true });
  removeSound(dir, id);
  fs.writeFileSync(soundPath(dir, id, ext), buf);
  return ext;
}

/** Copies a picked file. Returns its extension. */
export function saveSound(dir, id, src) {
  const ext = path.extname(src).toLowerCase();
  if (!TYPES[ext]) throw new Error("bad type");
  if (fs.statSync(src).size > SOUND_MAX) throw new Error("too big");
  return saveSoundData(dir, id, ext, fs.readFileSync(src));
}

export function removeSound(dir, id) {
  for (const ext of Object.keys(TYPES)) { try { fs.unlinkSync(soundPath(dir, id, ext)); } catch {} }
}

export function soundInfo(dir, sounds, id) {
  const ext = sounds?.[id]?.ext;
  if (!ext || !TYPES[ext]) return null;
  const file = soundPath(dir, id, ext);
  return fs.existsSync(file) ? { file, type: TYPES[ext] } : null;
}
