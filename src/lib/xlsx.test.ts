import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crc32, inflateRawSync } from "node:zlib";
import { columnName, readXlsx, sheetName, writeXlsx } from "./xlsx.ts";

const file = (name: string) => new Uint8Array(readFileSync(new URL(`../../public/sample-data/test-account/${name}`, import.meta.url)));

test("readXlsx reads every sheet's rows", async () => {
  const sheets = await readXlsx(file("wishes-paimon.xlsx"));
  assert.deepEqual(Object.keys(sheets), ["Character Event", "Weapon Event", "Standard", "Chronicled Wish", "Beginners' Wish", "Information"]);
  assert.deepEqual(sheets["Character Event"][0], ["Type", "Name", "Time", "⭐", "Pity", "#Roll", "Group", "Banner", "Part"]);
  assert.equal(sheets.Information[0][0], "Paimon.moe Wish History Export");
  // An apostrophe in a sheet name and in cells comes back unescaped.
  assert.equal(sheets["Beginners' Wish"][1].length, 9);
});

test("readXlsx rejects files that aren't workbooks", async () => {
  await assert.rejects(readXlsx(new TextEncoder().encode("not a zip at all, just text")), /not a zip/);
  await assert.rejects(readXlsx(file("wishes-older.json")), /not a zip/);
});

test("writeXlsx writes sheets that readXlsx reads back", async () => {
  const bytes = await writeXlsx([
    { name: "Characters", rows: [["Name", "Level", "Notes"], ["Furina", 90, "Keep ER over 160% & <C2>"], ["Bennett", 80, null]] },
    { name: "Weapons", rows: [["Name"], ["Amos' Bow"]] },
  ]);
  const sheets = await readXlsx(bytes);
  assert.deepEqual(Object.keys(sheets), ["Characters", "Weapons"]);
  assert.deepEqual(sheets.Characters, [["Name", "Level", "Notes"], ["Furina", "90", "Keep ER over 160% & <C2>"], ["Bennett", "80"]]);
  assert.deepEqual(sheets.Weapons, [["Name"], ["Amos' Bow"]]);
});

test("written text stays text: formulas, quotes, control characters, other scripts", async () => {
  const bytes = await writeXlsx([{ name: "T", rows: [["a"], ['=HYPERLINK("x")'], ["tab\there\u0001"], ["フリーナ 芙宁娜 ✓"], [1.5], [Infinity]] }]);
  const files = await readXlsx(bytes);
  assert.deepEqual(files.T, [["a"], ['=HYPERLINK("x")'], ["tab\there"], ["フリーナ 芙宁娜 ✓"], ["1.5"], []]);
  // The formula-looking note is an inline string, never a formula.
  const xml = unzipText(bytes, "xl/worksheets/sheet1.xml");
  assert.ok(!xml.includes("<f>"));
  assert.match(xml, /t="inlineStr"><is><t xml:space="preserve">=HYPERLINK\(&quot;x&quot;\)<\/t>/);
});

test("the zip's checksums and sizes are right, and the header row is bold and frozen", async () => {
  const bytes = await writeXlsx([{ name: "Sheet", rows: [["Name", "CV"], ["Furina", 42.8]] }]);
  const entries = zipEntries(bytes);
  assert.deepEqual(entries.map((e) => e.name), [
    "[Content_Types].xml",
    "_rels/.rels",
    "xl/workbook.xml",
    "xl/_rels/workbook.xml.rels",
    "xl/styles.xml",
    "xl/worksheets/sheet1.xml",
  ]);
  for (const e of entries) {
    assert.equal(e.data.length, e.size, e.name);
    assert.equal(crc32(e.data), e.crc, e.name);
  }
  const sheet = unzipText(bytes, "xl/worksheets/sheet1.xml");
  assert.match(sheet, /<c r="A1" s="1" t="inlineStr">/);
  assert.match(sheet, /<c r="B2"><v>42.8<\/v><\/c>/);
  assert.match(sheet, /state="frozen"/);
});

test("sheet names follow Excel's rules and columns are lettered past Z", async () => {
  assert.equal(sheetName("Weapons: 4★ / 5★?"), "Weapons 4★  5★");
  assert.equal(sheetName("[]"), "Sheet");
  assert.equal(sheetName("x".repeat(40)).length, 31);
  const sheets = await readXlsx(await writeXlsx([{ name: "Data", rows: [["a"]] }, { name: "data", rows: [["b"]] }]));
  assert.deepEqual(Object.keys(sheets), ["Data", "data 2"]);
  assert.deepEqual([0, 25, 26, 51, 52, 701, 702].map(columnName), ["A", "Z", "AA", "AZ", "BA", "ZZ", "AAA"]);
});

/** Each file in a zip with its stated CRC and size, inflated with Node's own zlib. */
function zipEntries(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const out: { name: string; crc: number; size: number; data: Uint8Array }[] = [];
  for (let n = 0; n < count; n++) {
    const packed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    out.push({
      name,
      crc: view.getUint32(at + 16, true),
      size: view.getUint32(at + 24, true),
      data: new Uint8Array(inflateRawSync(bytes.subarray(start, start + packed))),
    });
    at += 46 + nameLength;
  }
  return out;
}

const unzipText = (bytes: Uint8Array, name: string) =>
  new TextDecoder().decode(zipEntries(bytes).find((e) => e.name === name)!.data);
