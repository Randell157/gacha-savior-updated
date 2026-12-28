import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import type { AbyssCycle, StygianSeason, TheaterSeason } from "../../lib/genshin/endgame.ts";
import { ABYSS_FLOORS, ABYSS_HALVES, STYGIAN_BOSSES, STYGIAN_DIFFICULTIES } from "../../lib/genshin/endgame.ts";

/** Checks the hand-written Spiral Abyss cycles, Imaginarium Theater seasons, and Stygian Onslaught seasons. */

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const filesIn = (dir: string) =>
  readdirSync(`src/data/genshin/${dir}`)
    .filter((f) => f.endsWith(".json"))
    .sort();

const abyssFiles = filesIn("abyss");
const theaterFiles = filesIn("theater");
const stygianFiles = filesIn("stygian");
const cycles: [string, AbyssCycle][] = abyssFiles.map((f) => [f, readJson(`src/data/genshin/abyss/${f}`)]);
const seasons: [string, TheaterSeason][] = theaterFiles.map((f) => [f, readJson(`src/data/genshin/theater/${f}`)]);
const stygianSeasons: [string, StygianSeason][] = stygianFiles.map((f) => [f, readJson(`src/data/genshin/stygian/${f}`)]);

const characters: Record<string, { element: string | null }> = readJson("src/data/genshin/characters.json").characters;
const enemyNames = new Set<string>(readJson("src/data/genshin/enemyNames.json").names);

/**
 * Enemies too new for genshin-db, or Abyss and Theater variants of one it has
 * under another name. Each says which. A name here that the game data has
 * fails, so the list shrinks as genshin-db catches up.
 */
const NOT_IN_GAME_DATA: Record<string, string> = {
  "Battle-Hardened Prism Slime": "an Abyss variant; genshin-db 5.2.18 has no Prism Slime",
  "Veteran Arithmetic Enhancer Mek": "a Theater variant of Arithmetic Enhancer Mek",
  "Battle-Hardened Glacial Wolf": "a Stygian Onslaught variant of Radiant Glacial Wolf",
};

const ELEMENTS = new Set(["Pyro", "Hydro", "Anemo", "Electro", "Dendro", "Cryo", "Geo"]);
const TIME_04 = /^\d{4}-\d{2}-\d{2} 04:00:00$/;
const TIME_ANY = /^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;

test("each folder has at least one file", () => {
  assert.ok(abyssFiles.length > 0, "no Abyss cycles");
  assert.ok(theaterFiles.length > 0, "no Theater seasons");
  assert.ok(stygianFiles.length > 0, "no Stygian Onslaught seasons");
});

test("every file is listed in endgameData.ts", () => {
  const loader = readFileSync("src/lib/genshin/endgameData.ts", "utf8");
  for (const [dir, files, listPattern] of [
    ["abyss", abyssFiles, /ABYSS_CYCLES[^=]*=\s*\[([^\]]*)\]/],
    ["theater", theaterFiles, /THEATER_SEASONS[^=]*=\s*\[([^\]]*)\]/],
    ["stygian", stygianFiles, /STYGIAN_SEASONS[^=]*=\s*\[([^\]]*)\]/],
  ] as const) {
    for (const f of files) {
      const imported = loader.match(new RegExp(`import (\\w+) from "@/data/genshin/${dir}/${f.replace(".", "\\.")}"`));
      assert.ok(imported, `${dir}/${f} isn't imported in endgameData.ts`);
      const listed = loader.match(listPattern)?.[1].split(",").map((x) => x.trim()) ?? [];
      assert.ok(listed.includes(imported[1]), `${dir}/${f} is imported but not in its list in endgameData.ts`);
    }
  }
});

for (const [dir, entries, pattern, label] of [
  ["abyss", cycles, TIME_04, "the 04:00 reset"],
  ["theater", seasons, TIME_04, "the 04:00 reset"],
  ["stygian", stygianSeasons, TIME_ANY, "a valid server timestamp"],
] as const) {
  test(`${dir}: each file is named for its start, starts and ends at ${label}, and none overlap`, () => {
    for (const [file, e] of entries) {
      assert.match(e.start, pattern, `${dir}/${file}: start`);
      assert.match(e.end, pattern, `${dir}/${file}: end`);
      assert.equal(file, `${e.start.slice(0, 10)}.json`, `${dir}/${file}: named for another day than its start`);
      assert.ok(e.start < e.end, `${dir}/${file}: starts after it ends`);
    }
    for (let i = 1; i < entries.length; i++) {
      const [prevFile, prev] = entries[i - 1];
      const [file, e] = entries[i];
      assert.ok(prev.end <= e.start, `${dir}/${prevFile} runs into ${file}`);
    }
  });
}

