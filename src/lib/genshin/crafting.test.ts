import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { craftChains, craftNeeds, craftState, craftableUp, listedMaterialName, type CraftChains } from "./crafting.ts";
import type { MaterialCosts } from "./materialPlanner.ts";

const costs: MaterialCosts = JSON.parse(readFileSync("src/data/genshin/materialCosts.json", "utf8"));
const bagGroups: Record<string, [string, number | null, number]> = JSON.parse(
  readFileSync("src/data/genshin/materialBag.json", "utf8")
).items;
const chains = craftChains(costs);

const TEACHINGS = "teachingsoffreedom";
const GUIDE = "guidetofreedom";
const PHILOSOPHIES = "philosophiesoffreedom";

test("the game data has the freedom books as one family, 3 → 1", () => {
  const place = chains.get(GUIDE);
  assert.ok(place);
  assert.deepEqual(place.chain.keys, [TEACHINGS, GUIDE, PHILOSOPHIES]);
  assert.deepEqual(place.chain.per, [3, 3]);
  assert.equal(place.tier, 1);
});

test("a 3 → 1 craft covers a shortfall from the tier below", () => {
  const lines = craftNeeds({ GuideToFreedom: 4 }, { TeachingsOfFreedom: 9, GuideToFreedom: 2 }, chains);
  const guide = lines.get(GUIDE)!;
  assert.equal(guide.have, 2);
  assert.equal(guide.craft, 2);
  assert.equal(guide.short, 0);
  assert.deepEqual(guide.from, { key: TEACHINGS, count: 6 });
  assert.equal(craftState(guide), "craft");
  assert.equal(lines.get(TEACHINGS)!.spent, 6);
});

test("a two-step craft: green → blue → purple", () => {
  // 18 Teachings → 6 Guides; with 3 Guides already, 9 Guides → 3 Philosophies.
  const lines = craftNeeds({ PhilosophiesOfFreedom: 3 }, { TeachingsOfFreedom: 18, GuideToFreedom: 3 }, chains);
  const top = lines.get(PHILOSOPHIES)!;
  assert.equal(top.craft, 3);
  assert.equal(top.short, 0);
  assert.deepEqual(top.from, { key: GUIDE, count: 9 });
  const middle = lines.get(GUIDE)!;
  assert.equal(middle.need, 0);
  assert.equal(middle.crafted, 6);
  assert.equal(middle.spent, 9);
  assert.deepEqual(middle.from, { key: TEACHINGS, count: 18 });
  assert.equal(lines.get(TEACHINGS)!.spent, 18);
});

test("each tier's own need comes first, so lower tiers aren't counted twice", () => {
  // 9 Teachings, 6 of them needed: only 3 spare make 1 Guide, and that Guide is
  // needed too, so nothing is left to craft Philosophies.
  const lines = craftNeeds(
    { TeachingsOfFreedom: 6, GuideToFreedom: 1, PhilosophiesOfFreedom: 1 },
    { TeachingsOfFreedom: 9 },
    chains
  );
  assert.equal(craftState(lines.get(TEACHINGS)!), "have");
  assert.equal(lines.get(TEACHINGS)!.spent, 3);
  const guide = lines.get(GUIDE)!;
  assert.equal(guide.craft, 1);
  assert.equal(craftState(guide), "craft");
  const top = lines.get(PHILOSOPHIES)!;
  assert.equal(top.short, 1);
  assert.equal(top.craft, 0);
  assert.equal(top.from, null);
  assert.equal(craftState(top), "short");
});

test("crafting covers part of a shortfall and says the rest is short", () => {
  const lines = craftNeeds({ GuideToFreedom: 5 }, { TeachingsOfFreedom: 7, GuideToFreedom: 1 }, chains);
  const guide = lines.get(GUIDE)!;
  assert.equal(guide.craft, 2);
  assert.equal(guide.short, 2);
  assert.equal(craftState(guide), "short");
});

