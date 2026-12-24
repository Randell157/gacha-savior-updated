import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bannerHistory, bannerWindow, chapters, contents, majorOf, newestVersion, phaseHasWishes, phasesThrough, phasesThroughVersion, shiftTime, type Banner, type BannerPhase } from "./bannerHistory.ts";
import { itemKey } from "./itemKey.ts";
import { mergePulls, parseUigfText, type Pull } from "./wishes.ts";

const banner = (b: Partial<Banner> & Pick<Banner, "version" | "phase" | "type" | "start" | "end">): Banner => ({
  startLocal: b.start.endsWith("18:00:00"),
  endLocal: b.end.endsWith("17:59:59"),
  fiveStars: [],
  fourStars: [],
  ...b,
});

// A made-up patch: phase 1 opens on patch day, phase 2 at 18:00 on each server's clock.
const BANNERS: Banner[] = [
  banner({ version: "9.0", phase: 1, type: "character", start: "2030-01-02 06:00:00", end: "2030-01-22 17:59:59", fiveStars: ["albedo", "eula"], fourStars: ["bennett", "fischl", "xingqiu"] }),
  banner({ version: "9.0", phase: 1, type: "weapon", start: "2030-01-02 06:00:00", end: "2030-01-22 17:59:59", fiveStars: ["aquilafavonia", "amosbow"], fourStars: ["thebell", "rust", "thewidsith", "thestringless", "dragonsbane"] }),
  banner({ version: "9.0", phase: 2, type: "character", start: "2030-01-22 18:00:00", end: "2030-02-11 14:59:59", fiveStars: ["ganyu"], fourStars: ["sucrose", "beidou", "noelle"] }),
  banner({ version: "9.0", phase: 2, type: "chronicled", start: "2030-01-22 18:00:00", end: "2030-02-11 14:59:59", fiveStars: ["diluc", "mona"], fourStars: ["lisa"] }),
  banner({ version: "9.1", phase: 1, type: "character", start: "2030-02-12 06:00:00", end: "2030-03-04 17:59:59", fiveStars: ["klee"], fourStars: ["barbara", "razor", "chongyun"] }),
];

let n = 0;
const pull = (gachaType: string, time: string, name = "Cool Steel", rarity: 3 | 4 | 5 = 3, type: Pull["type"] = "Weapon"): Pull => ({
  id: String(1_000_000_000 + n++),
  gachaType,
  itemId: "0",
  name,
  rarity,
  type,
  time,
});
const many = (count: number, gachaType: string, time: string) => Array.from({ length: count }, () => pull(gachaType, time));
const ASIA = "800000001";
const AMERICA = "600000001";
const EUROPE = "700000001";

test("shiftTime moves a time by hours across days", () => {
  assert.equal(shiftTime("2030-01-02 06:00:00", -13), "2030-01-01 17:00:00");
  assert.equal(shiftTime("2030-02-28 23:30:00", 1), "2030-03-01 00:30:00");
  assert.equal(shiftTime("2030-01-02 06:00:00", 0), "2030-01-02 06:00:00");
});

test("a banner's worldwide edges move to the server's clock; local ones stay", () => {
  const [p1] = BANNERS;
  const p2 = BANNERS[2];
  assert.deepEqual(bannerWindow(p1, ASIA), { start: "2030-01-02 06:00:00", end: "2030-01-22 17:59:59" });
  assert.deepEqual(bannerWindow(p1, AMERICA), { start: "2030-01-01 17:00:00", end: "2030-01-22 17:59:59" });
  assert.deepEqual(bannerWindow(p2, EUROPE), { start: "2030-01-22 18:00:00", end: "2030-02-11 07:59:59" });
  // No UID (a paimon.moe file): starts as early as any server's, ends as written.
  assert.deepEqual(bannerWindow(p1, ""), { start: "2030-01-01 17:00:00", end: "2030-01-22 17:59:59" });
  assert.deepEqual(bannerWindow(p2, ""), { start: "2030-01-22 18:00:00", end: "2030-02-11 14:59:59" });
});

test("both Character Event banners of a phase count as one", () => {
  const h = bannerHistory([pull("301", "2030-01-05 12:00:00"), pull("400", "2030-01-06 12:00:00")], BANNERS, ASIA);
  const phase = h.phases.find((p) => p.version === "9.0" && p.phase === 1)!;
  assert.equal(phase.character!.wishes, 2);
  assert.equal(phase.weapon!.wishes, 0);
  assert.equal(h.unplaced, 0);
});

test("a wish in a phase's first or last minute is on that phase", () => {
  const h = bannerHistory(
    [
      pull("301", "2030-01-02 06:00:00"), // phase 1's first second
      pull("301", "2030-01-22 17:59:59"), // phase 1's last second
      pull("301", "2030-01-22 18:00:00"), // phase 2's first second
      pull("301", "2030-02-11 14:59:59"), // phase 2's last second
    ],
    BANNERS,
    ASIA,
  );
  const [p902, p901] = h.phases;
  assert.equal(h.phases.length, 2);
  assert.equal(p902.character!.wishes, 2);
  assert.equal(p901.character!.wishes, 2);
  assert.equal(h.unplaced, 0);
});

