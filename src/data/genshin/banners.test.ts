import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** Checks the hand-written banner list (Phase 10 step 3) against the roster and the game data. */

interface Banner {
  version: string;
  phase: number;
  type: "character" | "weapon" | "chronicled";
  start: string;
  end: string;
  startLocal: boolean;
  endLocal: boolean;
  fiveStars: string[];
  fourStars: string[];
}

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const { banners }: { banners: Banner[] } = readJson("src/data/genshin/banners.json");
const weapons: Record<string, { rarity: number; version: string }> = readJson(
  "src/data/genshin/weapons.json",
).weapons;
const characters: Record<string, { version: string }> = readJson(
  "src/data/genshin/characters.json",
).characters;

// The roster file imports "@/" paths, which plain Node can't load, so read its keys and rarities as text.
const rosterRarity = new Map(
  [
    ...readFileSync("src/lib/genshinCharacters.ts", "utf8").matchAll(
      /\{ key: "([^"]+)", iconFile: "[^"]*", rarity: (4|5) \}/g,
    ),
  ].map((m) => [m[1].toLowerCase().replace(/[\s_'-]/g, ""), Number(m[2])]),
);

const TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const compareVersions = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
const tag = (b: Banner) => `${b.version} phase ${b.phase} ${b.type} (${b.start})`;

/** The item's rarity, or undefined when the key is neither a roster character nor a weapon. */
function rarityOf(key: string): number | undefined {
  return rosterRarity.get(key) ?? weapons[key]?.rarity;
}

test("the roster was read", () => {
  assert.ok(rosterRarity.size > 100, `only ${rosterRarity.size} roster characters read`);
});

test("every banner has a version, phase, wish type and times", () => {
  for (const b of banners) {
    assert.match(b.version, /^\d+\.\d+$/, tag(b));
    const maxPhase = b.version === "1.3" && b.type === "character" ? 3 : 2; // 1.3 had Xiao, Keqing and Hu Tao
    assert.ok(Number.isInteger(b.phase) && b.phase >= 1 && b.phase <= maxPhase, `${tag(b)}: phase`);
    assert.ok(["character", "weapon", "chronicled"].includes(b.type), `${tag(b)}: type`);
    assert.match(b.start, TIME, `${tag(b)}: start`);
    assert.match(b.end, TIME, `${tag(b)}: end`);
    assert.equal(typeof b.startLocal, "boolean", `${tag(b)}: startLocal`);
    assert.equal(typeof b.endLocal, "boolean", `${tag(b)}: endLocal`);
    assert.ok(b.start < b.end, `${tag(b)}: starts after it ends`);
  }
});

test("every featured key is a roster character or weapon of the right rarity", () => {
  for (const b of banners) {
    for (const [keys, rarity] of [
      [b.fiveStars, 5],
      [b.fourStars, 4],
    ] as const) {
      assert.ok(keys.length > 0, `${tag(b)}: no ${rarity}★ items`);
      assert.equal(new Set(keys).size, keys.length, `${tag(b)}: a ${rarity}★ key is listed twice`);
      for (const key of keys) {
        const found = rarityOf(key);
        assert.ok(found !== undefined, `${tag(b)}: "${key}" is not a roster character or weapon`);
        assert.equal(found, rarity, `${tag(b)}: "${key}" is ${found}★, listed as ${rarity}★`);
      }
    }
  }
});

test("event banners feature what the game puts on them", () => {
  for (const b of banners) {
    if (b.type === "character") {
      assert.ok(b.fiveStars.length <= 2, `${tag(b)}: more than two 5★ characters`);
      assert.equal(b.fourStars.length, 3, `${tag(b)}: not three 4★ characters`);
      for (const key of [...b.fiveStars, ...b.fourStars])
        assert.ok(rosterRarity.has(key), `${tag(b)}: "${key}" is not a character`);
    }
    if (b.type === "weapon") {
      assert.ok(b.fiveStars.length <= 2, `${tag(b)}: more than two 5★ weapons`);
      assert.equal(b.fourStars.length, 5, `${tag(b)}: not five 4★ weapons`);
      for (const key of [...b.fiveStars, ...b.fourStars])
        assert.ok(key in weapons, `${tag(b)}: "${key}" is not a weapon`);
    }
  }
});

test("banners are in time order, with no overlapping phases of the same wish type", () => {
  for (let i = 1; i < banners.length; i++)
    assert.ok(banners[i - 1].start <= banners[i].start, `${tag(banners[i])} is out of order`);
  for (const type of ["character", "weapon", "chronicled"]) {
    const list = banners.filter((b) => b.type === type);
    for (let i = 1; i < list.length; i++) {
      assert.ok(list[i - 1].end < list[i].start, `${tag(list[i - 1])} overlaps ${tag(list[i])}`);
      assert.ok(
        compareVersions(list[i - 1].version, list[i].version) <= 0,
        `${tag(list[i])} has an older version than the banner before it`,
      );
    }
  }
});

test("times follow the rule in docs/ARCHITECTURE.md, with the local flags to match", () => {
  for (const b of banners) {
    const start = b.start.slice(11);
    const end = b.end.slice(11);
    // Phase changes are 18:00 on each server's clock; patch days start at 06:00 UTC+8, when maintenance begins.
    assert.ok(start === "18:00:00" || start === "06:00:00", `${tag(b)}: starts at ${start}`);
    assert.equal(b.startLocal, start === "18:00:00", `${tag(b)}: startLocal`);
    // Before a phase change, 17:59:59 on each server's clock; before an update, 14:59:59 UTC+8
    // (2.6 phase 2 alone ran on to the 2.7 maintenance, 05:59:59).
    const extended = b.version === "2.6" && b.phase === 2 && b.type !== "chronicled" && end === "05:59:59";
    assert.ok(end === "17:59:59" || end === "14:59:59" || extended, `${tag(b)}: ends at ${end}`);
    assert.equal(b.endLocal, end === "17:59:59", `${tag(b)}: endLocal`);
  }
});

test("phases run in order within a version", () => {
  for (const type of ["character", "weapon", "chronicled"]) {
    const list = banners.filter((b) => b.type === type);
    for (let i = 1; i < list.length; i++)
      if (list[i].version === list[i - 1].version)
        assert.ok(list[i].phase > list[i - 1].phase, `${tag(list[i])} comes after phase ${list[i - 1].phase}`);
  }
});

test("a weapon or Chronicled banner starting with a character banner shares its version and phase", () => {
  for (const b of banners.filter((x) => x.type !== "character")) {
    const c = banners.find((x) => x.type === "character" && x.start === b.start);
    if (!c) {
      // Only 1.3's second weapon banner started between character banners.
      assert.equal(`${b.type} ${b.start}`, "weapon 2021-02-23 18:00:00", `${tag(b)}: no character banner starts with it`);
      continue;
    }
    assert.equal(b.version, c.version, `${tag(b)}: version`);
    assert.equal(b.phase, c.phase, `${tag(b)}: phase`);
  }
});

test("no phase of a wish type is listed twice", () => {
  const seen = new Set<string>();
  for (const b of banners) {
    const id = `${b.type} ${b.version} ${b.phase}`;
    assert.ok(!seen.has(id), `${id} is listed twice`);
    seen.add(id);
  }
});

test("the newest banner matches the game data's version", () => {
  const dataVersion = [...Object.values(characters), ...Object.values(weapons)]
    .map((x) => x.version)
    .filter(Boolean)
    .sort(compareVersions)
    .at(-1);
  const newest = [...banners.map((b) => b.version)].sort(compareVersions).at(-1);
  assert.equal(newest, dataVersion, "add the new patch's banners to banners.json");
  for (const type of ["character", "weapon"])
    assert.ok(
      banners.some((b) => b.type === type && b.version === dataVersion),
      `no ${type} banner for ${dataVersion}`,
    );
});