test("abyss: floors 11 and 12, each half with a disorder and real suited elements, three chambers with waves in both halves", () => {
  for (const [file, c] of cycles) {
    assert.ok(c.blessing.name && c.blessing.summary, `${file}: blessing`);
    assert.deepEqual(
      c.floors.map((f) => f.floor),
      ABYSS_FLOORS,
      `${file}: floors`,
    );
    for (const floor of c.floors) {
      for (const h of ABYSS_HALVES) {
        const half = floor.halves[h];
        const tag = `${file} floor ${floor.floor} ${h} half`;
        assert.ok(half, `${tag}: missing`);
        assert.ok(half.disorder.length > 0 && half.disorder.every((d) => d.trim()), `${tag}: disorder`);
        assert.ok(half.why.trim(), `${tag}: no reason for its elements`);
        assert.ok(half.elements.length > 0, `${tag}: no suited elements`);
        assert.equal(new Set(half.elements).size, half.elements.length, `${tag}: an element twice`);
        for (const el of half.elements) assert.ok(ELEMENTS.has(el), `${tag}: "${el}" isn't an element`);
      }
      assert.deepEqual(
        floor.chambers.map((ch) => ch.chamber),
        [1, 2, 3],
        `${file} floor ${floor.floor}: chambers`,
      );
      for (const ch of floor.chambers) {
        const tag = `${file} floor ${floor.floor} chamber ${ch.chamber}`;
        assert.ok(Number.isInteger(ch.level) && ch.level > 0 && ch.level <= 120, `${tag}: level`);
        for (const h of ABYSS_HALVES) {
          assert.ok(ch[h].length > 0, `${tag}: no waves in the ${h} half`);
          ch[h].forEach((wave, w) => {
            assert.ok(wave.length > 0, `${tag}: ${h} half wave ${w + 1} is empty`);
            for (const e of wave) {
              assert.ok(e.name.trim(), `${tag}: an enemy with no name`);
              assert.ok(Number.isInteger(e.count) && e.count > 0, `${tag}: ${e.name} count`);
            }
          });
        }
      }
    }
  }
});

test("theater: three real elements, guests and opening characters that exist, modes in order", () => {
  for (let i = 0; i < seasons.length; i++) {
    const [file, s] = seasons[i];
    if (i > 0) assert.equal(s.season, seasons[i - 1][1].season + 1, `${file}: season number doesn't follow the last`);
    assert.equal(s.elements.length, 3, `${file}: elements`);
    assert.equal(new Set(s.elements).size, 3, `${file}: an element twice`);
    for (const el of s.elements) assert.ok(ELEMENTS.has(el), `${file}: "${el}" isn't an element`);
    const all = [...s.openingCharacters, ...s.specialGuests];
    assert.equal(new Set(all).size, all.length, `${file}: a character listed twice`);
    for (const key of all) assert.ok(characters[key], `${file}: "${key}" isn't a characters.json key`);
    for (const key of s.openingCharacters) {
      assert.ok(s.elements.includes(characters[key].element ?? ""), `${file}: opening ${key} isn't of the season's elements`);
    }
    assert.ok(s.modes.length > 0, `${file}: no modes`);
    s.modes.forEach((m, j) => {
      assert.ok(m.name.trim(), `${file}: mode name`);
      assert.ok(Number.isInteger(m.characters) && m.characters > 0, `${file} ${m.name}: characters`);
      assert.ok(Number.isInteger(m.minLevel) && m.minLevel >= 1 && m.minLevel <= 100, `${file} ${m.name}: minLevel`);
      if (j > 0) {
        assert.ok(m.characters > s.modes[j - 1].characters, `${file} ${m.name}: fewer characters than the mode before`);
        assert.ok(m.minLevel >= s.modes[j - 1].minLevel, `${file} ${m.name}: a lower level than the mode before`);
      }
    });
    assert.ok(s.enemies.length > 0, `${file}: no enemies`);
    for (const e of s.enemies) {
      assert.ok(e.name.trim(), `${file}: an enemy with no name`);
      assert.ok(Number.isInteger(e.level) && e.level > 0, `${file} ${e.name}: level`);
    }
  }
});

