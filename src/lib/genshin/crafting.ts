// Crafting at the Alchemy bench (Phase 11): talent books, ascension gems, enemy
// drops and weapon materials craft 3 of one tier into 1 of the next. The
// recipes come from genshin-db through `npm run data:genshin`, as `crafts` in
// `src/data/genshin/materialCosts.json`; Mora for crafting isn't counted.
//
// No `@/` imports, so this runs under the unit tests.

// Only a type from the planner, which itself imports this file.
import type { MaterialCosts } from "./materialPlanner.ts";
import { oncePer } from "../oncePer.ts";
import { itemKey } from "./itemKey.ts";
import { ownEntry } from "./weightsLookup.ts";

/** An export key as the cost data, icons and names are keyed: lowercase letters and digits. */
export const normalizeMaterialKey = itemKey;

/**
 * The name `names` lists for an export key, or null. Food variants aren't listed, so
 * "DeliciousFishermansToast" looks up the plain dish. Only the list's own names count, so a
 * key like "constructor" in a hand-edited upload finds nothing.
 */
export function listedMaterialName(names: Record<string, string>, key: string): string | null {
  const exact = ownEntry(names, normalizeMaterialKey(key));
  if (exact) return exact;
  const variant = key.match(/^(Delicious|Suspicious)(.+)$/);
  const dish = variant && ownEntry(names, normalizeMaterialKey(variant[2]));
  return dish ? `${variant[1]} ${dish}` : null;
}

/** One family's tiers, lowest first, e.g. Teachings → Guide → Philosophies of Freedom. */
export interface CraftChain {
  /** Export keys (lowercase letters and digits), lowest tier first */
  keys: string[];
  /** `per[i]`: how many of `keys[i]` make one of `keys[i + 1]` */
  per: number[];
}

/** Each craftable material's family and its place in it. */
export type CraftChains = Map<string, { chain: CraftChain; tier: number }>;

/** Builds the families from the recipes. A recipe whose tiers would branch or loop is left out. */
export function craftChains(costs: Pick<MaterialCosts, "materials" | "crafts">): CraftChains {
  const up = new Map<string, { result: string; per: number }>();
  const results = new Set<string>();
  for (const [result, source, per] of costs.crafts ?? []) {
    const resultKey = costs.materials[result]?.[0];
    const sourceKey = costs.materials[source]?.[0];
    if (!resultKey || !sourceKey || resultKey === sourceKey || per < 1) continue;
    if (up.has(sourceKey) || results.has(resultKey)) continue;
    up.set(sourceKey, { result: resultKey, per });
    results.add(resultKey);
  }
  const chains: CraftChains = new Map();
  for (const start of up.keys()) {
    if (results.has(start)) continue; // not the lowest tier
    const chain: CraftChain = { keys: [start], per: [] };
    let step = up.get(start);
    while (step && !chain.keys.includes(step.result)) {
      chain.per.push(step.per);
      chain.keys.push(step.result);
      step = up.get(step.result);
    }
    chain.keys.forEach((key, tier) => chains.set(key, { chain, tier }));
  }
  return chains;
}

/** What crafting needs from a cost file: its families, and each material's in-game name by key. */
export interface CraftingData {
  chains: CraftChains;
  names: Map<string, string>;
}

/** A cost file's `CraftingData`, worked out once per file (the pages hold one for the session). */
export const craftingFor = oncePer(
  (costs: Pick<MaterialCosts, "materials" | "crafts">): CraftingData => ({
    chains: craftChains(costs),
    names: new Map(costs.materials.map(([key, name]) => [key, name])),
  })
);

/**
 * What one material looks like once crafting is counted. A lower tier that is
 * only spent on crafting has a line with `need` 0; leave those out where only
 * the materials asked for are listed.
 */
export interface CraftLine {
  key: string;
  need: number;
  /** In the bag */
  have: number;
  /** To craft for this material's own need (the "can craft" part) */
  craft: number;
  /** To craft in all, including what's then crafted into the next tier */
  crafted: number;
  /** Used up crafting the next tier (only what isn't needed at this tier) */
  spent: number;
  /** Still missing after crafting */
  short: number;
  /** The tier it's crafted from, and how many of it the crafting here uses; null when nothing is crafted */
  from: { key: string; count: number } | null;
}

export type CraftState = "have" | "craft" | "short";

/** have: the bag covers it; craft: crafting covers the rest; short: still missing some. */
export function craftState(line: Pick<CraftLine, "need" | "have" | "short">): CraftState {
  if (line.short > 0) return "short";
  return line.need > line.have ? "craft" : "have";
}

