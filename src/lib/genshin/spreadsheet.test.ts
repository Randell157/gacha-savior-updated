import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keepMarkFor } from "./artifactCleanup.ts";
import { parseGoodText } from "./parseGood.ts";
import { spreadsheetFileName, spreadsheetSheets, type SpreadsheetNames } from "./spreadsheet.ts";
import type { GenshinData, GoodArtifact } from "./types.ts";
import { readXlsx, writeXlsx } from "../xlsx.ts";

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const weaponData: Record<string, { name: string; rarity: number; type: string }> = json("src/data/genshin/weapons.json").weapons;
const setData: Record<string, { name: string }> = json("src/data/genshin/artifactSets.json").sets;
const id = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, "");

// The real names from the game data, looked up the way the site's helpers do.
const names: SpreadsheetNames = {
  character: (key) => ({ Furina: "Furina", KaedeharaKazuha: "Kaedehara Kazuha", Bennett: "Bennett", Traveler: "Traveler" })[key] ?? key,
  characterInfo: (key) => ({ Furina: { rarity: 5, element: "Hydro" }, KaedeharaKazuha: { rarity: 5, element: "Anemo" }, Bennett: { rarity: 4, element: "Pyro" } })[key] ?? {},
  weapon: (key) => weaponData[id(key)]?.name ?? key,
  weaponInfo: (key) => weaponData[id(key)] ?? {},
  set: (key) => setData[id(key)]?.name ?? key,
};

const piece = (over: Partial<GoodArtifact>): GoodArtifact => ({
  setKey: "GoldenTroupe",
  slotKey: "flower",
  level: 20,
  rarity: 5,
  mainStatKey: "hp",
  substats: [
    { key: "critRate_", value: 10.5 },
    { key: "critDMG_", value: 21.8 },
    { key: "hp_", value: 9.9 },
    { key: "enerRech_", value: 6.5 },
  ],
  ...over,
});

const data: GenshinData = {
  format: "GOOD",
  version: 2,
  characters: [
    { key: "Furina", level: 90, ascension: 6, constellation: 2, talent: { auto: 1, skill: 10, burst: 10 } },
    { key: "Bennett", level: 80, ascension: 5, constellation: 6, talent: { auto: 1, skill: 8, burst: 13 } },
    { key: "TravelerAnemo", level: 70, ascension: 4, constellation: 0 },
  ],
  weapons: [
    { key: "SplendorOfTranquilWaters", level: 90, ascension: 6, refinement: 1, location: "Furina" },
    { key: "SacrificialSword", level: 90, ascension: 6, refinement: 3, location: "Bennett" },
    { key: "SacrificialSword", level: 1, ascension: 0, refinement: 1 },
    { key: "SacrificialSword", level: 20, ascension: 1, refinement: 1 },
    { key: "FavoniusSword", level: 40, ascension: 2, refinement: 1 },
    { key: "FavoniusSword", level: 1, ascension: 0, refinement: 1 },
    { key: "DullBlade", level: 1, ascension: 0, refinement: 1, location: "Traveler" },
  ],
  artifacts: [
    piece({ location: "Furina" }),
    piece({ slotKey: "sands", mainStatKey: "hp_", location: "Furina", substats: [{ key: "critDMG_", value: 27.2 }, { key: "critRate_", value: 6.6 }, { key: "atk", value: 19 }] }),
    piece({ slotKey: "plume", mainStatKey: "atk", location: "Furina" }),
    piece({ setKey: "EmblemOfSeveredFate", slotKey: "goblet", level: 0, mainStatKey: "hydro_dmg_", substats: [{ key: "def", value: 19 }, { key: "eleMas", value: 16 }, { key: "atk_", value: 4.7 }] }),
    piece({ setKey: "NoblesseOblige", slotKey: "circlet", level: 16, mainStatKey: "heal_", location: "Traveler", substats: [{ key: "critRate_", value: 3.5 }] }),
  ],
  materials: {},
};

const input = {
  data,
  notes: { Furina: { note: '=SUM(A1) "off-field"', tags: ["Main team", "Hydro"] } },
  keepMarks: [keepMarkFor(data.artifacts[3])],
  names,
};

