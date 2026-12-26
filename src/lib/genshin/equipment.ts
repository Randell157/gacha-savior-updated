import { normalizeCharacterKey } from "../genshinCharacters.ts";
import type { GenshinData, GoodArtifact, GoodWeapon } from "./types";

export interface CharacterEquipment {
  weapon?: GoodWeapon;
  artifacts: GoodArtifact[];
}

export const isTravelerKey = (key: string) => /^traveler/i.test(key);

/**
 * The owned character a key means. Exports can name the Traveler two ways in one
 * file: older GOOD files list the character as "TravelerAnemo" but its gear as
 * held by "Traveler", so any Traveler key finds the Traveler you own. Capitals
 * don't matter. A key you don't own comes back as it is.
 */
export function ownedCharacterKey(key: string, ownedKeys: readonly string[]): string {
  const wanted = normalizeCharacterKey(key);
  // A plain "Traveler" means the one the roster shows: the last, if a file lists several.
  const lastTraveler = () => [...ownedKeys].reverse().find(isTravelerKey) ?? key;
  if (wanted === "traveler") return lastTraveler();
  if (ownedKeys.includes(key)) return key;
  const same = ownedKeys.find((owned) => normalizeCharacterKey(owned) === wanted);
  if (same !== undefined) return same;
  return isTravelerKey(key) ? lastTraveler() : key;
}

/**
 * GOOD stores gear separately from characters: a weapon or artifact is
 * equipped when its `location` matches a character's `key` (any Traveler key
 * counts as the owned Traveler).
 */
export function buildEquipmentIndex(
  data: GenshinData
): Map<string, CharacterEquipment> {
  const index = new Map<string, CharacterEquipment>();
  const owned = data.characters.map((c) => c.key);
  for (const key of owned) {
    index.set(key, { artifacts: [] });
  }
  const entryFor = (location: string | undefined | null) =>
    location ? index.get(ownedCharacterKey(location, owned)) : undefined;
  for (const weapon of data.weapons) {
    const entry = entryFor(weapon.location);
    if (entry) entry.weapon = weapon;
  }
  for (const artifact of data.artifacts) {
    const entry = entryFor(artifact.location);
    if (entry) entry.artifacts.push(artifact);
  }
  return index;
}
