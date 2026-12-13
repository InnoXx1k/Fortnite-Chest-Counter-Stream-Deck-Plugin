// Looks of the stats page: themes, accent colours and the CSS laid over the page (the 1.4 "Mica" design).
// Shared by the desktop app (inserted into its stats view) and the plugin (served with the page).

export const THEMES = {
  // 1.4 design (Windows 11 style): neutral surfaces, one accent. mica = the default, with a soft tint behind.
  mica: { bg: "#1d1f24", card: "#262930", line: "#353a44", txt: "#f3f4f6", mut: "#a9adb7", glow: "#1d1f24", field: "#1a1c21", btn: "#2e323a", side: "#191b1f", key: "#16181c", tint: ["#3a2f1a55", "#1a2a4a66"], light: false },
  dark: { bg: "#202020", card: "#2b2b2b", line: "#3a3a3a", txt: "#ffffff", mut: "#c5c5c5", glow: "#202020", field: "#1c1c1c", btn: "#323232", side: "#1c1c1c", key: "#181818", light: false },
  black: { bg: "#000000", card: "#0e0e12", line: "#24242c", txt: "#f4f4f6", mut: "#9a9aa8", glow: "#000000", field: "#050507", btn: "#121216", side: "#07070a", key: "#000000", light: false },
  blue: { bg: "#0d1726", card: "#14233a", line: "#22364f", txt: "#eef5ff", mut: "#9db3cf", glow: "#0d1726", field: "#0a1320", btn: "#182a44", side: "#0b1422", key: "#08101b", light: false },
  light: { bg: "#f3f3f3", card: "#ffffff", line: "#e0e0e0", txt: "#1b1b1b", mut: "#5f5f5f", glow: "#f3f3f3", field: "#f7f7f7", btn: "#fbfbfb", side: "#ebebeb", key: "#e5e5e5", light: true },
};
export const ACCENTS = {
  gold: ["#f5c542", "#e0a21b"],
  blue: ["#38bdf8", "#0284c7"],
  purple: ["#a78bfa", "#7c3aed"],
  green: ["#4ade80", "#16a34a"],
  pink: ["#f472b6", "#db2777"],
  red: ["#f87171", "#dc2626"],
  orange: ["#fb923c", "#ea580c"],
};

export function themeOf(config) {
  const t = THEMES[config.theme] || THEMES.mica;
  const [acc, acc2] = ACCENTS[config.accent] || ACCENTS.gold;
  return { ...t, id: THEMES[config.theme] ? config.theme : "mica", acc, acc2, accTxt: textOn(acc), accent: ACCENTS[config.accent] ? config.accent : "gold" };
}

/** Dark or white text, whichever reads better on the colour. */
export function textOn(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#1a1a1a" : "#ffffff";
}

/** Thin scrollbars in the theme's colours (Windows draws wide white ones otherwise). */
export function scrollCss(th) {
  return `::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:${th.line};border-radius:10px;border:2px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-thumb:hover{background:${th.acc};border:2px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-corner{background:transparent}`;
}

