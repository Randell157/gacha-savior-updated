// Extracts the Genshin game data the site needs from `genshin-db` into small
// JSON files under src/data/genshin/, so the app never imports genshin-db
// itself (it's ~190 MB), with any add-on from scripts/data-patches/ merged in
// (see scripts/lib/game-db.mjs). The output is committed; rerun after a game patch:
//
//   npm run data:genshin
//
// It writes artifact set bonuses and weapon names and rarities. Weapon icons
// are downloaded separately with `npm run icons:weapons`.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { db, raw, source, version } from "./lib/game-db.mjs";

/** Same idea as normalizeCharacterKey: GOOD's "WanderersTroupe" matches "Wanderer's Troupe". */
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const artifactSets = {};
for (const name of db.artifacts("names", { matchCategories: true })) {
  const set = db.artifacts(name);
  if (!set) continue;
  artifactSets[normalize(set.name)] = {
    name: set.name,
    // Game version the set was released in, e.g. "4.3".
    version: set.version ?? null,
    twoPiece: set.effect2Pc ?? null,
    fourPiece: set.effect4Pc ?? null,
  };
}

mkdirSync("src/data/genshin", { recursive: true });
writeFileSync(
  "src/data/genshin/artifactSets.json",
  JSON.stringify({ source, sets: artifactSets }, null, 2) + "\n"
);
console.log(`Wrote ${Object.keys(artifactSets).length} artifact sets (${source}).`);

const weapons = {};
for (const name of db.weapons("names", { matchCategories: true })) {
  const weapon = db.weapons(name);
  if (!weapon) continue;
  weapons[normalize(weapon.name)] = {
    name: weapon.name,
    rarity: weapon.rarity,
    // "Sword", "Claymore", "Polearm", "Bow" or "Catalyst".
    type: weapon.weaponText,
    version: weapon.version ?? null,
  };
}
writeFileSync(
  "src/data/genshin/weapons.json",
  JSON.stringify({ source, weapons }, null, 2) + "\n"
);
console.log(`Wrote ${Object.keys(weapons).length} weapons.`);

