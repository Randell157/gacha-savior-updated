"use client";

import { useId } from "react";
import { MARK } from "@/components/ArtifactSubstats";
import Segmented from "@/components/Segmented";
import {
  countKind,
  FLAT_OF,
  formatScore,
  MAX_ROLL,
  topSubstat,
  WEIGHTED_STATS,
  type Score,
  type ScoreMode,
  type SubstatWeights,
} from "@/lib/genshin/characterScore";
import { formatStat, formatStatName, shortSlotName } from "@/lib/genshin/stats";
import type { GoodArtifact } from "@/lib/genshin/types";
import type { SubstatWeightsEntry } from "@/lib/genshin/substatWeights";
import { isKqmGuide } from "@/lib/genshin/weightsLookup";
import { cn } from "@/lib/utils";

const MODE_OPTIONS: { value: ScoreMode; label: string }[] = [
  { value: "rolls", label: "Rolls" },
  { value: "percent", label: "% of best" },
];

/** What the number means, after the total: "rolls, all five pieces" or "of the best these 3 pieces could roll". */
function modeUnit(mode: ScoreMode, pieces: number): string {
  if (mode === "rolls") return `rolls, ${pieces === 5 ? "all five pieces" : `${pieces} of 5 pieces`}`;
  return `of the best ${pieces === 5 ? "these five pieces" : pieces === 1 ? "this piece" : `these ${pieces} pieces`} could roll`;
}

/** Only the two known modes, in case a saved value was edited or comes from an older version. */
export function usableScoreMode(value: unknown): ScoreMode {
  return value === "percent" ? "percent" : "rolls";
}

/** The small score beside a piece's CV chip: "◆ 6.3" or "◆ 70%". */
export function ScoreChip({ score, mode, name }: { score: Score; mode: ScoreMode; name: string }) {
  const shown = formatScore(score, mode);
  return (
    <span
      className="inline-block whitespace-nowrap rounded-sm bg-gold/15 px-2 py-px text-xs font-semibold tabular-nums text-gold"
      title={`Score for ${name}`}
    >
      <span aria-hidden="true">◆ </span>
      <span className="sr-only">Score for {name}: </span>
      {shown}
      {mode === "rolls" && <span className="sr-only"> rolls</span>}
    </span>
  );
}

/**
 * The total score for the equipped pieces, with what counts for the character and
 * where the weights come from (the site's own picks from a KQM quick guide), and the
 * Rolls / % of best switch. A character without weights gets a plain note instead.
 * `wide` (the character page, under the pieces) lays it out across the width from `lg` up:
 * the total on the left, and the reason, what counts (in columns) and the rest on the right.
 */
export function CharacterScoreBox({
  name,
  entry,
  total,
  pieces,
  mode,
  onModeChange,
  needsElement = false,
  guideName = name,
  wide = false,
}: {
  name: string;
  /** Who the KQM guide is for, when it isn't the name: "Anemo Traveler" */
  guideName?: string;
  /** The Traveler before an element is picked: their weights depend on it */
  needsElement?: boolean;
  entry: SubstatWeightsEntry | null;
  total: Score;
  /** The equipped pieces, in slot order */
  pieces: GoodArtifact[];
  mode: ScoreMode;
  onModeChange: (mode: ScoreMode) => void;
  wide?: boolean;
}) {
  const headingId = useId();
  if (!entry && needsElement) {
    return (
      <p className={cn("mt-4 border border-dashed border-line px-3 py-2.5 text-sm text-ink-2", wide && "lg:mt-0")}>
        Choose your element at the top of the page to see the Traveler&apos;s score.
      </p>
    );
  }
  if (!entry) {
    return (
      <div className={cn("mt-4 border border-dashed border-line px-3 py-2.5 text-sm text-ink-2", wide && "lg:mt-0")}>
        <p className="font-semibold text-foreground">No score for {guideName} yet.</p>
        <p className="mt-0.5">
          The site hasn&apos;t picked which substats count for {guideName}, as KQM has no guide for them yet. CV still
          shows on each piece.
        </p>
      </div>
    );
  }
  const full = WEIGHTED_STATS.filter((key) => countKind(entry.weights, key) === "full");
  const half = WEIGHTED_STATS.filter((key) => countKind(entry.weights, key) === "half");
  const flats = Object.keys(FLAT_OF).filter((key) => entry.weights[FLAT_OF[key]]);
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "mt-4 border border-line bg-background px-3.5 py-3",
        wide && "lg:mt-0 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-x-6 lg:px-4 lg:py-3.5"
      )}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={headingId} className="text-xs font-semibold text-muted-foreground">Score for {name}</h3>
          <Segmented label="Show the score as" value={mode} onChange={onModeChange} options={MODE_OPTIONS} className="[&>button]:px-2 [&>button]:py-0.5 [&>button]:text-xs" />
        </div>
        <p className="mt-1.5 leading-tight">
          <span className="font-display text-3xl font-semibold tabular-nums text-gold">{formatScore(total, mode)}</span>{" "}
          <span className="text-xs font-semibold text-muted-foreground">{modeUnit(mode, pieces.length)}</span>
        </p>
      </div>
      <div>
        <p className={cn("mt-2.5 text-sm text-ink-2", wide && "lg:mt-0")}>{entry.reason}</p>
        <dl className={cn("mt-2.5 space-y-1.5 text-sm text-ink-2", wide && "xl:grid xl:grid-cols-3 xl:gap-x-5 xl:space-y-0")}>
          <Legend kind="full" term="Counts fully">{full.map(formatStatName).join(", ")}</Legend>
          {half.length > 0 && <Legend kind="half" term="Counts half">{half.map(formatStatName).join(", ")}</Legend>}
          {flats.length > 0 && (
            <Legend kind="flat" term={`Flat ${flats.map(formatStatName).join(" and ")}`}>A third as much as the percentage</Legend>
          )}
          <div>
            <dt className="ml-[13px] font-semibold text-foreground">Doesn&apos;t count</dt>
            <dd className="ml-[13px]">Everything else, and main stats</dd>
          </div>
        </dl>
        <HowItWorks name={name} weights={entry.weights} pieces={pieces} />
        <p className="mt-2.5 text-xs text-muted-foreground">
          Weighted for <span className="font-semibold text-ink-2">{entry.build}</span>. The site&apos;s own picks from{" "}
          {/* The weights file only holds KQM links (its test checks); this keeps it so if one slips in. */}
          {isKqmGuide(entry.source) ? (
            <a href={entry.source} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold underline underline-offset-2">
              KQM&apos;s {guideName} guide
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <span className="font-semibold text-ink-2">KQM&apos;s {guideName} guide</span>
          )}
          , not game data.
        </p>
      </div>
    </section>
  );
}

