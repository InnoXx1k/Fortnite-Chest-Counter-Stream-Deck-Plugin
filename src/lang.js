/**
 * Plugin language. Stream Deck itself has no Czech, so "automatic" follows the computer's language:
 * Czech (or Slovak) system -> Czech, anything else -> English. The user can pick CZ / EN on the stats page
 * or in the key settings, and that choice is saved.
 */
export function systemLang() {
  let l = "";
  try { l = Intl.DateTimeFormat().resolvedOptions().locale || ""; } catch {}
  if (!/^(cs|sk)/i.test(l)) l = process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || l;
  return /^(cs|sk)/i.test(l) ? "cs" : "en";
}

/** "cs" or "en": the saved choice, otherwise the system language. */
export function effectiveLang(store) {
  return store.lang === "cs" || store.lang === "en" ? store.lang : systemLang();
}
