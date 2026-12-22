"use client";

import { Fragment, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ArtifactSetBonuses from "@/components/ArtifactSetBonuses";
import ArtifactSlotCard from "@/components/ArtifactSlotCard";
import { ELEMENT_CHIP, ELEMENT_CLASS, ElementPip } from "@/components/CharacterGameInfo";
import WeaponIcon from "@/components/WeaponIcon";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import { getSplashArt } from "@/lib/genshin/splashArt";
import { SLOT_ORDER, artifactTotals, totalCritValue } from "@/lib/genshin/showcaseBuild";
import { formatSlotName, formatStatName, isPercentStat } from "@/lib/genshin/stats";
import type { GoodArtifact, GoodCharacter, GoodWeapon } from "@/lib/genshin/types";
import { getWeaponPassive, getWeaponStats } from "@/lib/genshin/weaponDetails";
import { weaponHref, weaponName } from "@/lib/genshin/weapons";
import { getCharacterPortrait, getCharacterRarity, rarityEdge, rarityText } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

export const TALENTS = [
  { key: "auto", label: "Normal Attack" },
  { key: "skill", label: "Skill" },
  { key: "burst", label: "Burst" },
] as const;

export interface BuildCardProps {
  character: GoodCharacter & { weapon?: GoodWeapon; artifacts?: GoodArtifact[] };
  /** The small label above the card, such as "Featured · slot 1 of Main team" */
  label: string;
  /** Bold character name shown before `label`, separated by " · " */
  labelLead?: string;
  travelerElement?: string | null;
  /** The home page sample: no links, since its characters have no pages */
  preview?: boolean;
  /** Turn off character and weapon links without preview's other effects (public profiles) */
  noLinks?: boolean;
  /** Draw the Codex double frame explicitly; defaults to `headingLevel === 4 && !preview` */
  framed?: boolean;
  /** The name's heading level, so headings don't skip: 2 on /u/[username], 3 on overview/dialog, 4 under Featured */
  headingLevel?: 2 | 3 | 4;
}

/**
 * The saved picture's width in CSS pixels (2,400 px at pixelRatio 2): wide
 * enough that the artifact cards' "5★ · Lv. 20" stays on one line.
 */
export const SAVE_WIDTH = 1200;

/**
 * The card itself, the build card on the page and the "Full" saved picture. `wide`
 * fixes the three-column layout whatever the screen size (the saved picture and its
 * preview); otherwise it follows the breakpoints. `saveButton` sits beside Total CV.
 */
export default function BuildCardFace({
  character: char,
  label,
  labelLead,
  travelerElement,
  preview = false,
  noLinks = false,
  framed,
  headingLevel = 3,
  wide = false,
  cardRef,
  saveButton,
}: BuildCardProps & {
  wide?: boolean;
  cardRef?: React.Ref<HTMLDivElement>;
  saveButton?: React.ReactNode;
}) {
  const NameHeading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const SectionHeading = `h${headingLevel + 1}` as "h3" | "h4" | "h5";
  const plainNames = preview || noLinks;
  const useFrame = framed ?? (headingLevel === 4 && !preview);
  const name = formatCharacterDisplayName(char.key);
  const details = getCharacterDetails(char.key);
  const element = details?.element ?? travelerElement ?? null;
  const rarity = getCharacterRarity(char.key);
  const pieces = char.artifacts ?? [];
  const totals = artifactTotals(pieces);
  const weapon = char.weapon;
  const talent = char.talent;
  const weaponStats = weapon ? getWeaponStats(weapon.key, weapon.level, weapon.ascension ?? 0) : null;
  const passive = weapon ? getWeaponPassive(weapon.key, weapon.refinement) : null;
  // Layout "B" from `.mockups/build-card-splash.html`, with the portrait above the name (option 1 of
  // `.mockups/build-card-b.html`): the splash art fills the third column and the five pieces move to a
  // row across the bottom. A character without splash art keeps the three-column card.
  const splash = getSplashArt(char.key);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  return (
      <div
        ref={cardRef}
        // Codex (`.mockups/pages2.html`): a double frame in the character's element on the overview.
        // In the dialog and inside the home page's framed sample it's a plain panel, since a frame
        // belongs on the parchment (its corner diamonds are cut from the ground color).
        className={cn(
          useFrame ? "frame !p-0" : "border border-line bg-card",
          element && ELEMENT_CLASS[element]
        )}
      >
        <div
          className={cn(
            "mx-3 flex flex-wrap items-center justify-between gap-3 border-b border-line/60 pb-3.5 pt-5",
            wide ? "px-3" : "px-1 sm:px-3"
          )}
        >
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-bold text-muted-foreground">
            {element && <ElementPip element={element} />}
            <span className="min-w-0 break-words">
              {labelLead && (
                <>
                  <strong className="text-foreground">{labelLead}</strong>
                  {" · "}
                </>
              )}
              {label}
            </span>
          </p>
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-3">
            {saveButton}
            <p className="text-right">
              <span className="block font-display text-[1.625rem] font-semibold leading-none tabular-nums text-gold">
                {totalCritValue(pieces)}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">Total CV</span>
            </p>
          </div>
        </div>

        <div
          className={cn(
            "grid gap-6",
            wide ? "grid-cols-[230px_270px_minmax(0,1fr)] p-5" : "p-4 sm:p-5 xl:grid-cols-[230px_270px_minmax(0,1fr)]"
          )}
        >
          {/* The character */}
          <div className={wide ? "block" : "flex flex-wrap gap-4 xl:block"}>
            <div
                className={cn(
                  "relative flex-none overflow-hidden rounded-br-[14px] border",
                  wide ? "h-40 w-40" : "h-32 w-32 xl:h-40 xl:w-40",
                  rarityEdge(rarity),
                  element && ELEMENT_CLASS[element] ? "el-glow" : "bg-art"
                )}
              >
                <Image
                  src={failedKey === char.key ? "/placeholder.svg" : getCharacterPortrait(char.key)}
                  alt=""
                  fill
                  sizes="160px"
                  className="object-cover"
                  onError={() => setFailedKey(char.key)}
                />
              </div>
            <div className="min-w-0 flex-1">
              <NameHeading
                className={cn(
                  "font-display text-[1.625rem] font-semibold leading-tight tracking-[0.03em] text-foreground",
                  wide ? "mt-3" : "xl:mt-3"
                )}
              >
                {plainNames ? (
                  name
                ) : (
                  <Link href={`/genshin/characters/${encodeURIComponent(char.key)}`} className="hover:underline">
                    {name}
                  </Link>
                )}
              </NameHeading>
              {details?.title && (
                <p className="mt-0.5 text-sm font-semibold text-muted-foreground">{details.title}</p>
              )}
              <p className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-bold">
                {element && (
                  <span className={cn("inline-flex items-center gap-1.5 rounded-sm border border-line px-2 py-px", ELEMENT_CHIP[element])}>
                    <ElementPip element={element} />
                    {element}
                  </span>
                )}
                {details?.weaponType && (
                  <span className="rounded-sm border border-line px-2 py-px text-ink-2">{details.weaponType}</span>
                )}
                {rarity && (
                  <span className={cn("rounded-sm border border-line px-2 py-px", rarityText(rarity))}>{rarity}★</span>
                )}
              </p>
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                Lv. {char.level} ·
                <span className="constellation w-[7.5rem] [&_i]:!h-2.5 [&_i]:!w-2.5" aria-hidden="true">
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
                <dl className="mt-3 space-y-1.5">
                  {TALENTS.map(({ key, label: talentLabel }) => (
                    <div
                      key={key}
                      className="flex items-baseline justify-between gap-2 border-t border-line/45 pt-1.5"
                    >
                      <dt className="min-w-0 text-xs text-muted-foreground">
                        {talentLabel}
                        {details?.talents?.[key] && (
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {details.talents[key]}
                          </span>
                        )}
                      </dt>
                      <dd className="font-display text-xl font-semibold tabular-nums text-gold">
                        {talent[key]}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>

          {/* The weapon, set bonuses and what the pieces add up to */}
          <div className="min-w-0 space-y-5 text-[13px]">
            <section>
              <SectionHeading className="section-title mb-2 text-[15px]">Weapon</SectionHeading>
              {weapon ? (
                <>
                  <div className="flex items-center gap-3">
                    <WeaponIcon weaponKey={weapon.key} size="md" />
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-foreground">
                        {plainNames ? (
                          weaponName(weapon.key)
                        ) : (
                          <Link href={weaponHref(weapon.key)} className="text-gold hover:underline">
                            {weaponName(weapon.key)}
                          </Link>
                        )}
                      </p>
                      <p className="text-muted-foreground">
                        Lv {weapon.level} · R{weapon.refinement}
                        {weaponStats && ` · Base ATK ${weaponStats.baseAtk}`}
                        {weaponStats?.substat && ` · ${weaponStats.substat.name} ${weaponStats.substat.value}`}
                      </p>
                    </div>
                  </div>
                  {passive && (
                    <p className="mt-2 leading-relaxed text-ink-2">
                      <span className="font-bold text-foreground">{passive.name}:</span>{" "}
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
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">No weapon</p>
              )}
            </section>

            <section>
              <SectionHeading className="section-title mb-2 text-[15px]">
                Set bonuses
              </SectionHeading>
              {pieces.length > 0 ? (
                <ArtifactSetBonuses pieces={pieces} className="text-xs" />
              ) : (
                <p className="text-muted-foreground">No artifacts</p>
              )}
            </section>

            {totals.stats.length > 0 && (
              <section>
                <SectionHeading className="section-title mb-2 text-[15px]">
                  From artifacts
                </SectionHeading>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
                  {totals.stats.map(({ key, value }) => {
                    const crit = key === "critRate_" || key === "critDMG_";
                    const shown = isPercentStat(key) ? `${value}%` : `${Math.round(value)}`;
                    return (
                      <div key={key} className="contents">
                        <dt className={crit ? "font-semibold text-foreground" : "text-muted-foreground"}>
                          {formatStatName(key)}
                        </dt>
                        <dd className={cn("text-right tabular-nums", crit ? "font-semibold text-foreground" : "text-foreground")}>
                          {shown}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                  The five pieces only: main stats at +20 and substats. Not the in-game total, which adds the
                  character, weapon and buffs.
                  {totals.partial && " A main stat below 5★ +20 isn't counted."}
                </p>
              </section>
            )}
          </div>

          {/* The splash art: the third column beside the character and weapon; on top when stacked. Any shape fits inside. */}
          {splash && (
            <div
              className={cn(
                "relative w-full overflow-hidden",
                element && ELEMENT_CLASS[element] ? "el-glow" : "bg-art",
                // The saved picture's splash art has no border (step 7); the card on the page keeps it.
                wide ? "min-h-[560px]" : "order-first h-[300px] border border-line sm:h-[380px] xl:order-none xl:h-auto xl:min-h-[560px]"
              )}
            >
              <Image src={splash} alt="" fill sizes="(min-width: 1280px) 520px, 100vw" className="object-contain" />
            </div>
          )}

          {/* The pieces */}
          <section className={cn("min-w-0", splash && (wide ? "col-span-3" : "xl:col-span-3"))}>
            <SectionHeading className="section-title mb-2 text-[15px]">Artifacts</SectionHeading>
            <div
              className={cn(
                "grid gap-2.5",
                splash
                  ? wide
                    ? "grid-cols-5"
                    : "grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"
                  : wide
                    ? "grid-cols-3"
                    : "grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3"
              )}
            >
              {SLOT_ORDER.map((slot) => {
                const piece = pieces.find((p) => p.slotKey === slot);
                return piece ? (
                  <ArtifactSlotCard key={slot} artifact={piece} showMainValue />
                ) : (
                  <div
                    key={slot}
                    className="flex min-h-28 items-center justify-center border border-dashed border-input text-xs text-muted-foreground"
                  >
                    No {formatSlotName(slot).split(" ")[0].toLowerCase()}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <p
          className={cn(
            "flex flex-wrap justify-between gap-2 pb-3 text-[11px] text-muted-foreground",
            wide ? "px-5" : "px-4 sm:px-5"
          )}
        >
          <span>Gacha Savior</span>
          <span>Game artwork © HoYoverse</span>
        </p>
      </div>
  );
}
