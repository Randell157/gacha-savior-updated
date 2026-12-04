"use client";

import { Fragment } from "react";
import Image from "next/image";
import ArtifactIcon from "@/components/ArtifactIcon";
import { CvChip } from "@/components/ArtifactScore";
import { TALENTS, type BuildCardProps } from "@/components/BuildCardFace";
import { ELEMENT_CHIP, ELEMENT_CLASS, ElementPip } from "@/components/CharacterGameInfo";
import WeaponIcon from "@/components/WeaponIcon";
import { activeSets, artifactSetName } from "@/lib/genshin/artifactSets";
import { FOOTER_HEIGHT, PART_KEYS, cardSize, type FixedShape, type Layout, type PartKey, type Rect } from "@/lib/genshin/buildCardLayout";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import { getSplashArt } from "@/lib/genshin/splashArt";
import { SLOT_ORDER, artifactTotals, mainStatValue, totalCritValue } from "@/lib/genshin/showcaseBuild";
import { formatSlotName, formatStat, formatStatName, isCritStat, isPercentStat } from "@/lib/genshin/stats";
import type { GoodArtifact } from "@/lib/genshin/types";
import { getWeaponPassive, getWeaponStats } from "@/lib/genshin/weaponDetails";
import { weaponName } from "@/lib/genshin/weapons";
import { getCharacterPortrait, getCharacterRarity, rarityEdge, rarityText } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

/** The splash art's soft edges: faded on all four sides (pick 2B, `.mockups/build-card-shapes.html`). */
const SOFT_EDGES =
  "linear-gradient(90deg, transparent, #000 10%, #000 88%, transparent), linear-gradient(transparent, #000 8%, #000 84%, transparent)";

/** From this part width the From artifacts list has two columns of stats. */
const TWO_COLUMN_TOTALS = 250;

