import {
  characterNow,
  findPlannedWeapon,
  planCharacter,
  planWeapon,
  targetFrom,
  type MaterialCosts,
  type Plan,
  type SavedPlan,
} from "@/lib/genshin/materialPlanner";
import type { GenshinData, GoodCharacter, GoodWeapon } from "@/lib/genshin/types";
import { getWeaponRarity, weaponIcon, weaponName } from "@/lib/genshin/weapons";
import { getCharacterPortrait, getCharacterRarity } from "@/lib/genshinCharacters";
import { formatCharacterDisplayName } from "@/lib/utils";

// Saved plans matched to the upload, shared by the Planner tab and today's farming list.

/** A saved plan matched to the upload: who or what it's for, and what it still needs. */
export interface PlanRow {
  saved: SavedPlan;
  character?: GoodCharacter;
  weapon?: GoodWeapon;
  plan: Plan | null;
}

export function rowsFor(
  saved: SavedPlan[],
  data: GenshinData,
  costs: MaterialCosts | null,
  travelerElement: string | null
): PlanRow[] {
  return saved.map((s) => {
    if (s.kind === "character") {
      const character = data.characters.find((c) => c.key === s.key);
      const plan =
        character && costs
          ? planCharacter(costs, character, targetFrom(s, characterNow(character)), data.materials, travelerElement)
          : null;
      return { saved: s, character, plan };
    }
    const weapon = findPlannedWeapon(data.weapons, s.key, s.location);
    const plan = weapon && costs ? planWeapon(costs, getWeaponRarity(s.key) ?? 5, weapon, s.level, data.materials) : null;
    return { saved: s, weapon, plan };
  });
}

export function planName(plan: SavedPlan) {
  return plan.kind === "character" ? formatCharacterDisplayName(plan.key) : weaponName(plan.key);
}

/** "Furina", or "Favonius Lance (Iansan)" so two copies of a weapon read apart. */
export function planLabel(plan: SavedPlan) {
  if (plan.kind === "character") return planName(plan);
  return `${planName(plan)} (${plan.location ? formatCharacterDisplayName(plan.location) : "unequipped"})`;
}

/** A plan's portrait or weapon icon, as `RarityIcon` takes it. */
export function planPicture(plan: SavedPlan): { src: string | null; rarity: number | undefined } {
  return plan.kind === "character"
    ? { src: getCharacterPortrait(plan.key), rarity: getCharacterRarity(plan.key) }
    : { src: weaponIcon(plan.key), rarity: getWeaponRarity(plan.key) };
}
