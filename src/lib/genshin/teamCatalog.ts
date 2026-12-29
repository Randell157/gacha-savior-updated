import rawCatalog from "@/data/genshin/teams.json";
import type { TeamCatalog } from "@/lib/genshin/teams";

/** Curated KeqingMains team archetypes and coverage metadata (Phase 14 Step 3). */
export const TEAM_CATALOG = rawCatalog as TeamCatalog;
