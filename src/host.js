/**
 * What the shared code needs from the program it runs in: a log and a place to keep the data.
 * The Stream Deck plugin points these at the Stream Deck SDK (global settings, plugin log),
 * the desktop app at a JSON file in its own folder. Nothing else in src/ knows which one it is.
 */
export const host = {
  /** "plugin" or "app": when both run, the app keeps the data and the plugin controls it (sync.js) */
  role: "plugin",
  log: {
    error: (...a) => console.error(...a),
    warn: (...a) => console.warn(...a),
  },
  /** Returns the saved data object ({} when there is none). */
  load: async () => ({}),
  /** Saves the whole data object. */
  save: async () => {},
  // Optional, only the desktop app has these (the stats page hides what is missing):
  /** -> { active, list: [{ id, name }] } profiles (solo / duo / squad / other accounts) */
  profiles: null,
  /** ({ cmd: "next" } | { id }) -> boolean picks the tag the next saved game gets (the plugin's Game Tag key while the app keeps the data) */
  setTag: null,
  /** (t, profileId) -> Promise<boolean> moves a saved game to another profile */
  moveGame: null,
  /** -> { soundId: version } effects the user replaced with their own file */
  customSounds: null,
  /** (soundId) -> { file, type } | null */
  soundFile: null,
  /** -> true when a Discord webhook is set */
  discordReady: null,
  /** (pngBuffer, text) -> Promise<boolean> posts the day summary to Discord */
  discord: null,
  /** -> CSS served with the stats page (the plugin's theme; the app lays its CSS over the page itself) */
  statsCss: null,
  /** -> the settings the stats page's Settings tab shows (plugin only; the app has its own panel) */
  settings: null,
  /** ({ cmd, ... }) -> Promise<boolean> changes one of those settings */
  setting: null,
  /** -> the friends' leaderboard: { payload(), command(p), watch(on) } (null = none) */
  friends: null,
};

export function setHost(h) {
  if (h.log) Object.assign(host.log, h.log);
  if (h.load) host.load = h.load;
  if (h.save) host.save = h.save;
  if (h.role === "app" || h.role === "plugin") host.role = h.role;
  for (const k of ["profiles", "setTag", "moveGame", "customSounds", "soundFile", "discordReady", "discord", "statsCss", "settings", "setting", "friends", "onLink"]) if (typeof h[k] === "function") host[k] = h[k];
}
