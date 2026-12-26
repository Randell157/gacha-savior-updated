import { test } from "node:test";
import assert from "node:assert/strict";
import { axisTicks, capTimeline, laneRows, metricChange, readTimeline, summarize, timelineSpan, type TimelinePoint } from "./timeline.ts";
import type { GenshinData, GoodArtifact } from "./types.ts";
import { pullDate } from "./wishes.ts";

const SLOTS = ["flower", "plume", "sands", "goblet", "circlet"];

/** A piece with the given CRIT Rate and CRIT DMG substats (so CV = rate × 2 + dmg). */
function piece(location: string, slotKey: string, rate: number, dmg: number): GoodArtifact {
  return {
    setKey: "GladiatorsFinale",
    slotKey,
    level: 20,
    rarity: 5,
    mainStatKey: "hp",
    location,
    lock: false,
    substats: [
      { key: "critRate_", value: rate },
      { key: "critDMG_", value: dmg },
    ],
  } as GoodArtifact;
}

const DATA: GenshinData = {
  format: "GOOD",
  version: 2,
  source: "test",
  characters: [
    { key: "Furina", level: 90, constellation: 0 },
    { key: "Bennett", level: 80, constellation: 6 },
    { key: "TravelerAnemo", level: 70, constellation: 0 },
  ],
  weapons: [
    { key: "SplendorOfTranquilWaters", level: 90, refinement: 1, location: "Furina" },
    { key: "SkywardBlade", level: 1, refinement: 1 },
  ],
  // Furina wears all five (CV 10 each = 50); Bennett all five (CV 20 each = 100);
  // the Traveler (held by "Traveler", as older exports write it) only four, so isn't counted.
  artifacts: [
    ...SLOTS.map((s) => piece("Furina", s, 2, 6)),
    ...SLOTS.map((s) => piece("Bennett", s, 5, 10)),
    ...SLOTS.slice(0, 4).map((s) => piece("Traveler", s, 10, 10)),
    piece("", "flower", 3.9, 7.8),
  ],
  materials: {},
} as unknown as GenshinData;

const rarity = (key: string) => (key === "Bennett" ? 4 : 5);

test("summarize counts the upload, averages Total CV over fully built characters and levels", () => {
  const at = new Date("2026-11-29T10:00:00Z");
  assert.deepEqual(summarize(DATA, at, rarity), {
    at: "2026-11-29T10:00:00.000Z",
    characters: 3,
    fiveStarCharacters: 2,
    weapons: 2,
    artifacts: 15,
    averageCv: 75,
    level90: 1,
    averageLevel: 80,
  });
});

test("summarize marks a seeded point and has no average CV when nobody wears five pieces", () => {
  const bare = { ...DATA, artifacts: [], characters: [] } as GenshinData;
  const point = summarize(bare, new Date(0), rarity, true);
  assert.equal(point.averageCv, null);
  assert.equal(point.averageLevel, 0);
  assert.equal(point.seeded, true);
});

test("summarize counts a character with five pieces in five different slots only", () => {
  const twoFlowers = {
    ...DATA,
    artifacts: [...SLOTS.slice(0, 4).map((s) => piece("Furina", s, 2, 6)), piece("Furina", "flower", 2, 6)],
  } as GenshinData;
  assert.equal(summarize(twoFlowers, new Date(0), rarity).averageCv, null);
});

const point = (at: string, characters: number, extra: Partial<TimelinePoint> = {}): TimelinePoint => ({
  at,
  characters,
  fiveStarCharacters: 1,
  weapons: 1,
  artifacts: 1,
  averageCv: 100,
  level90: 1,
  averageLevel: 80,
  ...extra,
});

test("readTimeline drops malformed points, keeps the seeded mark and sorts oldest first", () => {
  const stored = [
    point("2026-03-01T00:00:00.000Z", 12),
    { ...point("2026-01-01T00:00:00.000Z", 10), seeded: true, averageCv: null },
    { at: "not a date", characters: 1 },
    { ...point("2026-02-01T00:00:00.000Z", 11), weapons: -1 },
    null,
    "x",
  ];
  const read = readTimeline(stored);
  assert.deepEqual(read.map((p) => p.characters), [10, 12]);
  assert.equal(read[0].seeded, true);
  assert.equal(read[0].averageCv, null);
  assert.equal(read[1].seeded, undefined);
  assert.deepEqual(readTimeline(undefined), []);
});

test("metricChange runs from the first point that has the number to the last", () => {
  const points = [
    point("2026-01-01T00:00:00Z", 10, { averageCv: null }),
    point("2026-02-01T00:00:00Z", 12, { averageCv: 90 }),
    point("2026-03-01T00:00:00Z", 14, { averageCv: 101.4 }),
  ];
  assert.equal(metricChange(points, "characters"), 4);
  assert.equal(metricChange(points, "averageCv"), 11.4);
  assert.equal(metricChange(points.slice(0, 2), "averageCv"), null);
  assert.equal(metricChange(points.slice(0, 1), "characters"), null);
});

