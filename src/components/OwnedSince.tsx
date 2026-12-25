"use client";

import { useOwnedSince } from "@/hooks/useOwnedSince";
import { formatOwnedDay } from "@/lib/genshin/ownedDates";
import { POOLS } from "@/lib/genshin/wishes";
import type { HistoryHow } from "@/lib/genshin/accountHistory";

// "Owned since" on a character's page (Phase 9 step 10, pick B from
// .mockups/owned-dates.html): a line of its own above the description, the
// date in gold and where it came from under it. It's the Timeline's date for
// getting them: the Character Archive, else the first wish, else the first
// upload that had them. A day placed by an upload's order is only a guess, so
// it isn't shown here.

function sourceText(how: HistoryHow, day: string): string | null {
  if (how.type === "archive") return "From the Character Archive";
  if (how.type === "wish") {
    const label = POOLS.find((p) => p.pool === how.pool)?.label;
    const banner = !label ? "a wish" : /wish$/i.test(label) ? `the ${label}` : `the ${label} wish`;
    return `Your first wish, on ${banner}`;
  }
  if (how.type === "upload") return `First seen in your ${formatOwnedDay(day)} upload, so you may have had them earlier`;
  return null;
}

export default function OwnedSince({ characterKey }: { characterKey: string }) {
  const { loading, since } = useOwnedSince();
  const owned = since.get(characterKey);
  if (loading || !owned) return null;
  const source = sourceText(owned.how, owned.day);
  if (!source) return null;
  return (
    <div className="border-l-[3px] border-gold py-1 pl-2.5">
      <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground">Owned since</div>
      <div className="font-display text-xl font-semibold leading-tight text-gold">{formatOwnedDay(owned.day)}</div>
      <div className="text-xs text-muted-foreground">{source}</div>
    </div>
  );
}
