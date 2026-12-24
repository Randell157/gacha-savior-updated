import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ascensionFor,
  combinePlans,
  findPlannedWeapon,
  MAX_PLANS,
  normalizePlans,
  isPlanOn,
  setKindOn,
  setPlanOn,
  removePlan,
  upsertPlan,
  type SavedPlan,
  characterExp,
  characterNow,
  characterSteps,
  costKey,
  craftCount,
  planCharacter,
  planWeapon,
  shortCount,
  targetFrom,
  weaponExp,
  type MaterialCosts,
  type Plan,
} from "./materialPlanner.ts";

const costs: MaterialCosts = JSON.parse(readFileSync("src/data/genshin/materialCosts.json", "utf8"));
const need = (plan: Plan | null, name: string) => plan?.materials.find((m) => m.name === name)?.need ?? 0;
const ten = { auto: 10, skill: 10, burst: 10 };
const one = { auto: 1, skill: 1, burst: 1 };

test("EXP tables add up to the game's totals", () => {
  assert.equal(characterExp(1, 90), 8362650);
  assert.equal(weaponExp(5, 1, 90), 9064450);
  assert.equal(weaponExp(4, 1, 90), 6042650);
  assert.equal(weaponExp(3, 1, 90), 3988200);
  assert.equal(weaponExp(2, 1, 70), 1079675);
  assert.equal(weaponExp(1, 1, 70), 719875);
  // Ten steps: 80 → 81 through 89 → 90.
  assert.equal(characterExp(80, 90), 183175 + 216225 +243025 + 273100 + 306800 + 344600 + 386950 + 434425 + 487625 + 547200);
  assert.equal(characterExp(90, 90), 0);
});

test("ascensions needed for a level", () => {
  assert.deepEqual([1, 20, 21, 40, 41, 80, 81, 90].map(ascensionFor), [0, 0, 1, 1, 2, 5, 6, 6]);
});

test("costKey matches the roster's keys", () => {
  assert.equal(costKey("HuTao"), "hutao");
  assert.equal(costKey("KaedeharaKazuha"), "kaedeharakazuha");
  assert.equal(costKey("TravelerAnemo"), "traveler");
});

test("a new 5★ character to level 90 and 10/10/10", () => {
  const plan = planCharacter(costs, { key: "Furina", level: 1, ascension: 0, talent: one }, { level: 90, talent: ten }, {});
  // Ascension 420,000 + three talents at 1,652,500 + 8,362,650 EXP / 5.
  assert.equal(need(plan, "Mora"), 420000 + 3 * 1652500 + 1672530);
  assert.equal(need(plan, "Varunada Lazurite Gemstone"), 6);
  assert.equal(need(plan, "Water That Failed To Transcend"), 46);
  assert.equal(need(plan, "Lakelight Lily"), 168);
  assert.equal(need(plan, "Philosophies of Justice"), 3 * 38);
  assert.equal(need(plan, "Lightless Mass"), 18);
  assert.equal(need(plan, "Crown of Insight"), 3);
  // Nectar is used by both ascension (18/30/36) and talents (3 × 6/22/31).
  assert.equal(need(plan, "Energy Nectar"), 36 + 3 * 31);
  assert.deepEqual(plan?.exp, {
    need: 8362650,
    have: 0,
    missing: 8362650,
    missingItems: { name: "Hero's Wit", count: 419 },
  });
});

test("only what's left: 80 → 90 needs the last ascension, and 9 → 10 one talent level", () => {
  const plan = planCharacter(
    costs,
    { key: "Furina", level: 80, ascension: 5, talent: { auto: 1, skill: 9, burst: 10 } },
    { level: 90, talent: { auto: 1, skill: 10, burst: 10 } },
    {}
  );
  assert.equal(need(plan, "Varunada Lazurite Gemstone"), 6);
  assert.equal(need(plan, "Varunada Lazurite Chunk"), 0);
  assert.equal(need(plan, "Crown of Insight"), 1);
  assert.equal(need(plan, "Philosophies of Justice"), 16);
  assert.equal(plan?.exp?.need, characterExp(80, 90));
});

