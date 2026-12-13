/** Chest look by level: wood (1-4), gold (5-9), diamond (10+). */
export function chestTier(level) {
  return level >= 10 ? "diamond" : level >= 5 ? "gold" : "wood";
}

const TIERS = {
  wood: { top: "#d39a5c", bot: "#7a4a22", line: "#4a2a10", band: "#5b606b", bandHi: "#8b919c", lock: "#3a3d44", keyhole: "#c9ced6", border: "#c8894a", glow: 0 },
  gold: { top: "#ffe27a", bot: "#e0a21b", line: "#8a5a00", band: "#a56d06", bandHi: "#a56d06", lock: "#5b3a00", keyhole: "#ffd45e", border: "#f5c542", glow: 0 },
  diamond: { top: "#e6fbff", bot: "#2f8fe0", line: "#0e3f7a", band: "#ffffff", bandHi: "#ffffff", lock: "#0e3f7a", keyhole: "#aee9ff", border: "#7dd3fc", glow: 1 },
};

export function counterSvg(n, tier = "gold") {
  const T = TIERS[tier] || TIERS.gold;
  const s = String(n);
  const fs = s.length <= 3 ? 44 : s.length === 4 ? 36 : s.length === 5 ? 30 : 24;
  const planks = tier === "wood"
    ? `<path d="M30 62H114M30 77H114M34 28Q72 18 110 28" stroke="${T.line}" stroke-opacity=".45" stroke-width="2" fill="none"/>`
    : "";
  const facets = tier === "diamond"
    ? `<path d="M28 50L50 14M60 14L40 50M84 14L104 50M94 14L116 46M28 92L48 48M60 92L80 48M92 92L112 52" stroke="#ffffff" stroke-opacity=".35" stroke-width="2"/>
<path d="M118 16l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffffff"/><path d="M22 96l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#e6fbff"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f4a"/><stop offset="1" stop-color="#14162a"/></linearGradient>
<linearGradient id="mat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.top}"/><stop offset="1" stop-color="${T.bot}"/></linearGradient>
${T.glow ? `<radialGradient id="gl" cx="50%" cy="38%" r="55%"><stop offset="0" stop-color="#38bdf8" stop-opacity=".45"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></radialGradient>` : ""}
<clipPath id="lid"><path d="M28 50V40Q28 14 72 14Q116 14 116 40V50Z"/></clipPath>
<clipPath id="body"><rect x="28" y="48" width="88" height="44" rx="6"/></clipPath>
</defs>
<rect x="2" y="2" width="140" height="140" rx="26" fill="url(#bg)"/>
${T.glow ? `<rect x="2" y="2" width="140" height="140" rx="26" fill="url(#gl)"/>` : ""}
<rect x="2" y="2" width="140" height="140" rx="26" fill="none" stroke="${T.border}" stroke-opacity="${T.glow ? 0.8 : 0.45}" stroke-width="${T.glow ? 3 : 2}"/>
<path d="M28 50V40Q28 14 72 14Q116 14 116 40V50Z" fill="url(#mat)" stroke="${T.line}" stroke-width="3" stroke-linejoin="round"/>
<rect x="28" y="48" width="88" height="44" rx="6" fill="url(#mat)" stroke="${T.line}" stroke-width="3"/>
<g clip-path="url(#body)">${planks}${facets}</g><g clip-path="url(#lid)">${tier === "wood" ? planks : facets}</g>
<rect x="42" y="14" width="9" height="78" fill="${T.band}" opacity="${tier === "gold" ? 0.55 : 0.9}"/>
<rect x="93" y="14" width="9" height="78" fill="${T.band}" opacity="${tier === "gold" ? 0.55 : 0.9}"/>
${tier === "wood" ? `<rect x="43.5" y="14" width="2" height="78" fill="${T.bandHi}" opacity=".7"/><rect x="94.5" y="14" width="2" height="78" fill="${T.bandHi}" opacity=".7"/>` : ""}
<line x1="28" y1="49" x2="116" y2="49" stroke="${T.line}" stroke-width="3"/>
<rect x="63" y="41" width="18" height="20" rx="4" fill="${T.lock}" stroke="#1a1208" stroke-opacity=".6" stroke-width="2"/>
<circle cx="72" cy="48.5" r="3" fill="${T.keyhole}"/><rect x="70.8" y="49" width="2.4" height="7" fill="${T.keyhole}"/>
<text x="72" y="${fs > 30 ? 134 : 130}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fs}" fill="#ffffff">${s}</text>
</svg>`;
}

