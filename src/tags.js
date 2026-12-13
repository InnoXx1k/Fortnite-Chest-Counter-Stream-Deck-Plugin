// Game tags (solo / duo / trio / squad / own). Each saved game carries the tag picked while it was played.

export const DEFAULT_TAGS = [
  { id: "main", name: "Solo" },
  { id: "duo", name: "Duo" },
  { id: "trio", name: "Trio" },
  { id: "squad", name: "Squad" },
];
export const MAX_TAGS = 12;

export function cleanTagName(v) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 24);
}

export function newTagId(list) {
  let n = 1;
  while (list.some((p) => p.id === "p" + n)) n++;
  return "p" + n;
}

/** A saved tag list repaired: known ids only, names cleaned, "main" always there, at most 12. */
export function cleanTagList(list) {
  if (!Array.isArray(list) || !list.some((p) => p?.id === "main")) return DEFAULT_TAGS.map((p) => ({ ...p }));
  return list.filter((p) => p && /^(main|duo|trio|squad|p\d{1,3})$/.test(p.id)).map((p) => ({ id: p.id, name: cleanTagName(p.name) || p.id })).slice(0, MAX_TAGS);
}
