/**
 * The hand-written Spiral Abyss cycles and Imaginarium Theater seasons, oldest
 * first. Add each new file here when it's written (how: docs/ARCHITECTURE.md);
 * `src/data/genshin/endgame.test.ts` fails if a file in the folders isn't listed.
 */
import abyss20261216 from "@/data/genshin/abyss/2026-12-16.json";
import theater20261201 from "@/data/genshin/theater/2026-12-01.json";
import type { AbyssCycle, TheaterSeason } from "@/lib/genshin/endgame";

export const ABYSS_CYCLES: AbyssCycle[] = [abyss20261216];

export const THEATER_SEASONS: TheaterSeason[] = [theater20261201];
