import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
const out = "com.fonko.chestcounter.sdPlugin/bin";
mkdirSync(out, { recursive: true });
await build({
  entryPoints: ["src/plugin.js"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  outfile: `${out}/plugin.js`,
  loader: { ".html": "text", ".txt": "text", ".mp3": "binary" },
  minify: false,
  sourcemap: false,
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
writeFileSync(`${out}/package.json`, JSON.stringify({ type: "module" }) + "\n");
console.log("build ok");
