import materialNames from "@/data/genshin/materialNames.json";
import { listedMaterialName } from "@/lib/genshin/crafting";
import { formatMaterialDisplayName } from "@/lib/utils";

const NAMES: Record<string, string> = materialNames.names;

/**
 * A material's in-game name, e.g. "Hero's Wit" for the key "HerosWit". Names that
 * have no punctuation aren't listed, and space out correctly.
 */
export function materialName(key: string): string {
  return listedMaterialName(NAMES, key) ?? formatMaterialDisplayName(key);
}
