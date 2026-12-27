// The Materials tab: every material in the upload sorted into groups like the
// game's bag, who among the player's characters and weapons uses each one,
// where and when talent books and weapon materials can be farmed, and which
// region each local specialty comes from.
//
// The groups come from `src/data/genshin/materialBag.json` and the costs from
// `materialCosts.json` (both written by `npm run data:genshin`); they're passed
// in, so this file stays free of `@/` imports and runs under the unit tests.

import { characterSteps, normalizeMaterialKey, type MaterialCosts } from "./materialPlanner.ts";
import { ownEntry } from "./weightsLookup.ts";

/** The groups in the bag's order. Keep the keys in step with `bagGroup` in scripts/build-game-data.mjs. */
export const MATERIAL_GROUPS = [
  { key: "leveling", label: "EXP and Mora" },
  { key: "talent", label: "Talent books" },
  { key: "weapon", label: "Weapon materials" },
  { key: "gems", label: "Ascension gems" },
  { key: "boss", label: "Boss drops" },
  { key: "drops", label: "Enemy drops" },
  { key: "local", label: "Local specialties" },
  { key: "crafting", label: "Cooking and forging" },
  { key: "food", label: "Food and potions" },
  { key: "other", label: "Other items" },
] as const;

export type MaterialGroupKey = (typeof MATERIAL_GROUPS)[number]["key"];

/** `materialBag.json`'s items: export key → [group, rarity or null, the game's sort order, optional region for local specialties] */
export type MaterialBag = Record<string, [string, number | null, number, string?]>;

export interface BagItem {
  /** The key as the export has it, e.g. "HerosWit" */
  key: string;
  /** Lowercase letters and digits, as the icons and costs are keyed */
  id: string;
  name: string;
  count: number;
  rarity: number | null;
  /** Region for local specialties (from `materialBag.json`), or null for everything else */
  region: string | null;
  /** Whether the item is in the game data */
  known: boolean;
  /** Its icon's file name in public/material-icons (a Delicious dish uses the plain dish's), or null when there's none */
  icon: string | null;
}

export interface BagGroup {
  key: MaterialGroupKey;
  label: string;
  items: BagItem[];
}

const GROUP_KEYS = new Set<string>(MATERIAL_GROUPS.map((g) => g.key));

/**
 * The id a key is listed under in the bag data, or null. Dishes come in
 * Delicious and Suspicious versions the data lists under the plain dish. Only
 * the data's own entries count, so a key like "constructor" isn't found on
 * the object's prototype.
 */
export function bagId(key: string, bag: MaterialBag): string | null {
  const listed = (id: string) => Object.hasOwn(bag, id);
  const id = normalizeMaterialKey(key);
  if (listed(id)) return id;
  const dish = id.match(/^(delicious|suspicious)(.+)$/);
  return dish && listed(dish[2]) ? dish[2] : null;
}

/**
 * The upload's materials (counts above 0) in their groups, each in the game's
 * order (then by name), leaving out groups with nothing in them. `noIcon` lists
 * the ids `npm run icons:materials` found no icon for.
 */
export function groupMaterials(
  materials: Record<string, number>,
  bag: MaterialBag,
  nameOf: (key: string) => string,
  noIcon: ReadonlySet<string> = new Set()
): BagGroup[] {
  const byGroup = new Map<string, (BagItem & { sort: number })[]>();
  for (const [key, count] of Object.entries(materials)) {
    if (!(count > 0)) continue;
    const listed = bagId(key, bag);
    const entry = listed ? bag[listed] : null;
    const group = entry && GROUP_KEYS.has(entry[0]) ? entry[0] : "other";
    const item = {
      key,
      id: normalizeMaterialKey(key),
      name: nameOf(key),
      count,
      rarity: entry?.[1] ?? null,
      region: entry?.[3] ?? null,
      known: entry !== null,
      icon: listed && !noIcon.has(listed) ? listed : null,
      sort: entry?.[2] ?? Number.MAX_SAFE_INTEGER,
    };
    const list = byGroup.get(group);
    if (list) list.push(item);
    else byGroup.set(group, [item]);
  }
  const groups: BagGroup[] = [];
  for (const { key, label } of MATERIAL_GROUPS) {
    const list = byGroup.get(key);
    if (!list) continue;
    // Dishes share one sort value: higher rarity first, as the game lists them.
    list.sort((a, b) => a.sort - b.sort || (b.rarity ?? 0) - (a.rarity ?? 0) || a.name.localeCompare(b.name));
    groups.push({ key, label, items: list.map(({ sort: _sort, ...item }) => item) });
  }
  return groups;
}