test("a character at a cap who has already ascended doesn't pay for it again", () => {
  const before = planCharacter(costs, { key: "Bennett", level: 80, ascension: 5, talent: ten }, { level: 90, talent: ten }, {});
  const after = planCharacter(costs, { key: "Bennett", level: 80, ascension: 6, talent: ten }, { level: 90, talent: ten }, {});
  assert.equal(need(before, "Agnidus Agate Gemstone"), 6);
  assert.equal(need(after, "Agnidus Agate Gemstone"), 0);
  // Without an ascension in the export, a character at a cap counts as not ascended past it.
  const unknown = planCharacter(costs, { key: "Bennett", level: 80, talent: ten }, { level: 90, talent: ten }, {});
  assert.equal(need(unknown, "Agnidus Agate Gemstone"), 6);
});

test("a target at or below the current levels needs nothing", () => {
  const plan = planCharacter(costs, { key: "Furina", level: 90, ascension: 6, talent: ten }, { level: 80, talent: one }, {});
  assert.deepEqual(plan, { materials: [], exp: null });
});

test("what you have is matched by export key, and what's missing comes first", () => {
  const plan = planCharacter(
    costs,
    { key: "Furina", level: 80, ascension: 5, talent: ten },
    { level: 90, talent: ten },
    { VarunadaLazuriteGemstone: 6, WaterThatFailedToTranscend: 3, LakelightLily: 100, HerosWit: 100, AdventurersExperience: 3, Mora: 5000000 }
  );
  const names = plan!.materials.map((m) => [m.name, m.have, m.missing]);
  assert.deepEqual(names[0], ["Mora", 5000000, 0]);
  const water = plan!.materials.find((m) => m.name === "Water That Failed To Transcend")!;
  assert.deepEqual([water.need, water.have, water.missing], [20, 3, 17]);
  const gem = plan!.materials.find((m) => m.name === "Varunada Lazurite Gemstone")!;
  assert.equal(gem.missing, 0);
  // Fully covered materials sort after the ones still missing.
  assert.ok(plan!.materials.indexOf(water) < plan!.materials.indexOf(gem));
  assert.equal(plan!.exp!.have, 100 * 20000 + 3 * 5000);
  assert.equal(plan!.exp!.missing, characterExp(80, 90) - 2015000);
});

test("Mora that isn't in the export is unknown, not zero", () => {
  const plan = planCharacter(costs, { key: "Furina", level: 80, ascension: 5, talent: ten }, { level: 90, talent: ten }, {});
  const mora = plan!.materials.find((m) => m.key === "mora")!;
  assert.equal(mora.have, null);
  assert.equal(mora.missing, mora.need);
});

test("the Traveler's talents follow the chosen element", () => {
  const now = { key: "Traveler", level: 90, ascension: 6, talent: one };
  const anemo = planCharacter(costs, now, { level: 90, talent: ten }, {}, "Anemo");
  assert.equal(need(anemo, "Crown of Insight"), 3);
  assert.equal(need(anemo, "Dvalin's Sigh"), 18);
  // With no element picked, talents can't be counted.
  const none = planCharacter(costs, now, { level: 90, talent: ten }, {});
  assert.equal(need(none, "Crown of Insight"), 0);
});

test("unknown characters and weapons have no plan", () => {
  assert.equal(planCharacter(costs, { key: "NotACharacter", level: 1 }, { level: 90, talent: ten }, {}), null);
  assert.equal(planWeapon(costs, 5, { key: "NotAWeapon", level: 1 }, 90, {}), null);
});

test("a 5★ weapon to 90, and a 4★ from 80", () => {
  const harp = planWeapon(costs, 5, { key: "SkywardHarp", level: 1, ascension: 0 }, 90, {});
  assert.equal(need(harp, "Mora"), 225000 + 906445);
  assert.equal(need(harp, "Boreal Wolf's Nostalgia"), 6);
  assert.equal(need(harp, "Ley Line Sprout"), 41);
  assert.deepEqual(harp?.exp?.missingItems, { name: "Mystic Enhancement Ore", count: 907 });

  const favonius = planWeapon(costs, 4, { key: "FavoniusSword", level: 80, ascension: 5 }, 90, { MysticEnhancementOre: 50 });
  assert.equal(need(favonius, "Scattered Piece of Decarabian's Dream"), 4);
  assert.equal(favonius?.exp?.need, weaponExp(4, 80, 90));
  assert.equal(favonius?.exp?.have, 500000);
});