test("timelineSpan starts just before the first upload, or covers the past year with one point", () => {
  const now = new Date("2026-11-30T00:00:00Z");
  const one = timelineSpan([point("2026-11-29T00:00:00Z", 1)], now);
  assert.equal(one.end.getTime(), now.getTime());
  assert.equal(Math.round((now.getTime() - one.start.getTime()) / 864e5), 365);
  const many = timelineSpan([point("2025-11-30T00:00:00Z", 1), point("2026-06-01T00:00:00Z", 2)], now);
  assert.ok(many.start < new Date("2025-11-30T00:00:00Z"));
  assert.ok(many.start > new Date("2025-11-15T00:00:00Z"));
  assert.equal(many.end.getTime(), now.getTime());
});

test("timelineSpan keeps a single old point, or one ahead of the clock, on the chart", () => {
  const now = new Date("2026-11-30T00:00:00Z");
  const old = timelineSpan([point("2024-06-01T00:00:00Z", 1)], now);
  assert.ok(old.start < new Date("2024-06-01T00:00:00Z"));
  assert.equal(old.end.getTime(), now.getTime());
  const ahead = timelineSpan([point("2026-11-30T02:00:00Z", 1)], now);
  assert.equal(ahead.end.toISOString(), "2026-11-30T02:00:00.000Z");
});

test("axisTicks keeps counts whole and one-decimal numbers to tenths", () => {
  assert.deepEqual(axisTicks(0, 0, 4, 0), { values: [0, 1, 2], from: 0, to: 2, decimals: 0 });
  assert.deepEqual(axisTicks(3, 4, 4, 0).values, [3, 4]);
  const level = axisTicks(80, 80.1, 4, 1);
  assert.deepEqual(level.values, [79.8, 80, 80.2, 80.4]);
  assert.equal(level.decimals, 1);
  assert.deepEqual(axisTicks(96, 124, 4, 0).values, [90, 100, 110, 120, 130]);
  assert.deepEqual(axisTicks(48, 56, 4, 1).values, [48, 50, 52, 54, 56]);
  assert.deepEqual(axisTicks(1500, 1590, 4, 0).values, [1500, 1525, 1550, 1575, 1600]);
  // Labels never repeat.
  for (const [lo, hi, d] of [[0, 1, 0], [80, 80.1, 1], [3, 4, 0], [45.1, 45.3, 1]] as const) {
    const { values, decimals } = axisTicks(lo, hi, 4, d);
    const labels = values.map((v) => v.toFixed(decimals));
    assert.equal(new Set(labels).size, labels.length, `${lo}-${hi}: ${labels}`);
  }
});

test("pullDate reads the game's server time with its offset, or local time without one", () => {
  // 10:00 on an Asia server (UTC+8) is 02:00 UTC.
  assert.equal(pullDate("2026-11-30 10:00:00", 8)?.toISOString(), "2026-11-30T02:00:00.000Z");
  assert.equal(pullDate("2026-11-30 10:00:00", -5)?.toISOString(), "2026-11-30T15:00:00.000Z");
  assert.equal(pullDate("2026-11-30 10:00:00", null)?.getHours(), 10);
  assert.equal(pullDate("not a time", 8), null);
});

test("laneRows stacks crowded marks, up to the last row", () => {
  assert.deepEqual(laneRows([0, 4, 6, 8, 30], 9, 3), [0, 1, 2, 2, 0]);
  assert.deepEqual(laneRows([0, 20, 40], 9, 2), [0, 0, 0]);
});

test("an upload after another saves the character and weapon keys new in it; seeded and first points don't", () => {
  const before = {
    ...DATA,
    characters: DATA.characters.filter((c) => c.key !== "Furina"),
    weapons: [{ key: "SkywardBlade", level: 1, refinement: 1 }],
  } as GenshinData;
  const at = new Date("2026-12-01T10:00:00Z");
  const weaponRarity = (key: string) => (key === "SplendorOfTranquilWaters" ? 5 : undefined);
  assert.deepEqual(summarize(DATA, at, rarity, false, before, weaponRarity).added, {
    characters: ["Furina"],
    weapons: ["SplendorOfTranquilWaters"],
  });
  // Weapons below 4★ (or unknown) aren't saved.
  assert.deepEqual(summarize(DATA, at, rarity, false, before, () => 3).added?.weapons, []);
  assert.equal(summarize(DATA, at, rarity).added, undefined);
  assert.equal(summarize(DATA, at, rarity, true, before).added, undefined);
});

test("readTimeline keeps a point's added keys and drops what isn't a key", () => {
  const [p] = readTimeline([
    { ...summarize(DATA, new Date("2026-12-01T10:00:00Z"), rarity), added: { characters: ["Furina", 3, ""], weapons: "nope" } },
  ]);
  assert.deepEqual(p.added, { characters: ["Furina"], weapons: [] });
});

