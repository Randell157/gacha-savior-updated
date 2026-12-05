import { test } from "node:test";
import assert from "node:assert/strict";
import { accountHistory, byMonth, dayOf, monthRows, ownedOverTime, type HistoryInput } from "./accountHistory.ts";
import type { Pull } from "./wishes.ts";
import type { TimelinePoint } from "./timeline.ts";

let nextId = 1;
function pull(name: string, time: string, type: "Character" | "Weapon" = "Character", rarity: 3 | 4 | 5 = 5, gachaType = "301"): Pull {
  return { id: String(nextId++).padStart(19, "0"), gachaType, itemId: "", name, rarity, type, time };
}

const RARITY: Record<string, number> = {
  Traveler: 5, Amber: 4, Kaeya: 4, Lisa: 4, Furina: 5, Bennett: 4, Xiao: 5, Collei: 4, Citlali: 5, Barbara: 4,
};
const WEAPONS: Record<string, number> = { WolfsGravestone: 5, TheCatch: 4, DullBlade: 1, MistsplitterReforged: 5, SacrificialSword: 4 };

function input(over: Partial<HistoryInput>): HistoryInput {
  return {
    pulls: [],
    serverOffset: -5,
    characters: [],
    weapons: [],
    placeByOrder: false,
    points: [],
    characterRarity: (k) => RARITY[k],
    weaponRarity: (k) => WEAPONS[k],
    ...over,
  };
}

const point = (at: string, added?: TimelinePoint["added"]): TimelinePoint => ({
  at, characters: 0, fiveStarCharacters: 0, weapons: 0, artifacts: 0, averageCv: null, level90: 0, averageLevel: 0,
  ...(added ? { added } : {}),
});