test("1★ and 2★ weapons stop at 70", () => {
  const plan = planWeapon(costs, 1, { key: "DullBlade", level: 1, ascension: 0 }, 90, {});
  assert.equal(plan?.exp?.need, 719875);
});

test("normalizePlans keeps well-formed plans once and clamps levels", () => {
  const plans = normalizePlans([
    { kind: "character", key: "Furina", level: 95, talent: { auto: 1, skill: 12, burst: 9 } },
    { kind: "character", key: "Furina", level: 80, talent: { auto: 1, skill: 1, burst: 1 } },
    { kind: "weapon", key: "FavoniusSword", location: "", level: 90 },
    { kind: "weapon", key: "FavoniusSword", location: "Bennett", level: 90 },
    { kind: "character", key: "Bennett", level: 90 },
    { kind: "artifact", key: "x", level: 20 },
    "nonsense",
  ]);
  assert.deepEqual(plans, [
    { kind: "character", key: "Furina", level: 90, talent: { auto: 1, skill: 10, burst: 9 } },
    { kind: "weapon", key: "FavoniusSword", location: null, level: 90 },
    { kind: "weapon", key: "FavoniusSword", location: "Bennett", level: 90 },
  ]);
  assert.deepEqual(normalizePlans(undefined), []);
  const many = Array.from({ length: 30 }, (_, i) => ({ kind: "weapon", key: `W${i}`, location: null, level: 90 }));
  assert.equal(normalizePlans(many).length, MAX_PLANS);
});

test("upsertPlan replaces a plan in place, adds a new one at the end, and removePlan drops it", () => {
  const a: SavedPlan = { kind: "character", key: "Furina", level: 90, talent: ten };
  const b: SavedPlan = { kind: "weapon", key: "FavoniusSword", location: "Bennett", level: 80 };
  const plans = upsertPlan(upsertPlan([], a), b);
  const raised = upsertPlan(plans, { ...b, level: 90 });
  assert.deepEqual(raised, [a, { ...b, level: 90 }]);
  // Another holder's copy is a separate plan.
  assert.equal(upsertPlan(raised, { ...b, location: null }).length, 3);
  assert.deepEqual(removePlan(raised, a), [{ ...b, level: 90 }]);
});

test("findPlannedWeapon picks the holder's copy, or the best unequipped one", () => {
  const weapons = [
    { key: "FavoniusSword", level: 40 },
    { key: "FavoniusSword", level: 70 },
    { key: "FavoniusSword", level: 90, location: "Bennett" },
  ];
  assert.equal(findPlannedWeapon(weapons, "FavoniusSword", "Bennett")?.level, 90);
  assert.equal(findPlannedWeapon(weapons, "FavoniusSword", null)?.level, 70);
  assert.equal(findPlannedWeapon(weapons, "FavoniusSword", "Xingqiu"), undefined);
});

test("combinePlans adds needs up before comparing with what you have", () => {
  const furina = planCharacter(costs, { key: "Furina", level: 90, ascension: 6, talent: { auto: 1, skill: 9, burst: 9 } }, { level: 90, talent: { auto: 1, skill: 10, burst: 10 } }, {})!;
  const neuvillette = planCharacter(costs, { key: "Neuvillette", level: 80, ascension: 5, talent: ten }, { level: 90, talent: ten }, {})!;
  const harp = planWeapon(costs, 5, { key: "SkywardHarp", level: 80, ascension: 5 }, 90, {})!;
  const total = combinePlans([furina, neuvillette, harp], ["character", "character", "weapon"], { PhilosophiesOfJustice: 20, HerosWit: 10 });
  const justice = total.materials.find((m) => m.name === "Philosophies of Justice")!;
  // Both characters' needs count against the same 20 books.
  assert.equal(justice.need, need(furina, "Philosophies of Justice") + need(neuvillette, "Philosophies of Justice"));
  assert.equal(justice.have, 20);
  assert.equal(total.characterExp?.need, characterExp(80, 90));
  assert.equal(total.characterExp?.have, 200000);
  assert.equal(total.weaponExp?.need, weaponExp(5, 80, 90));
  assert.equal(need({ materials: total.materials, exp: null }, "Mora"), need(furina, "Mora") + need(neuvillette, "Mora") + need(harp, "Mora"));
});

