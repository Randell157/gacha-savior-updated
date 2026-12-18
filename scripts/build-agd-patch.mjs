// A stopgap for when a game patch is out and `genshin-db` hasn't caught up yet.
// It reads the game's own data tables (Dimbreath's AnimeGameData2, the source
// genshin-db is built from) and writes the patch's new characters, weapons,
// artifact sets and materials as an add-on in genshin-db's own shapes, which
// `scripts/lib/game-db.mjs` merges in for `npm run data:genshin` and the icon
// scripts. Once genshin-db has the patch, delete the add-on file: genshin-db's
// own entries win anyway, so nothing is lost if it stays a little longer.
//
//   node scripts/build-agd-patch.mjs          # write scripts/data-patches/agd-<version>.json
//   node scripts/build-agd-patch.mjs --check  # rebuild genshin-db's 6.x and 7.x entries and compare
//
// AnimeGameData2 is on GitLab, which goes down when it gets too many requests,
// so this never downloads anything. Download each file in FILES once into
// `.agd-cache/` (gitignored), at most once a day:
//   https://gitlab.com/Dimbreath/AnimeGameData2/-/raw/main/<path>

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const gdb = require("genshin-db");
const gdbRaw = require(path.join(path.dirname(require.resolve("genshin-db")), "min/data.min.json"));

/** What the add-on covers. Only items confirmed as released in this patch. */
const PATCH = {
  version: "7.3",
  characters: [10000147, 10000149], // Danica, Anastasya
  weapons: [12438, 12517, 15517], // Blazing Lionfang, Torrents of Spring, Silverdawn
  sets: [15049, 15050], // Epochal Advent, Empyrean Sojourn
  // Materials no cost above names that scans already carry: the weekly boss's
  // other drops, a new ingredient, and a 7.2 specialty genshin-db never listed.
  materials: [113094, 113096, 101285, 101274], // Effulgent Illusion's Armor and Essence, Lanternberry, Kristallfold
};

const CACHE = ".agd-cache";
const FILES = [
  "ExcelBinOutput/AvatarExcelConfigData.json",
  "ExcelBinOutput/AvatarSkillDepotExcelConfigData.json",
  "ExcelBinOutput/AvatarSkillExcelConfigData.json",
  "ExcelBinOutput/ProudSkillExcelConfigData.json",
  "ExcelBinOutput/AvatarTalentExcelConfigData.json",
  "ExcelBinOutput/FetterInfoExcelConfigData.json",
  "ExcelBinOutput/AvatarPromoteExcelConfigData.json",
  "ExcelBinOutput/WeaponExcelConfigData.json",
  "ExcelBinOutput/WeaponPromoteExcelConfigData.json",
  "ExcelBinOutput/EquipAffixExcelConfigData.json",
  "ExcelBinOutput/ReliquarySetExcelConfigData.json",
  "ExcelBinOutput/MaterialExcelConfigData.json",
  "ExcelBinOutput/CombineExcelConfigData.json",
  "TextMap/TextMapEN.json",
  "TextMap/TextMap_MediumEN.json",
];
const missing = FILES.filter((f) => !existsSync(path.join(CACHE, path.basename(f))));
if (missing.length) {
  console.error(`Missing from ${CACHE}/ (download each once, see the top of this file):\n  ${missing.join("\n  ")}`);
  process.exit(1);
}
const load = (f) => JSON.parse(readFileSync(path.join(CACHE, f), "utf8"));
const text = Object.assign(load("TextMapEN.json"), load("TextMap_MediumEN.json"));
const avatars = load("AvatarExcelConfigData.json");
const depots = load("AvatarSkillDepotExcelConfigData.json");
const skills = load("AvatarSkillExcelConfigData.json");
const proudSkills = load("ProudSkillExcelConfigData.json");
const avatarTalents = load("AvatarTalentExcelConfigData.json");
const fetters = load("FetterInfoExcelConfigData.json");
const avatarPromotes = load("AvatarPromoteExcelConfigData.json");
const weaponRows = load("WeaponExcelConfigData.json");
const weaponPromotes = load("WeaponPromoteExcelConfigData.json");
const affixes = load("EquipAffixExcelConfigData.json");
const setRows = load("ReliquarySetExcelConfigData.json");
const materialRows = load("MaterialExcelConfigData.json");
const combines = load("CombineExcelConfigData.json");