/** One line of what counts, under the diamond its substats wear on the pieces. */
function Legend({ kind, term, children }: { kind: keyof typeof MARK; term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 font-semibold text-foreground">
        <span aria-hidden="true" className={cn("h-[7px] w-[7px] rotate-45", MARK[kind].className)} />
        {term}
      </dt>
      <dd className="ml-[13px]">{children}</dd>
    </div>
  );
}

/** The full-size rolls named in the explanation. */
const EXAMPLE_ROLLS = ["critRate_", "critDMG_", "atk_", "enerRech_", "eleMas"];

/** "counts fully", "counts half" or "counts a third", for the worked example. */
function countsAs(weights: SubstatWeights, key: string): string {
  const kind = countKind(weights, key);
  return kind === "full" ? "counts fully" : kind === "half" ? "counts half" : "counts a third";
}

/**
 * "How the score works": closed until pressed (pick A from `.mockups/character-score.html`).
 * The example uses the first piece with a substat that counts, the one that adds the most.
 */
function HowItWorks({ name, weights, pieces }: { name: string; weights: SubstatWeights; pieces: GoodArtifact[] }) {
  const example = pieces
    .map((piece) => ({ piece, top: topSubstat(piece, weights) }))
    .find((found) => found.top !== null);
  return (
    <details className="mt-2.5 text-sm text-ink-2">
      <summary className="cursor-pointer rounded-sm font-semibold text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        How the score works
      </summary>
      <div className="mt-1.5 space-y-1.5 border-l-2 border-line pl-2.5">
        <p>
          Each substat is measured in full-size rolls, the most one upgrade can add (
          {EXAMPLE_ROLLS.map((key) => formatStat(key, MAX_ROLL[key])).join(", ")}). A substat that counts fully adds all its
          rolls, one that counts half adds half, and flat ATK, HP and DEF count a third as much as the percentage stat. Main stats
          don&apos;t count, as with CV.
        </p>
        <p>
          <span className="font-semibold text-foreground">Rolls</span> adds these up.{" "}
          <span className="font-semibold text-foreground">% of best</span> compares that with the best a piece with the same
          main stat could roll for {name}: its four most-wanted substats, with all five upgrades going into the top one. A
          finished 5★ piece is the yardstick, so 4★ pieces and ones still leveling score lower.
        </p>
        {example?.top && (
          <p className="text-xs text-muted-foreground">
            For example, {formatStat(example.top.key, example.top.value)} on the{" "}
            {shortSlotName(example.piece.slotKey).toLowerCase()} is {example.top.rolls.toFixed(1)} full-size
            rolls of a stat that {countsAs(weights, example.top.key)} for {name}, so it adds {example.top.adds.toFixed(1)}.
          </p>
        )}
      </div>
    </details>
  );
}