test("patch-day wishes on servers behind Asia land on the new banner", () => {
  // 17:30 on Jan 1 in America is 06:30 on Jan 2 in Asia, after the patch.
  const evening = [pull("301", "2030-01-01 17:30:00")];
  assert.equal(bannerHistory(evening, BANNERS, AMERICA).phases.at(-1)!.character!.wishes, 1);
  assert.equal(bannerHistory(evening, BANNERS, ASIA).unplaced, 1);
  // The last hours of a version end earlier on Europe's clock.
  assert.equal(bannerHistory([pull("301", "2030-02-11 10:00:00")], BANNERS, EUROPE).unplaced, 1);
  assert.equal(bannerHistory([pull("301", "2030-02-11 10:00:00")], BANNERS, ASIA).unplaced, 0);
});

test("wishes on banners missing from the list are counted, not placed", () => {
  const h = bannerHistory(
    [pull("301", "2030-01-05 12:00:00"), pull("301", "2030-03-20 12:00:00"), pull("302", "2030-01-25 12:00:00"), pull("200", "2030-01-05 12:00:00")],
    BANNERS,
    ASIA,
  );
  // The March wish is newer than the list and phase 2 had no weapon banner; Standard wishes aren't counted.
  assert.equal(h.unplaced, 2);
  assert.equal(h.phases.reduce((s, p) => s + (p.character?.wishes ?? 0), 0), 1);
});

test("pity runs across banners, with the 50/50 and the pity carried on", () => {
  const pulls = [
    ...many(60, "301", "2030-01-10 12:00:00"),
    ...many(14, "301", "2030-01-25 12:00:00"),
    pull("301", "2030-01-25 12:00:01", "Diluc", 5, "Character"), // pity 75, a standard 5★: lost
    ...many(9, "301", "2030-01-26 12:00:00"),
    pull("301", "2030-01-26 12:00:01", "Ganyu", 5, "Character"), // pity 10, guaranteed
    ...many(3, "301", "2030-01-27 12:00:00"),
    pull("400", "2030-01-27 12:00:01", "Beidou", 4, "Character"),
    pull("301", "2030-01-27 12:00:02", "Lisa", 4, "Character"),
  ];
  const h = bannerHistory(pulls, BANNERS, ASIA);
  const p1 = h.phases.find((p) => p.phase === 1 && p.version === "9.0")!.character!;
  const p2 = h.phases.find((p) => p.phase === 2)!.character!;
  assert.equal(p1.wishes, 60);
  assert.equal(p1.pityCarried, 60);
  assert.deepEqual(p1.fiveStars, []);
  assert.equal(p2.wishes, 14 + 1 + 9 + 1 + 3 + 2);
  assert.deepEqual(
    p2.fiveStars.map((f) => [f.pull.name, f.pity, f.fiftyFifty]),
    [
      ["Diluc", 75, "lost"],
      ["Ganyu", 10, "guaranteed"],
    ],
  );
  assert.deepEqual(p2.featuredFourStars, { beidou: 1 });
  assert.equal(p2.otherFourStars, 1);
  assert.equal(p2.pityCarried, 5);
});

test("phases run newest first from the last one with a wish to the first, keeping empty ones between", () => {
  const h = bannerHistory([pull("302", "2030-01-10 12:00:00"), pull("301", "2030-02-20 12:00:00")], BANNERS, ASIA);
  assert.deepEqual(
    h.phases.map((p) => `${p.version} ${p.phase}`),
    ["9.1 1", "9.0 2", "9.0 1"],
  );
  assert.equal(phaseHasWishes(h.phases[1]), false);
  assert.ok(h.phases[1].chronicled);
  assert.equal(h.phases[1].weapon, undefined);
  assert.deepEqual(bannerHistory([], BANNERS, ASIA), { phases: [], unplaced: 0 });
  // Phases after the newest wish are left out.
  const early = bannerHistory([pull("301", "2030-01-10 12:00:00")], BANNERS, ASIA);
  assert.deepEqual(early.phases.map((p) => `${p.version} ${p.phase}`), ["9.0 1"]);
});

test("item names match the list's keys", () => {
  assert.equal(itemKey("Yumemizuki Mizuki"), "yumemizukimizuki");
  assert.equal(itemKey("Amos' Bow"), "amosbow");
  assert.equal(itemKey("Flower-Wreathed Feathers"), "flowerwreathedfeathers");
});

test("the real banner list places a pull on 7.2's last phase", () => {
  const { banners }: { banners: Banner[] } = JSON.parse(readFileSync("src/data/genshin/banners.json", "utf8"));
  const h = bannerHistory([pull("301", "2026-12-01 12:00:00", "Zibai", 5, "Character")], banners, ASIA);
  const newest = h.phases[0];
  assert.equal(`${newest.version} ${newest.phase}`, "7.2 2");
  assert.equal(h.phases.length, 1);
  assert.equal(newest.character!.fiveStars[0].fiftyFifty, "won");
});