/** CSS laid over the stats page in the theme's colours. */
export function statsCss(th) {
  const sc = scrollCss(th);
  const sep = th.light ? "#0000000f" : "#ffffff12";
  const card2 = th.light ? "#ececec" : `color-mix(in srgb,${th.card},${th.txt} 6%)`;
  const bg = th.tint ? `radial-gradient(900px 520px at 85% -10%,${th.tint[0]},transparent 60%),radial-gradient(800px 600px at 0% 110%,${th.tint[1]},transparent 60%),${th.bg}` : th.bg;
  const icon = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='${d}'/></svg>`)}")`;
  const ICONS = {
    overview: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
    treasure: "M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z",
    quests: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
    rewards: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 13.9 7 23l5-3 5 3-1.2-9.1",
    history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
    wrapped: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
    friends: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3",
    settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  };
  return sc + `:root{--bg:${th.bg}!important;--card:${th.card}!important;--line:${th.line}!important;--txt:${th.txt}!important;--mut:${th.mut}!important;--gold:${th.acc}!important;--gold2:${th.acc2}!important}
html{background:${th.bg}!important;${th.light ? "color-scheme:light;" : ""}}
body{background:${bg}!important;background-attachment:fixed!important;font:14px/1.45 "Segoe UI Variable Text","Segoe UI",system-ui,Arial,sans-serif!important;-webkit-font-smoothing:antialiased}
body{padding-left:190px!important}
main{max-width:1180px!important;margin:0 auto!important;padding:18px 28px 60px!important}
h1{font-size:18px!important;font-weight:600!important;letter-spacing:0!important;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-height:34px}
h1 span{color:inherit!important}.brandF{font-size:12px!important;font-weight:600!important;letter-spacing:.04em!important}
.beta{background:transparent!important;color:${th.mut}!important;border:1px solid ${th.line};box-shadow:none!important;font-size:10.5px!important;letter-spacing:.08em!important;padding:1px 7px!important;border-radius:999px!important;vertical-align:middle!important}
.demoBtn,.sndBtn{margin-left:auto!important}.sndBtn{margin-left:6px!important}
.demoBtn,.sndBtn,.langSw{vertical-align:middle!important}
.sub{font-size:12.5px!important;margin:2px 0 18px!important}
.profTag{color:${th.txt}!important;font-weight:600!important;border:1px solid ${th.line};border-radius:999px;padding:1px 9px;font-size:12px}
.tabs{position:fixed!important;left:0;top:0;bottom:0;width:190px;z-index:20;flex-direction:column!important;flex-wrap:nowrap!important;gap:2px!important;margin:0!important;padding:14px 8px!important;border-right:1px solid ${sep};background:${th.light ? "#00000005" : "#00000014"}}
.tab,.tab.wtab{position:relative;display:flex;align-items:center;gap:10px;height:36px;padding:0 10px 0 12px!important;text-align:left;background:transparent!important;border:0!important;border-radius:6px!important;color:${th.mut}!important;font-weight:500!important;box-shadow:none!important;font-size:13.5px!important}
.tab::before{content:"";width:16px;height:16px;flex:none;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat}
${Object.entries(ICONS).map(([k, d]) => `.tab[data-tab=${k}]{--ic:${icon(d)}}`).join("\n")}
.tab[data-tab=wrapped]::before{display:none}
.grow .gd{width:auto!important;flex:1 1 160px!important;min-width:0!important}
.tab:hover{background:${card2}!important;color:${th.txt}!important}
.tab.on{background:${th.card}!important;color:${th.txt}!important}
.tab.on::after{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:3px;background:${th.acc}}
@media(max-width:820px){.tabs{width:56px}.tab,.tab.wtab{font-size:0!important;justify-content:center;padding:0!important}body{padding-left:56px!important}main{padding-left:24px!important}}
.card,.a{border-radius:8px!important;border:1px solid ${th.line}!important;background:${th.card}!important;box-shadow:none!important}
.a{opacity:.55}.a.on{opacity:1;border-color:color-mix(in srgb,var(--tc) 55%,${th.line})!important;animation:none!important}
.a .ic{border-radius:8px!important}.a .tier{border-radius:999px!important}
.big{color:${th.txt}!important;font-weight:600!important;font-size:30px!important;letter-spacing:-.01em}
.big.tok{color:${th.txt}!important}
.lbl{text-transform:none!important;letter-spacing:0!important;font-size:12.5px!important;color:${th.mut}!important}
.mut{color:${th.mut}}
.grid,.ach{gap:12px!important}
button{border-radius:6px!important;background:${th.btn}!important;border:1px solid ${th.line}!important;color:${th.txt}!important}
button:hover,.tools a.btn:hover{background:${card2}!important}
.tr .act .add,.mrow .add,button.on,.langSw button.on,.demoBtn.on{background:${th.acc}!important;border-color:${th.acc}!important;color:${th.accTxt}!important}
.langSw{border-radius:6px!important;border:1px solid ${th.line}!important;overflow:hidden}.langSw button{border:0!important;border-radius:0!important}
.bar,.grow .b,.srow .sb{background:${card2}!important;border-radius:4px!important}
.bar>i,.grow .b i,.srow .sb i{background:${th.acc}!important;border-radius:4px!important}
#p-overview .chart i{background:${card2}!important;border-radius:3px 3px 0 0!important}
#p-overview .chart div:last-child i{background:${th.acc}!important}
.grow .n,.tools input[type=text],.tr input,.gfilter input,.mnote input,.seasAdd input,.mmove select,input[type=search],input[type=text],input[type=number],select{background:${th.field}!important;border:1px solid ${th.line}!important;border-radius:6px!important;color:${th.txt}!important}
input:focus,select:focus{outline:none!important;border-color:${th.acc}!important}
.sumTop select,.sumTop input[type=date],.wrNav,#twLang{background:${th.btn}!important}
.modal .mbox{background:${th.card}!important;border:1px solid ${th.line}!important;border-radius:10px!important;box-shadow:0 20px 60px #0008!important}
.hdr .lbl{font-weight:600;color:${th.txt}!important;font-size:13.5px!important}
details.fold>summary .lbl{font-weight:600}
.tiers span{border-radius:999px!important}
#fxToast{background:${th.card}!important;color:${th.txt}!important;border:1px solid ${th.line}}
${th.light ? `.demoBar b,.twCode,.legend span.rare{color:${th.txt}!important}
.sumTop input[type=date],.seasAdd input[type=date]{color-scheme:light}` : ""}`;
}