const rowsOf = (sheet: { rows: unknown[][] }) => {
  const [header, ...rows] = sheet.rows;
  return rows.map((r) => Object.fromEntries((header as string[]).map((h, i) => [h, r[i]])));
};

test("the characters sheet has readable names, talents, gear, Total CV and notes", () => {
  const [characters] = spreadsheetSheets(input);
  assert.equal(characters.name, "Characters");
  assert.deepEqual(characters.rows[0], ["Name", "Rarity", "Element", "Level", "Ascension", "Constellation", "Normal attack", "Elemental skill", "Elemental burst", "Weapon", "Artifact sets", "Total CV", "Notes", "Tags"]);
  const [bennett, furina, traveler] = rowsOf(characters);
  assert.deepEqual(furina, {
    Name: "Furina", Rarity: 5, Element: "Hydro", Level: 90, Ascension: 6, Constellation: 2,
    "Normal attack": 1, "Elemental skill": 10, "Elemental burst": 10,
    Weapon: "Splendor of Tranquil Waters", "Artifact sets": "Golden Troupe (3)", "Total CV": 126,
    Notes: '=SUM(A1) "off-field"', Tags: "Main team, Hydro",
  });
  // Nothing on: empty cells, not zeros. Gear held by "Traveler" finds the TravelerAnemo the export lists.
  assert.equal(bennett.Weapon, "Sacrificial Sword");
  assert.equal(bennett["Artifact sets"], null);
  assert.equal(bennett["Total CV"], null);
  assert.equal(traveler.Name, "TravelerAnemo");
  assert.equal(traveler.Weapon, "Dull Blade");
  assert.equal(traveler["Total CV"], 7);
  assert.equal(traveler["Normal attack"], null);
});

test("the weapons sheet names the holder and the spare copies", () => {
  const weapons = rowsOf(spreadsheetSheets(input)[1]);
  assert.deepEqual(weapons.map((w) => [w.Name, w.Level, w.Holder, w["Spare copies"]]), [
    ["Splendor of Tranquil Waters", 90, "Furina", null],
    // Two copies, none equipped: the higher one is kept, the other is its spare.
    ["Favonius Sword", 40, "Not equipped", 1],
    ["Favonius Sword", 1, "Not equipped (spare)", null],
    ["Sacrificial Sword", 90, "Bennett", 2],
    ["Sacrificial Sword", 20, "Not equipped (spare)", null],
    ["Sacrificial Sword", 1, "Not equipped (spare)", null],
    // 1★ weapons have no spares; "Traveler" finds the owned TravelerAnemo.
    ["Dull Blade", 1, "TravelerAnemo", null],
  ]);
  assert.deepEqual([weapons[0].Rarity, weapons[0].Type, weapons[0].Refinement, weapons[0].Ascension], [5, "Sword", 1, 6]);
});

test("the artifacts sheet has a column per substat, CV, holder, Cleanup and Keep", () => {
  const artifacts = rowsOf(spreadsheetSheets(input)[2]);
  assert.deepEqual(artifacts.map((a) => [a.Set, a.Slot]), [
    ["Emblem of Severed Fate", "Goblet of Eonothem"],
    ["Golden Troupe", "Flower of Life"],
    ["Golden Troupe", "Plume of Death"],
    ["Golden Troupe", "Sands of Eon"],
    ["Noblesse Oblige", "Circlet of Logos"],
  ]);
  const [emblem, flower, , sands, circlet] = artifacts;
  assert.deepEqual(flower, {
    Set: "Golden Troupe", Slot: "Flower of Life", Rarity: 5, Level: 20, "Main stat": "HP 4780",
    "Substat 1": "CRIT Rate 10.5%", "Substat 2": "CRIT DMG 21.8%", "Substat 3": "HP% 9.9%", "Substat 4": "Energy Recharge 6.5%",
    CV: 42.8, Holder: "Furina", Cleanup: null, Keep: null,
  });
  assert.equal(sands["Main stat"], "HP% 46.6%");
  assert.equal(sands["Substat 4"], null);
  // Main stat values are only known at 5★ +20; the Keep mark stops the weak +0 goblet being listed.
  assert.deepEqual([emblem["Main stat"], emblem.CV, emblem.Holder, emblem.Cleanup, emblem.Keep], ["Hydro DMG Bonus", 0, "Not equipped", null, "Keep"]);
  assert.equal(circlet["Main stat"], "Healing Bonus");
  assert.equal(circlet.Holder, "TravelerAnemo");
});

