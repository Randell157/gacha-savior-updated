import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abyssReadiness,
  coveringNow,
  serverClock,
  stygianReadiness,
  stygianThinSpots,
  theaterReadiness,
  thinSpots,
  type AbyssCycle,
  type EndgameCharacter,
  type StygianSeason,
  type TheaterSeason,
} from "./endgame.ts";

const half = (elements: string[]) => ({ disorder: ["A disorder"], elements, why: "Because" });
const chambers = [1, 2, 3].map((chamber) => ({
  chamber,
  level: 95,
  first: [[{ name: "Slime", count: 1 }], [{ name: "Drake", count: 1 }]],
  second: [[{ name: "Wolf", count: 1 }]],
}));

const cycle = (start: string, end: string, first = ["Pyro"], second = ["Hydro"]): AbyssCycle => ({
  start,
  end,
  blessing: { name: "Moon", summary: "Shockwaves" },
  floors: [
    { floor: 11, halves: { first: half(["Electro"]), second: half(["Geo"]) }, chambers },
    { floor: 12, halves: { first: half(first), second: half(second) }, chambers },
  ],
});

/** Floor 12's readiness, which the tests below set up. */
const floor12 = (...args: Parameters<typeof abyssReadiness>) => abyssReadiness(...args)[1];

const season: TheaterSeason = {
  season: 30,
  start: "2026-12-01 04:00:00",
  end: "2027-01-01 04:00:00",
  elements: ["Pyro", "Hydro", "Geo"],
  openingCharacters: ["arlecchino", "furina"],
  specialGuests: ["chasca", "varesa"],
  enemies: [],
  modes: [
    { name: "Easy", characters: 2, minLevel: 60 },
    { name: "Hard", characters: 3, minLevel: 70 },
  ],
};

const c = (key: string, level: number, element: string | null): EndgameCharacter => ({ key, level, element });
const keys = (list: EndgameCharacter[]) => list.map((x) => x.key);

test("serverClock shifts to the server's offset, or uses the viewer's clock with none", () => {
  const now = new Date("2026-12-15T20:30:00Z");
  assert.equal(serverClock(now, 8), "2026-12-16 04:30:00");
  assert.equal(serverClock(now, -5), "2026-12-15 15:30:00");
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19).replace("T", " ");
  assert.equal(serverClock(now, null), local);
});

test("coveringNow picks the cycle running on the server's clock, start included and end not", () => {
  const a = cycle("2026-11-16 04:00:00", "2026-12-16 04:00:00");
  const b = cycle("2026-12-16 04:00:00", "2027-01-16 04:00:00");
  // 03:59 on Asia's server: still the old cycle; 04:00: the new one.
  assert.equal(coveringNow([a, b], new Date("2026-12-15T19:59:00Z"), 8), a);
  assert.equal(coveringNow([a, b], new Date("2026-12-15T20:00:00Z"), 8), b);
  // The same moment is still Dec 15 in America, so the old cycle there.
  assert.equal(coveringNow([a, b], new Date("2026-12-15T20:00:00Z"), -5), a);
});

test("coveringNow says nothing when no file covers today, rather than the last one", () => {
  const a = cycle("2026-11-16 04:00:00", "2026-12-16 04:00:00");
  assert.equal(coveringNow([a], new Date("2026-12-20T00:00:00Z"), 8), undefined);
  assert.equal(coveringNow([], new Date("2026-12-20T00:00:00Z"), 8), undefined);
});

test("abyss: each half's characters of its elements, ready at level 80, highest level first", () => {
  const r = floor12(cycle("a", "b", ["Pyro", "Geo"], ["Hydro"]), [
    c("bennett", 80, "Pyro"),
    c("arlecchino", 90, "Pyro"),
    c("navia", 79, "Geo"),
    c("furina", 90, "Hydro"),
    c("venti", 90, "Anemo"),
  ]);
  assert.deepEqual(keys(r.halves.first.ready), ["arlecchino", "bennett"]);
  assert.deepEqual(keys(r.halves.first.notReady), ["navia"]);
  assert.deepEqual(keys(r.halves.second.ready), ["furina"]);
  assert.deepEqual(r.halves.second.notReady, []);
  assert.equal(r.readyCount, 3);
  assert.equal(r.eightReady, false);
});

