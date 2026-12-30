"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import SearchInput from "@/components/SearchInput";
import { getCharacterPortrait, getCharacterRarity, rarityBackground } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName, ownEntry } from "@/lib/utils";

export interface CharacterGridDetails {
  level: number;
  /** Below the level a team needs, so the level stands out */
  low: boolean;
  element: string | null;
}

/**
 * A search box over a grid of portraits, for choosing a character inside a popover.
 * Pressing Enter picks the first match. Characters that can't be picked stay in the
 * grid with a greyed-out portrait, so nobody wonders where they went. It starts with
 * an empty search each time it's mounted.
 */
export default function CharacterGrid({
  value,
  characterKeys,
  onChoose,
  unavailable,
  nameOf = formatCharacterDisplayName,
  detailsOf,
  aside,
  footer,
  autoFocus,
  searchClassName,
  gridClassName,
}: {
  value: string | null;
  /** Every owned character's GOOD key */
  characterKeys: string[];
  onChoose: (characterKey: string) => void;
  /** Why a character can't be picked, such as "in slot 2", or null if it can */
  unavailable?: (characterKey: string) => string | null;
  nameOf?: (characterKey: string) => string;
  /** Shows each character's level and element, and the reason under those that can't be picked */
  detailsOf?: (characterKey: string) => CharacterGridDetails | null;
  /** Beside the search box */
  aside?: ReactNode;
  /** Under the grid */
  footer?: ReactNode;
  autoFocus?: boolean;
  searchClassName?: string;
  gridClassName?: string;
}) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const matches = characterKeys
    .map((key) => ({ key, name: nameOf(key) }))
    .filter(({ name }) => name.toLowerCase().includes(search))
    .sort((a, b) => a.name.localeCompare(b.name));
  const firstPick = search ? matches.find(({ key }) => !unavailable?.(key)) : undefined;

  const pickFirstOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && firstPick) {
      event.preventDefault();
      onChoose(firstPick.key);
    }
  };

  return (
    <>
      <div className="mb-2 flex shrink-0 items-center gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search characters"
          onKeyDown={pickFirstOnEnter}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 sm:w-auto"
          inputClassName={searchClassName}
        />
        {aside}
      </div>
      <div role="group" aria-label="Characters" className={cn("overflow-y-auto", gridClassName)}>
        {matches.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No characters match.</p>
        ) : (
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-5">
            {matches.map(({ key, name }) => {
              const note = unavailable?.(key) ?? null;
              const taken = note !== null;
              const details = detailsOf?.(key) ?? null;
              const elClass = (details?.element && ownEntry(ELEMENT_CLASS, details.element)) || "";
              return (
                <button
                  key={key}
                  type="button"
                  disabled={taken}
                  aria-pressed={key === value}
                  title={taken ? (details ? `${name}: ${note}` : `${name} is ${note}`) : name}
                  onClick={() => onChoose(key)}
                  className={cn(
                    "press flex min-w-0 flex-col items-center rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    taken ? "cursor-not-allowed" : "hover:bg-accent",
                    (key === value || key === firstPick?.key) && "bg-accent ring-2 ring-inset ring-ring"
                  )}
                >
                  <span
                    className={cn(
                      "relative h-14 w-14 overflow-hidden rounded-br-[10px]",
                      rarityBackground(getCharacterRarity(key)),
                      elClass,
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
                    {elClass && (
                      <span
                        aria-hidden="true"
                        className="ornament el-pip absolute left-1 top-1 !h-[7px] !w-[7px] !shadow-none"
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      "mt-1 line-clamp-2 w-full text-center text-[0.7rem] font-medium leading-tight [overflow-wrap:anywhere]",
                      taken ? "text-muted-foreground" : "text-foreground"
                    )}
                  >
                    {name}
                  </span>
                  {details ? (
                    <span
                      className={cn(
                        "mt-0.5 text-[0.7rem] leading-tight tabular-nums",
                        !taken && details.low ? "font-bold text-gold" : "text-muted-foreground",
                        taken && "font-semibold"
                      )}
                    >
                      {note ?? `Lv. ${details.level}`}
                    </span>
                  ) : (
                    taken && <span className="sr-only">, {note}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {footer}
    </>
  );
}
