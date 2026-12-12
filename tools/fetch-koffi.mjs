// Downloads Koffi's prebuilt Windows modules (x64 + arm64) into the plugin's bin/koffi folder.
// Koffi (MIT, https://koffi.dev) lets the plugin call user32.dll GetAsyncKeyState for global hotkeys.
// Usage: node tools/fetch-koffi.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const VERSION = "3.5.0";
const out = path.resolve("com.fonko.chestcounter.sdPlugin/bin/koffi");
const tmp = mkdtempSync(path.join(tmpdir(), "koffi-"));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
for (const arch of ["x64", "arm64"]) {
  const pkg = `@koromix/koffi-win32-${arch}@${VERSION}`;
  const file = execFileSync(npm, ["pack", pkg, "--silent", "--pack-destination", tmp], { encoding: "utf8", shell: process.platform === "win32" }).trim().split("\n").pop();
  const dir = path.join(tmp, arch);
  mkdirSync(dir);
  // Relative paths: Git Bash tar on Windows reads "C:\\..." as a remote host.
  execFileSync("tar", ["xzf", file, "-C", arch], { cwd: tmp });
  mkdirSync(path.join(out, `win32_${arch}`), { recursive: true });
  copyFileSync(path.join(dir, "package", `win32_${arch}`, "koffi.node"), path.join(out, `win32_${arch}`, "koffi.node"));
  if (!existsSync(path.join(out, "LICENSE.txt"))) {
    execFileSync(npm, ["pack", `koffi@${VERSION}`, "--silent", "--pack-destination", tmp], { shell: process.platform === "win32" });
    execFileSync("tar", ["xzf", `koffi-${VERSION}.tgz`], { cwd: tmp });
    copyFileSync(path.join(tmp, "package", "LICENSE.txt"), path.join(out, "LICENSE.txt"));
  }
}
rmSync(tmp, { recursive: true, force: true });
console.log("koffi", VERSION, "->", out);
