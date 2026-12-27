/**
 * Reads the cells of an .xlsx file, for paimon.moe's wish history export.
 * An .xlsx is a zip of XML files; this unzips with the browser's (and Node's)
 * built-in DecompressionStream, so no library is needed. It reads text and
 * numbers only: no formulas, dates or styles, and no zip64 (files over 4 GB).
 * A file over the limits below is refused, so one can't use up the tab's memory.
 */

/** Far more than a wish history needs: 1,200 wishes make a file of about 50 KB. */
export const MAX_XLSX_BYTES = 10 * 1024 * 1024;
/** The XML inside, unpacked, all files together. */
const MAX_UNPACKED_BYTES = 50 * 1024 * 1024;
/** Total entries in the zip directory; a real paimon.moe export has about a dozen. */
export const MAX_XLSX_ENTRIES = 1_000;
const MAX_SHEETS = 50;
const MAX_COLUMNS = 100;
/** All sheets together, counting each row too, and the empty cells before its last one. */
const MAX_CELLS = 2_000_000;
/** The text of all cells together. A shared text counts each time a cell uses it. */
const MAX_TEXT = 50_000_000;

/** Thrown when a workbook goes past one of the size or count limits. */
export class XlsxLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "XlsxLimitError";
  }
}

export type Sheets = Record<string, string[][]>;

const u16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u32 = (b: Uint8Array, i: number) => (u16(b, i) | (u16(b, i + 2) << 16)) >>> 0;