/** Items whose name has every word of the search in it (any order, any case). */
export function searchBag(groups: BagGroup[], query: string): BagGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups
    .map((g) => ({ ...g, items: g.items.filter((item) => words.every((w) => item.name.toLowerCase().includes(w))) }))
    .filter((g) => g.items.length > 0);
}

export interface MaterialUsers {
  /** Character keys as the export has them */
  characters: string[];
  /** Weapon keys as the export has them, each weapon once however many copies */
  weapons: string[];
}

/**
 * Who among the upload's characters and weapons uses each material, for any of
 * their ascensions or talent levels (whether or not they still need it).
 * Mora is left out, since everything uses it. The Traveler's talents count only
 * once their element is picked.
 */
export function materialUsers(
  costs: MaterialCosts,
  characters: { key: string }[],
  weapons: { key: string }[],
  travelerElement?: string | null
): Map<string, MaterialUsers> {
  const users = new Map<string, MaterialUsers>();
  const add = (index: number, kind: keyof MaterialUsers, key: string) => {
    const id = costs.materials[index]?.[0];
    if (!id || id === "mora") return;
    let entry = users.get(id);
    if (!entry) users.set(id, (entry = { characters: [], weapons: [] }));
    const list = entry[kind];
    if (!list.includes(key)) list.push(key);
  };

  for (const character of characters) {
    const steps = characterSteps(costs, character.key, travelerElement);
    if (!steps) continue;
    for (const step of [...steps.ascend, ...(steps.talent ?? [])]) for (const [index] of step) add(index, "characters", character.key);
  }
  const seen = new Set<string>();
  for (const weapon of weapons) {
    const id = normalizeMaterialKey(weapon.key);
    if (seen.has(id)) continue;
    seen.add(id);
    for (const step of ownEntry(costs.weapons, id) ?? []) for (const [index] of step) add(index, "weapons", weapon.key);
  }
  return users;
}

export interface FarmingPlace {
  domain: string;
  region: string;
  /** 0 is Sunday, as `Date.getDay` counts */
  weekdays: number[];
}

/** Where and on which days a talent book or weapon material drops, or null for anything else. */
export function farmingPlace(costs: MaterialCosts, id: string): FarmingPlace | null {
  const index = costs.materials.findIndex(([key]) => key === id);
  const farm = index >= 0 ? costs.farming[index] : undefined;
  if (!farm) return null;
  const [bits, place] = farm;
  const [domain, region] = costs.domains[place];
  return { domain, region, weekdays: [0, 1, 2, 3, 4, 5, 6].filter((d) => bits & (1 << d)) };
}

/** Regions in the order the game added them; any new one goes after these, A–Z. */
const REGION_ORDER = ["Mondstadt", "Liyue", "Inazuma", "Sumeru", "Fontaine", "Natlan", "Nod-Krai", "Snezhnaya"];

export interface RegionShelf {
  /** The region, or null for items with no domain or region (Crown of Insight, refinement materials, unknown region) */
  region: string | null;
  /** The domains they drop in, as listed in the cost data */
  domains: string[];
  items: BagItem[];
}

/**
 * Talent books, weapon materials and local specialties split by region,
 * regions in the game's order and items keeping their order; items with no
 * domain or region come last. Talent books and weapon materials get their
 * region from `costs`; local specialties use their own `region` field and work
 * even before `costs` has loaded.
 */
export function byRegion(items: BagItem[], costs: MaterialCosts | null = null): RegionShelf[] {
  const shelves = new Map<string | null, RegionShelf>();
  for (const item of items) {
    const place = costs ? farmingPlace(costs, item.id) : null;
    const region = place?.region ?? item.region ?? null;
    let shelf = shelves.get(region);
    if (!shelf) shelves.set(region, (shelf = { region, domains: [], items: [] }));
    if (place && !shelf.domains.includes(place.domain)) shelf.domains.push(place.domain);
    shelf.items.push(item);
  }
  const rank = (region: string | null) => {
    if (region === null) return Number.MAX_SAFE_INTEGER;
    const index = REGION_ORDER.indexOf(region);
    return index < 0 ? REGION_ORDER.length : index;
  };
  return [...shelves.values()].sort(
    (a, b) => rank(a.region) - rank(b.region) || (a.region ?? "").localeCompare(b.region ?? "")
  );
}
