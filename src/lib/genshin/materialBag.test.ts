import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bagId, byRegion, farmingPlace, groupMaterials, MATERIAL_GROUPS, materialUsers, searchBag, type MaterialBag } from "./materialBag.ts";
import type { MaterialCosts } from "./materialPlanner.ts";

const costs: MaterialCosts = JSON.parse(readFileSync("src/data/genshin/materialCosts.json", "utf8"));
const bag: MaterialBag = JSON.parse(readFileSync("src/data/genshin/materialBag.json", "utf8")).items;
const nameOf = (key: string) => key.replace(/([a-z])([A-Z])/g, "$1 $2");

test("every group in the bag data is one the page knows", () => {
  const known = new Set<string>(MATERIAL_GROUPS.map((g) => g.key));
  for (const [id, [group]] of Object.entries(bag)) assert.ok(known.has(group), `${id} is in ${group}`);
});

test("materials land in the bag's groups, in the bag's order", () => {
  const groups = groupMaterials(
    {
      Mora: 1000,
      HerosWit: 12,
      GuideToFreedom: 3,
      TeachingsOfFreedom: 5,
      WindwheelAster: 40,
      Apple: 7,
      DeliciousSweetMadame: 2,
      RadiantSpincrystal79: 1,
      HeavyHorn: 0,
    },
    bag,
    nameOf
  );
  assert.deepEqual(
    groups.map((g) => [g.key, g.items.map((i) => i.key)]),
    [
      ["leveling", ["Mora", "HerosWit"]],
      ["talent", ["GuideToFreedom", "TeachingsOfFreedom"]],
      ["local", ["WindwheelAster"]],
      ["food", ["Apple", "DeliciousSweetMadame"]],
      ["other", ["RadiantSpincrystal79"]],
    ]
  );
  const other = groups.at(-1)!.items[0];
  assert.equal(other.known, false);
  assert.equal(other.rarity, null);
  assert.equal(groups[0].items[1].rarity, 4);
});

test("Delicious and Suspicious dishes use the plain dish's entry and icon", () => {
  assert.equal(bagId("SuspiciousSweetMadame", bag), "sweetmadame");
  assert.equal(bagId("HerosWit", bag), "heroswit");
  assert.equal(bagId("NotARealThing", bag), null);
  const [food] = groupMaterials({ DeliciousSweetMadame: 1 }, bag, nameOf);
  assert.equal(food.items[0].icon, "sweetmadame");
});

test("items without an icon file get none", () => {
  const groups = groupMaterials({ SpiritCarp: 1, Apple: 2, RadiantSpincrystal79: 1 }, bag, nameOf, new Set(["spiritcarp"]));
  const icons = Object.fromEntries(groups.flatMap((g) => g.items).map((i) => [i.key, i.icon]));
  assert.deepEqual(icons, { SpiritCarp: null, Apple: "apple", RadiantSpincrystal79: null });
});

test("search keeps items with every word, in any order and case", () => {
  const groups = groupMaterials({ GuideToFreedom: 3, TeachingsOfFreedom: 5, GuideToBallad: 2, Apple: 1 }, bag, nameOf);
  assert.deepEqual(
    searchBag(groups, "freedom GUIDE").flatMap((g) => g.items.map((i) => i.key)),
    ["GuideToFreedom"]
  );
  assert.deepEqual(searchBag(groups, "zzz"), []);
  assert.equal(searchBag(groups, "  "), groups);
});

test("who uses a material: characters by ascension and talents, weapons once each", () => {
  const users = materialUsers(
    costs,
    [{ key: "Bennett" }, { key: "Diluc" }],
    [{ key: "FavoniusSword" }, { key: "FavoniusSword" }, { key: "Absolution" }]
  );
  // Bennett's talents use Resistance books; Diluc's use Resistance too.
  assert.deepEqual(users.get("guidetoresistance"), { characters: ["Bennett", "Diluc"], weapons: [] });
  // Diluc ascends with Small Lamp Grass, Bennett with Windwheel Aster.
  assert.deepEqual(users.get("smalllampgrass")?.characters, ["Diluc"]);
  assert.deepEqual(users.get("windwheelaster")?.characters, ["Bennett"]);
  // Favonius Sword ascends with Decarabian materials, listed once for two copies.
  assert.deepEqual(users.get("tileofdecarabianstower"), { characters: [], weapons: ["FavoniusSword"] });
  // Mora is everyone's, so it isn't listed.
  assert.equal(users.has("mora"), false);
  // Nothing owned uses Calla Lily.
  assert.equal(users.has("callalily"), false);
});

