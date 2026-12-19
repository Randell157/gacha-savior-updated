import { test } from "node:test";
import assert from "node:assert/strict";
import { canBePublicProfileId, parsePublicProfile, publicShowcase } from "./publicProfile.ts";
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

test("parsePublicProfile round-trips a valid copy and drops extra private fields", () => {
  const copy = publicShowcase(account(), [team("Main", "Furina")], options, "Anemo");
  const when = new Date("2026-12-17T08:00:00Z");
  const parsed = parsePublicProfile({
    username: "  Randell ",
    avatar: "Furina",
    avatarImage: null,
    ...copy,
    updatedAt: { toDate: () => when },
    uid: "secret-uid",
    email: "secret@example.test",
  });
  assert.deepEqual(parsed, {
    username: "Randell",
    avatar: "Furina",
    avatarImage: null,
    updatedAt: when,
    ...copy,
  });
});

test("parsePublicProfile rejects non-objects and invalid usernames", () => {
  assert.equal(parsePublicProfile(null), null);
  assert.equal(parsePublicProfile([]), null);
  for (const bad of ["", "   ", "a/b", "a@b", ".", "..", "a".repeat(65)]) {
    assert.equal(parsePublicProfile({ username: bad, showcases: [], characters: [] }), null);
  }
});

test("parsePublicProfile strips unsafe or oversized pictures and keeps valid JPEG data URLs", () => {
  const valid = "data:image/jpeg;base64,/9j/4AAQ";
  assert.equal(parsePublicProfile({ username: "Ok", avatarImage: valid })?.avatarImage, valid);
  for (const bad of [
    "https://example.com/pic.jpg",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "javascript:alert(1)",
    "data:image/jpeg;base64," + "A".repeat(200_000),
  ]) {
    assert.equal(parsePublicProfile({ username: "Ok", avatarImage: bad })?.avatarImage, null);
  }
});

test("parsePublicProfile caps lists and drops malformed entries and unreferenced characters", () => {
  const makeChar = (key: string) => ({
    key,
    level: 90,
    constellation: 0,
    ascension: 6,
    talent: { auto: 1, skill: 9, burst: 9 },
    weapon: { key: "SkywardBlade", level: 90, refinement: 1, lock: true },
    artifacts: ["flower", "plume", "sands", "goblet", "circlet", "flower", "invalidSlot"].map((slotKey) => ({
      setKey: "GoldenTroupe",
      slotKey,
      level: 20,
      rarity: 5,
      mainStatKey: "hp",
      lock: true,
      substats: Array.from({ length: 6 }, (_, s) => ({ key: s === 0 ? "critRate_" : "atk_", value: 3.1 })),
    })),
    obtained: "2024-01-01",
    uid: "hidden",
  });
  const chars = [...Array.from({ length: 28 }, (_, i) => makeChar(`C${i}`)), { key: "Bad", level: 999, constellation: 0 }];
  const showcases = [
    { title: "  ", picks: ["C0", "Missing", "C25", "Bad", "C1", "C2"] },
    { title: "Empty", picks: ["Missing", null] },
    ...Array.from({ length: 6 }, (_, i) => ({ title: `S${i}`.repeat(30), picks: [`C${i}`] })),
  ];
  const parsed = parsePublicProfile({ username: "Cap", characters: chars, showcases });
  assert.ok(parsed);
  // Only the first 5 raw entries are read; the empty one is dropped, leaving 4.
  assert.equal(parsed.showcases.length, 4);
  assert.equal(parsed.showcases[0].title, "Showcase");
  assert.deepEqual(parsed.showcases[0].picks, ["C0", null, null, null, "C1"]);
  assert.equal(parsed.showcases[1].title.length, 40);
  assert.deepEqual(parsed.characters.map((c) => c.key), ["C0", "C1", "C2"]);
  assert.equal(parsed.characters[0].artifacts.length, 5);
  assert.equal(parsed.characters[0].artifacts[0].substats.length, 4);
  assert.equal("lock" in (parsed.characters[0].weapon ?? {}), false);
  assert.equal("lock" in parsed.characters[0].artifacts[0], false);
  assert.equal("obtained" in parsed.characters[0], false);

  const sixFull = parsePublicProfile({
    username: "Cap",
    characters: chars,
    showcases: Array.from({ length: 6 }, (_, i) => ({ title: `S${i}`, picks: [`C${i}`] })),
  });
  assert.equal(sixFull?.showcases.length, 5);
});