test("abyss: eight ready needs four for each half without anyone on both teams", () => {
  const pyro = ["a", "b", "c", "d"].map((k) => c(k, 90, "Pyro"));
  const hydro = ["e", "f", "g", "h"].map((k) => c(k, 90, "Hydro"));
  assert.equal(floor12(cycle("a", "b"), [...pyro, ...hydro]).eightReady, true);
  // Both halves suit Pyro and Hydro: seven ready characters can't fill two teams of four.
  const both = cycle("a", "b", ["Pyro", "Hydro"], ["Pyro", "Hydro"]);
  const r = floor12(both, [...pyro, ...hydro.slice(1)]);
  assert.equal(r.halves.first.ready.length, 7);
  assert.equal(r.readyCount, 7);
  assert.equal(r.eightReady, false);
  assert.equal(r.placeable, 7);
  // Five in one half and three in the other is still short, even with eight in all.
  const lopsided = floor12(cycle("a", "b"), [...pyro, c("i", 90, "Pyro"), ...hydro.slice(1)]);
  assert.equal(lopsided.readyCount, 8);
  assert.equal(lopsided.eightReady, false);
  assert.equal(lopsided.placeable, 7);
  // Ten in one half and two in the other fill only 4 + 2 places, never "12 of 8".
  const deep = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9", "p10"].map((k) => c(k, 90, "Pyro"));
  const tenAndTwo = floor12(cycle("a", "b"), [...deep, ...hydro.slice(2)]);
  assert.equal(tenAndTwo.readyCount, 12);
  assert.equal(tenAndTwo.placeable, 6);
  assert.equal(floor12(cycle("a", "b"), [...pyro, ...hydro]).placeable, 8);
});

test("abyss: a Traveler with no element picked is left out, and a repeated key counts once", () => {
  const r = floor12(cycle("a", "b"), [c("Traveler", 90, null), c("Bennett", 70, "Pyro"), c("bennett", 85, "Pyro")]);
  assert.deepEqual(keys(r.halves.first.ready), ["bennett"]);
  assert.deepEqual(r.halves.first.notReady, []);
});

test("abyss: every floor in order, each with its own elements", () => {
  const floors = abyssReadiness(cycle("a", "b"), [c("raiden", 90, "Electro"), c("navia", 70, "Geo"), c("bennett", 90, "Pyro")]);
  assert.deepEqual(
    floors.map((f) => f.floor),
    [11, 12],
  );
  assert.deepEqual(keys(floors[0].halves.first.ready), ["raiden"]);
  assert.deepEqual(keys(floors[0].halves.second.notReady), ["navia"]);
  assert.deepEqual(keys(floors[1].halves.first.ready), ["bennett"]);
  // Each floor's eight is counted on its own: the same character can be used on floor 11 and floor 12.
  assert.equal(floors[0].readyCount, 1);
  assert.equal(floors[1].readyCount, 1);
});

test("abyss: thin spots are suggested elements with fewer than 2 ready, per half in order", () => {
  const cy = cycle("a", "b", ["Pyro", "Geo"], ["Hydro", "Cryo"]);
  const chars = [c("bennett", 90, "Pyro"), c("xiangling", 80, "Pyro"), c("navia", 90, "Geo"), c("chiori", 70, "Geo"), c("furina", 90, "Hydro")];
  const r = floor12(cy, chars);
  assert.deepEqual(thinSpots(cy.floors[1], r), [
    { half: "first", element: "Geo", ready: 1 },
    { half: "second", element: "Hydro", ready: 1 },
    { half: "second", element: "Cryo", ready: 0 },
  ]);
  const full = floor12(cy, [...chars, c("zhongli", 90, "Geo"), c("yelan", 90, "Hydro"), c("ayaka", 90, "Cryo"), c("ganyu", 80, "Cryo")]);
  assert.deepEqual(thinSpots(cy.floors[1], full), []);
});

test("abyss: no characters", () => {
  const r = floor12(cycle("a", "b"), []);
  assert.deepEqual(r.halves.first, { ready: [], notReady: [] });
  assert.equal(r.readyCount, 0);
  assert.equal(r.eightReady, false);
});

test("theater: the cast is the season's elements plus owned guests, less the opening characters", () => {
  const r = theaterReadiness(season, [
    c("Arlecchino", 90, "Pyro"), // opening: a trial is lent, so not in the cast
    c("bennett", 70, "Pyro"),
    c("xingqiu", 65, "Hydro"),
    c("chasca", 80, "Anemo"), // a guest, any element
    c("venti", 90, "Anemo"),
    c("navia", 50, "Geo"),
  ]);
  assert.deepEqual(keys(r.cast.ready), ["chasca", "bennett"]);
  assert.deepEqual(keys(r.cast.notReady), ["xingqiu", "navia"]);
  assert.deepEqual(r.openingOwned, ["arlecchino"]);
  assert.deepEqual(r.missingGuests, ["varesa"]);
});