test("an upload saves which constellations went up, a new character's from C0", () => {
  const before = {
    ...DATA,
    characters: [{ key: "Bennett", level: 80, constellation: 2 }, { key: "TravelerAnemo", level: 70, constellation: 0 }],
  } as GenshinData;
  const now = {
    ...DATA,
    characters: [...DATA.characters.filter((c) => c.key !== "Furina"), { key: "Furina", level: 90, constellation: 1 }],
  } as GenshinData;
  const added = summarize(now, new Date("2026-12-01T10:00:00Z"), rarity, false, before).added;
  assert.deepEqual(added?.constellations, { Bennett: 6, Furina: 1 });
  // None went up: the field is left out.
  assert.equal(summarize(now, new Date("2026-12-02T10:00:00Z"), rarity, false, now).added?.constellations, undefined);
});

test("readTimeline keeps constellation changes from 1 to 6 and drops the rest", () => {
  const base = summarize(DATA, new Date("2026-12-01T10:00:00Z"), rarity);
  const [p, q] = readTimeline([
    { ...base, added: { characters: [], weapons: [], constellations: { Furina: 2, Bennett: 7, Xiao: 0, Amber: "3", "": 1 } } },
    { ...base, at: "2026-12-02T10:00:00Z", added: { characters: [], weapons: [], constellations: { Bennett: 9 } } },
  ]);
  assert.deepEqual(p.added?.constellations, { Furina: 2 });
  assert.equal(q.added?.constellations, undefined);
});

/** A plain point at `day` days after 2026-01-01, with optional added keys. */
function pointOn(day: number, added?: TimelinePoint["added"]): TimelinePoint {
  return {
    at: new Date(Date.UTC(2026, 0, 1) + day * 24 * 60 * 60 * 1000).toISOString(),
    characters: day,
    fiveStarCharacters: 0,
    weapons: 0,
    artifacts: 0,
    averageCv: null,
    level90: 0,
    averageLevel: 0,
    ...(added ? { added } : {}),
  };
}

test("capTimeline leaves a timeline under its limits alone", () => {
  const points = [pointOn(0), pointOn(1), pointOn(2)];
  assert.equal(capTimeline(points, 3), points);
});

test("capTimeline keeps the first and last points and thins where uploads are closest together", () => {
  const points = [pointOn(0), pointOn(10), pointOn(11), pointOn(30), pointOn(31), pointOn(60)];
  const capped = capTimeline(points, 4);
  assert.deepEqual(capped.map((p) => p.characters), [0, 11, 31, 60]);
  assert.equal(points.length, 6, "the input isn't changed");
  assert.equal(capTimeline(points, 1).length, 2, "never fewer than the first and last");
});

test("capTimeline moves a dropped point's added keys to the next point", () => {
  const points = [
    pointOn(0),
    pointOn(10, { characters: ["Furina"], weapons: ["SkywardBlade"] }),
    pointOn(11, { characters: ["Bennett", "Furina"], weapons: [] }),
    pointOn(40),
  ];
  const capped = capTimeline(points, 3);
  assert.deepEqual(capped.map((p) => p.characters), [0, 11, 40]);
  assert.deepEqual(capped[1].added, { characters: ["Furina", "Bennett"], weapons: ["SkywardBlade"] });
  // The kept point's own object is a copy, not the input's.
  assert.notEqual(capped[1], points[2]);
  assert.equal(points[2].added?.characters.length, 2, "the input's points aren't changed");
});

test("capTimeline thins until the points fit the size limit", () => {
  const points = Array.from({ length: 50 }, (_, i) => pointOn(i));
  const limit = Math.floor(JSON.stringify(points).length / 2);
  const capped = capTimeline(points, 500, limit);
  assert.ok(JSON.stringify(capped).length <= limit);
  assert.ok(capped.length >= 20);
  assert.equal(capped[0].characters, 0);
  assert.equal(capped[capped.length - 1].characters, 49);
});

test("capTimeline keeps the higher constellation when it moves a dropped point's changes", () => {
  const points = [
    pointOn(0),
    pointOn(10, { characters: [], weapons: [], constellations: { Furina: 2, Bennett: 1 } }),
    pointOn(11, { characters: [], weapons: [], constellations: { Furina: 1 } }),
    pointOn(40),
  ];
  assert.deepEqual(capTimeline(points, 3)[1].added?.constellations, { Furina: 2, Bennett: 1 });
});

test("capTimeline moves a constellation under any key", () => {
  const points = [
    pointOn(0),
    pointOn(10, { characters: ["Furina"], weapons: [] }),
    pointOn(11, { characters: [], weapons: [], constellations: { constructor: 1 } as unknown as Record<string, number> }),
    pointOn(40),
  ];
  assert.deepEqual(Object.entries(capTimeline(points, 3)[1].added?.constellations ?? {}), [["constructor", 1]]);
});