test("a character's first wish is when they were got, later ones their constellations, none past C6", () => {
  const times = ["2025-01-02 10:00:00", "2025-03-04 11:00:00", "2025-05-06 12:00:00"];
  const extra = Array.from({ length: 6 }, (_, i) => `2025-07-0${i + 1} 12:00:00`);
  const h = accountHistory(input({
    pulls: [...times, ...extra].map((t) => pull("Furina", t)),
    characters: [{ key: "Furina", constellation: 6 }],
  }));
  const furina = h.entries.filter((e) => e.key === "Furina");
  assert.deepEqual(furina.map((e) => e.constellation), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(furina.slice(0, 3).map((e) => e.day), ["2025-01-02", "2025-03-04", "2025-05-06"]);
  assert.equal(h.firstWish, "2025-01-02");
  assert.equal(h.lastWish, "2025-07-06");
});

test("copies from outside wishes don't move the first wish off being when they were got", () => {
  // Owned at C2 with two wishes: the third copy came from the shop or an event, at an unknown time.
  const h = accountHistory(input({
    pulls: [pull("Xiao", "2025-01-02 10:00:00"), pull("Xiao", "2025-02-02 10:00:00")],
    characters: [{ key: "Xiao", constellation: 2 }],
  }));
  assert.deepEqual(h.entries.map((e) => e.constellation), [0, 1]);
  assert.deepEqual(h.undated, [{ kind: "character", key: "Xiao", rarity: 5, constellations: { from: 2, to: 2 }, onlyConstellations: true }]);
});

test("constellations past the wishes are dated by the first upload that saw them, the rest have no date", () => {
  const h = accountHistory(input({
    pulls: [pull("Xiao", "2025-01-02 10:00:00")],
    characters: [{ key: "Xiao", constellation: 3 }, { key: "Kaeya", constellation: 2 }],
    points: [
      point("2025-01-01T00:00:00.000Z"),
      point("2025-03-01T12:00:00.000Z", { characters: [], weapons: [], constellations: { Xiao: 1 } }),
      point("2025-05-01T12:00:00.000Z", { characters: [], weapons: [], constellations: { Xiao: 2, Kaeya: 2 } }),
    ],
  }));
  assert.deepEqual(
    h.entries.filter((e) => e.key === "Xiao").map((e) => [e.constellation, e.how.type, e.day]),
    [[0, "wish", "2025-01-02"], [1, "upload", "2025-03-01"], [2, "upload", "2025-05-01"]]
  );
  // Kaeya has no date, so his upload-dated constellations still list, and he stays in No date himself.
  assert.deepEqual(h.entries.filter((e) => e.key === "Kaeya").map((e) => e.constellation), [1, 2]);
  assert.deepEqual(
    h.undated.map((u) => [u.key, u.constellations ?? null, u.onlyConstellations ?? false]),
    [["Kaeya", null, false], ["Xiao", { from: 3, to: 3 }, true]]
  );
});

test("an upload that saw something before its first wish dates it, and the wishes become constellations", () => {
  const h = accountHistory(input({
    pulls: [
      pull("Bennett", "2025-08-01 10:00:00", "Character", 4),
      pull("Sacrificial Sword", "2025-08-02 10:00:00", "Weapon", 4),
    ],
    characters: [{ key: "Bennett", constellation: 1 }],
    weapons: ["SacrificialSword"],
    points: [
      point("2025-01-01T00:00:00.000Z"),
      point("2025-06-10T12:00:00.000Z", { characters: ["Bennett"], weapons: ["SacrificialSword"] }),
    ],
  }));
  assert.deepEqual(
    h.entries.map((e) => `${e.key} C${e.constellation} ${e.how.type} ${e.day}`),
    ["Bennett C0 upload 2025-06-10", "SacrificialSword C0 upload 2025-06-10", "Bennett C1 wish 2025-08-01"]
  );
});

test("only wish days anchor the placing, not first-seen ones", () => {
  const h = accountHistory(input({
    placeByOrder: true,
    pulls: [pull("Furina", "2025-03-08 10:00:00")],
    characters: [
      { key: "Furina", constellation: 0 },
      { key: "Barbara", constellation: 0 },
      { key: "Citlali", constellation: 0 },
    ],
    points: [point("2025-01-01T00:00:00.000Z"), point("2025-09-01T12:00:00.000Z", { characters: ["Citlali"], weapons: [] })],
  }));
  assert.deepEqual(h.entries.find((e) => e.key === "Barbara")?.how, { type: "placed", after: "2025-03-08", before: null });
  assert.equal(h.entries.find((e) => e.key === "Citlali")?.how.type, "upload");
});

test("4★ and 5★ weapons are listed once, at their first wish; 3★ ones never", () => {
  const h = accountHistory(input({
    pulls: [
      pull("Sacrificial Sword", "2025-01-02 10:00:00", "Weapon", 4),
      pull("Sacrificial Sword", "2025-02-02 10:00:00", "Weapon", 4),
      pull("Debate Club", "2025-02-03 10:00:00", "Weapon", 3),
    ],
    weapons: ["SacrificialSword", "SacrificialSword"],
  }));
  assert.equal(h.entries.length, 1);
  assert.equal(h.entries[0].key, "SacrificialSword");
  assert.equal(h.entries[0].day, "2025-01-02");
  assert.equal(h.undated.length, 0);
});

test("Irminsul's order places a character with no wish between dated neighbours", () => {
  const h = accountHistory(input({
    placeByOrder: true,
    pulls: [pull("Furina", "2025-03-08 10:00:00"), pull("Bennett", "2025-05-20 10:00:00", "Character", 4)],
    characters: [
      { key: "Traveler", constellation: 0 },
      { key: "Amber", constellation: 0 },
      { key: "Furina", constellation: 0 },
      { key: "Barbara", constellation: 0 },
      { key: "Bennett", constellation: 0 },
      { key: "Collei", constellation: 0 },
    ],
  }));
  const how = (key: string) => h.entries.find((e) => e.key === key)?.how;
  assert.deepEqual(how("Traveler"), { type: "placed", after: null, before: "2025-03-08" });
  assert.deepEqual(how("Amber"), { type: "placed", after: null, before: "2025-03-08" });
  assert.deepEqual(how("Barbara"), { type: "placed", after: "2025-03-08", before: "2025-05-20" });
  assert.deepEqual(how("Collei"), { type: "placed", after: "2025-05-20", before: null });
  assert.equal(h.firstCharacterWish, "2025-03-08");
  // Barbara sits between them in time, so in the order and the chart.
  assert.deepEqual(h.entries.map((e) => e.key), ["Traveler", "Amber", "Furina", "Barbara", "Bennett", "Collei"]);
  assert.equal(h.undated.length, 0);
});

test("without Irminsul's order, characters with no wish go to the no-date group", () => {
  const h = accountHistory(input({
    pulls: [pull("Furina", "2025-03-08 10:00:00")],
    characters: [{ key: "Amber", constellation: 0 }, { key: "Furina", constellation: 0 }],
    weapons: ["WolfsGravestone", "DullBlade", "TheCatch"],
  }));
  assert.deepEqual(h.undated, [
    { kind: "character", key: "Amber", rarity: 4 },
    { kind: "weapon", key: "WolfsGravestone", rarity: 5 },
    { kind: "weapon", key: "TheCatch", rarity: 4 },
  ]);
});

test("an upload's new keys date what no wish does, and an earlier wish wins over an upload", () => {
  // Furina's wish (March) is before the upload that lists her (June), so it stays her date.
  const h = accountHistory(input({
    pulls: [pull("Furina", "2025-03-08 10:00:00")],
    characters: [{ key: "Furina", constellation: 0 }, { key: "Citlali", constellation: 0 }],
    weapons: ["TheCatch", "DullBlade"],
    points: [
      point("2025-01-01T00:00:00.000Z"),
      point("2025-06-10T03:00:00.000Z", { characters: ["Citlali", "Furina"], weapons: ["TheCatch", "DullBlade"] }),
    ],
  }));
  const citlali = h.entries.find((e) => e.key === "Citlali")!;
  assert.deepEqual(citlali.how, { type: "upload", at: "2025-06-10T03:00:00.000Z" });
  // 03:00 UTC is still June 9 on the America server (UTC−5).
  assert.equal(citlali.day, "2025-06-09");
  assert.equal(h.entries.filter((e) => e.key === "Furina").length, 1);
  assert.equal(h.entries.find((e) => e.key === "Furina")!.how.type, "wish");
  assert.deepEqual(h.entries.filter((e) => e.kind === "weapon").map((e) => e.key), ["TheCatch"]);
  assert.equal(h.undated.length, 0);
});

test("the chart's steps and the month groups", () => {
  const h = accountHistory(input({
    pulls: [
      pull("Bennett", "2025-01-02 10:00:00", "Character", 4),
      pull("Furina", "2025-01-20 10:00:00"),
      pull("Furina", "2025-03-01 10:00:00"),
      pull("Mistsplitter Reforged", "2025-03-02 10:00:00", "Weapon", 5),
    ],
    characters: [{ key: "Bennett", constellation: 0 }, { key: "Furina", constellation: 1 }],
  }));
  assert.equal(h.entries.length, 4);
  assert.deepEqual(ownedOverTime(h.entries, "characters").map((s) => s.v), [1, 2]);
  assert.deepEqual(ownedOverTime(h.entries, "fiveStarCharacters").map((s) => s.v), [1]);
  assert.deepEqual(ownedOverTime(h.entries, "weapons").map((s) => s.v), [1]);
  const months = byMonth(h.entries);
  assert.deepEqual(months.map((m) => m.month), ["2025-03", "2025-01"]);
  assert.deepEqual(months[0].entries.map((e) => `${e.key} C${e.constellation}`), ["MistsplitterReforged C0", "Furina C1"]);
});

test("a month's rows join each character's entries into one, where the newest was", () => {
  const h = accountHistory(input({
    pulls: [
      pull("Furina", "2025-09-20 10:00:00"),
      pull("Bennett", "2025-09-21 10:00:00", "Character", 4),
      pull("Furina", "2025-09-22 10:00:00"),
      pull("Furina", "2025-09-23 10:00:00"),
      pull("Mistsplitter Reforged", "2025-09-24 10:00:00", "Weapon", 5),
    ],
  }));
  const [month] = byMonth(h.entries);
  const rows = monthRows(month.entries);
  assert.deepEqual(
    rows.map((r) => (r.type === "one" ? r.entry.key : `${r.key}: ${r.entries.map((e) => `C${e.constellation}`).join(" ")}`)),
    ["MistsplitterReforged", "Furina: C2 C1 C0", "Bennett"]
  );
});

test("dayOf follows the server's clock, or this device's without one", () => {
  const t = Date.parse("2025-06-10T03:00:00Z");
  assert.equal(dayOf(t, -5), "2025-06-09");
  assert.equal(dayOf(t, 8), "2025-06-10");
  const local = new Date(t);
  assert.equal(dayOf(t, null), `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`);
});

test("a Character Archive day wins for when a character was got; their wishes still date the constellations", () => {
  const h = accountHistory(input({
    pulls: [pull("Furina", "2025-01-02 10:00:00"), pull("Furina", "2025-03-04 11:00:00"), pull("Furina", "2025-03-04 15:00:00")],
    characters: [{ key: "Furina", constellation: 2 }],
    archiveDates: { Furina: "2025-01-02" },
  }));
  const furina = h.entries.filter((e) => e.key === "Furina");
  assert.deepEqual(furina.map((e) => [e.constellation, e.how.type, e.day]), [
    [0, "archive", "2025-01-02"],
    [1, "wish", "2025-03-04"],
    [2, "wish", "2025-03-04"],
  ]);
  assert.equal(h.firstCharacterWish, null, "getting her is the archive's, not a wish's");
});

test("on the day of the first wish, the archive entry takes that wish's moment, so same-day constellations follow it", () => {
  const h = accountHistory(input({
    pulls: [pull("Furina", "2025-01-02 09:00:00"), pull("Furina", "2025-01-02 09:05:00")],
    characters: [{ key: "Furina", constellation: 1 }],
    archiveDates: { Furina: "2025-01-02" },
  }));
  assert.deepEqual(h.entries.map((e) => [e.constellation, e.how.type]), [[0, "archive"], [1, "wish"]]);
});

test("an archive day before the first wish makes every wish a constellation", () => {
  const h = accountHistory(input({
    pulls: [pull("Bennett", "2025-08-01 10:00:00", "Character", 4)],
    characters: [{ key: "Bennett", constellation: 1 }],
    archiveDates: { Bennett: "2024-05-24" },
  }));
  assert.deepEqual(h.entries.map((e) => [e.constellation, e.how.type, e.day]), [
    [0, "archive", "2024-05-24"],
    [1, "wish", "2025-08-01"],
  ]);
});

test("an archive day a day off the first wish (another clock) is that wish, not a constellation", () => {
  for (const archive of ["2025-10-21", "2025-10-23"]) {
    const h = accountHistory(input({
      pulls: [pull("Furina", "2025-10-22 00:30:00"), pull("Furina", "2025-10-22 00:40:00")],
      characters: [{ key: "Furina", constellation: 1 }],
      archiveDates: { Furina: archive },
    }));
    assert.deepEqual(h.entries.map((e) => [e.constellation, e.how.type, e.day]), [
      [0, "archive", archive],
      [1, "wish", "2025-10-22"],
    ], `archive ${archive}`);
  }
  const once = accountHistory(input({
    pulls: [pull("Furina", "2025-10-22 00:30:00")],
    characters: [{ key: "Furina", constellation: 0 }],
    archiveDates: { Furina: "2025-10-21" },
  }));
  assert.deepEqual(once.entries.map((e) => [e.constellation, e.how.type]), [[0, "archive"]]);
});

test("an archive day wins over the first upload that saw a character, and empties No date", () => {
  const h = accountHistory(input({
    characters: [{ key: "Amber", constellation: 6 }, { key: "Citlali", constellation: 0 }, { key: "Kaeya", constellation: 0 }],
    points: [point("2025-01-01T00:00:00.000Z"), point("2025-06-10T12:00:00.000Z", { characters: ["Citlali"], weapons: [] })],
    archiveDates: { Amber: "2020-09-27", Citlali: "2025-01-14" },
  }));
  assert.deepEqual(h.entries.map((e) => [e.key, e.how.type, e.day]), [
    ["Amber", "archive", "2020-09-27"],
    ["Citlali", "archive", "2025-01-14"],
  ]);
  // Amber's six constellations have no wish or upload to date them.
  assert.deepEqual(h.undated.map((u) => [u.key, u.constellations ?? null]), [["Kaeya", null], ["Amber", { from: 1, to: 6 }]]);
});

test("archive days anchor the placing of an Irminsul upload's undated characters", () => {
  const h = accountHistory(input({
    characters: [{ key: "Amber", constellation: 0 }, { key: "Lisa", constellation: 0 }, { key: "Furina", constellation: 0 }],
    placeByOrder: true,
    archiveDates: { Amber: "2020-09-27", Furina: "2023-11-08" },
  }));
  const lisa = h.entries.find((e) => e.key === "Lisa")!;
  assert.deepEqual(lisa.how, { type: "placed", after: "2020-09-27", before: "2023-11-08" });
});

test("archive days for characters not owned or not known are ignored", () => {
  const h = accountHistory(input({
    characters: [{ key: "Amber", constellation: 0 }],
    archiveDates: { Furina: "2023-11-08", Nobody: "2024-01-01" },
  }));
  assert.equal(h.entries.length, 0);
  assert.deepEqual(h.undated.map((u) => u.key), ["Amber"]);
});

test("the Traveler is one character whatever key each upload uses", () => {
  const RARITY_T: Record<string, number> = { ...RARITY, TravelerCryo: 5 };
  const h = accountHistory(input({
    characters: [{ key: "TravelerCryo", constellation: 2 }],
    characterRarity: (k) => RARITY_T[k],
    points: [point("2025-01-01T00:00:00.000Z"), point("2025-06-10T12:00:00.000Z", { characters: ["Traveler"], weapons: [] })],
    archiveDates: { TravelerCryo: "2020-09-27" },
  }));
  assert.deepEqual(h.entries.map((e) => [e.key, e.how.type, e.day]), [["TravelerCryo", "archive", "2020-09-27"]]);
});

test("a character first seen under an older Traveler key is listed under the upload's key", () => {
  const RARITY_T: Record<string, number> = { ...RARITY, TravelerCryo: 5 };
  const h = accountHistory(input({
    characters: [{ key: "TravelerCryo", constellation: 0 }],
    characterRarity: (k) => RARITY_T[k],
    points: [point("2025-01-01T00:00:00.000Z"), point("2025-06-10T12:00:00.000Z", { characters: ["Traveler"], weapons: [] })],
  }));
  assert.deepEqual(h.entries.map((e) => [e.key, e.how.type]), [["TravelerCryo", "upload"]]);
});
