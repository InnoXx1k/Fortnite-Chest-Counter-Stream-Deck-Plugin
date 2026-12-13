import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { counterSvg, tagSvg, timerSvg, minusSvg } from "../src/image.js";
const root = "com.fonko.chestcounter.sdPlugin/imgs";
mkdirSync(`${root}/plugin`, { recursive: true });
mkdirSync(`${root}/actions/counter`, { recursive: true });
mkdirSync(`${root}/actions/stats`, { recursive: true });
mkdirSync(`${root}/actions/tag`, { recursive: true });
mkdirSync(`${root}/actions/timer`, { recursive: true });
mkdirSync(`${root}/actions/minus`, { recursive: true });

function png(svg, out, size) {
  const tmp = `/tmp/_icon_${process.pid}.svg`;
  writeFileSync(tmp, svg);
  execFileSync("rsvg-convert", ["-w", String(size), "-h", String(size), "-o", out, tmp]);
}
const W = "#FFFFFF";
// 24-unit monochrome chest (lid arch, body, band, lock)
const chestMono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="${W}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11V9a6 5 0 0 1 18 0v2z"/><rect x="3" y="11" width="18" height="9" rx="1.5"/><path d="M3 11h18"/></g><rect x="10.3" y="9.6" width="3.4" height="4.2" rx="0.8" fill="${W}"/></svg>`;
const statsMono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="${W}"><rect x="3" y="13" width="4.5" height="8" rx="1"/><rect x="9.75" y="8" width="4.5" height="13" rx="1"/><rect x="16.5" y="11" width="4.5" height="10" rx="1"/></g><path d="M3 8l6-4 5 3 7-5" fill="none" stroke="${W}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const tagMono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 3h8.5L21 12.5 12.5 21 3 11.5z" fill="none" stroke="${W}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.6" fill="${W}"/></svg>`;
const minusMono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="${W}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11V9a6 5 0 0 1 18 0v2z"/><rect x="3" y="11" width="18" height="9" rx="1.5"/></g><path d="M8 15.5h8" stroke="${W}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const timerMono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="${W}" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9v4.5l3 2M9.5 2.5h5"/></g></svg>`;
const statsKey = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f4a"/><stop offset="1" stop-color="#14162a"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#e0a21b"/></linearGradient></defs>
<rect x="2" y="2" width="140" height="140" rx="26" fill="url(#bg)"/>
<rect x="2" y="2" width="140" height="140" rx="26" fill="none" stroke="#f5c542" stroke-opacity="0.45" stroke-width="2"/>
<rect x="26" y="74" width="22" height="40" rx="4" fill="url(#g)"/><rect x="61" y="48" width="22" height="66" rx="4" fill="url(#g)"/><rect x="96" y="62" width="22" height="52" rx="4" fill="url(#g)"/>
<path d="M24 54L56 30L82 40L122 16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const marketplace = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 144 144">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3f6e"/><stop offset="1" stop-color="#14162a"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#e0a21b"/></linearGradient></defs>
<rect x="0" y="0" width="144" height="144" rx="30" fill="url(#bg)"/>
<g transform="translate(72 74) scale(1.15) translate(-72 -53)">
<path d="M28 50V40Q28 14 72 14Q116 14 116 40V50Z" fill="url(#gold)" stroke="#8a5a00" stroke-width="3" stroke-linejoin="round"/>
<rect x="28" y="48" width="88" height="44" rx="6" fill="url(#gold)" stroke="#8a5a00" stroke-width="3"/>
<rect x="42" y="14" width="9" height="78" fill="#a56d06" opacity="0.55"/><rect x="93" y="14" width="9" height="78" fill="#a56d06" opacity="0.55"/>
<line x1="28" y1="49" x2="116" y2="49" stroke="#8a5a00" stroke-width="3"/>
<rect x="63" y="41" width="18" height="20" rx="4" fill="#5b3a00" stroke="#2e1d00" stroke-width="2"/>
<circle cx="72" cy="48.5" r="3" fill="#ffd45e"/><rect x="70.8" y="49" width="2.4" height="7" fill="#ffd45e"/></g></svg>`;

for (const [s, suf] of [[1, ""], [2, "@2x"]]) {
  png(marketplace, `${root}/plugin/marketplace${suf}.png`, 256 * s);
  png(chestMono, `${root}/plugin/category-icon${suf}.png`, 28 * s);
  png(chestMono, `${root}/actions/counter/icon${suf}.png`, 20 * s);
  png(statsMono, `${root}/actions/stats/icon${suf}.png`, 20 * s);
  png(counterSvg(0), `${root}/actions/counter/key${suf}.png`, 72 * s);
  png(statsKey, `${root}/actions/stats/key${suf}.png`, 72 * s);
  png(tagMono, `${root}/actions/tag/icon${suf}.png`, 20 * s);
  png(tagSvg("Solo", ""), `${root}/actions/tag/key${suf}.png`, 72 * s);
  png(timerMono, `${root}/actions/timer/icon${suf}.png`, 20 * s);
  png(timerSvg("0:00", "", false), `${root}/actions/timer/key${suf}.png`, 72 * s);
  png(minusMono, `${root}/actions/minus/icon${suf}.png`, 20 * s);
  png(minusSvg(""), `${root}/actions/minus/key${suf}.png`, 72 * s);
}
console.log("icons ok");
