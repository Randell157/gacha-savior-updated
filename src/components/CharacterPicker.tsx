"use client";

import { useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import SearchInput from "@/components/SearchInput";
import { getCharacterPortrait, getCharacterRarity, rarityBackground } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

/**
 * A small grid of portraits under a button, for choosing a character. The search
 * box has focus as soon as it opens, so typing a name and pressing Enter picks
 * the first match. Characters that can't be picked stay in the grid, greyed out,
 * so nobody wonders where they went.
 */
export default function CharacterPicker({
  trigger,
  value,
  characterKeys,
  onChange,
  clearLabel,
  unavailable,
  locked = false,
}: {
  /** The button that opens it */
  trigger: React.ReactNode;
  value: string | null;
  /** Every owned character's GOOD key */
  characterKeys: string[];
  onChange: (characterKey: string | null) => void;
  /** The words on the button that clears the choice, such as "Clear slot"; none without it */
  clearLabel?: string;
  /** Why a character can't be picked, such as "in slot 2", or null if it can */
  unavailable?: (characterKey: string) => string | null;
  /** Closes it, when the connection drops while it's open; the trigger is switched off by whoever passes it */
  locked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Closed for good, or it would open again by itself on reconnecting.
  if (open && locked) setOpen(false);

  const search = query.trim().toLowerCase();
  const matches = characterKeys
    .map((key) => ({ key, name: formatCharacterDisplayName(key) }))
    .filter(({ name }) => name.toLowerCase().includes(search))
    .sort((a, b) => a.name.localeCompare(b.name));
  const firstPick = search ? matches.find(({ key }) => !unavailable?.(key)) : undefined;

  const choose = (key: string | null) => {
    onChange(key);
    setOpen(false);
  };
  const pickFirstOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && firstPick) {
      event.preventDefault();
      choose(firstPick.key);
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="w-[min(26rem,calc(100vw-1.5rem))] p-3"
      >
        <div className="mb-2 flex items-center gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            label="Search characters"
            onKeyDown={pickFirstOnEnter}
            className="min-w-0 flex-1 sm:w-auto"
          />
          {value && clearLabel && (
            <button
              type="button"
              onClick={() => choose(null)}
              className="shrink-0 rounded text-sm font-semibold text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {clearLabel}
            </button>
          )}
        </div>
        <div
          role="group"
          aria-label="Characters"
          className="max-h-[min(19rem,calc(var(--radix-popover-content-available-height)-5rem))] overflow-y-auto"
        >
          {matches.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No characters match.</p>
          ) : (
            <div className="grid grid-cols-4 gap-1 sm:grid-cols-5">
              {matches.map(({ key, name }) => {
                const note = unavailable?.(key) ?? null;
                const taken = note !== null;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={taken}
                    aria-pressed={key === value}
                    title={taken ? `${name} is ${note}` : name}
                    onClick={() => choose(key)}
                    className={cn(
                      "press flex min-w-0 flex-col items-center rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      taken ? "cursor-not-allowed" : "hover:bg-accent",
                      (key === value || key === firstPick?.key) &&
                        "bg-accent ring-2 ring-inset ring-ring"
                    )}
                  >
                    <span
                      className={cn(
                        "relative h-14 w-14 overflow-hidden rounded-br-[10px]",
                        rarityBackground(getCharacterRarity(key)),
                        taken && "opacity-40 grayscale"
                      )}
                    >
                      <Image
                        src={getCharacterPortrait(key)}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/placeholder.svg";
                        }}
                      />
                    </span>
                    <span
                      className={cn(
                        "mt-1 line-clamp-2 w-full text-center text-[0.7rem] font-medium leading-tight [overflow-wrap:anywhere]",
                        taken ? "text-muted-foreground" : "text-foreground"
                      )}
                    >
                      {name}
                    </span>
                    {taken && <span className="sr-only">, {note}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
