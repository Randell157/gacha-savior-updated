import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bestPieceScore,
  formatScore,
  scoreBuild,
  scorePiece,
  substatWeight,
  topSubstat,
  type SubstatWeights,
} from "./characterScore.ts";
import type { GoodArtifact } from "./types.ts";

const FURINA: SubstatWeights = { enerRech_: 1, critRate_: 1, critDMG_: 1, hp_: 1 };
const BENNETT: SubstatWeights = { enerRech_: 1, hp_: 1 };

const piece = (mainStatKey: string, substats: [string, number][]) => ({
  mainStatKey,
  substats: substats.map(([key, value]) => ({ key, value })),
});

test("a substat's weight: listed, flat at a third, or 0", () => {
  assert.equal(substatWeight(FURINA, "critDMG_"), 1);
  assert.equal(substatWeight({ eleMas: 0.5 }, "eleMas"), 0.5);
  assert.equal(substatWeight(FURINA, "hp"), 1 / 3);
  assert.equal(substatWeight(FURINA, "atk"), 0);
  assert.equal(substatWeight(FURINA, "eleMas"), 0);
});

test("rolled values count, not how many substats are wanted", () => {
  const big = scorePiece(piece("hp", [["critDMG_", 7.77 * 3]]), FURINA);
  const small = scorePiece(piece("hp", [["critDMG_", 7.77]]), FURINA);
  assert.equal(big.rolls.toFixed(2), "3.00");
  assert.equal(small.rolls.toFixed(2), "1.00");
});

test("a substat the game doesn't have adds nothing, whatever its key", () => {
  const odd = piece("hp", [["constructor", 5]]);
  assert.equal(substatWeight(FURINA, "constructor"), 0);
  assert.equal(scorePiece(odd, FURINA).rolls, 0);
  assert.equal(topSubstat(odd, FURINA), null);
});

test("a piece with no wanted substats scores 0", () => {
  const score = scorePiece(piece("atk", [["critRate_", 10.5], ["critDMG_", 21], ["atk", 35], ["eleMas", 40]]), BENNETT);
  assert.equal(score.rolls, 0);
  assert.equal(formatScore(score, "rolls"), "0.0");
  assert.equal(formatScore(score, "percent"), "0%");
});

test("a character with no weights scores 0 without dividing by 0", () => {
  const score = scorePiece(piece("hp", [["critDMG_", 28]]), {});
  assert.deepEqual(score, { rolls: 0, best: 0 });
  assert.equal(formatScore(score, "percent"), "0%");
});

test("the best piece leaves out its own main stat", () => {
  // 4 starting substats at weight 1, then 5 upgrades into one of them.
  assert.equal(bestPieceScore("hp", FURINA), 9);
  // A CRIT DMG circlet can't roll CRIT DMG, but Furina still has three other wanted stats.
  assert.equal(bestPieceScore("critDMG_", FURINA), 3 + 1 / 3 + 5);
  // Bennett wants two stats; the rest of his best piece is flat HP and nothing.
  assert.equal(bestPieceScore("enerRech_", BENNETT), 1 + 1 / 3 + 5);
});

test("unknown substats are skipped", () => {
  assert.equal(scorePiece(piece("hp", [["madeUp_", 50]]), FURINA).rolls, 0);
});

test("a full build: Furina's five pieces from the sample export", () => {
  const data = JSON.parse(
    readFileSync("public/sample-data/inventory-kamera/genshin_export_2026-02-11_12-16.json", "utf8")
  ) as { artifacts: GoodArtifact[] };
  const pieces = data.artifacts.filter((a) => a.location === "Furina");
  assert.equal(pieces.length, 5);
  const score = scoreBuild(pieces, FURINA);
  assert.equal(formatScore(score, "rolls"), "22.1");
  assert.equal(formatScore(score, "percent"), "51%");
  // The build adds up its pieces.
  const sum = pieces.reduce((total, p) => total + scorePiece(p, FURINA).rolls, 0);
  assert.equal(score.rolls, sum);
});

test("the worked example picks the substat that adds the most", () => {
  // Furina's flower: CRIT DMG 28% is 3.6 rolls at weight 1, more than HP% 11.7% (2.0 rolls).
  const top = topSubstat(piece("hp", [["hp_", 11.7], ["enerRech_", 4.5], ["critDMG_", 28], ["def", 19]]), FURINA);
  assert.equal(top?.key, "critDMG_");
  assert.equal(top?.rolls.toFixed(1), "3.6");
  assert.equal(top?.adds.toFixed(1), "3.6");
  // Half weight halves what it adds; nothing counted gives no example.
  assert.equal(topSubstat(piece("hp", [["eleMas", 46.62]]), { eleMas: 0.5 })?.adds.toFixed(1), "1.0");
  assert.equal(topSubstat(piece("hp", [["def", 19]]), FURINA), null);
});
