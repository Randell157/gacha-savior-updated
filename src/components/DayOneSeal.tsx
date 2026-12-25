"use client";

import { useId } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FIRST_DAY, formatOwnedDay } from "@/lib/genshin/ownedDates";

// The Day One Player seal beside the overview's title (version 1.4.1, pick A
// from .mockups/day-one-player.html): a gold seal that opens what it means. The
// overview shows it only when `dayOneDay` finds Amber's archive date on the
// game's first day.

export default function DayOneSeal({ day }: { day: string }) {
  const titleId = useId();
  const opened = day === FIRST_DAY ? "the day Genshin Impact came out in the Americas" : "the day Genshin Impact came out";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-[7px] whitespace-nowrap rounded-br-lg border border-gold bg-gold/10 py-1 pl-2 pr-[11px] font-display text-xs font-bold uppercase tracking-[0.08em] text-gold transition-colors hover:bg-gold/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span aria-hidden className="ornament h-[9px] w-[9px] shrink-0 rotate-45 bg-gold" />
          Day One Player
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-labelledby={titleId} className="w-[min(18.75rem,calc(100vw-2rem))] text-[13px] leading-relaxed text-muted-foreground">
        <p id={titleId} className="mb-1 font-display text-[15px] font-semibold text-gold">Day One Player</p>
        <p>
          Your Character Archive says Amber joined you on {formatOwnedDay(day)}, {opened}. You&apos;ve been here since the
          start.
        </p>
        <p className="mt-1.5 text-xs">From the Character Archive dates in your upload.</p>
      </PopoverContent>
    </Popover>
  );
}
