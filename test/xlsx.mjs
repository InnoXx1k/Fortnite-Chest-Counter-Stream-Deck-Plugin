import assert from "node:assert/strict";
import zlib from "node:zlib";
import { xlsx } from "../src/xlsx.js";

const buf = xlsx([{ name: "Hry", rows: [["Konec hry", "Chestky", "Poznámka"], [{ date: Date.UTC(2026, 11, 12, 20, 0) }, 14, "duo s Pepou <3 & co"]] }, { name: "Dny", rows: [["Den", "Chestky"]] }]);
assert.equal(buf.readUInt32LE(0), 0x04034b50);
// read the zip back: every entry inflates and is valid-looking XML
const end = buf.length - 22;
assert.equal(buf.readUInt32LE(end), 0x06054b50);
const n = buf.readUInt16LE(end + 10);
let p = buf.readUInt32LE(end + 16);
const names = [];
for (let i = 0; i < n; i++) {
  const len = buf.readUInt16LE(p + 28), off = buf.readUInt32LE(p + 42), size = buf.readUInt32LE(p + 20);
  const name = buf.toString("utf8", p + 46, p + 46 + len);
  const nl = buf.readUInt16LE(off + 26);
  const xml = zlib.inflateRawSync(buf.subarray(off + 30 + nl, off + 30 + nl + size)).toString("utf8");
  assert.ok(xml.startsWith("<?xml"), name);
  if (name === "xl/worksheets/sheet1.xml") { assert.ok(xml.includes("duo s Pepou &lt;3 &amp; co")); assert.ok(xml.includes("<v>14</v>")); }
  names.push(name);
  p += 46 + len;
}
assert.ok(names.includes("xl/workbook.xml") && names.includes("xl/worksheets/sheet2.xml"));
console.log("xlsx tests passed");