export function svgDataUrl(svg) {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/**
 * One frame of the drop celebration on the key: rays in the treasure's colour turning around a
 * glowing chest, with the treasure's short name. frame = 0..n, rare = brighter and bigger.
 */
export function celebrateSvg(color, label, frame, rare) {
  const rot = (frame * 12) % 360;
  const pulse = 0.55 + 0.45 * Math.abs(Math.sin(frame / 2));
  const rays = [];
  for (let i = 0; i < 12; i++) {
    const a = ((i * 30 + rot) * Math.PI) / 180, b = ((i * 30 + rot + 12) * Math.PI) / 180;
    rays.push(`M72 62L${(72 + 110 * Math.cos(a)).toFixed(1)} ${(62 + 110 * Math.sin(a)).toFixed(1)}L${(72 + 110 * Math.cos(b)).toFixed(1)} ${(62 + 110 * Math.sin(b)).toFixed(1)}Z`);
  }
  const txt = esc(label).slice(0, 12);
  const fs = txt.length <= 6 ? 26 : txt.length <= 9 ? 20 : 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
<defs>
<radialGradient id="g" cx="50%" cy="43%" r="60%"><stop offset="0" stop-color="${color}" stop-opacity="${(rare ? 0.95 : 0.7) * pulse}"/><stop offset="1" stop-color="#14162a"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#e0a21b"/></linearGradient>
<clipPath id="k"><rect x="2" y="2" width="140" height="140" rx="26"/></clipPath>
</defs>
<g clip-path="url(#k)">
<rect x="0" y="0" width="144" height="144" fill="url(#g)"/>
<path d="${rays.join("")}" fill="${color}" opacity="${rare ? 0.45 : 0.28}"/>
</g>
<rect x="2" y="2" width="140" height="140" rx="26" fill="none" stroke="${color}" stroke-width="${rare ? 6 : 4}"/>
<g transform="translate(72 60) scale(${(0.62 + 0.06 * pulse).toFixed(3)}) translate(-72 -53)">
<path d="M28 50V40Q28 14 72 14Q116 14 116 40V50Z" fill="url(#gold)" stroke="#8a5a00" stroke-width="3"/>
<rect x="28" y="48" width="88" height="44" rx="6" fill="url(#gold)" stroke="#8a5a00" stroke-width="3"/>
<rect x="63" y="41" width="18" height="20" rx="4" fill="#5b3a00" stroke="#2e1d00" stroke-width="2"/>
</g>
<text x="72" y="128" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="${fs}" fill="#ffffff" stroke="#000" stroke-opacity=".55" stroke-width="3" paint-order="stroke">${txt}</text>
</svg>`;
}

/**
 * Key for quick treasure logging: a gem in the treasure's colour, its short name and how many
 * you have (gizmo: ×12, capped ones: 3 / 5, token: dropped / not yet).
 */
export function treasureSvg(color, label, count, sub, full, odds) {
  const od = odds ? esc(odds) : "";
  const txt = esc(label).slice(0, 14);
  const fs = txt.length <= 6 ? 22 : txt.length <= 9 ? 18 : 14;
  const c = esc(count);
  const cfs = c.length <= 4 ? 30 : c.length <= 6 ? 24 : 18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
<defs>
<radialGradient id="g" cx="50%" cy="34%" r="70%"><stop offset="0" stop-color="${color}" stop-opacity="${full ? 0.25 : 0.55}"/><stop offset="1" stop-color="#14162a"/></radialGradient>
<linearGradient id="gem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".35" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity=".7"/></linearGradient>
</defs>
<rect x="2" y="2" width="140" height="140" rx="26" fill="url(#g)"/>
<rect x="2" y="2" width="140" height="140" rx="26" fill="none" stroke="${color}" stroke-opacity="${full ? 0.4 : 0.9}" stroke-width="4"/>
${od ? `<text x="72" y="25" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${od.length <= 6 ? 18 : 15}" fill="#ffffff" fill-opacity=".8">${od}</text>` : ""}
<g transform="${od ? "translate(72 50) scale(.78)" : "translate(72 40)"}" opacity="${full ? 0.55 : 1}">
<path d="M-22 -12H22L32 2L0 30L-32 2Z" fill="url(#gem)" stroke="#0b0d1c" stroke-opacity=".5" stroke-width="2" stroke-linejoin="round"/>
<path d="M-32 2H32M-10 -12L-14 2L0 30L14 2L10 -12" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="2" stroke-linejoin="round"/>
</g>
<text x="72" y="${sub ? 92 : od ? 100 : 96}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="${fs}" fill="#ffffff">${txt}</text>
<text x="72" y="${sub ? 124 : 130}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${cfs}" fill="${color}">${c}</text>
${sub ? `<text x="72" y="137" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" fill="#c9cce0">${esc(sub)}</text>` : ""}
</svg>`;
}

const keyBg = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f4a"/><stop offset="1" stop-color="#14162a"/></linearGradient></defs>
<rect x="2" y="2" width="140" height="140" rx="26" fill="url(#bg)"/>
<rect x="2" y="2" width="140" height="140" rx="26" fill="none" stroke="#f5c542" stroke-opacity="0.45" stroke-width="2"/>`;
const fit = (s, sizes) => sizes[Math.min(sizes.length - 1, Math.max(0, s.length - 4))];

/** Tag key: a label icon, the tag the next saved game gets, and a hint that pressing picks the next one. */
export function tagSvg(name, hint) {
  const s = esc(String(name || "–").slice(0, 12));
  const fs = fit(s, [34, 30, 26, 22, 20, 18, 16, 15, 14]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
${keyBg}
<g transform="translate(52 14)" fill="none" stroke="#f5c542" stroke-width="4" stroke-linejoin="round"><path d="M4 4h18l18 18-18 18L4 22z"/></g><circle cx="65" cy="27" r="4" fill="#f5c542"/>
<text x="72" y="${88 + fs / 3}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fs}" fill="#ffffff">${s}</text>
<text x="72" y="128" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="14" fill="#9aa0cc">${esc(hint)}</text>
</svg>`;
}

/** Remove chest key: a big −1 and the current game's count, so a wrong +1 can be taken back. */
export function minusSvg(sub) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
${keyBg}
<rect x="32" y="54" width="34" height="11" rx="5.5" fill="#f5c542"/>
<text x="94" y="78" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="58" fill="#ffffff">1</text>
<text x="72" y="122" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" fill="#9aa0cc">${esc(sub)}</text>
</svg>`;
}

/** Game timer key: how long the current game runs (m:ss or h:mm:ss) and the chests per minute. */
export function timerSvg(time, sub, running) {
  const t = esc(time);
  const fs = t.length <= 5 ? 38 : 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
${keyBg}
<g fill="none" stroke="${running ? "#f5c542" : "#9aa0cc"}" stroke-width="4" stroke-linecap="round"><circle cx="72" cy="38" r="20"/><path d="M72 26v12l8 5M66 12h12"/></g>
<text x="72" y="${96}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fs}" fill="#ffffff">${t}</text>
<text x="72" y="126" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" fill="#9aa0cc">${esc(sub)}</text>
</svg>`;
}
