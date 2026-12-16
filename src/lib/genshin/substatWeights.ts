import data from "@/data/genshin/substatWeights.json";
import type { SubstatWeights } from "@/lib/genshin/characterScore";
import { isTraveler } from "@/lib/genshin/characterDetails";
import { ownEntry } from "@/lib/genshin/weightsLookup";

export interface SubstatWeightsEntry {
  /** The build the KQM guide lists first, e.g. "Off-field Hydro damage and support" */
  build: string;
  weights: SubstatWeights;
  reason: string;
  /** The KQM guide's address */
  source: string;
}

const characters = data.characters as Record<string, SubstatWeightsEntry>;
const traveler = data.travelerWeights as Record<string, SubstatWeightsEntry>;

/**
 * A character's substat weights, or null when the site has none for them (no KQM
 * guide yet, or the Traveler with no element picked). The Traveler's depend on the
 * element the player picked.
 */
export function getSubstatWeights(key: string, travelerElement?: string | null): SubstatWeightsEntry | null {
  if (isTraveler(key)) return travelerElement ? ownEntry(traveler, travelerElement) : null;
  return ownEntry(characters, key);
}