test("the Traveler's talent books count once an element is picked", () => {
  const without = materialUsers(costs, [{ key: "Traveler" }], []);
  const anemo = materialUsers(costs, [{ key: "Traveler" }], [], "Anemo");
  assert.equal(without.has("guidetoballad"), false);
  assert.deepEqual(anemo.get("guidetoballad")?.characters, ["Traveler"]);
  // Their ascension (Windwheel Aster) counts either way.
  assert.deepEqual(without.get("windwheelaster")?.characters, ["Traveler"]);
});

test("talent books and weapon materials have a domain and days; others have none", () => {
  assert.deepEqual(farmingPlace(costs, "guidetofreedom"), { domain: "Forsaken Rift", region: "Mondstadt", weekdays: [0, 1, 4] });
  assert.equal(farmingPlace(costs, "windwheelaster"), null);
  assert.equal(farmingPlace(costs, "notarealthing"), null);
});

test("talent books and weapon materials split by region, in the game's order, no domain last", () => {
  const [talent] = groupMaterials(
    { CrownOfInsight: 1, GuideToLight: 2, GuideToFreedom: 3, TeachingsOfGold: 4, PhilosophiesOfFreedom: 5 },
    bag,
    nameOf
  );
  assert.deepEqual(
    byRegion(talent.items, costs).map((s) => [s.region, s.domains, s.items.map((i) => i.key)]),
    [
      ["Mondstadt", ["Forsaken Rift"], ["PhilosophiesOfFreedom", "GuideToFreedom"]],
      ["Liyue", ["Taishan Mansion"], ["TeachingsOfGold"]],
      ["Inazuma", ["Violet Court"], ["GuideToLight"]],
      [null, [], ["CrownOfInsight"]],
    ]
  );
});

test("only the bag data's own entries count, not the object's prototype", () => {
  assert.equal(bagId("constructor", bag), null);
  assert.equal(bagId("toString", bag), null);
  assert.equal(bagId("DeliciousConstructor", bag), null);
  const groups = groupMaterials({ constructor: 3 }, bag, (k) => k);
  assert.deepEqual(groups.map((g) => g.key), ["other"]);
  assert.equal(groups[0].items[0].icon, null);
});

test("local specialties carry their region and split in the game's order without costs", () => {
  const localEntries = Object.entries(bag).filter(([, [group]]) => group === "local");
  assert.ok(localEntries.length > 0);
  for (const [id, entry] of localEntries) assert.ok(typeof entry[3] === "string" && entry[3].length > 0, `${id} has no region`);

  const [local] = groupMaterials(
    {
      FairyWormwood: 2,
      FrostlampFlower: 3,
      QuenepaBerry: 4,
      RainbowRose: 5,
      Padisarah: 6,
      SakuraBloom: 7,
      GlazeLily: 8,
      WindwheelAster: 9,
      CallaLily: 10,
    },
    bag,
    nameOf
  );
  assert.equal(local.items.find((i) => i.key === "WindwheelAster")?.region, "Mondstadt");
  const expected = [
    ["Mondstadt", [], ["CallaLily", "WindwheelAster"]],
    ["Liyue", [], ["GlazeLily"]],
    ["Inazuma", [], ["SakuraBloom"]],
    ["Sumeru", [], ["Padisarah"]],
    ["Fontaine", [], ["RainbowRose"]],
    ["Natlan", [], ["QuenepaBerry"]],
    ["Nod-Krai", [], ["FrostlampFlower"]],
    ["Snezhnaya", [], ["FairyWormwood"]],
  ];
  assert.deepEqual(
    byRegion(local.items, null).map((s) => [s.region, s.domains, s.items.map((i) => i.key)]),
    expected
  );
  assert.deepEqual(
    byRegion(local.items, costs).map((s) => [s.region, s.domains, s.items.map((i) => i.key)]),
    expected
  );
});

test("a local specialty with no region sorts last under null", () => {
  const customBag: MaterialBag = {
    windwheelaster: ["local", null, 1, "Mondstadt"],
    mysteryflower: ["local", null, 2],
  };
  const [local] = groupMaterials({ MysteryFlower: 1, WindwheelAster: 2 }, customBag, nameOf);
  assert.deepEqual(
    byRegion(local.items, null).map((s) => [s.region, s.items.map((i) => i.key)]),
    [
      ["Mondstadt", ["WindwheelAster"]],
      [null, ["MysteryFlower"]],
    ]
  );
});

test("a character or weapon named like an object's built-ins uses nothing instead of crashing", () => {
  assert.equal(materialUsers(costs, [{ key: "constructor" }, { key: "Traveler" }], [{ key: "constructor" }], "constructor").has("constructor"), false);
  assert.equal(materialUsers(costs, [{ key: "constructor" }], [{ key: "constructor" }]).size, 0);
});