/** What a part shows, drawn at its width. Exported for the dialog's measuring. */
export function PartContent({
  part,
  width,
  character: char,
  travelerElement,
}: {
  part: PartKey;
  width: number;
  character: BuildCardProps["character"];
  travelerElement?: string | null;
}) {
  const details = getCharacterDetails(char.key);
  const element = details?.element ?? travelerElement ?? null;
  const rarity = getCharacterRarity(char.key);
  const pieces = char.artifacts ?? [];
  const splash = getSplashArt(char.key);

  switch (part) {
    case "art":
      return splash ? (
        <div className="absolute inset-0">
          <Image
            src={splash}
            alt=""
            fill
            sizes="480px"
            className="object-cover"
            style={{ objectPosition: "50% 18%", maskImage: SOFT_EDGES, WebkitMaskImage: SOFT_EDGES, maskComposite: "intersect", WebkitMaskComposite: "source-in" }}
          />
          {/* The element's color, softly over the art. */}
          <div
            className="absolute inset-0 mix-blend-soft-light"
            style={{ background: "radial-gradient(circle at 50% 65%, color-mix(in srgb, var(--el, transparent) 25%, transparent), transparent 70%)" }}
          />
        </div>
      ) : (
        // No splash art: the portrait in a framed box.
        <div className={cn("relative h-full border border-line", element && ELEMENT_CLASS[element] ? "el-glow" : "bg-art")}>
          <div className={cn("absolute left-1/2 top-1/2 aspect-square w-[62%] max-h-[86%] -translate-x-1/2 -translate-y-1/2 overflow-hidden border-b-[3px]", rarityEdge(rarity))}>
            <Image src={getCharacterPortrait(char.key)} alt="" fill sizes="240px" className="object-cover" />
          </div>
        </div>
      );

    case "cv":
      return (
        <p className="text-right">
          <span className="block font-display text-[1.625rem] font-semibold leading-none tabular-nums text-gold">
            {totalCritValue(pieces)}
          </span>
          <span className="text-[11px] font-bold text-muted-foreground">Total CV</span>
        </p>
      );

    case "name": {
      const talent = char.talent;
      return (
        // A translucent panel, so the name reads wherever the art is moved.
        <div className={cn("px-2.5 py-2", splash && "bg-card/85")}>
          <p className="font-display text-[22px] font-semibold leading-[1.1] tracking-[0.03em] [overflow-wrap:anywhere]">
            {formatCharacterDisplayName(char.key)}
          </p>
          {details?.title && <p className="mt-0.5 text-[13px] font-semibold text-muted-foreground">{details.title}</p>}
          <p className="mt-2 flex flex-wrap gap-[5px] text-[11px] font-bold">
            {element && (
              <span className={cn("inline-flex items-center gap-1.5 border border-line px-[7px]", ELEMENT_CHIP[element])}>
                <ElementPip element={element} />
                {element}
              </span>
            )}
            {details?.weaponType && <span className="border border-line px-[7px] text-ink-2">{details.weaponType}</span>}
            {rarity && <span className={cn("border border-line px-[7px]", rarityText(rarity))}>{rarity}★</span>}
          </p>
          <p className="mt-2 flex items-center gap-[7px] text-muted-foreground">
            Lv. {char.level} ·
            <span className="constellation w-24 [&_i]:!h-2 [&_i]:!w-2" aria-hidden="true">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <Fragment key={n}>
                  {n > 1 && <s />}
                  <i className="ornament" data-on={n <= char.constellation ? "" : undefined} />
                </Fragment>
              ))}
            </span>
            C{char.constellation}
          </p>
          {talent && (
            <dl className="mt-2.5 grid grid-cols-3 border border-line/60">
              {TALENTS.map(({ key, label }, i) => (
                <div key={key} className={cn("flex items-baseline justify-between gap-1 px-2 py-1", i > 0 && "border-l border-line/60")}>
                  <dt className="text-[11px] text-muted-foreground">{key === "auto" ? "Attack" : label}</dt>
                  <dd className="font-display text-[17px] font-semibold tabular-nums text-gold">{talent[key]}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      );
    }

    case "weapon": {
      const weapon = char.weapon;
      const stats = weapon ? getWeaponStats(weapon.key, weapon.level, weapon.ascension ?? 0) : null;
      const passive = weapon ? getWeaponPassive(weapon.key, weapon.refinement) : null;
      return (
        <section>
          <PartTitle>Weapon</PartTitle>
          {weapon ? (
            <>
              <div className="flex items-center gap-2.5">
                <WeaponIcon weaponKey={weapon.key} size="card" />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-gold">{weaponName(weapon.key)}</p>
                  <p className="text-[12px] text-muted-foreground">
                    Lv {weapon.level} · R{weapon.refinement}
                    {stats && ` · Base ATK ${stats.baseAtk}`}
                    {stats?.substat && ` · ${stats.substat.name} ${stats.substat.value}`}
                  </p>
                </div>
              </div>
              {passive && (
                <p className="mt-1.5 text-[12px] text-ink-2">
                  <span className="font-bold text-foreground">{passive.name}:</span>{" "}
                  {passive.parts.map((p, i) =>
                    p.value ? (
                      <span key={i} className="font-bold text-gold">
                        {p.text}
                      </span>
                    ) : (
                      <span key={i}>{p.text}</span>
                    )
                  )}
                </p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">No weapon</p>
          )}
        </section>
      );
    }

    case "sets": {
      // Names only, such as "4-piece Golden Troupe": the effects are the same for everyone.
      const sets = activeSets(pieces);
      return (
        <section>
          <PartTitle>Set bonuses</PartTitle>
          {sets.length > 0 ? (
            <p className="flex flex-wrap gap-[5px] text-[11px] font-bold">
              {sets.map((set) => (
                <span key={set.setKey} className="border border-line px-[7px] text-ink-2">
                  {set.count >= 4 ? 4 : 2}-piece {artifactSetName(set.setKey)}
                </span>
              ))}
            </p>
          ) : (
            <p className="text-[12px] text-muted-foreground">{pieces.length > 0 ? "No set bonus" : "No artifacts"}</p>
          )}
        </section>
      );
    }

    case "totals": {
      const totals = artifactTotals(pieces);
      return (
        <section>
          <PartTitle>From artifacts</PartTitle>
          {totals.stats.length > 0 ? (
            <>
              <dl className={cn("grid gap-x-2.5 text-[12px]", width >= TWO_COLUMN_TOTALS ? "grid-cols-[1fr_auto_1fr_auto]" : "grid-cols-[1fr_auto]")}>
                {totals.stats.map(({ key, value }) => {
                  const crit = key === "critRate_" || key === "critDMG_";
                  return (
                    <div key={key} className="contents">
                      <dt className={crit ? "font-bold text-foreground" : "text-muted-foreground"}>{formatStatName(key)}</dt>
                      <dd className={cn("text-right tabular-nums", crit && "font-bold")}>
                        {isPercentStat(key) ? `${value}%` : Math.round(value).toLocaleString("en-US")}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <p className="mt-1 text-[10.5px] text-muted-foreground">
                The five pieces only, at +20. Not the in-game total.
                {totals.partial && " A main stat below 5★ +20 isn't counted."}
              </p>
            </>
          ) : (
            <p className="text-[12px] text-muted-foreground">No artifacts</p>
          )}
        </section>
      );
    }

    case "pieces":
      return (
        <section>
          <PartTitle>Artifacts</PartTitle>
          <div className="grid gap-1">
            {SLOT_ORDER.map((slot) => {
              const piece = pieces.find((p) => p.slotKey === slot);
              return piece ? (
                <CompactPiece key={slot} piece={piece} />
              ) : (
                <p key={slot} className="border border-dashed border-input px-2 py-1.5 text-[11px] text-muted-foreground">
                  No {formatSlotName(slot).split(" ")[0].toLowerCase()}
                </p>
              );
            })}
          </div>
        </section>
      );
  }
}

function PartTitle({ children }: { children: React.ReactNode }) {
  return <p className="section-title mb-1.5 text-[14px] leading-[1.35]">{children}</p>;
}

/** One piece, compact: icon, slot and main stat, substats wrapping in small text, CV. */
function CompactPiece({ piece }: { piece: GoodArtifact }) {
  const main = piece.mainStatKey ? mainStatValue(piece) : null;
  return (
    <div className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-start gap-x-2 border border-line/70 bg-background/80 px-2 py-1.5">
      <ArtifactIcon artifact={piece} size="card" />
      <div className="min-w-0">
        <p className="whitespace-nowrap text-[12px] font-bold">
          <span className="mr-1 text-[11px] text-gold">{formatSlotName(piece.slotKey).split(" ")[0]}</span>
          {piece.mainStatKey && (main === null ? formatStatName(piece.mainStatKey) : formatStat(piece.mainStatKey, main))}
        </p>
        <ul className="mt-px flex flex-wrap gap-x-2 text-[10.5px] text-muted-foreground">
          {piece.substats.map((s, i) => (
            <li key={i} className={cn("whitespace-nowrap", isCritStat(s.key) && "font-semibold text-ink-2")}>
              {formatStat(s.key, s.value)}
            </li>
          ))}
        </ul>
      </div>
      <CvChip artifact={piece} className="text-[10.5px]" />
    </div>
  );
}

/**
 * One of the four fixed shapes: the seven parts placed by `layout` on a card of the
 * shape's size, the art behind the rest, and the footer along the bottom. `renderPart`
 * lets the save dialog's preview wrap each part for Arrange; by default a part is a
 * plain box. `children` go on top (Arrange's guide lines).
 */
export default function BuildCardShaped({
  character,
  travelerElement,
  shape,
  layout,
  cardRef,
  renderPart,
  className,
  children,
}: {
  character: BuildCardProps["character"];
  travelerElement?: string | null;
  shape: FixedShape;
  layout: Layout;
  cardRef?: React.Ref<HTMLDivElement>;
  renderPart?: (part: PartKey, rect: Rect, content: React.ReactNode) => React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  const { width, height } = cardSize(shape);
  const element = getCharacterDetails(character.key)?.element ?? travelerElement ?? null;
  return (
    <div
      ref={cardRef}
      data-build-shape={shape}
      className={cn(
        "relative overflow-hidden border border-line bg-card text-[13px] leading-[1.35] text-foreground",
        element && ELEMENT_CLASS[element],
        className
      )}
      style={{ width, height }}
    >
      {PART_KEYS.map((part) => {
        const rect = layout[part];
        const content = <PartContent part={part} width={rect.w} character={character} travelerElement={travelerElement} />;
        return renderPart ? (
          <Fragment key={part}>{renderPart(part, rect, content)}</Fragment>
        ) : (
          <div
            key={part}
            className={cn("absolute overflow-hidden", part === "art" ? "z-0" : "z-[1]")}
            style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
          >
            {content}
          </div>
        );
      })}
      <div
        className="absolute z-[1] flex justify-between text-[10.5px] text-muted-foreground"
        style={{ left: 18, width: width - 36, top: height - FOOTER_HEIGHT }}
      >
        <span className="font-display text-[12px] font-semibold tracking-[0.08em]">Gacha Savior</span>
        <span>Game artwork © HoYoverse</span>
      </div>
      {children}
    </div>
  );
}
