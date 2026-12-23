import { setRememberedTabState } from "@/hooks/useRememberedState";
import { critValue } from "@/lib/genshin/artifactScore";
import { artifactSetName } from "@/lib/genshin/artifactSets";
import type { GoodArtifact } from "@/lib/genshin/types";

// The Artifacts page's sorts, which its lists and Cleanup share, and the filter
// values that other places set (quick search).

export type ArtifactSort = "upload" | "cv-desc" | "cv-asc" | "level-desc" | "level-asc" | "set";

/** How each sort compares two pieces. None for "upload", which keeps the list's own order. */
export const ARTIFACT_SORTERS: Partial<Record<ArtifactSort, (a: GoodArtifact, b: GoodArtifact) => number>> = {
  "cv-desc": (a, b) => critValue(b) - critValue(a),
  "cv-asc": (a, b) => critValue(a) - critValue(b),
  "level-desc": (a, b) => b.level - a.level,
  "level-asc": (a, b) => a.level - b.level,
  set: (a, b) => artifactSetName(a.setKey).localeCompare(artifactSetName(b.setKey)),
};

/** The set filter's "every set" value */
export const ALL_SETS = "__all__";
/** The main stat filter's "any main stat" value */
export const ANY_MAIN_STAT = "__any__";

/**
 * Sets the Artifacts page to show every piece of one set: the All view, that
 * set, and every other filter cleared, so the list is never empty because of
 * a filter left on from before. `setId` is from `artifactSetId`.
 */
export function showArtifactSet(setId: string) {
  setRememberedTabState({
    "artifacts:show": "all",
    "artifacts:set": setId,
    "artifacts:slot": null,
    "artifacts:mainStat": ANY_MAIN_STAT,
    "artifacts:score": null,
    "artifacts:lock": null,
    "artifacts:rarity": null,
  });
}
