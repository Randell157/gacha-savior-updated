// The two ways the site makes a key from a name. No `@/` imports and nothing else from the site, so any file can use them.

/**
 * A name or an export key as the data files and icons are keyed: lowercase letters
 * and digits only, so "WanderersTroupe" matches "Wanderer's Troupe".
 */
export const itemKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** An export key made from a wish's name, its capitals kept: "Hu Tao" to "HuTao". */
export const keyFromName = (name: string) => name.replace(/[^A-Za-z0-9]/g, "");
