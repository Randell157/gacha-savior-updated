"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { COMMUNITY_TERMS, type CommunityTermKey } from "@/lib/genshin/teams";

/**
 * Anchored Codex explanation popover for community terms (`PHEC`, `FFXX`,
 * `Kloverload`). Pressing Escape closes only this popover, not a parent dialog,
 * and Radix returns focus to the trigger.
 */
export function CommunityTermPopover({ term }: { term: CommunityTermKey }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative inline-flex items-center rounded-[2px] border-b-[1.5px] border-dotted border-gold bg-gold/15 px-1 font-extrabold leading-tight text-gold after:absolute after:-inset-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:after:inset-0"
          aria-label={`${term}: show explanation`}
        >
          {term}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        onEscapeKeyDown={(e) => e.stopPropagation()}
        className="w-[min(19rem,calc(100vw-1.5rem))] border-gold bg-card p-3 text-xs leading-relaxed text-foreground shadow-pop"
      >
        <p>
          <strong className="text-gold">{term}:</strong> {COMMUNITY_TERMS[term]}
        </p>
      </PopoverContent>
    </Popover>
  );
}

/** Compact row below a card's portraits explaining terms such as `PHEC`, `FFXX`, or `Kloverload`. */
export function TermGuideRow({ terms }: { terms: CommunityTermKey[] }) {
  if (terms.length === 0) return null;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span>Term guide:</span>
      {terms.map((term) => (
        <CommunityTermPopover key={term} term={term} />
      ))}
    </div>
  );
}