test("without the Keep mark the goblet is a cleanup candidate", () => {
  const artifacts = rowsOf(spreadsheetSheets({ ...input, keepMarks: [] })[2]);
  assert.equal(artifacts[0].Cleanup, "Weak at +0");
  assert.equal(artifacts[0].Keep, null);
});

test("the test export's spreadsheet reads back with a row per item and no GOOD keys", async () => {
  const parsed = parseGoodText(readFileSync("public/sample-data/test-account/all-characters.json", "utf8"));
  assert.ok(parsed.ok);
  const bytes = await writeXlsx(spreadsheetSheets({ data: parsed.data, notes: {}, keepMarks: [], names }));
  const sheets = await readXlsx(bytes);
  assert.deepEqual(Object.keys(sheets), ["Characters", "Weapons", "Artifacts"]);
  assert.equal(sheets.Characters.length, 1 + parsed.data.characters.length);
  assert.equal(sheets.Weapons.length, 1 + parsed.data.weapons.length);
  assert.equal(sheets.Artifacts.length, 1 + parsed.data.artifacts.length);
  // Every weapon and set name came from the game data, not a key.
  const known = new Set([...Object.values(weaponData).map((w) => w.name), ...Object.values(setData).map((s) => s.name)]);
  for (const row of sheets.Weapons.slice(1)) assert.ok(known.has(row[0]), row[0]);
  for (const row of sheets.Artifacts.slice(1)) assert.ok(known.has(row[0]), row[0]);
  for (const row of sheets.Artifacts.slice(1)) for (const cell of row.slice(4, 9)) assert.doesNotMatch(cell, /_/);
});

test("the file is named for the date on the player's own calendar", () => {
  assert.equal(spreadsheetFileName(new Date(2026, 10, 26, 19, 32)), "gacha-savior-genshin-2026-11-26.xlsx");
  assert.equal(spreadsheetFileName(new Date(2026, 0, 5, 0, 1)), "gacha-savior-genshin-2026-01-05.xlsx");
});

test("a blank substat slot stays empty, and a weapon held twice counts its spares once", () => {
  const two: GenshinData = {
    ...data,
    weapons: [
      { key: "FavoniusLance", level: 90, refinement: 5, location: "Furina" },
      { key: "FavoniusLance", level: 80, refinement: 1, location: "Bennett" },
      { key: "FavoniusLance", level: 1, refinement: 1 },
      { key: "FavoniusLance", level: 1, refinement: 1 },
    ],
    artifacts: [piece({ substats: [{ key: "critRate_", value: 3.9 }, { key: "", value: 0 }] })],
  };
  const [, weapons, artifacts] = spreadsheetSheets({ ...input, data: two, keepMarks: [] }).map(rowsOf);
  assert.deepEqual(weapons.map((w) => [w.Holder, w["Spare copies"]]), [
    ["Furina", 2],
    ["Bennett", null],
    ["Not equipped (spare)", null],
    ["Not equipped (spare)", null],
  ]);
  assert.deepEqual([artifacts[0]["Substat 1"], artifacts[0]["Substat 2"]], ["CRIT Rate 3.9%", null]);
});

test("two equipped copies with no spare leave the spare column empty, not 0", () => {
  const held: GenshinData = {
    ...data,
    weapons: [
      { key: "FavoniusLance", level: 90, refinement: 2, location: "Furina" },
      { key: "FavoniusLance", level: 80, refinement: 1, location: "Bennett" },
    ],
  };
  const weapons = rowsOf(spreadsheetSheets({ ...input, data: held })[1]);
  assert.deepEqual(weapons.map((w) => w["Spare copies"]), [null, null]);
});

test("a character with no saved note has an empty one, whatever its key", () => {
  const [characters] = spreadsheetSheets({
    ...input,
    data: { ...input.data, characters: [{ key: "constructor", level: 1, constellation: 0 }] as GenshinData["characters"] },
  });
  const [row] = rowsOf(characters);
  assert.equal(row.Notes, null);
  assert.equal(row.Tags, null);
});
