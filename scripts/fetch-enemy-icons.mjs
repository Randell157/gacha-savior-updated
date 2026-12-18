// Downloads an icon for every enemy named in the hand-written Spiral Abyss and
// Imaginarium Theater files (src/data/genshin/abyss/ and theater/) into
// public/enemy-icons/<id>.webp, where <id> is the enemy's name lowercased,
// letters and digits only. Icons are resized to 64 px, enough for the 34 px
// they're shown at on high-density screens. The files are committed; rerun
// after adding a cycle or season:
//
//   npm run icons:enemies            # only enemies without an icon
//   npm run icons:enemies -- --force # download them all again
//
// The game file name of each icon comes from genshin-db (`images.filename_icon`).
// Project Amber (gi.yatta.moe) hosts the monster icons; Enka.Network is tried
// second. Enemies genshin-db doesn't have yet take their icon name (or a Genshin
// Impact Wiki icon) from HAND_PICKED below. When neither host has the icon, or
// there's no icon name at all, the Genshin Impact Wiki's "<name> Icon.png" is the
// fallback (the user's pick, 2026-12-17). Any still without one get a plain
// diamond on the page; `src/data/genshin/enemyIcons.json` lists the ones that have one.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

// Only the hosts below (Project Amber, Enka.Network and the fandom wiki's image
// host), without following redirects, and at most this size
// (an icon is a few KB; as in fetch-material-icons.mjs).
const MAX_BYTES = 2 * 1024 * 1024;

/** The image at `url`, or null when it isn't one; throws past the size cap. */
async function download(url) {
  const res = await fetch(url, { redirect: "error" });
  if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) return null;
  if (Number(res.headers.get("content-length")) > MAX_BYTES) throw new Error("icon over 2 MB");
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error("icon over 2 MB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
const { db } = await import("./lib/game-db.mjs");

const OUT = "public/enemy-icons";
const SIZE = 64;
const force = process.argv.includes("--force");
const WIKI = "https://static.wikia.nocookie.net/gensin-impact/images";

/**
 * The Genshin Impact Wiki's "<name> Icon.png" (the game's clear-background enemy
 * icon; its "Enemy <name>.png" files are renders with a background). MediaWiki
 * keeps a file under the first one and two hex digits of its name's MD5.
 */
function wikiIcon(name) {
  const file = `${name.replace(/ /g, "_")}_Icon.png`;
  const md5 = createHash("md5").update(file).digest("hex");
  return `${WIKI}/${md5[0]}/${md5.slice(0, 2)}/${encodeURIComponent(file)}/revision/latest`;
}

// Icons for enemies genshin-db doesn't have yet: game icon names from Project
// Amber's monster list (gi.yatta.moe/api/v2/en/monster, read 2026-12-17), or, for
// one Amber lacks, the Genshin Impact Wiki's "<name> Icon.png" (the user's pick).
// A variant takes its base enemy's icon. Drop an entry once genshin-db has the
// enemy (endgame.test.ts says when).
const HAND_PICKED = {
  "Chimeric Crocohoof": "UI_MonsterIcon_Chimera_CrocodileBoar",
  "Chimeric Skorp": "UI_MonsterIcon_Chimera_ScorpionChicken",
  "Icebound Reflection": "UI_MonsterIcon_Crystalian_01",
  "Veteran Arithmetic Enhancer Mek": "UI_MonsterIcon_MachinaIustitia_Pylon",
  Wavebinder: "UI_MonsterIcon_Volkodlak_Whale",
  "Battle-Hardened Prism Slime": wikiIcon("Prism Slime"),
};
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const readDir = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));

const names = new Set();
for (const cycle of readDir("src/data/genshin/abyss")) {
  for (const floor of cycle.floors) {
    for (const chamber of floor.chambers) for (const half of [chamber.first, chamber.second]) for (const e of half.flat()) names.add(e.name);
  }
}
for (const season of readDir("src/data/genshin/theater")) for (const e of season.enemies) names.add(e.name);

mkdirSync(OUT, { recursive: true });
let saved = 0;
let skipped = 0;
const missing = [];
for (const name of [...names].sort()) {
  const target = `${OUT}/${normalize(name)}.webp`;
  if (!force && existsSync(target)) {
    skipped++;
    continue;
  }
  // genshin-db matches names loosely, so only take an exact match.
  const enemy = db.enemies(name);
  const file = (enemy?.name === name ? enemy.images?.filename_icon : null) ?? HAND_PICKED[name];
  let image = null;
  const urls = !file
    ? [wikiIcon(name)]
    : file.startsWith(`${WIKI}/`)
      ? [file]
      : [`https://gi.yatta.moe/assets/UI/monster/${file}.png`, `https://enka.network/ui/${file}.png`, wikiIcon(name)];
  for (const url of urls) {
    image = await download(url).catch(() => null);
    if (image) break;
  }
  if (!image) {
    missing.push(`${name} (${file ?? "not in genshin-db, HAND_PICKED or the wiki"})`);
    continue;
  }
  await sharp(image)
    .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 85 })
    .toFile(target);
  saved++;
}

// The endgame pages ask only for these, and draw a diamond for the rest.
const ids = [...names].map(normalize).filter((id) => existsSync(`${OUT}/${id}.webp`)).sort();
writeFileSync("src/data/genshin/enemyIcons.json", `${JSON.stringify({ ids }, null, 2)}\n`);

console.log(`Saved ${saved} enemy icons, ${skipped} already there. ${names.size - ids.length} have none.`);
if (missing.length) console.log(`No icon for: ${missing.join(", ")}`);