test("theater: each mode counts the cast at its own lowest level", () => {
  const r = theaterReadiness(season, [c("bennett", 70, "Pyro"), c("xingqiu", 65, "Hydro"), c("navia", 50, "Geo")]);
  assert.deepEqual(
    r.modes.map((m) => [m.name, m.have, m.characters, m.enough]),
    [
      ["Easy", 2, 2, true],
      ["Hard", 1, 3, false],
    ],
  );
});

test("theater: no characters", () => {
  const r = theaterReadiness(season, []);
  assert.deepEqual(r.cast, { ready: [], notReady: [] });
  assert.deepEqual(r.openingOwned, []);
  assert.deepEqual(r.missingGuests, ["chasca", "varesa"]);
  assert.ok(r.modes.every((m) => m.have === 0 && !m.enough));
});

const stygian = (
  b1: string[],
  b2: string[],
  b3: string[],
  start = "2026-12-23 10:00:00",
  end = "2027-01-26 04:00:00",
): StygianSeason => ({
  season: 14,
  name: "Frostblade Clash",
  start,
  end,
  bosses: [
    { battlefield: 1, name: "Boss One", elements: b1, why: "Reason 1" },
    { battlefield: 2, name: "Boss Two", elements: b2, why: "Reason 2" },
    { battlefield: 3, name: "Boss Three", elements: b3, why: "Reason 3" },
  ],
  difficulties: [
    { name: "Menacing", level: 100, timeLimitSeconds: 120, noRepeatGear: true, rules: ["Rule"] },
    { name: "Fearless", level: 105, timeLimitSeconds: 120, noRepeatGear: true, rules: ["Rule"] },
    { name: "Dire", level: 110, timeLimitSeconds: 120, noRepeatGear: true, rules: ["Rule"] },
  ],
});

test("stygian: coveringNow handles a 10:00 start and 04:00 end on the server clock", () => {
  const s = stygian(["Cryo"], ["Pyro"], ["Electro"]);
  // 09:59 Asia (UTC+8) on Dec 23 -> not started yet; 10:00 -> active.
  assert.equal(coveringNow([s], new Date("2026-12-23T01:59:00Z"), 8), undefined);
  assert.equal(coveringNow([s], new Date("2026-12-23T02:00:00Z"), 8), s);
  // 03:59 Asia on Jan 26 -> still active; 04:00 -> ended.
  assert.equal(coveringNow([s], new Date("2027-01-25T19:59:00Z"), 8), s);
  assert.equal(coveringNow([s], new Date("2027-01-25T20:00:00Z"), 8), undefined);
});

test("stygian: each boss splits owned characters at level 80, highest first, ignoring null Traveler and duplicate keys", () => {
  const s = stygian(["Cryo"], ["Pyro"], ["Electro"]);
  const r = stygianReadiness(s, [
    c("ayaka", 80, "Cryo"),
    c("ganyu", 90, "Cryo"),
    c("kaeya", 79, "Cryo"),
    c("Bennett", 70, "Pyro"),
    c("bennett", 85, "Pyro"),
    c("Traveler", 90, null),
    c("zhongli", 90, "Geo"),
  ]);
  assert.deepEqual(keys(r.bosses[0].characters.ready), ["ganyu", "ayaka"]);
  assert.deepEqual(keys(r.bosses[0].characters.notReady), ["kaeya"]);
  assert.deepEqual(keys(r.bosses[1].characters.ready), ["bennett"]);
  assert.deepEqual(r.bosses[1].characters.notReady, []);
  assert.deepEqual(r.bosses[2].characters.ready, []);
  assert.equal(r.readyCount, 3);
  assert.equal(r.placeable, 3);
  assert.equal(r.twelveReady, false);
});