/** Unpacks one file, stopping as soon as it passes `limit` bytes. */
async function inflate(data: Uint8Array, limit: number): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    size += read.value.length;
    if (size > limit) {
      await reader.cancel();
      throw new XlsxLimitError("the workbook is too big");
    }
    chunks.push(read.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/** The files in a zip, by path. */
async function unzip(bytes: Uint8Array): Promise<Map<string, string>> {
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (u32(bytes, i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("not a zip file");
  const count = u16(bytes, end + 10);
  if (count > MAX_XLSX_ENTRIES) throw new XlsxLimitError("the workbook has too many files");
  let at = u32(bytes, end + 16);
  const decoder = new TextDecoder();
  const files = new Map<string, string>();
  let room = MAX_UNPACKED_BYTES;
  let packed = 0;
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || u32(bytes, at) !== 0x02014b50) throw new Error("broken zip directory");
    const method = u16(bytes, at + 10);
    const size = u32(bytes, at + 20);
    const nameLength = u16(bytes, at + 28);
    const skip = nameLength + u16(bytes, at + 30) + u16(bytes, at + 32);
    const local = u32(bytes, at + 42);
    if (at + 46 + skip > bytes.length) throw new Error("broken zip directory");
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + skip;
    if (!name.endsWith(".xml") && !name.endsWith(".rels")) continue;
    if (size === 0xffffffff || local === 0xffffffff) throw new Error("zip64 isn't supported");
    if (local + 30 > bytes.length) throw new Error("broken zip directory");
    const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    if (start + size > bytes.length) throw new Error("broken zip directory");
    // Each file has its own bytes in a real zip. Without this, many entries could share
    // one big block that unpacks to nothing, and keep the reader busy for half a minute.
    packed += size;
    if (packed > bytes.length) throw new Error("broken zip directory");
    const raw = bytes.subarray(start, start + size);
    if (method !== 0 && method !== 8) continue;
    const content = method === 0 ? raw : await inflate(raw, room);
    room -= content.length;
    if (room < 0) throw new XlsxLimitError("the workbook is too big");
    files.set(name, decoder.decode(content));
  }
  return files;
}

const unescape = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");

/**
 * Every `<tag>` in the XML, in order, for tags that never hold themselves; `inner`
 * is null for `<tag/>`. It moves only forward and stops at a tag that never closes,
 * so a broken file can't make it read the same text over and over, as a pattern would.
 */
function* elements(xml: string, tag: string): Generator<{ attrs: string; inner: string | null }> {
  const close = `</${tag}>`;
  let at = 0;
  for (;;) {
    const start = xml.indexOf(`<${tag}`, at);
    if (start < 0) return;
    const name = start + tag.length + 1;
    // "<c" also starts "<col".
    if (!/[\s/>]/.test(xml.charAt(name))) {
      at = name;
      continue;
    }
    const open = xml.indexOf(">", name);
    if (open < 0) return;
    if (xml[open - 1] === "/") {
      yield { attrs: xml.slice(name, open - 1), inner: null };
      at = open + 1;
      continue;
    }
    const end = xml.indexOf(close, open);
    if (end < 0) return;
    yield { attrs: xml.slice(name, open), inner: xml.slice(open + 1, end) };
    at = end + close.length;
  }
}

const texts = (xml: string) => Array.from(elements(xml, "t"), (t) => unescape(t.inner ?? "")).join("");
const column = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Every sheet's rows, by sheet name. Missing cells are empty strings. Throws when the file is over a limit. */
export async function readXlsx(bytes: Uint8Array): Promise<Sheets> {
  if (bytes.length > MAX_XLSX_BYTES) throw new XlsxLimitError("the workbook is too big");
  const files = await unzip(bytes);
  const workbook = files.get("xl/workbook.xml");
  const rels = files.get("xl/_rels/workbook.xml.rels");
  if (!workbook || !rels) throw new Error("not an Excel workbook");
  const shared = Array.from(elements(files.get("xl/sharedStrings.xml") ?? "", "si"), (si) => texts(si.inner ?? ""));
  const targets = new Map(
    Array.from(elements(rels, "Relationship"), ({ attrs }) => [
      attrs.match(/Id="([^"]+)"/)?.[1],
      attrs.match(/Target="([^"]+)"/)?.[1]?.replace(/^\/?(xl\/)?/, "xl/"),
    ])
  );

  const sheets: Sheets = {};
  let sheetCount = 0;
  let cellCount = 0;
  let textLength = 0;
  const count = (cells: number) => {
    cellCount += cells;
    if (cellCount > MAX_CELLS) throw new XlsxLimitError("the workbook has too many cells");
  };
  for (const sheet of elements(workbook, "sheet")) {
    if (++sheetCount > MAX_SHEETS) throw new XlsxLimitError("the workbook has too many sheets");
    const name = unescape(sheet.attrs.match(/name="([^"]*)"/)?.[1] ?? "");
    const path = targets.get(sheet.attrs.match(/r:id="([^"]+)"/)?.[1]) ?? "";
    const xml = files.get(path);
    if (!xml) continue;
    // Each sheet has its own file, so one is never read twice.
    files.delete(path);
    const rows: string[][] = [];
    for (const row of elements(xml, "row")) {
      count(1);
      if (row.inner === null) continue;
      const cells: string[] = [];
      for (const { attrs, inner } of elements(row.inner, "c")) {
        count(1);
        const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1];
        const index = ref ? column(ref) : cells.length;
        if (index >= MAX_COLUMNS) throw new XlsxLimitError("the workbook has too many columns");
        const type = attrs.match(/t="(\w+)"/)?.[1];
        const [value] = elements(inner ?? "", "v");
        const v = value?.inner ?? "";
        const text = type === "s" ? shared[v ? Number(v) : -1] ?? "" : type === "inlineStr" ? texts(inner ?? "") : unescape(v);
        textLength += text.length;
        if (textLength > MAX_TEXT) throw new XlsxLimitError("the workbook has too much text");
        // The empty cells a gap makes.
        if (index > cells.length) count(index - cells.length);
        cells[index] = text;
      }
      rows.push(Array.from(cells, (x) => x ?? ""));
    }
    sheets[name] = rows;
  }
  return sheets;
}

// ---- Writing ----

/** A cell: text, a number, or empty. */
export type Cell = string | number | null;

