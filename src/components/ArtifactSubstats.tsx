import { substatWeight, type SubstatWeights } from "@/lib/genshin/characterScore";
import { formatStat, isCritStat } from "@/lib/genshin/stats";
import type { GoodSubstat } from "@/lib/genshin/types";
import { cn } from "@/lib/utils";

/** The mark beside a substat that counts in the character's score: filled, outlined or dashed. */
const MARK: Record<"full" | "half" | "flat", { className: string; spoken: string }> = {
  full: { className: "bg-gold", spoken: "counts fully" },
  half: { className: "border border-gold", spoken: "counts half" },
  flat: { className: "border border-dashed border-muted-foreground", spoken: "counts a little" },
};

function markFor(weights: SubstatWeights, key: string): keyof typeof MARK | null {
  const weight = substatWeight(weights, key);
  if (weight === 1) return "full";
  if (weight === 0.5) return "half";
  return weight > 0 ? "flat" : null;
}

/**
 * An artifact's substats in grey, in the export's order. Without weights, CRIT is
 * brighter so it's easy to find. With a character's weights (the character page),
 * the substats that count in their score are brighter instead, each with a diamond.
 */
export default function ArtifactSubstats({
  substats,
  weights,
  className,
}: {
  substats: GoodSubstat[];
  weights?: SubstatWeights | null;
  className?: string;
}) {
  if (substats.length === 0) return null;
  return (
    <ul className={cn("mt-2 space-y-0.5 text-muted-foreground", className)}>
      {substats.map((substat, i) => {
        const text = formatStat(substat.key, substat.value);
        if (!weights) {
          return (
            <li key={i} className={cn(isCritStat(substat.key) && "font-semibold text-foreground")}>
              {text}
            </li>
          );
        }
        const mark = markFor(weights, substat.key);
        return (
          <li key={i} className={cn("flex items-center gap-1.5", (mark === "full" || mark === "half") && "text-ink-2")}>
            <span
              aria-hidden="true"
              className={cn("h-[7px] w-[7px] shrink-0 rotate-45", mark ? MARK[mark].className : "invisible")}
            />
            <span>
              {text}
              {mark && <span className="sr-only">, {MARK[mark].spoken}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
