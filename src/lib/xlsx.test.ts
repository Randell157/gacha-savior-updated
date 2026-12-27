import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";
import { columnName, MAX_XLSX_BYTES, MAX_XLSX_ENTRIES, readXlsx, sheetName, writeXlsx, XlsxLimitError } from "./xlsx.ts";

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

test("readXlsx counts empty rows, repeated cells and repeated text toward its limits", async () => {
  const small = await writeXlsx([{ name: "S", rows: [["a"]] }]);
  // Over the limit only when all three kinds count.
  const part = 700_000;
  const empty = "<row></row>".repeat(part) + "<row/>".repeat(part) + `<row>${'<c r="A1"/>'.repeat(part)}</row>`;
  await assert.rejects(readXlsx(withSheetXml(small, empty)), /too many cells/);

  const text = `<c t="inlineStr"><is><t>${"a".repeat(1_000_000)}</t></is></c>`;
  assert.equal((await readXlsx(withSheetXml(small, `<row>${text.repeat(2)}</row>`))).S[0].length, 2);
  const shared = withParts(small, (name, data) =>
    name.startsWith("xl/worksheets/")
      ? new TextEncoder().encode(`<row>${'<c t="s"><v>0</v></c>'.repeat(51)}</row>`)
      : name === "xl/sharedStrings.xml"
        ? new TextEncoder().encode(`<si><t>${"a".repeat(1_000_000)}</t></si>`)
        : data
  );
  await assert.rejects(readXlsx(shared), /too much text/);
});

test("readXlsx reads each sheet's file once", async () => {
  const two = await writeXlsx([{ name: "One", rows: [["a"]] }, { name: "Two", rows: [["b"]] }]);
  const same = withParts(two, (name, data) =>
    name === "xl/_rels/workbook.xml.rels"
      ? new TextEncoder().encode(new TextDecoder().decode(data).replaceAll("sheet2.xml", "sheet1.xml"))
      : data
  );
  assert.deepEqual(await readXlsx(same), { One: [["a"]] });
});

test("readXlsx reads a sheet with unfinished rows, cells or text only once", async () => {
  // The writer always closes its tags, so the sheet's XML is swapped for one that doesn't.
  for (const tag of ["row", "c", "v", "t"]) {
    const filler = `<${tag}>`.repeat(300_000);
    const xml = tag === "row" ? filler : `<row><c r="A1" t="inlineStr">${tag === "c" ? "</c>" : ""}${filler}</c></row>`;
    const started = performance.now();
    const sheets = await readXlsx(withSheetXml(await writeXlsx([{ name: "S", rows: [["a"]] }]), xml));
    assert.ok(sheets.S.length <= 1, tag);
    // Normally about 30 ms.
    assert.ok(performance.now() - started < 5_000, tag);
  }
});

/** The same workbook with its one sheet's XML replaced. */
const withSheetXml = (bytes: Uint8Array, xml: string) =>
  withParts(bytes, (name, data) => (name.startsWith("xl/worksheets/") ? new TextEncoder().encode(xml) : data));