test("plans switched off are read back, kept through edits, and switched one by one or by kind", () => {
  const furina: SavedPlan = { kind: "character", key: "Furina", level: 90, talent: ten };
  const kazuha: SavedPlan = { kind: "character", key: "KaedeharaKazuha", level: 90, talent: ten };
  const lance: SavedPlan = { kind: "weapon", key: "FavoniusLance", location: "Iansan", level: 90 };

  // Saved and read back; anything but true reads as on.
  const read = normalizePlans([{ ...furina, off: true }, { ...kazuha, off: "yes" }, lance]);
  assert.deepEqual(read.map(isPlanOn), [false, true, true]);
  assert.equal(read[0].off, true);
  assert.equal("off" in read[1], false);

  // One plan off and back on; "on" leaves no off field, since Firestore refuses undefined.
  const off = setPlanOn([furina, kazuha, lance], kazuha, false);
  assert.deepEqual(off.map(isPlanOn), [true, false, true]);
  const back = setPlanOn(off, kazuha, true);
  assert.deepEqual(back, [furina, kazuha, lance]);
  assert.equal("off" in back[1], false);

  // Editing a plan's targets keeps it off.
  const edited = upsertPlan(off, { ...kazuha, talent: one });
  assert.equal(edited[1].off, true);
  assert.deepEqual(edited[1].kind === "character" && edited[1].talent, one);

  // Every character at once; weapons untouched. Then all back on.
  const noCharacters = setKindOn([furina, kazuha, lance], "character", false);
  assert.deepEqual(noCharacters.map(isPlanOn), [false, false, true]);
  assert.deepEqual(setKindOn(noCharacters, "character", true), [furina, kazuha, lance]);
  assert.deepEqual(setKindOn([furina, lance], "weapon", false).map(isPlanOn), [true, false]);
});

test("a plan counts crafting from lower tiers, without counting them twice", () => {
  // Bennett's talents 1 → 10 need 9 Teachings, 63 Guides and 114 Philosophies of Resistance.
  const owned = { TeachingsOfResistance: 27, GuideToResistance: 60, PhilosophiesOfResistance: 110 };
  const plan = planCharacter(costs, { key: "Bennett", level: 90, ascension: 6, talent: one }, { level: 90, talent: ten }, owned)!;
  const line = (name: string) => plan.materials.find((m) => m.name === name)!;
  // 18 spare Teachings make 6 Guides: 3 for the Guides' own need, 3 more make 1 Philosophies.
  assert.deepEqual(
    [line("Teachings of Resistance").missing, line("Teachings of Resistance").craft, line("Teachings of Resistance").craftFrom],
    [0, 0, null]
  );
  const guide = line("Guide to Resistance");
  assert.equal(guide.missing, 0);
  assert.equal(guide.craft, 3);
  assert.deepEqual(guide.craftFrom, { key: "teachingsofresistance", name: "Teachings of Resistance", count: 9, first: [] });
  const top = line("Philosophies of Resistance");
  assert.equal(top.craft, 1);
  assert.equal(top.missing, 3);
  // None of the Guides are spare, so the 3 for it are crafted first, from 9 Teachings.
  assert.deepEqual(top.craftFrom, {
    key: "guidetoresistance",
    name: "Guide to Resistance",
    count: 3,
    first: [{ count: 3, made: "Guide to Resistance", key: "teachingsofresistance", name: "Teachings of Resistance", from: 9 }],
  });
  // What's still missing comes first, then what has to be crafted.
  const order = plan.materials.map((m) => m.name);
  assert.ok(order.indexOf("Philosophies of Resistance") < order.indexOf("Guide to Resistance"));
});