// What the character page shows beyond the list above: each weapon's flavour
// text, its passive (the text around the numbers, and the numbers at R1 to R5)
// and what's needed to work out its stats at any level, the way genshin-db's
// own stats() does: base value x growth curve at the level + ascension bonus.
// genshin-db doesn't export the raw stats, so they're read from its data file.
const weaponDetails = {};
const curveNames = new Set();
for (const name of db.weapons("names", { matchCategories: true })) {
  const weapon = db.weapons(name);
  const id = weapon && normalize(weapon.name);
  if (!weapon || weaponDetails[id]) continue;
  const stats = raw.stats.weapons[id];
  if (stats) {
    curveNames.add(stats.curve.attack);
    curveNames.add(stats.curve.specialized);
  }
  weaponDetails[id] = {
    description: weapon.description ?? null,
    passive: weapon.effectName
      ? {
          name: weapon.effectName,
          // Odd entries are the index of the number that goes there.
          parts: weapon.effectTemplateRaw.split(/<color=#[0-9A-F]+>\{(\d+)\}<\/color>/),
          // A few weapons can't be refined, so they only have R1.
          values: [1, 2, 3, 4, 5].map((r) => (weapon[`r${r}`] ?? weapon.r1).values),
        }
      : null,
    // The second stat's name, e.g. "CRIT Rate"; null for 1★ and 2★ weapons.
    substat: weapon.mainStatText ?? null,
    stats: stats
      ? {
          base: stats.base,
          curve: stats.curve,
          // ATK added at each ascension, with the level it applies above.
          promotion: stats.promotion.map((p) => [p.maxlevel, p.attack]),
        }
      : null,
  };
}
const curves = {};
for (const curve of curveNames) {
  curves[curve] = Array.from({ length: 90 }, (_, i) => raw.curve.weapons[i + 1][curve]);
}
writeFileSync(
  "src/data/genshin/weaponDetails.json",
  JSON.stringify({ source, curves, weapons: weaponDetails }) + "\n"
);
const noStats = Object.entries(weaponDetails).filter(([, w]) => !w.stats).map(([id]) => id);
console.log(`Wrote details for ${Object.keys(weaponDetails).length} weapons.${noStats.length ? ` No stats for: ${noStats.join(", ")}` : ""}`);

// The character page's profile: title, description, element, weapon type,
// region and the talent names. Keyed like the roster (normalizeCharacterKey).
// Aether and Lumine stand in for the Traveler, whose talents depend on the element.
const characters = {};
// Regions the game data leaves empty, picked by the site owner.
const REGION_OVERRIDES = {
  zibai: "Liyue",
};
for (const name of db.characters("names", { matchCategories: true })) {
  const c = db.characters(name);
  if (!c) continue;
  const key = c.name === "Aether" ? "traveler" : normalize(c.name);
  if (c.name === "Lumine" || c.name === "Manekina") continue;
  const talents = c.name === "Aether" ? undefined : db.talents(c.name);
  characters[key === "manekin" ? "wonderlandmanekin" : key] = {
    name: c.name === "Aether" ? "Traveler" : c.name,
    title: c.title || null,
    description: c.description || null,
    element: c.name === "Aether" ? null : c.elementText || null,
    weaponType: c.weaponText || null,
    region: c.region || REGION_OVERRIDES[key] || null,
    affiliation: c.affiliation || null,
    constellation: c.constellation || null,
    version: c.version || null,
    birthday: c.birthday || null,
    talents: talents
      ? { auto: talents.combat1?.name ?? null, skill: talents.combat2?.name ?? null, burst: talents.combat3?.name ?? null }
      : null,
  };
}
writeFileSync(
  "src/data/genshin/characters.json",
  JSON.stringify({ source, characters }, null, 2) + "\n"
);
console.log(`Wrote ${Object.keys(characters).length} characters.`);

// What the character page and quick view show beyond the profile: talent and
// constellation text, and what's needed to work out base stats at any level
// (base value x growth curve at the level + ascension bonus, as in genshin-db's
// stats(); like weapons, read from its data file). It's large, so the site loads
// it only when one of those opens. Each Traveler element has its own text.
const gameText = (name) => {
  const talents = db.talents(name);
  const constellations = db.constellations(name);
  return {
    talents: talents
      ? ["combat1", "combat2", "combat3"].map((t) => ({ name: talents[t].name, text: talents[t].description }))
      : null,
    constellations: constellations
      ? [1, 2, 3, 4, 5, 6].map((n) => ({ name: constellations[`c${n}`].name, text: constellations[`c${n}`].description }))
      : null,
  };
};
const characterExtras = {};
const noExtras = [];
for (const name of db.characters("names", { matchCategories: true })) {
  const c = db.characters(name);
  if (!c || c.name === "Lumine" || c.name === "Manekina") continue;
  const rawKey = normalize(c.name);
  const key = c.name === "Aether" ? "traveler" : rawKey === "manekin" ? "wonderlandmanekin" : rawKey;
  const stats = raw.stats.characters[rawKey];
  if (!stats) noExtras.push(c.name);
  characterExtras[key] = {
    // The stat this character gains from ascending, e.g. "CRIT Rate".
    substat: c.substatText || null,
    stats: stats
      ? {
          base: { hp: stats.base.hp, attack: stats.base.attack, defense: stats.base.defense },
          curve: stats.curve,
          // Every character's starting CRIT, included in the shown value when CRIT is the ascension stat.
          specializedBase:
            stats.specialized === "FIGHT_PROP_CRITICAL"
              ? stats.base.critrate
              : stats.specialized === "FIGHT_PROP_CRITICAL_HURT"
                ? stats.base.critdmg
                : 0,
          // [level cap, HP, ATK, DEF, ascension stat] added in each ascension phase.
          promotion: stats.promotion.map((p) => [p.maxlevel, p.hp, p.attack, p.defense, p.specialized]),
        }
      : null,
    ...(c.name === "Aether" ? { talents: null, constellations: null } : gameText(c.name)),
  };
}
const travelerElements = {};
for (const element of Object.keys(JSON.parse(readFileSync("src/data/genshin/reactions.json", "utf8")).travelerReactions)) {
  travelerElements[element] = gameText(`Traveler (${element})`);
}
const characterCurveNames = Object.keys(raw.curve.characters[1]);
const characterCurves = {};
for (const curve of characterCurveNames) {
  characterCurves[curve] = Array.from({ length: 100 }, (_, i) => raw.curve.characters[i + 1][curve]);
}
writeFileSync(
  "src/data/genshin/characterExtras.json",
  JSON.stringify({ source, curves: characterCurves, characters: characterExtras, travelerElements }) + "\n"
);
console.log(`Wrote extras for ${Object.keys(characterExtras).length} characters.${noExtras.length ? ` No stats for: ${noExtras.join(", ")}` : ""}`);

// Material names. Exports drop punctuation, and spacing out a key can't bring it
// back, so this keeps every name with some. Anything else spaces out correctly.
const MATERIAL_NAME_OVERRIDES = {
  // Not in genshin-db.
  childeandteucersmorapouch: "Childe and Teucer's Mora Pouch",
};
const materialNames = {};
for (const lookup of [db.materials, db.foods]) {
  for (const { name } of lookup("names", { matchCategories: true, verboseCategories: true })) {
    if (!/[^A-Za-z0-9 ]/.test(name)) continue;
    materialNames[normalize(name)] = name;
    // Exports either drop an accent's letter or keep it plain ("Crepes", "Consomm").
    materialNames[normalize(name.normalize("NFD"))] = name;
  }
}
Object.assign(materialNames, MATERIAL_NAME_OVERRIDES);
writeFileSync(
  "src/data/genshin/materialNames.json",
  JSON.stringify({ source, names: materialNames }, null, 2) + "\n"
);
console.log(`Wrote ${Object.keys(materialNames).length} material names.`);

// The Materials tab's groups, like the game's bag: each material and dish by its
// export key, as [group, rarity or null, the game's sort order, optional region
// for local specialties]. Keep the group names in step with MATERIAL_GROUPS in
// src/lib/genshin/materialBag.ts. Anything not listed (quest items, books,
// Spincrystals…) goes under "other" there.
const bagGroup = (type) => {
  if (type === "Character EXP Material" || type === "Weapon Enhancement Material" || type === "Common Currency") return "leveling";
  if (type === "Character Talent Material") return "talent";
  if (type === "Weapon Ascension Material" || type === "Refinement Material") return "weapon";
  if (type === "Character Ascension Material") return "gems";
  if (type === "Character Level-Up Material") return "boss";
  if (type === "Character and Weapon Enhancement Material") return "drops";
  if (type?.startsWith("Local Specialty")) return "local";
  if (["Cooking Ingredient", "Material", "Forging Ore", "Fish", "Bait"].includes(type)) return "crafting";
  if (["Food", "Consumable", "Consumables"].includes(type)) return "food";
  return "other";
};
const localRegion = (type) => type?.match(/^Local Specialty \((.+)\)$/)?.[1] ?? null;
const materialBag = {};
for (const item of db.materials("names", { matchCategories: true, verboseCategories: true })) {
  const group = bagGroup(item.typeText);
  const region = group === "local" ? localRegion(item.typeText) : null;
  const entry = region
    ? [group, item.rarity ?? null, item.sortRank ?? 999999, region]
    : [group, item.rarity ?? null, item.sortRank ?? 999999];
  materialBag[normalize(item.name)] ??= entry;
  materialBag[normalize(item.name.normalize("NFD"))] ??= entry;
}
// Dishes have no sort order; the game lists them by rarity, then by name.
for (const item of db.foods("names", { matchCategories: true, verboseCategories: true })) {
  const entry = ["food", item.rarity ?? null, 900000];
  materialBag[normalize(item.name)] ??= entry;
  materialBag[normalize(item.name.normalize("NFD"))] ??= entry;
}
writeFileSync(
  "src/data/genshin/materialBag.json",
  JSON.stringify({ source, items: materialBag }) + "\n"
);
console.log(`Wrote bag groups for ${Object.keys(materialBag).length} materials and dishes.`);

// Wish history (UIGF) identifies each pull by the game's item ID, and may leave
// out the name and rarity, so the wish tracker looks them up here.
const wishItems = {};
for (const [kind, list] of [
  ["Character", db.characters("names", { matchCategories: true }).map((n) => db.characters(n))],
  ["Weapon", db.weapons("names", { matchCategories: true }).map((n) => db.weapons(n))],
]) {
  for (const item of list) {
    if (!item?.id || item.rarity < 3) continue;
    wishItems[item.id] = { name: item.name, rarity: item.rarity, type: kind };
  }
}
writeFileSync(
  "src/data/genshin/wishItems.json",
  JSON.stringify({ source, items: wishItems }) + "\n"
);
console.log(`Wrote ${Object.keys(wishItems).length} wish items.`);

// What the material planner needs: each character's ascension costs (ascend1-6)
// and talent costs (lvl2-10, the same for each of the three talents), and each
// weapon's ascension costs. Each step is a list of [material, count], where
// material is a place in `materials`: [key as the export's (normalize), in-game name, rarity]. EXP books, ore and the Mora for levels
// aren't in genshin-db's costs; the planner works those out itself.
// Each material is listed once and referred to by its place in the list, which
// keeps the file a third of the size of repeating the keys.
const costMaterials = [];
const costIndex = new Map();
const costList = (items) =>
  (items ?? []).map(({ name, count }) => {
    const id = normalize(name);
    if (!costIndex.has(id)) {
      costIndex.set(id, costMaterials.length);
      // Rarity, for the icon's background; null when genshin-db doesn't know it.
      costMaterials.push([id, name, db.materials(name)?.rarity ?? null]);
    }
    return [costIndex.get(id), count];
  });
const costSteps = (costs, prefix, from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => costList(costs?.[`${prefix}${from + i}`]));
const characterCosts = {};
for (const name of db.characters("names", { matchCategories: true })) {
  const c = db.characters(name);
  if (!c?.costs || c.name === "Lumine" || c.name === "Manekina") continue;
  const rawKey = normalize(c.name);
  const key = c.name === "Aether" ? "traveler" : rawKey === "manekin" ? "wonderlandmanekin" : rawKey;
  const talents = c.name === "Aether" ? undefined : db.talents(c.name);
  characterCosts[key] = {
    ascend: costSteps(c.costs, "ascend", 1, 6),
    // The Traveler's talents depend on the element; see travelerTalents.
    talent: talents?.costs ? costSteps(talents.costs, "lvl", 2, 10) : null,
  };
}
const travelerTalents = {};
for (const element of Object.keys(travelerElements)) {
  const talents = db.talents(`Traveler (${element})`);
  if (talents?.costs) travelerTalents[element] = costSteps(talents.costs, "lvl", 2, 10);
}
const weaponCosts = {};
for (const name of db.weapons("names", { matchCategories: true })) {
  const w = db.weapons(name);
  if (!w?.costs) continue;
  // 1★ and 2★ weapons ascend four times, the rest six.
  const steps = Object.keys(w.costs).filter((k) => /^ascend\d$/.test(k)).length;
  weaponCosts[normalize(w.name)] = costSteps(w.costs, "ascend", 1, steps);
}
// For today's farming list: the weekdays each talent book and weapon material
// drops, and its domain. `farming` maps a place in `materials` to [days, domain],
// days being a bit per weekday as JavaScript's getDay counts them (Sunday is
// bit 0), and domain a place in `domains`: [entrance name, region], read from
// the domain itself, since the material only names the domain's inner trial
// ("Domain of Mastery: Frosted Altar" is entered at Forsaken Rift).
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const domains = [];
const domainIndex = new Map();
const farming = {};
const unknownDomains = [];
costMaterials.forEach(([, name], i) => {
  const m = db.materials(name);
  if (!m?.daysOfWeek?.length || !m.dropDomainName) return;
  const days = m.daysOfWeek.reduce((bits, day) => bits | (1 << WEEKDAYS.indexOf(day)), 0);
  const domain = db.domains(`${m.dropDomainName} I`) ?? db.domains(m.dropDomainName);
  if (!domain?.entranceName) {
    unknownDomains.push(m.dropDomainName);
    return;
  }
  const id = `${domain.entranceName}|${domain.regionName}`;
  if (!domainIndex.has(id)) {
    domainIndex.set(id, domains.length);
    domains.push([domain.entranceName, domain.regionName]);
  }
  farming[i] = [days, domainIndex.get(id)];
});
// Alchemy-bench crafting for the planner and the Materials tab (Phase 11):
// [result, source, count], places in `materials`. Only the one-ingredient
// recipes of the four kinds the plan covers (talent books, ascension gems,
// enemy drops and weapon materials, all 3 → 1); conversions that need Dust of
// Azoth, potions, bait and the rest are left out. A material only crafting
// uses is added to the end of `materials`, so the cost steps' places don't move.
const CRAFT_KINDS = new Set([
  "Character Talent Material",
  "Character Ascension Material",
  "Character and Weapon Enhancement Material",
  "Weapon Ascension Material",
]);
const costPlace = (name) => costList([{ name, count: 0 }])[0][0];
const crafts = [];
for (const name of db.crafts("names", { matchCategories: true })) {
  const c = db.crafts(name);
  if (!CRAFT_KINDS.has(c?.filterText) || c.recipe?.length !== 1 || c.resultCount !== 1) continue;
  crafts.push([costPlace(c.name), costPlace(c.recipe[0].name), c.recipe[0].count]);
}
crafts.sort((a, b) => a[0] - b[0]);
console.log(`Wrote ${crafts.length} crafting recipes.`);
writeFileSync(
  "src/data/genshin/materialCosts.json",
  JSON.stringify({
    source,
    materials: costMaterials,
    characters: characterCosts,
    travelerTalents,
    weapons: weaponCosts,
    domains,
    farming,
    crafts,
  }) + "\n"
);
console.log(
  `Wrote farming days for ${Object.keys(farming).length} materials in ${domains.length} domains.` +
    (unknownDomains.length ? ` No entrance found for: ${[...new Set(unknownDomains)].join(", ")}` : "")
);
const noTalentCosts = Object.entries(characterCosts).filter(([k, c]) => !c.talent && k !== "traveler").map(([k]) => k);
console.log(
  `Wrote costs for ${Object.keys(characterCosts).length} characters, ${Object.keys(travelerTalents).length} Traveler elements and ${Object.keys(weaponCosts).length} weapons.` +
    (noTalentCosts.length ? ` No talent costs for: ${noTalentCosts.join(", ")}` : "")
);

// Enemy names, only for checking the hand-written Abyss and Theater files
// (src/data/genshin/endgame.test.ts); the site itself doesn't read them.
const enemyNames = [...new Set(db.enemies("names", { matchCategories: true }))].sort();
writeFileSync(
  "src/data/genshin/enemyNames.json",
  // Add-ons carry no enemies, so the names are genshin-db's alone.
  JSON.stringify({ source: `genshin-db ${version}`, names: enemyNames }, null, 1) + "\n"
);
console.log(`Wrote ${enemyNames.length} enemy names.`);

// Report sets and weapons in the sample exports that the data doesn't cover.
const SAMPLE_EXPORTS = [
  "public/sample-data/inventory-kamera/genshin_export_2026-02-11_12-16.json",
  "public/sample-data/inventory-kamera/genshinData_GOOD_2024_10_28_01_22.json",
];
const missingSets = new Set();
const missingWeapons = new Set();
for (const file of SAMPLE_EXPORTS) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  for (const a of data.artifacts ?? []) {
    if (!artifactSets[normalize(a.setKey)]) missingSets.add(a.setKey);
  }
  for (const w of data.weapons ?? []) {
    if (!weapons[normalize(w.key)]) missingWeapons.add(w.key);
  }
}
console.log(missingSets.size ? `Sample sets with no data: ${[...missingSets].join(", ")}` : "Every set in the sample exports is covered.");
console.log(missingWeapons.size ? `Sample weapons with no data: ${[...missingWeapons].join(", ")}` : "Every weapon in the sample exports is covered.");
