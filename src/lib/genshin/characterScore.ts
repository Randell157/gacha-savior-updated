import { ownEntry } from "../utils.ts";
import type { GoodArtifact } from "./types";

/**
 * The per-character artifact score (Phase 10): how much of a piece's substats a
 * character wants, from the hand-written weights in `substatWeights.json`.
 * Each substat is measured in full-size rolls and multiplied by its weight.
 * Main stats don't count, as with Crit Value.
 */

/** The substats a character's weights can name, in the order the character page lists them. */
export const WEIGHTED_STATS = ["critRate_", "critDMG_", "atk_", "hp_", "def_", "eleMas", "enerRech_"] as const;
export type WeightedStat = (typeof WEIGHTED_STATS)[number];

/** 1 for a wanted substat, 0.5 for a useful one; a substat not listed counts 0. */
export type SubstatWeights = Partial<Record<WeightedStat, number>>;

/** The largest single roll of each substat on a 5★ piece, as the game rolls them. */
export const MAX_ROLL: Record<string, number> = {
  hp: 298.75,
  atk: 19.45,
  def: 23.15,
  hp_: 5.83,
  atk_: 5.83,
  def_: 7.29,
  eleMas: 23.31,
  enerRech_: 6.48,
  critRate_: 3.89,
  critDMG_: 7.77,
};

/** Flat ATK, HP and DEF (in the order the character page lists them) count at a third of their percentage stat's weight. */
export const FLAT_OF: Record<string, WeightedStat> = { atk: "atk_", hp: "hp_", def: "def_" };
const FLAT_SHARE = 1 / 3;

/** A 5★ piece starts with up to 4 substats and gets 5 upgrades by level 20. */
const STARTING_SUBSTATS = 4;
const UPGRADES = 5;

/** How much one full-size roll of a substat is worth to the character: 1, 0.5, a third of that for flat stats, or 0. */
export function substatWeight(weights: SubstatWeights, key: string): number {
  const flat = ownEntry(FLAT_OF, key);
  if (flat) return (weights[flat] ?? 0) * FLAT_SHARE;
  return ownEntry(weights as Record<string, number>, key) ?? 0;
}

/** How a substat counts for the character: fully, half, as a flat stat (a third of its percentage one), or null for not at all. */
export function countKind(weights: SubstatWeights, key: string): "full" | "half" | "flat" | null {
  const weight = substatWeight(weights, key);
  if (weight === 1) return "full";
  if (weight === 0.5) return "half";
  return weight > 0 ? "flat" : null;
}

export interface Score {
  /** Weighted full-size rolls in the substats */
  rolls: number;
  /** The most the same piece (or pieces) could have, with the same main stat */
  best: number;
}

/** One piece's score. Substats the game doesn't roll are skipped. */
export function scorePiece(
  artifact: Pick<GoodArtifact, "substats" | "mainStatKey">,
  weights: SubstatWeights
): Score {
  let rolls = 0;
  for (const { key, value } of artifact.substats) {
    const max = ownEntry(MAX_ROLL, key);
    if (max) rolls += (value / max) * substatWeight(weights, key);
  }
  return { rolls, best: bestPieceScore(artifact.mainStatKey, weights) };
}

/**
 * The best a 5★ piece with this main stat could roll for the character: its four
 * most-wanted substats (a piece can't roll its main stat), every roll full-size,
 * and all five upgrades into the most-wanted one.
 */
export function bestPieceScore(mainStatKey: string | undefined, weights: SubstatWeights): number {
  const sorted = Object.keys(MAX_ROLL)
    .filter((key) => key !== mainStatKey)
    .map((key) => substatWeight(weights, key))
    .sort((a, b) => b - a);
  const start = sorted.slice(0, STARTING_SUBSTATS).reduce((sum, w) => sum + w, 0);
  return start + UPGRADES * (sorted[0] ?? 0);
}

/** The pieces' scores added up. */
export function scoreBuild(
  artifacts: Pick<GoodArtifact, "substats" | "mainStatKey">[],
  weights: SubstatWeights
): Score {
  return artifacts.reduce(
    (total, artifact) => {
      const piece = scorePiece(artifact, weights);
      return { rolls: total.rolls + piece.rolls, best: total.best + piece.best };
    },
    { rolls: 0, best: 0 }
  );
}

export type ScoreMode = "rolls" | "percent";

/** "6.3" in rolls, or "70%" of the best; a character who wants nothing a piece can roll gets 0%. */
export function formatScore(score: Score, mode: ScoreMode): string {
  if (mode === "rolls") return score.rolls.toFixed(1);
  const percent = score.best > 0 ? Math.round((100 * score.rolls) / score.best) : 0;
  return `${percent}%`;
}

export interface SubstatShare {
  key: string;
  value: number;
  /** How many full-size rolls the value is */
  rolls: number;
  /** What it adds to the score: rolls times its weight */
  adds: number;
}

/** The substat that adds the most to a piece's score, for a worked example; null when nothing counts. */
export function topSubstat(artifact: Pick<GoodArtifact, "substats">, weights: SubstatWeights): SubstatShare | null {
  let top: SubstatShare | null = null;
  for (const { key, value } of artifact.substats) {
    const max = ownEntry(MAX_ROLL, key);
    if (!max) continue;
    const rolls = value / max;
    const adds = rolls * substatWeight(weights, key);
    if (adds > 0 && (!top || adds > top.adds)) top = { key, value, rolls, adds };
  }
  return top;
}