test("materials that can't be crafted are counted as they are", () => {
  // A boss drop.
  const boss = "everflameseed";
  assert.equal(chains.has(boss), false);
  const lines = craftNeeds({ EverflameSeed: 5 }, { EverflameSeed: 2 }, chains);
  assert.deepEqual(lines.get(boss), {
    key: boss,
    need: 5,
    have: 2,
    craft: 0,
    crafted: 0,
    spent: 0,
    short: 3,
    from: null,
  });
});

test("an empty bag: everything is short, nothing crafted", () => {
  const lines = craftNeeds({ GuideToFreedom: 2, PhilosophiesOfFreedom: 1 }, {}, chains);
  for (const line of lines.values()) {
    assert.equal(line.crafted, 0);
    assert.equal(line.short, line.need);
  }
  assert.equal(craftNeeds({}, {}, chains).size, 0);
});

test("craftableUp: what the bag alone can craft into the next tier", () => {
  const up = craftableUp({ TeachingsOfFreedom: 10, GuideToFreedom: 2, PhilosophiesOfFreedom: 9, EverflameSeed: 9 }, chains);
  assert.deepEqual(up.get(TEACHINGS), { into: GUIDE, count: 3, per: 3 });
  assert.equal(up.has(GUIDE), false); // only 2
  assert.equal(up.has(PHILOSOPHIES), false); // the top tier
  assert.equal(up.has("everflameseed"), false);
});

const ABC: MaterialCosts["materials"] = [
  ["a", "A", 1],
  ["b", "B", 2],
  ["c", "C", 2],
];

test("a recipe that would branch a family is left out", () => {
  const made: CraftChains = craftChains({
    materials: ABC,
    crafts: [
      [1, 0, 3],
      [2, 0, 3], // a second result for a
    ],
  });
  assert.deepEqual(made.get("a")?.chain.keys, ["a", "b"]);
  assert.equal(made.has("c"), false);
});

test("recipes that loop make no family", () => {
  const made = craftChains({
    materials: ABC,
    crafts: [
      [1, 0, 3],
      [0, 1, 3],
    ],
  });
  assert.equal(made.size, 0);
});

test("every talent book, gem, enemy drop and weapon material can be crafted, or is a known exception", () => {
  // What the planner uses, and what the Materials tab shows in those groups.
  const groups = new Set(["talent", "gems", "drops", "weapon"]);
  const used = new Set<number>();
  const steps = [
    ...Object.values(costs.characters).flatMap((c) => [...c.ascend, ...(c.talent ?? [])]),
    ...Object.values(costs.travelerTalents).flat(),
    ...Object.values(costs.weapons).flat(),
  ];
  for (const step of steps) for (const [i] of step) used.add(i);
  const keys = new Set([...used].map((i) => costs.materials[i][0]));
  for (const [key, [group]] of Object.entries(bagGroups)) if (groups.has(group)) keys.add(key);

  const notCraftable: string[] = [];
  const noGroup: string[] = [];
  for (const key of keys) {
    if (chains.has(key)) continue;
    const group = bagGroups[key]?.[0];
    // Boss drops, local specialties and the rest are never crafted; that's the mark.
    if (group === undefined) noGroup.push(key);
    else if (groups.has(group)) notCraftable.push(key);
  }
  assert.deepEqual(notCraftable.sort(), [...NOT_CRAFTABLE].sort(), "a material in a craftable group with no recipe");
  // A material too new for genshin-db's material list: check by hand whether it's crafted.
  assert.deepEqual(noGroup.sort(), [...NO_BAG_GROUP].sort(), "a planner material with no bag group");
});

test("a need at every tier, with spare at the top: nothing is crafted that isn't needed", () => {
  const lines = craftNeeds(
    { TeachingsOfFreedom: 3, GuideToFreedom: 4, PhilosophiesOfFreedom: 1 },
    { TeachingsOfFreedom: 9, GuideToFreedom: 2, PhilosophiesOfFreedom: 5 },
    chains
  );
  assert.equal(craftState(lines.get(PHILOSOPHIES)!), "have");
  assert.equal(lines.get(PHILOSOPHIES)!.crafted, 0);
  const guide = lines.get(GUIDE)!;
  assert.equal(guide.craft, 2);
  assert.equal(guide.spent, 0);
  assert.equal(lines.get(TEACHINGS)!.spent, 6);
  assert.equal(craftState(lines.get(TEACHINGS)!), "have");
});

