// `genshin-db` with any add-ons in scripts/data-patches/ merged in, for the data
// and icon scripts. An add-on (made by scripts/build-agd-patch.mjs) carries a
// patch's new items in genshin-db's own shapes while genshin-db hasn't caught up.
// genshin-db's own entry always wins, so an add-on can be deleted as soon as
// genshin-db has the patch, with nothing else to change.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const base = require("genshin-db");
const baseRaw = require(path.join(path.dirname(require.resolve("genshin-db")), "min/data.min.json"));
const baseVersion = require("genshin-db/package.json").version;

const DIR = "scripts/data-patches";
const patches = existsSync(DIR)
  ? readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => JSON.parse(readFileSync(path.join(DIR, f), "utf8")))
  : [];

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const KINDS = ["characters", "talents", "constellations", "weapons", "artifacts", "materials", "crafts"];

/** Each kind's add-on entries that genshin-db doesn't have, by normalized name. */
const extra = Object.fromEntries(KINDS.map((k) => [k, new Map()]));
for (const patch of patches) {
  for (const kind of KINDS) {
    for (const item of patch[kind] ?? []) {
      if (base[kind](item.name)?.name === item.name) continue;
      extra[kind].set(normalize(item.name), item);
    }
  }
}

// An add-on's exact name is looked up first: genshin-db matches names loosely
// and could hand back an older item for a new one's name.
const wrap = (kind) => (query, options) => {
  if (query === "names") {
    const added = [...extra[kind].values()];
    return [...base[kind](query, options), ...(options?.verboseCategories ? added : added.map((i) => i.name))];
  }
  return extra[kind].get(normalize(String(query))) ?? base[kind](query, options);
};

export const db = { ...base };
for (const kind of KINDS) db[kind] = wrap(kind);

/** genshin-db's data file (stat growth), with the add-ons' stats added. */
export const raw = {
  ...baseRaw,
  stats: {
    ...baseRaw.stats,
    characters: { ...baseRaw.stats.characters },
    weapons: { ...baseRaw.stats.weapons },
  },
};
for (const patch of patches) {
  for (const [key, stats] of Object.entries(patch.stats?.characters ?? {})) raw.stats.characters[key] ??= stats;
  for (const [key, stats] of Object.entries(patch.stats?.weapons ?? {})) raw.stats.weapons[key] ??= stats;
}

const added = patches.filter((p) => KINDS.some((k) => (p[k] ?? []).some((i) => extra[k].get(normalize(i.name)) === i)));
/** "genshin-db 5.2.15", plus " + AnimeGameData2 7.3" while an add-on is in use. */
export const source = `genshin-db ${baseVersion}${added.map((p) => ` + AnimeGameData2 ${p.version}`).join("")}`;
export const version = baseVersion;
if (added.length) console.log(`Using ${source} (add-on in ${DIR}/; delete it once genshin-db has the patch).`);
