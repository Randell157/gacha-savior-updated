import ArtifactIcon from "@/components/ArtifactIcon";
import { CvChip } from "@/components/ArtifactScore";
import ArtifactSubstats from "@/components/ArtifactSubstats";
import { ScoreChip } from "@/components/CharacterScore";
import { scorePiece, type ScoreMode, type SubstatWeights } from "@/lib/genshin/characterScore";
import { artifactSetName } from "@/lib/genshin/artifactSets";
import { mainStatValue } from "@/lib/genshin/showcaseBuild";
import { formatSlotName, formatStat, formatStatName } from "@/lib/genshin/stats";
import type { GoodArtifact } from "@/lib/genshin/types";
import { cn } from "@/lib/utils";

/**
 * A compact artifact: icon, slot, rarity, level and CV, set name, then the main
 * stat (semibold ink) and substats (muted). Used in the Artifacts page's
 * Equipped rows and on the character page. The slot name is hidden from the
 * `lg` breakpoint when `slotNameNarrowOnly` is set, where the Equipped rows have
 * column headings instead. With `rowOnPhone` (the character page), phones get a
 * row instead of a card: the icon on the left and everything else beside it,
 * with no box, so the list's own rules divide the pieces.
 */
export default function ArtifactSlotCard({
  artifact,
  slotNameNarrowOnly = false,
  showMainValue = false,
  score,
  rowOnPhone = false,
  className,
}: {
  artifact: GoodArtifact;
  slotNameNarrowOnly?: boolean;
  /** Add the main stat's value where it's known (5★ at +20), as on the build card */
  showMainValue?: boolean;
  /** The character page: the piece's score for the character it's on, and marks on the substats that count */
  score?: { weights: SubstatWeights; mode: ScoreMode; name: string };
  rowOnPhone?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border border-line bg-background p-3 text-xs",
        rowOnPhone && "max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-x-3 max-sm:border-0 max-sm:bg-transparent max-sm:px-0 max-sm:py-3",
        className
      )}
    >
      {/* Icon beside the slot, rarity and level; the set name gets the full width below. */}
      <div className={cn("flex items-center gap-2.5", rowOnPhone && "max-sm:contents")}>
        <div className={cn("shrink-0", rowOnPhone && "max-sm:row-span-4 max-sm:self-start")}>
          <ArtifactIcon artifact={artifact} size="sm" />
        </div>
        <div className={cn("min-w-0 text-muted-foreground", rowOnPhone && "max-sm:col-start-2 max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-2")}>
          <p
            className={cn(
              "font-semibold text-gold",
              slotNameNarrowOnly && "lg:hidden"
            )}
          >
            {formatSlotName(artifact.slotKey).split(" ")[0]}
          </p>
          <p>
            {artifact.rarity}★ · Lv. {artifact.level}
          </p>
          {score ? (
            <div className="mt-0.5 flex flex-wrap gap-1">
              <CvChip artifact={artifact} />
              <ScoreChip score={scorePiece(artifact, score.weights)} mode={score.mode} name={score.name} />
            </div>
          ) : (
            <CvChip artifact={artifact} className="mt-0.5" />
          )}
        </div>
      </div>
      <p className={cn("mt-2 line-clamp-2 text-sm font-medium leading-snug text-foreground", rowOnPhone && "max-sm:col-start-2 max-sm:mt-1")}>
        {artifactSetName(artifact.setKey)}
      </p>
      {artifact.mainStatKey && (
        <p className={cn("mt-2 font-semibold text-foreground", rowOnPhone && "max-sm:col-start-2 max-sm:mt-0.5")}>
          {(() => {
            const value = showMainValue ? mainStatValue(artifact) : null;
            return value === null ? formatStatName(artifact.mainStatKey) : formatStat(artifact.mainStatKey, value);
          })()}
        </p>
      )}
      <ArtifactSubstats
        substats={artifact.substats}
        weights={score?.weights}
        className={cn(rowOnPhone && "max-sm:col-start-2 max-sm:mt-1 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:space-y-0")}
      />
    </div>
  );
}