test("the made-up sample history lands on real banners, with nothing left over", () => {
  const items = JSON.parse(readFileSync("src/data/genshin/wishItems.json", "utf8")).items;
  const read = (file: string) => {
    const result = parseUigfText(readFileSync(`public/sample-data/test-account/${file}`, "utf8"), (id) => items[id]);
    assert.ok(result.ok);
    return result.accounts[0].pulls;
  };
  const pulls = mergePulls(read("wishes-older.json"), read("wishes-newer.json")).pulls;
  const { banners }: { banners: Banner[] } = JSON.parse(readFileSync("src/data/genshin/banners.json", "utf8"));
  const h = bannerHistory(pulls, banners, "800000001");
  assert.equal(h.unplaced, 0);
  assert.equal(`${h.phases[0].version} ${h.phases[0].phase}`, "6.3 1");
  // Every Character Event 5★ that won its 50/50 is one of its banner's featured characters.
  for (const p of h.phases)
    for (const f of p.character?.fiveStars ?? [])
      if (f.fiftyFifty !== "lost") assert.ok(p.character!.banner.fiveStars.includes(itemKey(f.pull.name)), f.pull.name);
});

test("2.6 phase 2 ran on to the 2.7 maintenance, so the two never overlap", () => {
  const { banners }: { banners: Banner[] } = JSON.parse(readFileSync("src/data/genshin/banners.json", "utf8"));
  const on = (time: string, uid: string) => {
    const h = bannerHistory([pull("301", time)], banners, uid);
    return h.phases.length ? `${h.phases[0].version} ${h.phases[0].phase}` : "unplaced";
  };
  // No UID: 2.7 starts the second after 2.6 ends, instead of 13 hours before.
  assert.equal(on("2022-05-31 05:59:59", ""), "2.6 2");
  assert.equal(on("2022-05-31 06:00:00", ""), "2.7 1");
  // On America's clock, 2.6 ends at 16:59:59 and 2.7 opens at 17:00 the day before.
  assert.equal(on("2022-05-30 16:59:59", AMERICA), "2.6 2");
  assert.equal(on("2022-05-30 17:00:00", AMERICA), "2.7 1");
});

test("dates are on the account's server clock, or as written with no UID", () => {
  const at = (uid: string) => bannerHistory([pull("301", "2030-01-05 12:00:00")], BANNERS, uid).phases[0];
  assert.equal(at(ASIA).start, "2030-01-02 06:00:00");
  assert.equal(at(AMERICA).start, "2030-01-01 17:00:00");
  assert.equal(at(AMERICA).character!.start, "2030-01-01 17:00:00");
  assert.equal(at("").start, "2030-01-02 06:00:00");
});

test("phases group into chapters by major version, keeping their order", () => {
  const h = bannerHistory([pull("301", "2030-01-05 12:00:00"), pull("301", "2030-02-20 12:00:00")], BANNERS, ASIA);
  assert.deepEqual(
    chapters(h.phases).map((c) => [c.major, c.phases.map((p) => `${p.version} ${p.phase}`)]),
    [["9", ["9.1 1", "9.0 2", "9.0 1"]]],
  );
  const mixed = [{ version: "7.0" }, { version: "6.8" }, { version: "6.0" }] as BannerPhase[];
  assert.deepEqual(chapters(mixed).map((c) => [c.major, c.phases.length]), [["7", 1], ["6", 2]]);
  assert.deepEqual(chapters([]), []);
  assert.equal(newestVersion(BANNERS, "9"), "9.1");
  assert.equal(newestVersion(BANNERS, "8"), undefined);
  assert.equal(majorOf("10.2"), "10");
});

test("jumping to a version shows every phase down to the end of its chapter", () => {
  const list = [{ version: "7.1" }, { version: "7.0" }, { version: "6.8" }, { version: "6.0" }, { version: "5.8" }] as BannerPhase[];
  assert.equal(phasesThrough(list, "7"), 2);
  assert.equal(phasesThrough(list, "6"), 4);
  assert.equal(phasesThrough(list, "5"), 5);
  assert.equal(phasesThrough(list, "4"), 0);
});

test("the table of contents lists each chapter's versions with the day each began", () => {
  const p = (version: string, phase: number, start: string) => ({ version, phase, start, end: start }) as BannerPhase;
  const list = [p("7.1", 1, "2026-09-23 06:00:00"), p("7.0", 2, "2026-09-01 18:00:00"), p("7.0", 1, "2026-08-12 06:00:00"), p("6.8", 2, "2026-07-21 18:00:00")];
  assert.deepEqual(contents(list), [
    { major: "7", versions: [{ version: "7.1", start: "2026-09-23 06:00:00" }, { version: "7.0", start: "2026-08-12 06:00:00" }] },
    { major: "6", versions: [{ version: "6.8", start: "2026-07-21 18:00:00" }] },
  ]);
  assert.equal(phasesThroughVersion(list, "7.0"), 3);
  assert.equal(phasesThroughVersion(list, "7.1"), 1);
  assert.equal(phasesThroughVersion(list, "5.0"), 0);
  assert.deepEqual(contents([]), []);
});