test("combinePlans crafts only when given the cost data", () => {
  const bennett = planCharacter(costs, { key: "Bennett", level: 90, ascension: 6, talent: one }, { level: 90, talent: ten }, {})!;
  const owned = { TeachingsOfResistance: 9, GuideToResistance: 63 + 30 };
  const plain = combinePlans([bennett], ["character"], owned).materials.find((m) => m.name === "Philosophies of Resistance")!;
  assert.deepEqual([plain.missing, plain.craft, plain.craftFrom], [114, 0, null]);
  const crafted = combinePlans([bennett], ["character"], owned, costs).materials.find((m) => m.name === "Philosophies of Resistance")!;
  assert.deepEqual([crafted.missing, crafted.craft], [104, 10]);
  // Mora is never crafted.
  const mora = combinePlans([bennett], ["character"], { ...owned, Mora: 5 }, costs).materials.find((m) => m.key === "mora")!;
  assert.deepEqual([mora.missing, mora.craft], [mora.need - 5, 0]);
});

test("what has to be crafted first is followed down a four-tier family, counting only each line's own use", () => {
  // Amber 1 → 90 ascends with 1 Sliver, 9 Fragments, 9 Chunks and 6 Gemstones of Agnidus Agate.
  const amber = (owned: Record<string, number>) =>
    planCharacter(costs, { key: "Amber", level: 1, ascension: 0, talent: one }, { level: 90, talent: one }, owned)!;
  const line = (plan: Plan, name: string) => plan.materials.find((m) => m.name === `Agnidus Agate ${name}`)!;
  const steps = (plan: Plan, name: string) => line(plan, name).craftFrom!.first.map((f) => [f.count, f.made, f.from, f.name]);

  // 200 Slivers make 66 Fragments; past the 9 needed, those make 19 Chunks; past those 9, 3 Gemstones.
  const slivers = amber({ AgnidusAgateSliver: 200 });
  assert.deepEqual([line(slivers, "Gemstone").craft, line(slivers, "Gemstone").missing], [3, 3]);
  assert.deepEqual(steps(slivers, "Gemstone"), [
    [9, "Agnidus Agate Chunk", 27, "Agnidus Agate Fragment"],
    [27, "Agnidus Agate Fragment", 81, "Agnidus Agate Sliver"],
  ]);
  // The Chunks' own 9 need 27 Fragments; the ones crafted for the Gemstones aren't counted here.
  assert.deepEqual(steps(slivers, "Chunk"), [[27, "Agnidus Agate Fragment", 81, "Agnidus Agate Sliver"]]);
  assert.deepEqual(steps(slivers, "Fragment"), []);

  // With 2 Chunks owned, the Chunks' own crafting is 7, from 21 Fragments.
  const withChunks = amber({ AgnidusAgateSliver: 200, AgnidusAgateChunk: 2 });
  assert.equal(line(withChunks, "Chunk").craft, 7);
  assert.deepEqual(steps(withChunks, "Chunk"), [[21, "Agnidus Agate Fragment", 63, "Agnidus Agate Sliver"]]);
});

test("lines in one family share a tier's spare, so their steps add up to what's crafted there", () => {
  const owned = { AgnidusAgateSliver: 200, AgnidusAgateFragment: 20 };
  const plan = planCharacter(costs, { key: "Amber", level: 1, ascension: 0, talent: one }, { level: 90, talent: one }, owned)!;
  // How many of each tier the lines say to craft first, all added up.
  const firstMade = new Map<string, number>();
  for (const line of plan.materials) {
    if (!line.craftFrom) continue;
    for (const step of line.craftFrom.first) firstMade.set(step.made, (firstMade.get(step.made) ?? 0) + step.count);
  }
  // Fragments: 20 owned, 9 needed, 11 spare; 24 Chunks (9 for themselves, 15 for 5 Gemstones) take 72,
  // so 61 are crafted from Slivers, and the lines' steps say exactly 61.
  const chunks = plan.materials.find((m) => m.name === "Agnidus Agate Chunk")!;
  const gem = plan.materials.find((m) => m.name === "Agnidus Agate Gemstone")!;
  assert.equal(chunks.craft + gem.craftFrom!.first[0].count, 24);
  assert.equal(firstMade.get("Agnidus Agate Fragment"), 72 - 11);
});