const byId = (rows, key = "id") => new Map(rows.map((r) => [r[key], r]));
const avatarById = byId(avatars);
const depotById = byId(depots);
const skillById = byId(skills);
const talentById = byId(avatarTalents, "talentId");
const weaponById = byId(weaponRows);
const materialById = byId(materialRows);
const fetterByAvatar = byId(fetters, "avatarId");

const T = (hash) => text[hash] ?? null;
/** The game's markup to genshin-db's plain text: line breaks, links in bold, no colors. */
const clean = (s) =>
  s == null
    ? null
    : s
        .replace(/^#/, "")
        .replace(/\\n/g, "\n")
        .replace(/\{LAYOUT_MOBILE#[^}]*\}\{LAYOUT_PC#([^}]*)\}\{LAYOUT_PS#[^}]*\}/g, "$1")
        .replace(/\{M#([^}]*)\}\{F#([^}]*)\}/g, "$1/$2")
        .replace(/\{LINK#[^}]*\}(.*?)\{\/LINK\}/g, "**$1**")
        .replace(/<color=[^>]*>|<\/color>/g, "");

const WEAPON_TEXT = {
  WEAPON_SWORD_ONE_HAND: "Sword",
  WEAPON_CLAYMORE: "Claymore",
  WEAPON_POLE: "Polearm",
  WEAPON_BOW: "Bow",
  WEAPON_CATALYST: "Catalyst",
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// Names genshin-db gives to the game's types, read from its own entries.
const allChars = gdb.characters("names", { matchCategories: true }).map((n) => gdb.characters(n)).filter(Boolean);
const allWeapons = gdb.weapons("names", { matchCategories: true }).map((n) => gdb.weapons(n)).filter(Boolean);
const regionOf = new Map(allChars.filter((c) => c.region).map((c) => [c.associationType, c.region]));
const substatTextOf = new Map(allChars.map((c) => [c.substatType, c.substatText]));
const mainStatTextOf = new Map(allWeapons.filter((w) => w.mainStatType).map((w) => [w.mainStatType, w.mainStatText]));

const itemName = (id) => (id === 202 ? "Mora" : T(materialById.get(id)?.nameTextMapHash));
const costStep = (mora, items) => [
  ...(mora ? [{ id: 202, name: "Mora", count: mora }] : []),
  ...(items ?? []).filter((i) => i.id).map((i) => ({ id: i.id, name: itemName(i.id), count: i.count })),
];
const PROP_KEY = { FIGHT_PROP_BASE_HP: "hp", FIGHT_PROP_BASE_ATTACK: "attack", FIGHT_PROP_BASE_DEFENSE: "defense" };

function buildCharacter(id) {
  const a = avatarById.get(id);
  const f = fetterByAvatar.get(id);
  const depot = depotById.get(a.skillDepotId);
  const promotes = avatarPromotes.filter((p) => p.avatarPromoteId === a.avatarPromoteId).sort((x, y) => (x.promoteLevel ?? 0) - (y.promoteLevel ?? 0));
  const substatType = promotes.at(-1).addProps.map((p) => p.propType).find((t) => !PROP_KEY[t]);
  const element = T(f.avatarVisionBeforTextMapHash);
  const associationType = f.avatarAssocType.replace("ASSOC_TYPE_", "ASSOC_");
  const name = T(a.nameTextMapHash);
  const costs = {};
  for (const p of promotes) if (p.promoteLevel) costs[`ascend${p.promoteLevel}`] = costStep(p.scoinCost, p.costItems);
  const character = {
    id,
    name,
    title: T(f.avatarTitleTextMapHash),
    description: clean(T(a.descTextMapHash)),
    weaponType: a.weaponType,
    weaponText: WEAPON_TEXT[a.weaponType],
    qualityType: a.qualityType,
    rarity: a.qualityType === "QUALITY_ORANGE" ? 5 : 4,
    birthdaymmdd: `${f.infoBirthMonth}/${f.infoBirthDay}`,
    birthday: `${MONTHS[f.infoBirthMonth - 1]} ${f.infoBirthDay}`,
    elementType: `ELEMENT_${element.toUpperCase()}`,
    elementText: element,
    affiliation: T(f.avatarNativeTextMapHash),
    associationType,
    // Left out when the game gives none, as genshin-db does (the site's
    // REGION_OVERRIDES fills it in).
    region: regionOf.get(associationType),
    substatType,
    substatText: substatTextOf.get(substatType) ?? null,
    constellation: T(f.avatarConstellationBeforTextMapHash),
    costs,
    images: { filename_icon: a.iconName, filename_sideIcon: a.sideIconName },
    version: PATCH.version,
  };
  // genshin-db leaves out the italic flavor quote that ends some talents.
  const skill = (sid) => {
    const s = skillById.get(sid);
    return { name: T(s.nameTextMapHash), description: clean(T(s.descTextMapHash)).replace(/\n\n<i>[^]*<\/i>$/, "") };
  };
  const levels = proudSkills.filter((p) => p.proudSkillGroupId === skillById.get(depot.skills[0]).proudSkillGroupId);
  const talentCosts = {};
  for (let level = 2; level <= 10; level++) {
    const p = levels.find((x) => x.level === level);
    talentCosts[`lvl${level}`] = costStep(p.coinCost, p.costItems);
  }
  const talents = { id, name, combat1: skill(depot.skills[0]), combat2: skill(depot.skills[1]), combat3: skill(depot.energySkill), costs: talentCosts, version: PATCH.version };
  const constellations = { id, name, version: PATCH.version };
  depot.talents.forEach((tid, i) => {
    const t = talentById.get(tid);
    constellations[`c${i + 1}`] = { name: T(t.nameTextMapHash), description: clean(T(t.descTextMapHash)) };
  });
  const curve = {};
  for (const g of a.propGrowCurves) curve[PROP_KEY[g.type]] = g.growCurve;
  const stats = {
    base: { hp: a.hpBase, attack: a.attackBase, defense: a.defenseBase, critrate: a.critical, critdmg: a.criticalHurt },
    curve,
    specialized: substatType,
    promotion: promotes.map((p) => {
      const step = { maxlevel: p.unlockMaxLevel, hp: 0, attack: 0, defense: 0, specialized: 0 };
      for (const prop of p.addProps ?? []) step[PROP_KEY[prop.propType] ?? "specialized"] = prop.value ?? 0;
      return step;
    }),
  };
  return { character, talents, constellations, stats };
}

function buildWeapon(id) {
  const w = weaponById.get(id);
  const name = T(w.nameTextMapHash);
  const promotes = weaponPromotes.filter((p) => p.weaponPromoteId === w.weaponPromoteId).sort((x, y) => (x.promoteLevel ?? 0) - (y.promoteLevel ?? 0));
  const costs = {};
  for (const p of promotes) if (p.promoteLevel) costs[`ascend${p.promoteLevel}`] = costStep(p.coinCost, p.costItems);
  const levels = affixes.filter((e) => e.id === w.skillAffix[0]).sort((x, y) => x.level - y.level || x.affixId - y.affixId);
  const weapon = {
    id,
    name,
    description: clean(T(w.descTextMapHash)),
    weaponType: w.weaponType,
    weaponText: WEAPON_TEXT[w.weaponType],
    rarity: w.rankLevel,
    costs,
    images: { filename_icon: w.icon, filename_awakenIcon: w.awakenIcon },
    version: PATCH.version,
  };
  const second = w.weaponProp.find((p) => p.propType && p.propType !== "FIGHT_PROP_BASE_ATTACK");
  if (second) {
    weapon.mainStatType = second.propType;
    weapon.mainStatText = mainStatTextOf.get(second.propType) ?? null;
  }
  if (levels.length) {
    const COLOR = /<color=#99FFFFFF>(.*?)<\/color>/g;
    const raw = (l) => T(l.descTextMapHash).replace(/\\n/g, "\n");
    let i = 0;
    weapon.effectName = T(levels[0].nameTextMapHash);
    weapon.effectTemplateRaw = raw(levels[0]).replace(COLOR, () => `<color=#99FFFFFF>{${i++}}</color>`);
    levels.forEach((l, r) => {
      weapon[`r${r + 1}`] = { description: clean(raw(l)), values: [...raw(l).matchAll(COLOR)].map((m) => m[1]) };
    });
  }
  const base = Object.fromEntries(w.weaponProp.filter((p) => p.propType).map((p) => [p.propType === "FIGHT_PROP_BASE_ATTACK" ? "attack" : "specialized", p]));
  const stats = {
    base: { attack: base.attack.initValue, ...(base.specialized ? { specialized: base.specialized.initValue } : {}) },
    curve: { attack: base.attack.type, ...(base.specialized ? { specialized: base.specialized.type } : {}) },
    ...(base.specialized ? { specialized: base.specialized.propType } : {}),
    promotion: promotes.map((p) => ({
      maxlevel: p.unlockMaxLevel,
      attack: p.addProps?.find((x) => x.propType === "FIGHT_PROP_BASE_ATTACK")?.value ?? 0,
    })),
  };
  return { weapon, stats };
}

const SLOTS = { 4: "flower", 2: "plume", 5: "sands", 1: "goblet", 3: "circlet" };
function buildSet(setId) {
  const s = setRows.find((x) => x.setId === setId);
  const bonuses = affixes.filter((e) => e.id === s.equipAffixId).sort((x, y) => x.affixId - y.affixId);
  const images = {};
  for (const [n, slot] of Object.entries(SLOTS)) images[`filename_${slot}`] = s.setIcon.replace(/_\d$/, `_${n}`);
  return {
    id: setId,
    name: T(bonuses[0].nameTextMapHash),
    effect2Pc: clean(T(bonuses[0].descTextMapHash)),
    effect4Pc: clean(T(bonuses[1]?.descTextMapHash)),
    images,
    version: PATCH.version,
  };
}

function buildMaterial(id) {
  const m = materialById.get(id);
  return {
    id,
    name: T(m.nameTextMapHash),
    ...(m.rankLevel ? { rarity: m.rankLevel } : {}),
    sortRank: m.rank,
    typeText: T(m.typeDescTextMapHash),
    images: { filename_icon: m.icon },
  };
}

/** The Alchemy bench's one-ingredient recipe that makes a material, if any. */
function buildCraft(resultId) {
  const c = combines.find((x) => x.resultItemId === resultId && x.recipeType === "RECIPE_TYPE_COMBINE");
  if (!c) return null;
  const result = materialById.get(resultId);
  return {
    id: c.combineId,
    name: T(result.nameTextMapHash),
    filterText: T(result.typeDescTextMapHash),
    resultCount: c.resultItemCount,
    moraCost: c.scoinCost,
    recipe: c.materialItems.filter((i) => i.id).map((i) => ({ id: i.id, name: itemName(i.id), count: i.count })),
  };
}

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

if (process.argv.includes("--check")) {
  // Rebuild what genshin-db already has from the same tables and compare the
  // fields the site reads, so a format difference shows up before it ships.
  let compared = 0;
  const diffs = [];
  // Differences where the game files are right and genshin-db is behind or
  // looks up the wrong item, checked by hand (2026-12-17).
  const KNOWN = new Set([
    "Exaiphanes Blade effectTemplateRaw", // reworded in the game since genshin-db's copy
    "Exaiphanes Blade costs", // genshin-db lists 0 Mora steps; the game lists nothing
    "Nocturne's Curtain Call effectTemplateRaw", // reworded in the game since genshin-db's copy
    "Golden Fern craft", // genshin-db's craft lookup finds another item by this name
    "Honey craft",
    "Rye craft",
  ]);
  const same = (label, a, b) => {
    if (KNOWN.has(label)) return;
    compared++;
    const [x, y] = [JSON.stringify(b) ?? "", JSON.stringify(a) ?? ""];
    if (x === y) return;
    // Show both from a little before where they first differ.
    let at = 0;
    while (x[at] === y[at]) at++;
    const from = Math.max(0, at - 60);
    diffs.push(`${label}\n    genshin-db: …${x.slice(from, at + 200)}\n    game files: …${y.slice(from, at + 200)}`);
  };
  const recent = (v) => /^[67]\./.test(v ?? "");
  // The Wonderland Manekins have no talents of their own in the game files.
  for (const c of allChars.filter((c) => recent(c.version) && avatarById.has(c.id) && !/^Manekina?$/.test(c.name))) {
    let ours;
    try {
      ours = buildCharacter(c.id);
    } catch (e) {
      diffs.push(`${c.name}: couldn't build (${e.message})`);
      continue;
    }
    for (const k of ["name", "title", "description", "weaponText", "rarity", "birthday", "elementText", "affiliation", "region", "substatText", "constellation", "costs"]) same(`${c.name} ${k}`, ours.character[k], c[k]);
    const t = gdb.talents(c.name);
    if (t) {
      for (const k of ["combat1", "combat2", "combat3"]) same(`${c.name} ${k}`, [ours.talents[k].name, ours.talents[k].description], [t[k].name, t[k].description]);
      same(`${c.name} talent costs`, ours.talents.costs, t.costs);
    }
    const k6 = gdb.constellations(c.name);
    if (k6) for (let n = 1; n <= 6; n++) same(`${c.name} c${n}`, ours.constellations[`c${n}`], { name: k6[`c${n}`].name, description: k6[`c${n}`].description });
    same(`${c.name} stats`, ours.stats, gdbRaw.stats.characters[normalize(c.name)]);
  }
  for (const w of allWeapons.filter((w) => recent(w.version) && weaponById.has(w.id))) {
    const ours = buildWeapon(w.id);
    for (const k of ["name", "description", "weaponText", "rarity", "mainStatText", "effectName", "effectTemplateRaw", "costs"]) same(`${w.name} ${k}`, ours.weapon[k], w[k]);
    for (let r = 1; r <= 5; r++) if (w[`r${r}`]) same(`${w.name} r${r}`, ours.weapon[`r${r}`]?.values, w[`r${r}`].values);
    same(`${w.name} stats`, ours.stats, gdbRaw.stats.weapons[normalize(w.name)]);
  }
  for (const s of gdb.artifacts("names", { matchCategories: true }).map((n) => gdb.artifacts(n)).filter((s) => recent(s?.version))) {
    const ours = buildSet(s.id);
    same(`${s.name} set`, [ours.name, ours.effect2Pc, ours.effect4Pc], [s.name, s.effect2Pc, s.effect4Pc]);
    for (const slot of Object.values(SLOTS)) same(`${s.name} ${slot} icon`, ours.images[`filename_${slot}`], s.images?.[`filename_${slot}`]);
  }
  for (const m of gdb.materials("names", { matchCategories: true }).map((n) => gdb.materials(n)).filter((m) => recent(m?.version) && materialById.has(m.id))) {
    const ours = buildMaterial(m.id);
    same(`${m.name} material`, [ours.name, ours.rarity, ours.sortRank, ours.typeText], [m.name, m.rarity, m.sortRank, m.typeText]);
    const craft = gdb.crafts(m.name);
    if (craft?.recipe?.length === 1) {
      const c = buildCraft(m.id);
      same(`${m.name} craft`, c && [c.filterText, c.resultCount, c.recipe], [craft.filterText, craft.resultCount, craft.recipe]);
    }
  }
  console.log(`${compared - diffs.length} of ${compared} fields match genshin-db ${require("genshin-db/package.json").version}.`);
  if (diffs.length) {
    console.log(diffs.join("\n"));
    process.exit(1);
  }
  process.exit(0);
}

// The add-on: each new item, plus every material their costs name that
// genshin-db's material list doesn't have, with its crafting recipe.
const known = new Set(gdb.materials("names", { matchCategories: true }).map((n) => gdb.materials(n)?.id));
const out = { source: `AnimeGameData2, for Genshin ${PATCH.version}`, version: PATCH.version, characters: [], talents: [], constellations: [], weapons: [], artifacts: [], materials: [], crafts: [], stats: { characters: {}, weapons: {} } };
const costIds = new Set();
const noteCosts = (costs) => Object.values(costs).flat().forEach((i) => i.id !== 202 && costIds.add(i.id));
for (const id of PATCH.characters) {
  const { character, talents, constellations, stats } = buildCharacter(id);
  out.characters.push(character);
  out.talents.push(talents);
  out.constellations.push(constellations);
  out.stats.characters[normalize(character.name)] = stats;
  noteCosts(character.costs);
  noteCosts(talents.costs);
}
for (const id of PATCH.weapons) {
  const { weapon, stats } = buildWeapon(id);
  out.weapons.push(weapon);
  out.stats.weapons[normalize(weapon.name)] = stats;
  noteCosts(weapon.costs);
}
for (const id of PATCH.sets) out.artifacts.push(buildSet(id));
// A craftable material's lower tiers come along, so its family is complete.
const queue = [...new Set([...costIds, ...(PATCH.materials ?? [])])].filter((id) => !known.has(id));
for (let i = 0; i < queue.length; i++) {
  const craft = buildCraft(queue[i]);
  if (craft) for (const r of craft.recipe) if (!known.has(r.id) && !queue.includes(r.id)) queue.push(r.id);
}
for (const id of queue.sort((a, b) => a - b)) {
  out.materials.push(buildMaterial(id));
  const craft = buildCraft(id);
  if (craft) out.crafts.push(craft);
}
const file = `scripts/data-patches/agd-${PATCH.version}.json`;
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
console.log(
  `Wrote ${file}: ${out.characters.map((c) => c.name).join(", ")}; ${out.weapons.map((w) => w.name).join(", ")}; ` +
    `${out.artifacts.map((s) => s.name).join(", ")}; ${out.materials.length} materials (${out.materials.map((m) => m.name).join(", ")}); ${out.crafts.length} recipes.`
);