/** The same workbook with its files changed. The unread styles become the shared texts' file. */
function withParts(bytes: Uint8Array, change: (name: string, data: Uint8Array) => Uint8Array): Uint8Array {
  const text = new TextEncoder();
  const local: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  const entries = zipEntries(bytes);
  for (const e of entries) {
    const path = e.name === "xl/styles.xml" ? "xl/sharedStrings.xml" : e.name;
    const name = text.encode(path);
    const data = deflateRawSync(change(path, e.data));
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint32(18, data.length, true);
    head.setUint16(8, 8, true);
    head.setUint16(26, name.length, true);
    local.push(new Uint8Array(head.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint32(20, data.length, true);
    entry.setUint16(10, 8, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    directory.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(16, offset, true);
  return new Uint8Array(Buffer.concat([...local, ...directory, new Uint8Array(end.buffer)]));
}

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

test("readXlsx refuses a workbook over its limits", async () => {
  await assert.rejects(readXlsx(new Uint8Array(MAX_XLSX_BYTES + 1)), (err) => err instanceof XlsxLimitError && /too big/.test(err.message));
  const text = "a".repeat(9 * 1024 * 1024);
  await assert.rejects(
    readXlsx(await writeXlsx([{ name: "Long", rows: Array.from({ length: 6 }, () => [text]) }])),
    (err) => err instanceof XlsxLimitError && /too big/.test(err.message)
  );

  const wide = (columns: number) => writeXlsx([{ name: "Wide", rows: [Array.from({ length: columns }, (_, i) => i)] }]);
  assert.equal((await readXlsx(await wide(100))).Wide[0].length, 100);
  await assert.rejects(readXlsx(await wide(101)), (err) => err instanceof XlsxLimitError && /too many columns/.test(err.message));

  const row = [...Array.from({ length: 99 }, () => null), 1];
  await assert.rejects(
    readXlsx(await writeXlsx([{ name: "Many", rows: Array.from({ length: 20_001 }, () => row) }])),
    (err) => err instanceof XlsxLimitError && /too many cells/.test(err.message)
  );
  await assert.rejects(
    readXlsx(await writeXlsx(Array.from({ length: 51 }, (_, i) => ({ name: `S${i}`, rows: [["a"]] })))),
    (err) => err instanceof XlsxLimitError && /too many sheets/.test(err.message)
  );
});

test("readXlsx limits the number of files in the zip and refuses truncated zips", async () => {
  const base = await writeXlsx([{ name: "S", rows: [["a"]] }]);
  const atLimit = withExtraEntries(base, MAX_XLSX_ENTRIES);
  assert.deepEqual(await readXlsx(atLimit), { S: [["a"]] });

  const overLimit = withExtraEntries(base, MAX_XLSX_ENTRIES + 1);
  await assert.rejects(readXlsx(overLimit), (err) => err instanceof XlsxLimitError && /too many files/.test(err.message));

  // Empty zip (0 entries) and truncated zip records are rejected cleanly.
  const emptyZip = new Uint8Array(22);
  new DataView(emptyZip.buffer).setUint32(0, 0x06054b50, true);
  await assert.rejects(readXlsx(emptyZip), /not an Excel workbook/);

  const badOffset = new Uint8Array(22);
  const dv = new DataView(badOffset.buffer);
  dv.setUint32(0, 0x06054b50, true);
  dv.setUint16(10, 1, true);
  dv.setUint32(16, 9999, true);
  await assert.rejects(readXlsx(badOffset), /broken zip directory/);

  // Directory entry whose name runs past the end of the buffer.
  const shortName = new Uint8Array(46 + 22);
  const sn = new DataView(shortName.buffer);
  sn.setUint32(0, 0x02014b50, true);
  sn.setUint16(28, 100, true);
  sn.setUint32(46, 0x06054b50, true);
  sn.setUint16(46 + 10, 1, true);
  sn.setUint32(46 + 16, 0, true);
  await assert.rejects(readXlsx(shortName), /broken zip directory/);

  // Directory entry whose local header offset runs past the end of the buffer.
  const nameBytes = new TextEncoder().encode("a.xml");
  const badLocal = new Uint8Array(46 + nameBytes.length + 22);
  const bl = new DataView(badLocal.buffer);
  bl.setUint32(0, 0x02014b50, true);
  bl.setUint16(28, nameBytes.length, true);
  bl.setUint32(42, 9999, true);
  badLocal.set(nameBytes, 46);
  const blEnd = 46 + nameBytes.length;
  bl.setUint32(blEnd, 0x06054b50, true);
  bl.setUint16(blEnd + 10, 1, true);
  bl.setUint32(blEnd + 16, 0, true);
  await assert.rejects(readXlsx(badLocal), /broken zip directory/);

  // Local header whose packed data runs past the end of the buffer.
  const badData = new Uint8Array(30 + nameBytes.length + 46 + nameBytes.length + 22);
  const bd = new DataView(badData.buffer);
  bd.setUint32(0, 0x04034b50, true);
  bd.setUint16(26, nameBytes.length, true);
  badData.set(nameBytes, 30);
  const bdDir = 30 + nameBytes.length;
  bd.setUint32(bdDir, 0x02014b50, true);
  bd.setUint32(bdDir + 20, 5000, true);
  bd.setUint16(bdDir + 28, nameBytes.length, true);
  bd.setUint32(bdDir + 42, 0, true);
  badData.set(nameBytes, bdDir + 46);
  const bdEnd = bdDir + 46 + nameBytes.length;
  bd.setUint32(bdEnd, 0x06054b50, true);
  bd.setUint16(bdEnd + 10, 1, true);
  bd.setUint32(bdEnd + 16, bdDir, true);
  await assert.rejects(readXlsx(badData), /broken zip directory/);
});

test("readXlsx refuses a zip whose files add up to more than the zip itself", async () => {
  // 10 KB of empty deflate blocks: it unpacks to nothing, but takes time each time it's read.
  const emptyBlock = [0, 0, 0, 0xff, 0xff];
  const slow = new Uint8Array([...Array.from({ length: 2_000 }, () => emptyBlock).flat(), 3, 0]);
  assert.equal(inflateRawSync(slow).length, 0);

  const base = await writeXlsx([{ name: "S", rows: [["a"]] }]);
  const entries = zipEntries(base).length;
  assert.deepEqual(await readXlsx(withExtraEntries(base, entries + 1, slow)), { S: [["a"]] });
  await assert.rejects(readXlsx(withExtraEntries(base, MAX_XLSX_ENTRIES, slow)), /broken zip directory/);
});

/** Rebuilds a valid workbook zip with extra empty XML entries sharing one packed payload, up to `totalEntries`. */
function withExtraEntries(bytes: Uint8Array, totalEntries: number, emptyPacked: Uint8Array = deflateRawSync(new Uint8Array(0))): Uint8Array {
  const text = new TextEncoder();
  const existing = zipEntries(bytes);
  const local: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;

  const addLocalAndDir = (path: string, data: Uint8Array) => {
    const name = text.encode(path);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(8, 8, true);
    head.setUint32(18, data.length, true);
    head.setUint16(26, name.length, true);
    local.push(new Uint8Array(head.buffer), name, data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(10, 8, true);
    entry.setUint32(20, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    directory.push(new Uint8Array(entry.buffer), name);
    const savedOffset = offset;
    offset += 30 + name.length + data.length;
    return savedOffset;
  };

  for (const e of existing) addLocalAndDir(e.name, deflateRawSync(e.data));

  const extraCount = totalEntries - existing.length;
  if (extraCount > 0) {
    const sharedOffset = addLocalAndDir("extra/0.xml", emptyPacked);
    for (let i = 1; i < extraCount; i++) {
      const name = text.encode(`extra/${i}.xml`);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(10, 8, true);
      entry.setUint32(20, emptyPacked.length, true);
      entry.setUint16(28, name.length, true);
      entry.setUint32(42, sharedOffset, true);
      directory.push(new Uint8Array(entry.buffer), name);
    }
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, totalEntries, true);
  end.setUint16(10, totalEntries, true);
  end.setUint32(16, offset, true);
  return new Uint8Array(Buffer.concat([...local, ...directory, new Uint8Array(end.buffer)]));
}
