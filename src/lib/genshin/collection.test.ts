import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionProgress, percentOwned, type CollectionCharacter } from "./collection.ts";

function character(
  key: string,
  rarity: number,
  element: string | null,
  region: string | null,
  constellation: number | null = null
): CollectionCharacter {
  return { key, rarity, element, region, owned: constellation !== null, constellation };
}

const ROSTER = [
  character("Traveler", 5, null, null, 6),
  character("Amber", 4, "Pyro", "Mondstadt", 6),
  character("Bennett", 4, "Pyro", "Mondstadt", 3),
  character("Klee", 5, "Pyro", "Mondstadt"),
  character("Xingqiu", 4, "Hydro", "Liyue", 6),
  character("Zhongli", 5, "Geo", "Liyue", 0),
  character("Aloy", 5, "Cryo", null),
  character("Xinyan", 4, "Pyro", "Liyue"),
];

test("percentOwned rounds down, so one short never reads 100%", () => {
  assert.equal(percentOwned(199, 200), 99);
  assert.equal(percentOwned(2, 3), 66);
  assert.equal(percentOwned(3, 3), 100);
  assert.equal(percentOwned(0, 0), 0);
});

test("counts the whole roster and each element, region and rarity", () => {
  const p = collectionProgress(ROSTER);
  assert.equal(p.owned, 5);
  assert.equal(p.total, 8);
  const pyro = p.elements.find((g) => g.label === "Pyro");
  assert.deepEqual([pyro?.owned, pyro?.total, pyro?.missing], [2, 4, ["Klee", "Xinyan"]]);
  // Groups with no characters are left out; the Traveler has no element.
  assert.deepEqual(p.elements.map((g) => g.label), ["Geo", "Hydro", "Pyro", "Cryo"]);
  assert.equal(p.elements.reduce((n, g) => n + g.total, 0), 7);
  // No region in the game data is "Other": the Traveler and Aloy.
  const other = p.regions.find((g) => g.label === "Other");
  assert.deepEqual([other?.owned, other?.total, other?.filter], [1, 2, { group: "region", value: "Other" }]);
  assert.deepEqual(p.rarities.map((g) => [g.label, g.owned, g.total, g.filter.value]), [
    ["5★", 2, 4, "5"],
    ["4★", 3, 4, "4"],
  ]);
});

test("milestones: done ones apart, open ones closest to done first", () => {
  const p = collectionProgress(ROSTER);
  assert.deepEqual(p.done.map((m) => m.title), ["Every Geo character", "Every Hydro character"]);
  assert.deepEqual(
    p.open.map((m) => [m.title, m.total - m.have]),
    [
      ["All 4★s at C6", 2],
      ["Every 4★ character", 1],
      ["Every Cryo character", 1],
      ["Every Liyue character", 1],
      ["Every Mondstadt character", 1],
      ["Every 5★ character", 2],
      ["Every Pyro character", 2],
    ].sort((a, b) => (a[1] as number) - (b[1] as number) || String(a[0]).localeCompare(String(b[0])))
  );
  // "Other" isn't a place, so it has no milestone.
  assert.ok(![...p.open, ...p.done].some((m) => m.title.includes("Other")));
});

test("all 4★s at C6 counts owned ones below C6 and unowned ones apart", () => {
  const c6 = collectionProgress(ROSTER).open.find((m) => m.id === "c6-4");
  assert.deepEqual(c6?.missing, ["Bennett", "Xinyan"]);
  assert.equal(c6?.detail, "1 owned below C6, 1 not owned");
  // Bennett is owned, so the faces aren't called "missing".
  assert.equal(c6?.missingLabel, "not at C6");
  assert.equal(collectionProgress(ROSTER).open.find((m) => m.id === "element-Pyro")?.missingLabel, "missing");
  assert.deepEqual(c6?.filter, { group: "rarity", value: "4", sort: "constellation-asc" });
  const allC6 = collectionProgress(ROSTER.map((c) => ({ ...c, owned: true, constellation: 6 })));
  assert.equal(allC6.open.length, 0);
  assert.equal(allC6.done.find((m) => m.id === "c6-4")?.have, 4);
});

test("an account with nothing owned has every milestone open", () => {
  const p = collectionProgress(ROSTER.map((c) => ({ ...c, owned: false, constellation: null })));
  assert.equal(p.owned, 0);
  assert.equal(p.done.length, 0);
  assert.equal(p.open.find((m) => m.id === "c6-4")?.detail, "4 not owned");
});