/**
 * Counts what crafting can cover. A tier's own need comes first, so only what
 * it doesn't need is crafted up, and nothing is counted twice: lower tiers
 * spent on one tier aren't there for the next. `needs` and `bag` are keyed by
 * export key in any case. Returns a line for every material needed, and for
 * every lower tier that crafting uses. The bag is read once (`bagCounts`), so
 * pass a new object when its counts change.
 */
export function craftNeeds(
  needs: Record<string, number>,
  bag: Record<string, number>,
  chains: CraftChains
): Map<string, CraftLine> {
  // A part of a material still has to be found whole, so needs round up.
  const need = keyed(needs, Math.ceil);
  const owned = bagCounts(bag);
  const lines = new Map<string, CraftLine>();
  const plain = (key: string): CraftLine => {
    const n = need.get(key) ?? 0;
    const have = owned.get(key) ?? 0;
    return { key, need: n, have, craft: 0, crafted: 0, spent: 0, short: Math.max(0, n - have), from: null };
  };

  const done = new Set<CraftChain>();
  for (const key of need.keys()) {
    const place = chains.get(key);
    if (!place) {
      lines.set(key, plain(key));
      continue;
    }
    const { chain } = place;
    if (done.has(chain)) continue;
    done.add(chain);

    const { keys, per } = chain;
    const n = keys.map((k) => need.get(k) ?? 0);
    const have = keys.map((k) => owned.get(k) ?? 0);
    // The most of each tier there could be: the bag, plus what the tier below
    // can spare after its own need, crafted up.
    const most: number[] = [];
    keys.forEach((_, i) => {
      const spare = i === 0 ? 0 : Math.floor(Math.max(0, most[i - 1] - n[i - 1]) / per[i - 1]);
      most.push(have[i] + spare);
    });
    // From the top down: how many of each tier to craft, for its own need and
    // for the tier above.
    const crafted = keys.map(() => 0);
    const ownCraft = keys.map(() => 0);
    for (let i = keys.length - 1; i >= 0; i--) {
      const forAbove = i + 1 < keys.length ? crafted[i + 1] * per[i] : 0;
      const covered = Math.min(n[i], most[i]);
      ownCraft[i] = Math.max(0, covered - have[i]);
      crafted[i] = Math.max(0, Math.min(n[i] + forAbove, most[i]) - have[i]);
    }
    keys.forEach((k, i) => {
      const spent = i + 1 < keys.length ? crafted[i + 1] * per[i] : 0;
      if (n[i] === 0 && spent === 0 && crafted[i] === 0) return;
      lines.set(k, {
        key: k,
        need: n[i],
        have: have[i],
        craft: ownCraft[i],
        crafted: crafted[i],
        spent,
        short: Math.max(0, n[i] - most[i]),
        from: crafted[i] > 0 ? { key: keys[i - 1], count: crafted[i] * per[i - 1] } : null,
      });
    });
  }
  return lines;
}

/**
 * For the Materials tab: each material in the bag that can be crafted up right
 * now, into what and how many (from the bag alone, not counting plans).
 */
export function craftableUp(
  bag: Record<string, number>,
  chains: CraftChains
): Map<string, { into: string; count: number; per: number }> {
  const result = new Map<string, { into: string; count: number; per: number }>();
  for (const [key, have] of keyed(bag, Math.floor)) {
    const place = chains.get(key);
    if (!place || place.tier + 1 >= place.chain.keys.length) continue;
    const per = place.chain.per[place.tier];
    const count = Math.floor(have / per);
    if (count > 0) result.set(key, { into: place.chain.keys[place.tier + 1], count, per });
  }
  return result;
}

/** A bag's whole counts, read once per bag: every plan on the page asks for the same one. */
const bagCounts = oncePer((bag: Record<string, number>): ReadonlyMap<string, number> => keyed(bag, Math.floor));

/** Counts by normalized key, keys differing only in case added together, then rounded. */
function keyed(counts: Record<string, number>, round: (n: number) => number): Map<string, number> {
  const sums = new Map<string, number>();
  for (const [key, count] of Object.entries(counts)) {
    if (!Number.isFinite(count) || count <= 0) continue;
    const k = normalizeMaterialKey(key);
    sums.set(k, (sums.get(k) ?? 0) + count);
  }
  const map = new Map<string, number>();
  for (const [k, sum] of sums) if (round(sum) > 0) map.set(k, round(sum));
  return map;
}
