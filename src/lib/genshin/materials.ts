import materialNames from "@/data/genshin/materialNames.json";
import { normalizeMaterialKey } from "@/lib/genshin/crafting";
import { formatMaterialDisplayName } from "@/lib/utils";

const NAMES: Record<string, string> = materialNames.names;

/**
 * A material's in-game name, e.g. "Hero's Wit" for the key "HerosWit". The food
 * variants aren't listed, so "DeliciousFishermansToast" looks up the plain dish.
 * Names that have no punctuation aren't listed either, and space out correctly.
 */
export function materialName(key: string): string {
  const exact = NAMES[normalizeMaterialKey(key)];
  if (exact) return exact;
  const variant = key.match(/^(Delicious|Suspicious)(.+)$/);
  const dish = variant && NAMES[normalizeMaterialKey(variant[2])];
  return dish ? `${variant[1]} ${dish}` : formatMaterialDisplayName(key);
}