test("the four-tier gem family crafts all the way up", () => {
  const place = chains.get("agnidusagategemstone");
  assert.ok(place);
  assert.deepEqual(place.chain.keys, [
    "agnidusagatesliver",
    "agnidusagatefragment",
    "agnidusagatechunk",
    "agnidusagategemstone",
  ]);
  // 27 slivers → 9 fragments → 3 chunks → 1 gemstone.
  const lines = craftNeeds({ AgnidusAgateGemstone: 1 }, { AgnidusAgateSliver: 27 }, chains);
  assert.equal(craftState(lines.get("agnidusagategemstone")!), "craft");
  assert.deepEqual(lines.get("agnidusagategemstone")!.from, { key: "agnidusagatechunk", count: 3 });
  assert.equal(lines.get("agnidusagatesliver")!.spent, 27);
  // Lower tiers only spent on crafting have no need of their own.
  assert.equal(lines.get("agnidusagatefragment")!.need, 0);
});

test("counts: needs round up, the bag rounds down, keys in any case add up", () => {
  const lines = craftNeeds({ GuideToFreedom: 0.5 }, {}, chains);
  assert.equal(lines.get(GUIDE)!.short, 1);
  const up = craftableUp({ TeachingsOfFreedom: 4.9, teachingsoffreedom: 4.9, GuideToFreedom: -3 }, chains);
  assert.deepEqual(up.get(TEACHINGS), { into: GUIDE, count: 3, per: 3 });
  assert.equal(up.has(GUIDE), false);
});

test("each craftable family is linear, 3 → 1, with no material in two families", () => {
  const seen = new Set<string>();
  for (const chain of new Set([...chains.values()].map((p) => p.chain))) {
    assert.ok(chain.keys.length >= 2);
    assert.ok(chain.per.every((p) => p === 3));
    for (const key of chain.keys) {
      assert.equal(seen.has(key), false, key);
      seen.add(key);
    }
  }
  assert.equal(seen.size, chains.size);
});

// In those bag groups but not craftable in the game (genshin-db has no recipe):
// the Traveler's gems, the talent crown, and the weapon refinement items. A new
// one fails the check above: add it here once it's confirmed the game doesn't
// craft it.
const NOT_CRAFTABLE = [
  "brilliantdiamondsliver",
  "brilliantdiamondfragment",
  "brilliantdiamondchunk",
  "brilliantdiamondgemstone",
  "crownofinsight",
  ...["akossakevessel", "alkahest", "camandcablesoflaw", "compositebowtuningkit", "congealedpupawax"],
  ...["dandelionbookmark", "drifterscrystalmarrow", "emperorsbalsam", "exaltedearth", "festeringdragonmarrow"],
  ...["fragmentsofinnocence", "glowinggem", "goldenstrings", "martensomnifix", "ointmentofsight"],
  ...["originalfishointment", "parasoltalcum", "plumeofthechangingwinds", "refinedheart", "shuttleofodara"],
  ...["smolderingphosphorescentflame", "superduperinvincibleshiningsparklymagiccrystal", "surgingsacredchalice"],
  ...["teascentedtassel", "theseassilentshade", "thevisiblewinds", "unfadingsilkygrace", "condensedcrystallum"],
];

// Planner materials too new for genshin-db's material list, with no recipe.
const NO_BAG_GROUP: string[] = [];

test("listedMaterialName finds listed names and food variants, and nothing for an object's built-ins", () => {
  const names: Record<string, string> = JSON.parse(readFileSync("src/data/genshin/materialNames.json", "utf8")).names;
  assert.equal(listedMaterialName(names, "HerosWit"), "Hero's Wit");
  assert.equal(listedMaterialName(names, "DeliciousFishermansToast"), "Delicious Fisherman's Toast");
  assert.equal(listedMaterialName(names, "NotAMaterial"), null);
  // A hand-edited upload with these used to crash the Materials page.
  assert.equal(listedMaterialName(names, "constructor"), null);
  assert.equal(listedMaterialName(names, "Suspiciousconstructor"), null);
});
