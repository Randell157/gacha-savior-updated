import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** Checks the hand-written major versions (Phase 10 step 5) against the banner list and the game data. */

interface Major {
  version: string;
  region: string;
  start: string;
  line: string;
}

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const { majors }: { majors: Major[] } = readJson("src/data/genshin/versions.json");
const { banners }: { banners: { version: string; start: string }[] } = readJson("src/data/genshin/banners.json");
const characters: Record<string, { version: string; region: string | null }> = readJson("src/data/genshin/characters.json").characters;

const majorOf = (version: string) => `${version.split(".")[0]}.0`;

test("each entry is an x.0 version with a region, a day and a line, in order", () => {
  majors.forEach((m, i) => {
    assert.match(m.version, /^\d+\.0$/, m.version);
    assert.ok(m.region.length > 0, `${m.version}: region`);
    assert.match(m.start, /^\d{4}-\d{2}-\d{2}$/, `${m.version}: start`);
    assert.ok(m.line.length > 0 && m.line.length <= 120, `${m.version}: one short line`);
    assert.match(m.line, /\.$/, `${m.version}: the line ends with a full stop`);
    if (i > 0) assert.equal(Number(m.version) - Number(majors[i - 1].version), 1, `${m.version} follows ${majors[i - 1].version}`);
  });
});

test("every version in the banner list has its major version listed, starting on its first banner's day", () => {
  for (const b of banners) assert.ok(majors.some((m) => m.version === majorOf(b.version)), `${b.version} has no major version`);
  for (const m of majors) {
    const first = banners.find((b) => b.version === m.version);
    assert.ok(first, `${m.version} has no banners`);
    assert.equal(m.start, first.start.slice(0, 10), `${m.version} starts on its first banner's day`);
  }
});

test("each region is exactly the regions of that version's characters in the game data", () => {
  for (const m of majors) {
    const fromData = [...new Set(Object.values(characters).filter((c) => c.version === m.version && c.region).map((c) => c.region!))].sort();
    const listed = m.region.split(" and ").sort();
    assert.deepEqual(listed, fromData, `${m.version}: "${m.region}"`);
  }
});
