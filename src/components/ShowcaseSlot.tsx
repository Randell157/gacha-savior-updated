"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, GripVertical, X } from "lucide-react";
import ArtifactIcon from "@/components/ArtifactIcon";
import { CvMini } from "@/components/ArtifactScore";
import WeaponIcon from "@/components/WeaponIcon";
import type { OfflineLock } from "@/hooks/useOfflineLock";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { activeSets, artifactSetName, type ActiveSet } from "@/lib/genshin/artifactSets";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import type { ShowcaseOptions } from "@/lib/genshin/firestoreStore";
import {
  SLOT_ORDER,
  buildChanges,
  buildGaps,
  critFromArtifacts,
  mainStatShort,
  totalCritValue,
  type BuildChange,
  type BuildGap,
  type BuildSnapshot,
} from "@/lib/genshin/showcaseBuild";
import { formatSlotName } from "@/lib/genshin/stats";
import type { GoodArtifact, GoodCharacter, GoodWeapon } from "@/lib/genshin/types";
import { weaponHref, weaponName } from "@/lib/genshin/weapons";
import { getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

/**
 * With element colors on (Codex): the card takes the element's class, a 3 px edge
 * in its color along the top, and the portrait its glow (an edge on parchment).
 */
const ELEMENT_EDGE = "border-t-[3px] border-t-[color:var(--el)]";
const SLOT_CARD = "border-line bg-card";

function listSlots(slots: string[]): string {
  return slots.length > 1 ? `${slots.slice(0, -1).join(", ")} or ${slots[slots.length - 1]}` : (slots[0] ?? "");
}

function gapText(gap: BuildGap): string {
  switch (gap.kind) {
    case "level":
      return `Level ${gap.level}/90`;
    case "weaponLevel":
      return `Weapon Lv ${gap.level}/90`;
    case "noWeapon":
      return "No weapon";
    case "missingPieces":
      return gap.slots.length === 5 ? "No artifacts" : `No ${listSlots(gap.slots)}`;
    case "leveling":
      return `${gap.count} ${gap.count === 1 ? "piece" : "pieces"} below +20`;
  }
}

/** One change since the previous upload, as the showcase and the upload summary word it. */
export function changeText(change: BuildChange): string {
  switch (change.kind) {
    case "new":
      return "New since your last upload";
    case "level":
      return `Level ${change.from} → ${change.to}`;
    case "constellation":
      return `C${change.from} → C${change.to}`;
    case "talent":
      return `${change.talent} ${change.from} → ${change.to}`;
    case "newWeapon":
      return change.key ? `New weapon: ${weaponName(change.key)}` : "Weapon taken off";
    case "weaponLevel":
      return `Weapon Lv ${change.from} → ${change.to}`;
    case "refinement":
      return `Weapon R${change.from} → R${change.to}`;
    case "totalCv":
      return `Total CV ${change.by > 0 ? "+" : "−"}${Math.abs(change.by)}`;
  }
}

type Passive = { name: string; parts: { text: string; value: boolean }[] } | null;

/** The weapon's passive at its refinement, loaded when first opened so the large weapon data stays off this page. */
function WeaponPassiveButton({ weapon, preview }: { weapon: GoodWeapon; preview: boolean }) {
  const [passive, setPassive] = useState<Passive | undefined>(undefined);
  const name = weaponName(weapon.key);
  return (
    <Popover
      onOpenChange={(open) => {
        if (open && passive === undefined) {
          import("@/lib/genshin/weaponDetails").then((mod) =>
            setPassive(mod.getWeaponPassive(weapon.key, weapon.refinement))
          );
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className="block max-w-full truncate rounded-sm text-left text-xs font-semibold text-foreground underline decoration-dotted underline-offset-[3px] hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`${name}: show its passive`}
        >
          {name}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 text-xs leading-relaxed">
        {passive === undefined ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : passive ? (
          <>
            <p className="text-sm font-semibold text-foreground">{passive.name}</p>
            <p className="mt-1 text-muted-foreground">
              {passive.parts.map((part, i) =>
                part.value ? (
                  <span key={i} className="font-semibold text-gold">
                    {part.text}
                  </span>
                ) : (
                  <span key={i}>{part.text}</span>
                )
              )}
            </p>
            <p className="mt-1 text-muted-foreground">At R{weapon.refinement}</p>
          </>
        ) : (
          <p className="text-muted-foreground">This weapon has no passive.</p>
        )}
        {!preview && (
          <Link
            href={weaponHref(weapon.key)}
            className="mt-2 inline-block font-bold text-gold hover:underline"
          >
            Open the weapon&apos;s page
          </Link>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** A set bonus badge that opens the set's bonus text, like the weapon's passive. */
function SetBonusButton({ set }: { set: ActiveSet }) {
  const full = set.count >= 4;
  const name = artifactSetName(set.setKey);
  const label = `${full ? 4 : 2}-piece · ${name}`;
  const bonuses = [
    { pieces: 2, text: set.info?.twoPiece },
    ...(full ? [{ pieces: 4, text: set.info?.fourPiece }] : []),
  ];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: show the set bonus`}
          className={cn(
            "block max-w-full truncate rounded-sm px-2 py-px text-left text-[11px] font-bold underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            full ? "bg-primary text-primary-foreground" : "border border-line bg-accent text-foreground"
          )}
        >
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 text-xs leading-relaxed">
        <p className="text-sm font-semibold text-foreground">{name}</p>
        {bonuses.map(({ pieces, text }) => (
          <p key={pieces} className="mt-1 text-muted-foreground">
            <span className="font-semibold text-foreground">{pieces}-piece:</span>{" "}
            {text ?? "This set is newer than the site's game data."}
          </p>
        ))}
      </PopoverContent>
    </Popover>
  );
}

export interface SlotMoveProps {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMove: (direction: -1 | 1) => void;
  /** Something is dragged over this card, so it shows where the drop goes */
  dropTarget: boolean;
  dragging: boolean;
  dragHandlers: {
    onDragStart: (e: React.DragEvent) => void;
    onDragEnd: () => void;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: () => void;
    onDrop: (e: React.DragEvent) => void;
  };
}

interface ShowcaseSlotProps {
  index: number;
  character: GoodCharacter & { weapon?: GoodWeapon; artifacts?: GoodArtifact[] };
  options: ShowcaseOptions;
  /** The Traveler's element, picked on their page, since the export doesn't say */
  travelerElement?: string | null;
  /** The previous upload's builds, for "Since your last upload" */
  previousBuilds: BuildSnapshot | null;
  /** The home page sample: no links, since its characters have no pages */
  preview: boolean;
  hidden?: boolean;
  onClear: () => void;
  move: SlotMoveProps;
  lock: OfflineLock;
  /** The slot's character picker */
  children: React.ReactNode;
}

/**
 * One filled showcase slot (option B from `.mockups/showcase-slots.html`, with
 * the additions from `.mockups/showcase-ideas.html`): the portrait beside the
 * name, level, constellation pips and talents, then the weapon, the five
 * pieces and their main stats, Total CV and CRIT from artifacts, the set
 * bonuses, what's still missing and what changed since the previous upload.
 */
export default function ShowcaseSlot({
  index,
  character: char,
  options,
  travelerElement,
  previousBuilds,
  preview,
  hidden,
  onClear,
  move,
  lock,
  children,
}: ShowcaseSlotProps) {
  const name = formatCharacterDisplayName(char.key);
  const element = getCharacterDetails(char.key)?.element ?? travelerElement ?? null;
  const tinted = options.elementColors && element ? ELEMENT_CLASS[element] : undefined;
  const pieces = char.artifacts ?? [];
  const totalCv = totalCritValue(pieces);
  const crit = critFromArtifacts(pieces);
  const sets = activeSets(pieces);
  const gaps = buildGaps(char, char.weapon, pieces);
  const changes = buildChanges(previousBuilds, char, char.weapon, pieces);
  const piece = (slot: string) => pieces.find((p) => p.slotKey === slot);

  const identity = (
    <>
      <div
        className={cn(
          "relative h-16 w-16 flex-none overflow-hidden rounded-br-[10px] border group-hover:border-gold",
          rarityEdge(getCharacterRarity(char.key)),
          tinted ? "el-glow" : "bg-art"
        )}
      >
        <Image
          src={getCharacterPortrait(char.key)}
          alt=""
          fill
          sizes="64px"
          className="object-cover"
          draggable={false}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "/placeholder.svg";
          }}
        />
      </div>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-sm font-bold leading-tight text-foreground group-hover:underline">
          {tinted && (
            <span className="ornament el-pip !h-2 !w-2 !shadow-none" aria-hidden="true" />
          )}
          <span className="truncate">{name}</span>
        </p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          Lv. {char.level} ·
          <span className="inline-flex gap-[3px]" aria-hidden="true" title={`C${char.constellation}`}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <span
                key={n}
                className={cn(
                  "ornament h-[7px] w-[7px] rotate-45 border border-gold",
                  n <= char.constellation ? "bg-gold" : "ornament-hollow"
                )}
              />
            ))}
          </span>
          <span className="sr-only">C{char.constellation}</span>
        </p>
        {char.talent && (
          <p className="mt-0.5 text-xs text-muted-foreground" title="Normal Attack / Skill / Burst">
            Talents{" "}
            <span className="font-semibold text-foreground">
              {char.talent.auto} / {char.talent.skill} / {char.talent.burst}
            </span>
            <span className="sr-only"> (Normal Attack / Skill / Burst)</span>
          </p>
        )}
      </div>
    </>
  );

  const iconButton =
    "rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

  return (
    <div
      className={cn(
        "relative flex flex-col border p-3",
        hidden && "hidden sm:flex",
        SLOT_CARD,
        tinted && cn(tinted, ELEMENT_EDGE),
        move.dragging && "opacity-50",
        move.dropTarget && "outline-dashed outline-2 outline-offset-2 outline-ring"
      )}
      draggable={!lock.offline}
      {...move.dragHandlers}
    >
      <div className="mb-3 flex min-h-6 items-center justify-between gap-1">
        <span className="flex items-center gap-0.5 text-xs font-semibold text-gold">
          <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground" aria-hidden="true" />
          Slot {index + 1}
        </span>
        <span className="flex items-center">
          <button
            type="button"
            onClick={() => move.onMove(-1)}
            disabled={!move.canMoveLeft}
            {...lock.link}
            className={iconButton}
            aria-label={`Move ${name} left`}
            title="Move left"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => move.onMove(1)}
            disabled={!move.canMoveRight}
            {...lock.link}
            className={iconButton}
            aria-label={`Move ${name} right`}
            title="Move right"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClear}
            {...lock.link}
            className={cn(iconButton, "hover:text-danger-text")}
            aria-label={`Clear slot ${index + 1}`}
            title="Clear slot"
          >
            <X className="h-4 w-4" />
          </button>
        </span>
      </div>

      {preview ? (
        <div className="flex items-start gap-3">{identity}</div>
      ) : (
        <Link
          href={`/genshin/characters/${encodeURIComponent(char.key)}`}
          className="group flex items-start gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          title={`View ${name} details`}
          draggable={false}
        >
          {identity}
        </Link>
      )}

      {char.weapon ? (
        <div className="mt-3 flex min-w-0 items-center gap-2">
          <WeaponIcon weaponKey={char.weapon.key} size="sm" />
          <div className="min-w-0">
            <WeaponPassiveButton weapon={char.weapon} preview={preview} />
            <p className="mt-0.5 flex gap-1 text-[11px] font-semibold text-muted-foreground">
              <span className="rounded-sm border border-line px-1.5">Lv {char.weapon.level}</span>
              <span className="rounded-sm border border-line px-1.5">R{char.weapon.refinement}</span>
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="h-9 w-9 rounded-md border border-dashed border-input" aria-hidden="true" />
          No weapon
        </div>
      )}

      <ul className="mt-3 grid grid-cols-5 gap-1" aria-label="Artifacts">
        {SLOT_ORDER.map((slot) => {
          const p = piece(slot);
          return (
            <li key={slot} className="flex flex-col items-center gap-0.5" title={formatSlotName(slot)}>
              {p ? (
                <ArtifactIcon artifact={p} size="xs" />
              ) : (
                <span className="h-7 w-7 rounded-md border border-dashed border-input" aria-hidden="true" />
              )}
              <span className="sr-only">
                {formatSlotName(slot)}: {p ? artifactSetName(p.setKey) : "empty"}
              </span>
              {options.pieceCv &&
                (p ? (
                  <CvMini artifact={p} />
                ) : (
                  <span className="text-[11px] leading-4 text-muted-foreground" aria-hidden="true">
                    –
                  </span>
                ))}
            </li>
          );
        })}
      </ul>

      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground" title="Sands · Goblet · Circlet">
        <span className="sr-only">Main stats, sands, goblet and circlet: </span>
        {(["sands", "goblet", "circlet"] as const).map((slot, i) => {
          const p = piece(slot);
          return (
            <span key={slot}>
              {i > 0 && " · "}
              {p ? (
                <span className="font-semibold text-foreground">{p.mainStatKey ? mainStatShort(p.mainStatKey) : "–"}</span>
              ) : (
                <span>no {slot}</span>
              )}
            </span>
          );
        })}
      </p>

      <p className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-xs text-muted-foreground">Total CV</span>
        <span className="text-lg font-bold tabular-nums text-foreground">{totalCv}</span>
      </p>
      <p
        className="text-[11px] text-muted-foreground"
        title={crit.partial ? "A CRIT main stat below 5★ +20 isn't counted" : undefined}
      >
        From artifacts: CRIT Rate{" "}
        <span className="font-semibold text-foreground">{crit.critRate}%</span> · CRIT DMG{" "}
        <span className="font-semibold text-foreground">{crit.critDMG}%</span>
        {crit.partial && <span aria-hidden="true">*</span>}
        {crit.partial && <span className="sr-only"> (a CRIT main stat below 5★ +20 isn&apos;t counted)</span>}
      </p>

      {sets.length > 0 ? (
        <ul className="mt-2 flex flex-col items-start gap-1" aria-label="Set bonuses">
          {sets.map((set) => (
            <li key={set.setKey} className="max-w-full">
              <SetBonusButton set={set} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">No set bonus</p>
      )}

      <ul className="mt-2 space-y-0.5 text-[11px] text-muted-foreground" aria-label="Still missing">
        {gaps.length > 0 ? (
          gaps.map((gap) => (
            <li key={gap.kind} className="flex items-baseline gap-1.5">
              <span className="ornament ornament-hollow h-1.5 w-1.5 flex-none -translate-y-px rotate-45 border border-gold" aria-hidden="true" />
              {gapText(gap)}
            </li>
          ))
        ) : (
          <li className="flex items-baseline gap-1.5">
            <span className="ornament h-1.5 w-1.5 flex-none -translate-y-px rotate-45 bg-gold" aria-hidden="true" />
            Nothing missing
          </li>
        )}
      </ul>

      {changes.length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] text-muted-foreground">Since your last upload</p>
          <ul className="mt-0.5 flex flex-wrap gap-1">
            {changes.map((change, i) => (
              <li
                key={i}
                className="max-w-full truncate rounded-sm border border-line bg-accent px-2 text-[11px] font-bold text-foreground"
              >
                {changeText(change)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto pt-3">{children}</div>
    </div>
  );
}