test("a key every object has, such as constructor, has no costs instead of crashing", () => {
  for (const key of ["constructor", "Constructor"]) {
    assert.equal(planCharacter(costs, { key, level: 1, talent: one }, { level: 90, talent: one }, {}), null);
    assert.equal(planWeapon(costs, 5, { key, level: 1 }, 90, {}), null);
  }
  const target = { level: 1, talent: { auto: 2, skill: 1, burst: 1 } };
  assert.deepEqual(planCharacter(costs, { key: "Traveler", level: 1, talent: one }, target, {}, "constructor")!.materials, []);
});

test("characterSteps: six ascensions and nine talent levels, and the Traveler's talents follow their element", () => {
  const furina = characterSteps(costs, "Furina");
  assert.equal(furina?.ascend.length, 6);
  assert.equal(furina?.talent?.length, 9);
  assert.equal(characterSteps(costs, "NotACharacter"), null);
  assert.equal(characterSteps(costs, "constructor"), null);

  const anemo = characterSteps(costs, "TravelerAnemo", "Anemo");
  assert.equal(anemo?.ascend.length, 6);
  assert.deepEqual(anemo?.talent, costs.travelerTalents.Anemo);
  assert.notDeepEqual(anemo?.talent, characterSteps(costs, "Traveler", "Geo")?.talent);
  // No element picked yet, or one that isn't real: ascensions only.
  assert.equal(characterSteps(costs, "Traveler")?.talent, null);
  assert.equal(characterSteps(costs, "Traveler", "constructor")?.talent, null);
});

test("characterNow takes the character's levels, with talents at 1 when the export has none", () => {
  const talent = { auto: 2, skill: 9, burst: 8 };
  assert.deepEqual(characterNow({ key: "Furina", level: 80, talent }), { level: 80, talent });
  assert.deepEqual(characterNow({ key: "Furina", level: 20 }), { level: 20, talent: one });
});

test("targetFrom: level 90 without a saved plan, else the saved target, never below where they are", () => {
  const now = { level: 80, talent: { auto: 1, skill: 9, burst: 6 } };
  assert.deepEqual(targetFrom(undefined, now), { level: 90, talent: now.talent });
  assert.deepEqual(targetFrom({ kind: "weapon", key: "Deathmatch", location: null, level: 50 }, now), { level: 90, talent: now.talent });
  assert.deepEqual(
    targetFrom({ kind: "character", key: "Furina", level: 70, talent: { auto: 6, skill: 8, burst: 10 } }, now),
    { level: 80, talent: { auto: 6, skill: 9, burst: 10 } }
  );
});

test("shortCount and craftCount: what's short after crafting, and what crafting covers", () => {
  const line = (extra: Partial<Plan["materials"][number]>) =>
    ({ key: "x", name: "X", rarity: 2, need: 5, have: 5, missing: 0, craft: 0, ...extra }) as Plan["materials"][number];
  const exp = (missing: number): Plan["exp"] => ({ need: 100, have: 100 - missing, missing, missingItems: { name: "Hero's Wit", count: 1 } });
  const materials = [
    line({}), // enough already
    line({ have: 0, craft: 5 }), // crafting covers it
    line({ have: 0, craft: 2, missing: 3 }), // crafting covers part of it
    line({ have: 0, missing: 5 }),
    line({ have: null, missing: 5 }), // the export doesn't list it
  ];
  assert.equal(shortCount({ materials, exp: null }), 2);
  assert.equal(shortCount({ materials, exp: exp(0) }), 2);
  assert.equal(shortCount({ materials, exp: exp(40) }), 3);
  assert.equal(craftCount({ materials, exp: exp(40) }), 1);
});