export interface SheetToWrite {
  /** At most 31 characters, none of \ / ? * [ ] : (Excel's rules); `sheetName` cleans it */
  name: string;
  /** The first row is the header: bold, and frozen at the top. */
  rows: Cell[][];
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A zip of the given text files, each deflated. */
async function zip(files: [string, string][]): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const [path, text] of files) {
    const name = encoder.encode(path);
    const raw = encoder.encode(text);
    const packed = await deflate(raw);
    const crc = crc32(raw);
    // Version 2.0, UTF-8 names (bit 11), deflate, a fixed 1 Jan 1980 timestamp.
    const fields = (header: DataView, at: number) => {
      header.setUint16(at, 20, true);
      header.setUint16(at + 2, 0x0800, true);
      header.setUint16(at + 4, 8, true);
      header.setUint16(at + 6, 0, true);
      header.setUint16(at + 8, 0x21, true);
      header.setUint32(at + 10, crc, true);
      header.setUint32(at + 14, packed.length, true);
      header.setUint32(at + 18, raw.length, true);
      header.setUint16(at + 22, name.length, true);
    };
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    fields(lv, 4);
    local.set(name, 30);
    const entry = new Uint8Array(46 + name.length);
    const ev = new DataView(entry.buffer);
    ev.setUint32(0, 0x02014b50, true);
    ev.setUint16(4, 20, true);
    fields(ev, 6);
    ev.setUint32(42, offset, true);
    entry.set(name, 46);
    parts.push(local, packed);
    directory.push(entry);
    offset += local.length + packed.length;
  }
  const size = directory.reduce((n, d) => n + d.length, 0);
  const end = new Uint8Array(22);
  const dv = new DataView(end.buffer);
  dv.setUint32(0, 0x06054b50, true);
  dv.setUint16(8, files.length, true);
  dv.setUint16(10, files.length, true);
  dv.setUint32(12, size, true);
  dv.setUint32(16, offset, true);
  const out = new Uint8Array(offset + size + 22);
  let at = 0;
  for (const part of [...parts, ...directory, end]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Text for XML, without the control characters XML 1.0 can't hold. */
const escapeXml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;"
  );

/** "A", "B", ... "Z", "AA" for a 0-based column. */
export function columnName(index: number): string {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** A sheet name Excel accepts: its forbidden characters removed, at most 31 long, never empty. */
export function sheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, "").slice(0, 31).trim() || "Sheet";
}

function sheetXml(rows: Cell[][]): string {
  // Column widths from the longest text, so the file opens readable.
  const widths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, i) => {
      widths[i] = Math.max(widths[i] ?? 0, cell === null ? 0 : String(cell).length);
    });
  }
  const cols = widths.length
    ? `<cols>${widths
        .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(60, Math.max(8, (w ?? 0) + 2))}" customWidth="1"/>`)
        .join("")}</cols>`
    : "";
  const body = rows
    .map((row, r) => {
      const style = r === 0 ? ' s="1"' : "";
      const cells = row
        .map((cell, c) => {
          const ref = `${columnName(c)}${r + 1}`;
          if (cell === null || cell === "") return "";
          if (typeof cell === "number") return Number.isFinite(cell) ? `<c r="${ref}"${style}><v>${cell}</v></c>` : "";
          // Inline text, so a note starting with "=" stays text and never becomes a formula.
          return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  const frozen =
    rows.length > 1
      ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      : "";
  return `${XML_HEAD}<worksheet xmlns="${MAIN_NS}">${frozen}${cols}<sheetData>${body}</sheetData></worksheet>`;
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const DOC_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";
const STYLES =
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>';

/** An .xlsx file of the given sheets, in order, each with a bold, frozen header row. */
export async function writeXlsx(sheets: SheetToWrite[]): Promise<Uint8Array> {
  const names: string[] = [];
  for (const sheet of sheets) {
    // Excel refuses two sheets with the same name, whatever their case.
    const base = sheetName(sheet.name);
    let name = base;
    for (let n = 2; names.some((x) => x.toLowerCase() === name.toLowerCase()); n++) name = `${base.slice(0, 28)} ${n}`;
    names.push(name);
  }
  const files: [string, string][] = [
    [
      "[Content_Types].xml",
      `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/>` +
        names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYPE}.worksheet+xml"/>`).join("") +
        `</Types>`,
    ],
    ["_rels/.rels", `${XML_HEAD}<Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="${DOC_REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    [
      "xl/workbook.xml",
      `${XML_HEAD}<workbook xmlns="${MAIN_NS}" xmlns:r="${DOC_REL}"><bookViews><workbookView/></bookViews><sheets>` +
        names.map((name, i) => `<sheet name="${escapeXml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
        `</sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${XML_HEAD}<Relationships xmlns="${REL_NS}">` +
        names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${DOC_REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
        `<Relationship Id="rId${names.length + 1}" Type="${DOC_REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ["xl/styles.xml", `${XML_HEAD}<styleSheet xmlns="${MAIN_NS}">${STYLES}</styleSheet>`],
    ...sheets.map((sheet, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet.rows)]),
  ];
  return zip(files);
}