test("stygian: 3-team assignment catches a 2-boss bottleneck even when every boss has 6+ eligible and 12 total exist", () => {
  // Boss 1 and Boss 2 can only use Pyro, while Boss 3 accepts Pyro or Hydro.
  // With 6 Pyro and 6 Hydro (12 total), every boss has >= 6 eligible, yet
  // Boss 1 + Boss 2 share only 6 Pyro so at most 6 + 4 = 10 places can be filled.
  const s = stygian(["Pyro"], ["Pyro"], ["Pyro", "Hydro"]);
  const pyro = ["p1", "p2", "p3", "p4", "p5", "p6"].map((k) => c(k, 90, "Pyro"));
  const hydro = ["h1", "h2", "h3", "h4", "h5", "h6"].map((k) => c(k, 90, "Hydro"));
  const r = stygianReadiness(s, [...pyro, ...hydro]);
  assert.equal(r.readyCount, 12);
  assert.equal(r.placeable, 10);
  assert.equal(r.twelveReady, false);
});

test("stygian: 3-team assignment finds a valid 12-character split across overlapping bosses", () => {
  // Matches Season 14's overlapping suited elements.
  const s = stygian(["Cryo", "Electro", "Anemo"], ["Electro", "Anemo", "Pyro"], ["Anemo", "Pyro", "Electro"]);
  const cryo = ["c1", "c2", "c3", "c4"].map((k) => c(k, 90, "Cryo"));
  const pyro = ["p1", "p2", "p3", "p4"].map((k) => c(k, 90, "Pyro"));
  const electro = ["e1", "e2", "e3", "e4"].map((k) => c(k, 90, "Electro"));
  const full = stygianReadiness(s, [...cryo, ...pyro, ...electro]);
  assert.equal(full.readyCount, 12);
  assert.equal(full.placeable, 12);
  assert.equal(full.twelveReady, true);

  // Drop one Pyro: only 11 unique characters left across all three bosses.
  const short = stygianReadiness(s, [...cryo, ...pyro.slice(1), ...electro]);
  assert.equal(short.readyCount, 11);
  assert.equal(short.placeable, 11);
  assert.equal(short.twelveReady, false);

  // 8 Cryo + 4 Pyro: Cryo only fits Boss 1 (cap 4), Pyro fits Boss 2 and 3 (4 shared) -> 4 + 4 = 8.
  const moreCryo = ["c5", "c6", "c7", "c8"].map((k) => c(k, 90, "Cryo"));
  const lopsided = stygianReadiness(s, [...cryo, ...moreCryo, ...pyro]);
  assert.equal(lopsided.readyCount, 12);
  assert.equal(lopsided.placeable, 8);
  assert.equal(lopsided.twelveReady, false);
});

test("stygian: 3-team assignment reassigns earlier slots via augmenting paths rather than greedy matching", () => {
  // Sorted by key, a1–a4 (Pyro) come before h1–h4 (Hydro). A greedy matcher puts
  // all 4 Pyro into Boss 1 and leaves Boss 2 empty (4); reassigning Pyro to
  // Boss 2 so Hydro takes Boss 1 fills all 8 places.
  const s = stygian(["Pyro", "Hydro"], ["Pyro"], ["Geo"]);
  const pyro = ["a1", "a2", "a3", "a4"].map((k) => c(k, 90, "Pyro"));
  const hydro = ["h1", "h2", "h3", "h4"].map((k) => c(k, 90, "Hydro"));
  const r = stygianReadiness(s, [...pyro, ...hydro]);
  assert.equal(r.readyCount, 8);
  assert.equal(r.placeable, 8);
  assert.equal(r.twelveReady, false);
});

test("stygian: thin spots flag suggested elements with fewer than 2 ready, per battlefield", () => {
  const s = stygian(["Cryo", "Electro"], ["Pyro"], ["Anemo"]);
  const r = stygianReadiness(s, [c("ayaka", 90, "Cryo"), c("ganyu", 80, "Cryo"), c("raiden", 90, "Electro"), c("bennett", 70, "Pyro")]);
  assert.deepEqual(stygianThinSpots(s, r), [
    { battlefield: 1, element: "Electro", ready: 1 },
    { battlefield: 2, element: "Pyro", ready: 0 },
    { battlefield: 3, element: "Anemo", ready: 0 },
  ]);
});

test("stygian: no characters", () => {
  const r = stygianReadiness(stygian(["Cryo"], ["Pyro"], ["Electro"]), []);
  assert.equal(r.readyCount, 0);
  assert.equal(r.placeable, 0);
  assert.equal(r.twelveReady, false);
  assert.ok(r.bosses.every((b) => b.characters.ready.length === 0 && b.characters.notReady.length === 0));
});