test("parsePublicProfile drops bad weapon and keeps valid character", () => {
  const parsed = parsePublicProfile({
    username: "Ok",
    characters: [
      {
        key: "Amber",
        level: 40,
        constellation: 1,
        talent: { auto: 99, skill: 1, burst: 1 },
        weapon: { key: "Bow", level: 999, refinement: 1 },
        artifacts: [{ setKey: "Set", slotKey: "hat", level: 1, rarity: 4, substats: [] }],
      },
    ],
    showcases: [{ title: "Team", picks: ["Amber"] }],
  });
  assert.ok(parsed);
  assert.equal(parsed.characters[0].weapon, undefined);
  assert.equal(parsed.characters[0].talent, undefined);
  assert.deepEqual(parsed.characters[0].artifacts, []);
});

test("parsePublicProfile rejects non-integer numbers, unsafe keys, unknown stats, duplicates and bad elements", () => {
  const parsed = parsePublicProfile({
    username: "Strict",
    avatar: "../secret",
    travelerElement: "UnknownElement",
    characters: [
      { key: "../Amber", level: 90, constellation: 0, artifacts: [] },
      { key: "Furina", level: 90.5, constellation: 0, artifacts: [] },
      {
        key: "Amber",
        level: 80,
        constellation: 1,
        ascension: 2.5,
        talent: { auto: 1.5, skill: 2, burst: 2 },
        weapon: { key: "Bow?x=1", level: 90, refinement: 1 },
        artifacts: [
          {
            setKey: "GoldenTroupe",
            slotKey: "flower",
            level: 20,
            rarity: 5,
            mainStatKey: "constructor",
            substats: [
              { key: "critRate_", value: 3.9 },
              { key: "notAStat", value: 10 },
              { key: "constructor", value: 1 },
              { key: "atk_", value: -5 },
            ],
          },
          {
            setKey: "GoldenTroupe",
            slotKey: "flower",
            level: 20,
            rarity: 5,
            mainStatKey: "hp",
            substats: [],
          },
          { setKey: "Set/../../x", slotKey: "plume", level: 20, rarity: 5, substats: [] },
          { setKey: "GoldenTroupe", slotKey: "sands", level: 10.5, rarity: 5, substats: [] },
        ],
      },
      {
        key: "Kaeya",
        level: 50,
        constellation: 0,
        weapon: { key: "CoolSteel", level: 50, refinement: 1.5 },
        artifacts: [
          {
            setKey: "GladiatorsFinale",
            slotKey: "plume",
            level: 0,
            rarity: 4,
            mainStatKey: "atk",
            substats: [{ key: "hp", value: 99_999 }],
          },
        ],
      },
    ],
    showcases: [{ title: "Team", picks: ["Amber", "Amber", "Kaeya", "../Amber", "Furina"] }],
  });
  assert.ok(parsed);
  assert.equal(parsed.avatar, null);
  assert.equal(parsed.travelerElement, null);
  assert.deepEqual(parsed.showcases[0].picks, ["Amber", null, "Kaeya", null, null]);
  assert.deepEqual(parsed.characters.map((c) => c.key), ["Amber", "Kaeya"]);
  const [amber, kaeya] = parsed.characters;
  assert.equal(amber.ascension, undefined);
  assert.equal(amber.talent, undefined);
  assert.equal(amber.weapon, undefined);
  assert.equal(amber.artifacts.length, 1);
  assert.equal(amber.artifacts[0].mainStatKey, undefined);
  assert.deepEqual(amber.artifacts[0].substats, [{ key: "critRate_", value: 3.9 }]);
  assert.equal(kaeya.weapon, undefined);
  assert.deepEqual(kaeya.artifacts[0].substats, []);
});

test("canBePublicProfileId rejects invalid usernames and Firestore-reserved IDs", () => {
  for (const bad of ["", "a/b", "a@b", "..", "a".repeat(65), "__foo__", "____", "__a__"]) {
    assert.equal(canBePublicProfileId(bad), false, bad);
  }
  for (const ok of ["__", "__foo", "foo__", "Randell"]) {
    assert.equal(canBePublicProfileId(ok), true, ok);
  }
});
