"use client";

import { useState } from "react";
import Image from "next/image";
import enemyIcons from "@/data/genshin/enemyIcons.json";
import { ELEMENT_CHIP, ELEMENT_CLASS, ElementPip } from "@/components/CharacterGameInfo";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import type { Enemy, EndgameCharacter } from "@/lib/genshin/endgame";
import { itemKey } from "@/lib/genshin/itemKey";
import { getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import { isSmallIcon } from "@/lib/smallIcons";
import { cn, formatCharacterDisplayName, ownEntry } from "@/lib/utils";

// The parts both Endgame views share (Phase 11 step 5, `.mockups/endgame.html`
// after the critique): element chips, character tiles grouped by element, enemy
// lines and the "nothing on file" box.

const ICONS = new Set(enemyIcons.ids);

/** "Dec 16, 2026" from a file's "YYYY-MM-DD HH:MM:SS"; an end is the next one's start, so its day before. */
export function fileDay(time: string, end = false): string {
  const d = new Date(`${time.slice(0, 10)}T00:00:00Z`);
  if (end) d.setUTCDate(d.getUTCDate() - 1);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function ElementChip({ element }: { element: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-sm border border-line px-2 py-px text-[13px] font-bold", ownEntry(ELEMENT_CHIP, element))}>
      <ElementPip element={element} />
      {element}
    </span>
  );
}

/** A small caps label, as the mockup's: section labels inside a frame or card. */
export function Label({ as: Tag = "h3", children, className }: { as?: "h3" | "h4" | "span"; children: React.ReactNode; className?: string }) {
  return <Tag className={cn("text-xs font-bold uppercase tracking-[0.07em] text-muted-foreground", className)}>{children}</Tag>;
}

/** An enemy icon box (or a diamond when the site has none); skips `/_next/image` via `isSmallIcon`. */
export function EnemyIcon({ name, size = 34 }: { name: string; size?: 34 | 44 }) {
  const id = itemKey(name);
  const src = `/enemy-icons/${id}.webp`;
  return (
    <span
      className={cn(
        "relative shrink-0 overflow-hidden border border-line bg-art",
        size === 44 ? "h-[44px] w-[44px] rounded-br-[10px]" : "h-[34px] w-[34px] rounded-br-[6px]"
      )}
    >
      {ICONS.has(id) ? (
        <Image src={src} alt="" fill sizes={`${size}px`} unoptimized={isSmallIcon(src)} className="object-contain" />
      ) : (
        <span aria-hidden="true" className="ornament diamond absolute left-[calc(50%-3.5px)] top-[calc(50%-3.5px)]" />
      )}
    </span>
  );
}

/** One enemy: its icon (or a diamond when the site has none) and name, with a count above one. */
function EnemyLine({ enemy }: { enemy: Enemy }) {
  return (
    <li className="flex items-center gap-2 py-0.5">
      <EnemyIcon name={enemy.name} />
      <span className="text-foreground">{enemy.name}</span>
      {enemy.count > 1 && <span className="font-bold text-muted-foreground">×{enemy.count}</span>}
    </li>
  );
}

function EnemyList({ enemies }: { enemies: Enemy[] }) {
  return (
    <ul>
      {enemies.map((e) => (
        <EnemyLine key={e.name} enemy={e} />
      ))}
    </ul>
  );
}

/** A half's waves; a half with one wave is just its enemies. */
export function Waves({ waves }: { waves: Enemy[][] }) {
  if (waves.length === 1) return <EnemyList enemies={waves[0]} />;
  return (
    <ol className="space-y-2">
      {waves.map((wave, i) => (
        <li key={i}>
          <Label as="span">Wave {i + 1}</Label>
          <EnemyList enemies={wave} />
        </li>
      ))}
    </ol>
  );
}

/** A character's portrait with name and level (an `<li>`); dashed and faded when `dim`. */
export function CharacterTile({
  characterKey,
  level,
  element,
  under,
  dim = under !== undefined,
  tag,
  tagGold,
  className,
  onSelect,
}: {
  characterKey: string;
  level?: number;
  /** The element as the caller knows it (the Traveler's picked one); looked up when left out */
  element?: string | null;
  /** The level they're under, for a character who isn't ready */
  under?: number;
  /** Dashed and faded, for one who isn't ready or isn't owned */
  dim?: boolean;
  /** A line under the name instead of the level, such as "Trial" */
  tag?: string;
  tagGold?: boolean;
  className?: string;
  /** When set, makes the tile a resting-bordered button opening KQM team ideas */
  onSelect?: (characterKey: string, trigger: HTMLElement) => void;
}) {
  const [failed, setFailed] = useState(false);
  // The season files use lowercase roster keys ("arlecchino"), so the game data's name comes first.
  const details = getCharacterDetails(characterKey);
  const name = details?.name ?? formatCharacterDisplayName(characterKey);
  const el = element === undefined ? (details?.element ?? null) : element;
  const elementClass = (el && ownEntry(ELEMENT_CLASS, el)) || "";
  const content = (
    <>
      <div
        className={cn(
          "relative mx-auto h-[52px] w-[52px] overflow-hidden rounded-br-[10px] border bg-art",
          elementClass,
          dim ? "border-dashed border-input" : rarityEdge(getCharacterRarity(characterKey) === 5 ? 5 : undefined)
        )}
      >
        <Image
          src={failed ? "/placeholder.svg" : getCharacterPortrait(characterKey)}
          alt=""
          fill
          sizes="52px"
          className={cn("object-cover", dim && "opacity-45 grayscale-[.6]")}
          onError={() => setFailed(true)}
        />
        {elementClass && <span aria-hidden="true" className="ornament el-pip absolute left-1 top-1 !h-[7px] !w-[7px] !shadow-none" />}
      </div>
      <p className="mt-1 line-clamp-2 break-words text-xs font-bold leading-tight text-foreground" title={name}>
        {name}
      </p>
      {tag ? (
        <p className={cn("text-xs font-bold", tagGold ? "text-gold" : "text-muted-foreground")}>{tag}</p>
      ) : (
        level !== undefined && (
          <p className={cn("text-xs tabular-nums", dim ? "text-muted-foreground" : "text-ink-2")}>
            Lv {level}
            {under !== undefined && <span className="sr-only">, under level {under}</span>}
          </p>
        )
      )}
    </>
  );
  if (onSelect) {
    return (
      <li className={cn("min-w-0 text-center", className)}>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={(e) => onSelect(characterKey, e.currentTarget)}
          className={cn(
            "press flex w-full flex-col items-center rounded-sm border bg-background px-1 py-1.5 text-center transition-colors hover:border-gold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            dim ? "border-dashed border-input" : "border-input"
          )}
        >
          <span className="sr-only">Team ideas for </span>
          {content}
        </button>
      </li>
    );
  }
  return <li className={cn("min-w-0 text-center", className)}>{content}</li>;
}

const TILE_GRID = "grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-x-1.5 gap-y-2.5";

/**
 * One element's characters: every ready one, then a link that shows the ones
 * under the level. With none owned it says so.
 */
export function ElementGroup({
  element,
  label,
  ready,
  notReady,
  level,
  heading: Heading = "h4",
  onSelect,
}: {
  /** The element, for its diamond and color; null for a group that isn't an element (special guests) */
  element: string | null;
  label: string;
  ready: EndgameCharacter[];
  notReady: EndgameCharacter[];
  level: number;
  /** One level under the section it sits in: h4 in a half's card, h3 under "Your cast" */
  heading?: "h3" | "h4";
  /** When set, clicking any character tile (ready or under-level) opens team suggestions */
  onSelect?: (characterKey: string, trigger: HTMLElement) => void;
}) {
  const [open, setOpen] = useState(false);
  const shown = open ? [...ready, ...notReady] : ready;
  return (
    <div>
      <Heading className="mb-1.5 flex flex-wrap items-center gap-x-2 text-[13px] font-bold">
        {element ? <ElementPip element={element} /> : <span aria-hidden="true" className="ornament diamond !h-[7px] !w-[7px]" />}
        <span className={element ? ownEntry(ELEMENT_CHIP, element) : "text-foreground"}>{label}</span>
        <span className="font-semibold text-muted-foreground">
          · {ready.length} ready{notReady.length > 0 && `, ${notReady.length} under ${level}`}
        </span>
      </Heading>
      {ready.length + notReady.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">{element ? `You don't own ${/^[AEIOU]/.test(element) ? "an" : "a"} ${element} character yet.` : "You don't own any of them yet."}</p>
      ) : (
        <>
          {shown.length > 0 && (
            <ul className={TILE_GRID}>
              {shown.map((c) => (
                <CharacterTile
                  key={c.key}
                  characterKey={c.key}
                  level={c.level}
                  element={c.element}
                  under={c.level < level ? level : undefined}
                  onSelect={onSelect}
                />
              ))}
            </ul>
          )}
          {notReady.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className="mt-1.5 inline-flex min-h-6 items-center text-[13px] font-bold text-gold underline underline-offset-2"
            >
              {`${open ? "Hide" : "Show"} the ${notReady.length} under level ${level}`}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** When no file covers today: the last one's dates, never shown as current. */
export function NothingOnFile({
  title,
  what,
  last,
  endDayBefore = true,
}: {
  title: string;
  what: string;
  last?: { start: string; end: string };
  /** Subtract one day from `last.end` (true for Abyss/Theater 04:00 resets; false for Stygian's displayed end day) */
  endDayBefore?: boolean;
}) {
  return (
    <section className="frame">
      <h2 className="font-display text-xl font-semibold tracking-[0.02em]">{title}</h2>
      <p className="mt-3 text-pretty border border-dashed border-input p-4 text-sm text-ink-2">
        <span className="font-bold text-foreground">We haven&apos;t added the current {what} yet.</span>
        {last && ` The last one ran ${fileDay(last.start)} to ${fileDay(last.end, endDayBefore)}.`} A new one is added soon after it opens, so check
        back in a day or two.
      </p>
    </section>
  );
}
