// Safe lookups for the hand-written substat weights (src/data/genshin/substatWeights.json),
// kept free of "@/" imports so the unit tests can load them.

/**
 * The entry stored under `key` in a plain-object table, or null. Only the table's own
 * keys count, so a key such as "constructor" or "__proto__" (which a player's own saved
 * Traveler element could hold) finds nothing instead of an object's built-ins.
 */
export function ownEntry<T>(table: Record<string, T>, key: string): T | null {
  return Object.hasOwn(table, key) ? table[key] : null;
}

/** Whether a guide link is an https page on KQM's site, the only place the weights come from. */
export function isKqmGuide(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "keqingmains.com";
  } catch {
    return false;
  }
}