test("stygian: three bosses with real suited elements and the top three difficulties in order", () => {
  for (let i = 0; i < stygianSeasons.length; i++) {
    const [file, s] = stygianSeasons[i];
    assert.ok(Number.isInteger(s.season) && s.season > 0, `${file}: season`);
    if (i > 0) assert.equal(s.season, stygianSeasons[i - 1][1].season + 1, `${file}: season number doesn't follow the last`);
    assert.ok(s.name.trim(), `${file}: name`);
    assert.equal(s.bosses.length, STYGIAN_BOSSES, `${file}: bosses count`);
    assert.deepEqual(
      s.bosses.map((b) => b.battlefield),
      [1, 2, 3],
      `${file}: battlefields`,
    );
    for (const b of s.bosses) {
      const tag = `${file} battlefield ${b.battlefield}`;
      assert.ok(b.name.trim(), `${tag}: boss name`);
      assert.ok(b.why.trim(), `${tag}: no reason for its elements`);
      assert.ok(b.elements.length > 0, `${tag}: no suited elements`);
      assert.equal(new Set(b.elements).size, b.elements.length, `${tag}: an element twice`);
      for (const el of b.elements) assert.ok(ELEMENTS.has(el), `${tag}: "${el}" isn't an element`);
      if (b.mechanics) {
        assert.ok(b.mechanics.menacing.length > 0 && b.mechanics.menacing.every((m) => m.trim()), `${tag}: menacing mechanics`);
        assert.ok(
          b.mechanics.fearlessDire.length > 0 && b.mechanics.fearlessDire.every((m) => m.trim()),
          `${tag}: fearlessDire mechanics`,
        );
      }
    }
    assert.deepEqual(
      s.difficulties.map((d) => d.name),
      [...STYGIAN_DIFFICULTIES],
      `${file}: difficulties`,
    );
    s.difficulties.forEach((d, j) => {
      const tag = `${file} ${d.name}`;
      assert.ok(Number.isInteger(d.level) && d.level > 0 && d.level <= 120, `${tag}: level`);
      if (j > 0) assert.ok(d.level > s.difficulties[j - 1].level, `${tag}: level not higher than previous difficulty`);
      assert.ok(Number.isInteger(d.timeLimitSeconds) && d.timeLimitSeconds > 0, `${tag}: timeLimitSeconds`);
      assert.equal(typeof d.noRepeatGear, "boolean", `${tag}: noRepeatGear`);
      assert.ok(d.rules.length > 0 && d.rules.every((r) => r.trim()), `${tag}: rules`);
    });
  }
});

test("every enemy is in the game data or listed as too new for it", () => {
  const named = new Set<string>();
  for (const [file, c] of cycles) {
    for (const floor of c.floors) {
      for (const h of ABYSS_HALVES) {
        for (const ch of floor.chambers) for (const e of ch[h].flat()) named.add(`${e.name}\u0000abyss/${file}`);
      }
    }
  }
  for (const [file, s] of seasons) for (const e of s.enemies) named.add(`${e.name}\u0000theater/${file}`);
  for (const [file, s] of stygianSeasons) for (const b of s.bosses) named.add(`${b.name}\u0000stygian/${file}`);
  const used = new Set<string>();
  for (const entry of named) {
    const [name, where] = entry.split("\u0000");
    used.add(name);
    assert.ok(
      enemyNames.has(name) || NOT_IN_GAME_DATA[name],
      `${where}: "${name}" isn't in enemyNames.json (a typo, or add it to NOT_IN_GAME_DATA with why)`,
    );
  }
  for (const name of Object.keys(NOT_IN_GAME_DATA)) {
    assert.ok(!enemyNames.has(name), `"${name}" is in the game data now; take it off NOT_IN_GAME_DATA`);
    assert.ok(used.has(name), `"${name}" is on NOT_IN_GAME_DATA but no file names it`);
  }
});
