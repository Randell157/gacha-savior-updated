"use client";

import { useRef } from "react";
import Image from "next/image";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import { NameLetter, useNoPortrait } from "@/components/NameLetter";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import { totalCritValue } from "@/lib/genshin/showcaseBuild";
import type { GoodArtifact, GoodCharacter } from "@/lib/genshin/types";
import { getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

/** Shared grid classes for the showcase character picker strip (2 across on phones, 5 from sm up). */
export const SHOWCASE_TILE_GRID = "grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-2.5 lg:gap-3";

/**
 * Tab bar shared by the signed-in Genshin overview showcase and public profiles.
 * The page puts what they switch in a `showcase-panel` element.
 * Supports ArrowLeft/ArrowRight (wrapping), Home and End with roving tabindex.
 */
export function ShowcaseTabs({
  titles,
  active,
  onSelect,
  extra,
}: {
  titles: string[];
  active: number;
  onSelect: (index: number) => void;
  /** Optional control placed beside the tablist (such as "New showcase" on the overview). */
  extra?: React.ReactNode;
}) {
  const tabRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  return (
    <div className="flex flex-wrap gap-1 border-b border-line bg-muted px-4 pt-2 sm:px-6">
      <div
        className="flex flex-wrap gap-1"
        role="tablist"
        aria-label="Showcases"
        onKeyDown={(e) => {
          let next = active;
          if (e.key === "ArrowRight") next = (active + 1) % titles.length;
          else if (e.key === "ArrowLeft") next = (active - 1 + titles.length) % titles.length;
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = titles.length - 1;
          else return;
          e.preventDefault();
          if (next === active) return;
          onSelect(next);
          tabRefs.current.get(next)?.focus();
        }}
      >
        {titles.map((title, i) => (
          <button
            key={i}
            ref={(el) => {
              if (el) tabRefs.current.set(i, el);
              else tabRefs.current.delete(i);
            }}
            id={`showcase-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls="showcase-panel"
            tabIndex={i === active ? 0 : -1}
            title={title}
            onClick={() => onSelect(i)}
            className={cn(
              "-mb-px inline-flex min-h-11 max-w-[12rem] items-center border-b-2 px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              i === active
                ? "border-gold bg-card text-foreground"
                : "border-transparent text-ink-2 hover:text-foreground"
            )}
          >
            <span className="truncate">{title}</span>
          </button>
        ))}
      </div>
      {extra}
    </div>
  );
}

/**
 * A tile in the showcase picker strip: portrait, wrapping name, level/constellation
 * (from sm up) and Total CV. Leaves its accessible name to the visible text so
 * voice-control labels match what's on screen.
 */
export function ShowcaseTile({
  character: char,
  slot,
  pressed,
  onPress,
  elementColors,
  travelerElement,
}: {
  character: Pick<GoodCharacter, "key" | "level" | "constellation"> & {
    artifacts?: Pick<GoodArtifact, "substats">[];
  };
  slot: number;
  pressed: boolean;
  onPress: () => void;
  elementColors: boolean;
  travelerElement: string | null;
}) {
  const name = formatCharacterDisplayName(char.key);
  const element = getCharacterDetails(char.key)?.element ?? travelerElement;
  const tinted = elementColors && element ? ELEMENT_CLASS[element] : undefined;
  const cv = totalCritValue(char.artifacts ?? []);
  const { noPortrait, onError } = useNoPortrait(char.key);

  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={cn(
        "press flex min-h-11 min-w-0 flex-row items-center gap-2.5 border bg-background p-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-col sm:items-center sm:gap-1.5 sm:p-2.5 sm:text-center lg:flex-row lg:items-center lg:gap-3 lg:p-2.5 lg:text-left",
        pressed ? "border-gold bg-card shadow-[inset_0_0_0_1px_hsl(var(--gold))]" : "border-line",
        tinted
      )}
    >
      <span
        className={cn(
          "relative h-11 w-11 shrink-0 overflow-hidden rounded-br-[10px] border sm:h-14 sm:w-14",
          rarityEdge(getCharacterRarity(char.key)),
          tinted ? "el-glow" : "bg-art"
        )}
      >
        {noPortrait ? (
          <NameLetter characterKey={char.key} className="text-2xl sm:text-[30px]" />
        ) : (
          <Image
            src={getCharacterPortrait(char.key)}
            alt=""
            fill
            sizes="56px"
            className="object-cover"
            onError={onError}
          />
        )}
      </span>
      <span className="block min-w-0 flex-1 sm:flex-none lg:flex-1">
        <span className="block break-words text-xs font-bold leading-tight text-foreground lg:text-sm">
          {name}
          <span className="sr-only"> slot {slot + 1}</span>
        </span>
        <span className="hidden text-xs text-muted-foreground sm:block">
          Lv. {char.level} · C{char.constellation}
        </span>
        <span className="block font-display text-sm font-semibold tabular-nums text-gold sm:text-base lg:text-lg">
          {cv}{" "}
          <span className="font-sans text-xs font-semibold text-muted-foreground">CV</span>
        </span>
      </span>
    </button>
  );
}
