import { test } from "node:test";
import assert from "node:assert/strict";
import { publicShowcase } from "./publicProfile.ts";
import type { GenshinData, GoodArtifact } from "./types.ts";

const piece = (location: string | undefined, slotKey = "flower"): GoodArtifact => ({
  setKey: "GoldenTroupe",
  slotKey,
  level: 20,
  rarity: 5,
  mainStatKey: "hp",
  location,
  lock: true,
  substats: [{ key: "critRate_", value: 3.9 }],
});

const account = (): GenshinData => ({
  format: "GOOD",
  version: 3,
  source: "Scanner",
  characters: [
    { key: "Furina", level: 90, constellation: 2, ascension: 6, talent: { auto: 1, skill: 10, burst: 9 }, obtained: "2023-11-08" },
    { key: "TravelerAnemo", level: 80, constellation: 6 },
    { key: "Amber", level: 20, constellation: 0 },
  ],
  weapons: [
    { key: "SplendorOfTranquilWaters", level: 90, refinement: 1, ascension: 6, location: "Furina", lock: true },
    { key: "SkywardBlade", level: 90, refinement: 1, location: "Amber" },
    { key: "DullBlade", level: 1, refinement: 1 },
  ],
  artifacts: [piece("Furina"), piece("Furina", "plume"), piece("Amber"), piece(undefined)],
  materials: { Mora: 123 },
});
const options = { elementColors: true, pieceCv: false };
const team = (title: string, ...keys: string[]) => ({
  title,
  picks: Array.from({ length: 5 }, (_, i) => keys[i] ?? null),
});

test("holds only the showcased characters and what their cards show", () => {
  const copy = publicShowcase(account(), [team("Main", "Furina")], options, "Anemo");
  assert.deepEqual(copy, {
    showcases: [{ title: "Main", picks: ["Furina", null, null, null, null] }],
    showcaseOptions: options,
    travelerElement: null,
    characters: [
      {
        key: "Furina",
        level: 90,
        constellation: 2,
        ascension: 6,
        talent: { auto: 1, skill: 10, burst: 9 },
        weapon: { key: "SplendorOfTranquilWaters", level: 90, refinement: 1, ascension: 6 },
        artifacts: ["flower", "plume"].map((slotKey) => ({
          setKey: "GoldenTroupe",
          slotKey,
          level: 20,
          rarity: 5,
          mainStatKey: "hp",
          substats: [{ key: "critRate_", value: 3.9 }],
        })),
      },
    ],
  });
});

test("lists a character once however many showcases they're in", () => {
  const copy = publicShowcase(account(), [team("A", "Furina", "Amber"), team("B", "Amber")], options, null);
  assert.deepEqual(copy.characters.map((c) => c.key), ["Furina", "Amber"]);
  assert.equal(copy.showcases.length, 2);
});

test("leaves out empty showcases and characters no longer in the upload", () => {
  const copy = publicShowcase(account(), [team("Empty"), team("Gone", "Zhongli"), team("Mixed", "Zhongli", "Amber")], options, null);
  assert.deepEqual(copy.showcases, [{ title: "Mixed", picks: [null, "Amber", null, null, null] }]);
  assert.deepEqual(copy.characters.map((c) => c.key), ["Amber"]);
});

test("gives the Traveler's element only when the Traveler is shown", () => {
  assert.equal(publicShowcase(account(), [team("A", "TravelerAnemo")], options, "Anemo").travelerElement, "Anemo");
  assert.equal(publicShowcase(account(), [team("A", "Amber")], options, "Anemo").travelerElement, null);
});

test("finds the Traveler's gear under the other Traveler key", () => {
  const data = account();
  data.artifacts.push(piece("Traveler", "sands"));
  const [traveler] = publicShowcase(data, [team("A", "TravelerAnemo")], options, null).characters;
  assert.deepEqual(traveler.artifacts.map((a) => a.slotKey), ["sands"]);
});

test("keeps at most five pieces a character, and nothing for bare ones", () => {
  const data = account();
  data.artifacts = Array.from({ length: 300 }, () => piece("Furina"));
  const copy = publicShowcase(data, [team("A", "Furina", "TravelerAnemo")], options, null);
  assert.equal(copy.characters[0].artifacts.length, 5);
  assert.deepEqual(copy.characters[1].artifacts, []);
  assert.equal(copy.characters[1].weapon, undefined);
});

test("an account with nothing picked gives an empty copy", () => {
  const copy = publicShowcase(account(), [team("Showcase")], options, null);
  assert.deepEqual([copy.showcases, copy.characters], [[], []]);
});
