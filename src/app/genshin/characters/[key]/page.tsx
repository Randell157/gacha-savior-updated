"use client";

import { Fragment, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCharacterExtras } from "@/hooks/useCharacterExtras";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import OfflineNote from "@/components/OfflineNote";
import { useRememberedState } from "@/hooks/useRememberedState";
import { Button } from "@/components/ui/button";
import GenshinShell from "@/components/GenshinShell";
import WeaponIcon from "@/components/WeaponIcon";
import ArtifactSetBonuses from "@/components/ArtifactSetBonuses";
import ArtifactSlotCard from "@/components/ArtifactSlotCard";
import { CharacterScoreBox, usableScoreMode } from "@/components/CharacterScore";
import { BaseStats, ChooseElementHint, ConstellationPicker, MarkedText, TalentKindLabel, TalentText } from "@/components/CharacterExtras";
import CharacterGameInfo, { CharacterLore, characterFacts, ELEMENT_CLASS, Stars } from "@/components/CharacterGameInfo";
import CharacterStepper from "@/components/CharacterStepper";
import CharacterPlan from "@/components/CharacterPlan";
import CharacterNotes from "@/components/CharacterNotes";
import FavoriteStar from "@/components/FavoriteStar";
import OwnedSince from "@/components/OwnedSince";
import BuildCard from "@/components/BuildCard";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ChevronRight, IdCard } from "lucide-react";
import RequireAuth from "@/components/RequireAuth";
import { QuickViewBody } from "@/components/CharacterQuickView";
import SignedOutBanner from "@/components/SignedOutBanner";
import WeaponPassive from "@/components/WeaponPassive";
import { cn, formatCharacterDisplayName, safeDecode } from "@/lib/utils";
import { buildEquipmentIndex, ownedCharacterKey } from "@/lib/genshin/equipment";
import { weaponHref, weaponName } from "@/lib/genshin/weapons";
import { getWeaponRarity, getWeaponStats } from "@/lib/genshin/weaponDetails";
import { getCharacterDetails, isTraveler } from "@/lib/genshin/characterDetails";
import { getSplashArt } from "@/lib/genshin/splashArt";
import { scoreBuild, type ScoreMode } from "@/lib/genshin/characterScore";
import { getSubstatWeights } from "@/lib/genshin/substatWeights";
import { TALENT_KINDS, type GameText } from "@/lib/genshin/characterExtras";
import { getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import type { GoodArtifact, GoodCharacter, GoodWeapon } from "@/lib/genshin/types";

const SLOT_ORDER = ["flower", "plume", "sands", "goblet", "circlet"];

const PANEL = "border border-line bg-card p-5 sm:p-6";

export default function CharacterDetailPage() {
  return (
    // Signed out, the page shows the character's game info under the log-in banner.
    <RequireAuth skeleton="detail" signedOut={<CharacterDetail signedOut />}>
      <CharacterDetail />
    </RequireAuth>
  );
}

function CharacterDetail({ signedOut = false }: { signedOut?: boolean }) {
  const params = useParams();
  const rawKey = typeof params.key === "string" ? params.key : "";
  const urlKey = safeDecode(rawKey);
  const { data: genshinData, travelerElement } = useGenshinData();
  // A weapon held by "Traveler" links here as /Traveler even when the export calls
  // the character "TravelerAnemo", so any Traveler key opens the Traveler you own.
  const characterKey = useMemo(
    () => (genshinData ? ownedCharacterKey(urlKey, genshinData.characters.map((c) => c.key)) : urlKey),
    [genshinData, urlKey]
  );

  const character = useMemo(() => {
    return genshinData?.characters.find((c) => c.key === characterKey) ?? null;
  }, [genshinData, characterKey]);

  const equipment = useMemo(
    () => (genshinData ? buildEquipmentIndex(genshinData).get(characterKey) : undefined),
    [genshinData, characterKey]
  );
  const weapon = equipment?.weapon ?? null;
  const artifacts = equipment?.artifacts ?? [];

  const displayName = formatCharacterDisplayName(characterKey);
  if (!character) {
    // A character in the game data (design "A" from `.mockups/unowned-pages.html`):
    // its game info, as the roster's quick view shows it, under a banner or a note.
    if (getCharacterDetails(characterKey)) {
      return (
        <GenshinShell title={displayName} sideArt={false}>
          {signedOut ? (
            <SignedOutBanner>Log in to see your own build and plan for {displayName} here.</SignedOutBanner>
          ) : (
            <p className="mb-6 border border-line bg-background px-4 py-3 text-sm text-ink-2">
              You don&apos;t have {displayName} in your latest upload, so this is the game&apos;s own information.
            </p>
          )}
          <div className="space-y-5">
            <QuickViewBody characterKey={characterKey} name={displayName} footer={false} stats={false} />
          </div>
        </GenshinShell>
      );
    }
    return (
      <GenshinShell title={displayName} sideArt={false}>
        <p className="text-muted-foreground">
          {signedOut ? "There's no character by that name." : "You don't have this character in your latest upload."}
        </p>
        <div className="mt-8">
          <Button asChild>
            <Link href="/genshin/characters">Back to Characters</Link>
          </Button>
        </div>
      </GenshinShell>
    );
  }

  return (
    <GenshinShell
      sideArt={false}
      title={displayName}
      titleAside={<FavoriteStar key={`star-${characterKey}`} characterKey={character.key} name={displayName} />}
      panel="ground"
      actions={
        <>
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button" variant="outline">
                <IdCard className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Build card
              </Button>
            </DialogTrigger>
            {/* Wide enough for the card's three columns; scrolls on short screens. */}
            <DialogContent aria-describedby={undefined} className="max-h-[90vh] max-w-6xl overflow-y-auto p-4 sm:p-6">
              <DialogTitle>{displayName}&apos;s build</DialogTitle>
              <BuildCard
                character={{ ...character, weapon: weapon ?? undefined, artifacts }}
                label="Build card"
                travelerElement={travelerElement}
              />
            </DialogContent>
          </Dialog>
          <CharacterStepper data={genshinData} characterKey={characterKey} />
        </>
      }
    >
      <div>
        <div className="space-y-6">
          {/*
            The build first (design "A" from `.mockups/character-page-order.html`, critique of
            2026-12-17): profile and build strip, then the gear, then notes; the game's own text
            (talents, constellations, story) after that, closed, then the plan.
          */}
          <ProfileCard character={character} name={displayName} />
          <WeaponPanel weapon={weapon} />
          <ArtifactsPanel artifacts={artifacts} characterKey={character.key} name={displayName} />
          <CharacterNotes key={`notes-${characterKey}`} characterKey={character.key} name={displayName} />
          <FromTheGame key={`game-${characterKey}`} character={character} />
          <CharacterPlan key={characterKey} character={character} name={displayName} />
        </div>
        {/* Where you finish reading, so the next character is one press away. */}
        <div className="mt-8 empty:hidden">
          <CharacterStepper data={genshinData} characterKey={characterKey} label="Previous and next character" />
        </div>
      </div>
    </GenshinShell>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-sm border border-line px-2 py-px text-[13px] text-ink-2">
      {children}
    </span>
  );
}

function PanelHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 section-title">{children}</h2>;
}

/**
 * Portrait with base stats, the character's game info, then their build:
 * the strip of big numbers. On phones the splash art waits behind a button, so the gear comes sooner.
 */
function ProfileCard({ character, name }: { character: GoodCharacter; name: string }) {
  const [imageError, setImageError] = useState(false);
  const [showArt, setShowArt] = useState(false);
  const rarity = getCharacterRarity(character.key);
  const { travelerElement, setTravelerElement, shownSaveFailed } = useGenshinData();
  const lock = useOfflineLock();
  const extras = useCharacterExtras(character.key, travelerElement, character.level, character.ascension ?? 0);
  const splash = getSplashArt(character.key);
  // The element behind the art: a glow at night, an edge on parchment. The Traveler's is the one chosen.
  const element = isTraveler(character.key) ? travelerElement : getCharacterDetails(character.key)?.element;
  const elementClass = (element && ELEMENT_CLASS[element]) || "";
  return (
    <section aria-label={`About ${name}`} className={cn("frame", elementClass)}>
      {/*
        Splash art: from `lg` up it takes the right 38% and runs beside the info and the numbers,
        420 px tall, with the numbers in one row (made smaller than `.mockups/splash-size.html`'s 51% and
        540 px in design "A" of `.mockups/character-page-order.html`, so the gear starts on the first screen);
        below `lg` it sits between the info and the numbers, 440 px tall on tablets, and on phones it opens from a button.
      */}
      <div
        className={cn(
          "grid grid-cols-1 gap-x-6 gap-y-5",
          splash && "lg:grid-cols-[minmax(0,1fr)_38%] lg:grid-rows-[auto_1fr]"
        )}
      >
      <div className="flex min-w-0 flex-row items-start gap-4 sm:gap-6 lg:col-start-1 lg:row-start-1">
        <div className="shrink-0">
          <div
            className={cn(
              "relative h-20 w-20 overflow-hidden rounded-br-[14px] border sm:h-44 sm:w-44",
              rarityEdge(rarity),
              elementClass ? "el-glow" : "bg-art"
            )}
          >
            <Image
              src={imageError ? "/placeholder.svg" : getCharacterPortrait(character.key)}
              alt=""
              fill
              sizes="(min-width: 640px) 176px, 80px"
              className="object-cover"
              priority
              onError={() => setImageError(true)}
            />
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <CharacterGameInfo
            characterKey={character.key}
            travelerElement={travelerElement}
            onTravelerElement={setTravelerElement}
            ownedSince={<OwnedSince characterKey={character.key} />}
            lore={false}
            lock={lock}
          />
          {isTraveler(character.key) && <OfflineNote lock={lock} />}
          {isTraveler(character.key) && shownSaveFailed && (
            <p role="alert" className="text-sm text-danger-text">
              Couldn&apos;t save that change, so it was put back. Check your connection and try again.
            </p>
          )}
        </div>
      </div>
      {splash && (
        // A fixed height, so the page doesn't jump when it loads; any shape fits inside.
        // Phones show it once "Show splash art" is pressed (under the strip).
        <div
          id="character-splash"
          className={cn(
            "relative h-[270px] w-full overflow-hidden border border-line sm:block sm:h-[440px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[420px]",
            showArt ? "block" : "hidden",
            elementClass ? "el-glow" : "bg-art"
          )}
        >
          <Image
            src={splash}
            alt=""
            fill
            sizes="(min-width: 1024px) 480px, 100vw"
            className="object-contain"
          />
        </div>
      )}
      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <BuildStrip character={character} talents={extras.talents} />
        <div className="mt-3">
          <BaseStats stats={extras.stats} level={character.level} loading={extras.loading} variant="inline" />
        </div>
        {splash && (
          <button
            type="button"
            aria-expanded={showArt}
            aria-controls="character-splash"
            onClick={() => setShowArt(!showArt)}
            className="mt-3 inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
          >
            <ChevronRight
              aria-hidden="true"
              className={cn("h-4 w-4 transition-transform duration-150 ease-out-strong motion-reduce:transition-none", showArt && "rotate-90")}
            />
            {showArt ? "Hide splash art" : "Show splash art"}
          </button>
        )}
      </div>
      </div>
      {isTraveler(character.key) && !travelerElement && (
        <div className="mt-3">
          <ChooseElementHint />
        </div>
      )}
    </section>
  );
}

const FOLD_SUMMARY =
  "flex cursor-pointer list-none items-baseline gap-2.5 rounded-sm py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden";

/** One closed section of "From the game": a gold arrow, a name, and a one-line preview. */
function FoldRow({ title, preview, children }: { title: string; preview?: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group border-t border-line/45 first-of-type:border-t-0">
      <summary className={FOLD_SUMMARY}>
        <ChevronRight
          aria-hidden="true"
          className="h-4 w-4 shrink-0 self-center text-gold transition-transform duration-150 ease-out-strong group-open:rotate-90 motion-reduce:transition-none"
        />
        <span className="shrink-0 font-bold text-foreground">{title}</span>
        {preview && <span className="min-w-0 truncate text-sm text-muted-foreground group-open:hidden max-sm:hidden">{preview}</span>}
      </summary>
      <div className="pb-4 pl-6">{children}</div>
    </details>
  );
}

/**
 * The game's own text, under the gear and closed until pressed: every talent's
 * description, the constellations (C0 to C6, as before), and the story and facts.
 */
function FromTheGame({ character }: { character: GoodCharacter }) {
  const { travelerElement } = useGenshinData();
  const extras = useCharacterExtras(character.key, travelerElement, character.level, character.ascension ?? 0);
  const hasLore = !!getCharacterDetails(character.key)?.description || characterFacts(character.key).length > 0;
  const talents = extras.talents;
  const constellations = extras.constellations;
  if (!talents && !constellations && !hasLore && !extras.loading) return null;
  return (
    <section className={PANEL}>
      <PanelHeading>From the game</PanelHeading>
      {talents && (
        <FoldRow title="Talents" preview={talents.map((talent) => talent.name).join(" · ")}>
          <dl className="space-y-3 text-sm">
            {talents.map((talent, i) => (
              <div key={TALENT_KINDS[i]}>
                <dt className="font-semibold text-foreground">
                  {talent.name}
                  <span className="ml-2 text-xs font-semibold text-gold">{TALENT_KINDS[i]}</span>
                </dt>
                <dd className="mt-1 max-w-4xl whitespace-pre-line text-muted-foreground">
                  <MarkedText text={talent.text} />
                </dd>
              </div>
            ))}
          </dl>
        </FoldRow>
      )}
      {(extras.loading || constellations) && (
        <FoldRow
          title="Constellations"
          preview={
            <span className="inline-flex items-center gap-2.5 align-middle">
              <span className="constellation w-32 [&_i]:!h-2.5 [&_i]:!w-2.5" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <Fragment key={i}>
                    {i > 0 && <s />}
                    <i data-on={i < character.constellation ? "" : undefined} />
                  </Fragment>
                ))}
              </span>
              {character.constellation} of 6 unlocked
            </span>
          }
        >
          <ConstellationPicker constellations={constellations} loading={extras.loading} owned={character.constellation} bare />
        </FoldRow>
      )}
      {hasLore && (
        <FoldRow title="Story" preview={getCharacterDetails(character.key)?.description}>
          <CharacterLore characterKey={character.key} />
        </FoldRow>
      )}
    </section>
  );
}

/** The talents' names on phones, where the three sit side by side. */
const TALENT_SHORT = ["Normal Atk", "Skill", "Burst"];
const BIG_NUMBER = "font-display text-3xl font-semibold tabular-nums text-gold";
const STRIP_BORDER = "border-line/60";

/**
 * Level, constellation, ascension and the three talents in one strip (one row from `lg` up, the
 * talents under the first three below that). Pressing a talent opens its description.
 */
function BuildStrip({ character, talents }: { character: GoodCharacter; talents: GameText[] | null }) {
  const [open, setOpen] = useState<number | null>(null);
  const names = getCharacterDetails(character.key)?.talents;
  const levels = character.talent;
  const row = levels
    ? [
        { level: levels.auto, name: talents?.[0].name ?? names?.auto },
        { level: levels.skill, name: talents?.[1].name ?? names?.skill },
        { level: levels.burst, name: talents?.[2].name ?? names?.burst },
      ]
    : [];
  const stats = [
    { label: "Level", value: character.level },
    { label: "Const.", spoken: "Constellation", value: `C${character.constellation}` },
    { label: "Ascension", value: character.ascension ?? "—" },
  ];
  const openTalent = open !== null ? talents?.[open] : null;
  return (
    <>
      <div
        className="grid grid-cols-3 overflow-hidden border border-line bg-background lg:grid-cols-[repeat(3,minmax(0,0.7fr))_repeat(3,minmax(0,1.2fr))]"
      >
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className={cn(
              "flex flex-col items-center justify-between gap-1 px-2 py-3 text-center",
              i > 0 && "border-l",
              STRIP_BORDER
            )}
          >
            <p className="text-xs font-semibold text-muted-foreground">
              {stat.spoken ? (
                <>
                  <span aria-hidden="true">{stat.label}</span>
                  <span className="sr-only">{stat.spoken}</span>
                </>
              ) : (
                stat.label
              )}
            </p>
            <p className={BIG_NUMBER}>{stat.value}</p>
          </div>
        ))}
        {row.map((talent, i) => {
          // Phones: three across under the first three, names left out; tablets: a row each.
          const cell = cn(
            "col-span-1 flex flex-col items-center justify-between gap-1 border-t px-2 py-3 text-center sm:col-span-3 sm:flex-row sm:gap-3 sm:px-3 sm:text-left",
            i > 0 && "max-sm:border-l",
            "lg:col-span-1 lg:flex-col lg:border-l lg:border-t-0 lg:text-center",
            STRIP_BORDER
          );
          const label = (
            <span className="block min-w-0">
              <TalentKindLabel kind={TALENT_KINDS[i]} short={TALENT_SHORT[i]} arrow={!!talents} open={open === i} className="max-sm:justify-center lg:justify-center" />
              {talent.name && (
                <span className="mt-0.5 block text-xs text-muted-foreground max-sm:sr-only">{talent.name}</span>
              )}
            </span>
          );
          const value = (
            <span className={BIG_NUMBER}>
              <span className="sr-only">Level </span>
              {talent.level ?? "—"}
            </span>
          );
          // No description to open while it loads, or for a Traveler with no element.
          return talents ? (
            <button
              key={TALENT_KINDS[i]}
              type="button"
              aria-expanded={open === i}
              aria-controls="character-talent"
              onClick={() => setOpen(open === i ? null : i)}
              className={cn(
                cell,
                "hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                open === i && "bg-accent"
              )}
            >
              {label}
              {value}
            </button>
          ) : (
            <div key={TALENT_KINDS[i]} className={cell}>
              {label}
              {value}
            </div>
          );
        })}
      </div>
      {openTalent ? (
        <TalentText talent={openTalent} id="character-talent" />
      ) : (
        talents && (
          <p className="mt-2 text-xs text-muted-foreground">Press a talent to read what it does.</p>
        )
      )}
    </>
  );
}

/**
 * The weapon, its stats at its level, and its passive. R1 to R5 buttons
 * preview other refinements; the weapon's own refinement has a star.
 */
function WeaponPanel({ weapon }: { weapon: GoodWeapon | null }) {
  const [showPassive, setShowPassive] = useState(false);
  if (!weapon) {
    return (
      <section className={PANEL}>
        <PanelHeading>Weapon</PanelHeading>
        <p className="text-muted-foreground">No weapon in your uploaded data.</p>
      </section>
    );
  }
  const rarity = getWeaponRarity(weapon.key);
  const stats = getWeaponStats(weapon.key, weapon.level, weapon.ascension ?? 0);
  return (
    <section className={PANEL}>
      <PanelHeading>Weapon</PanelHeading>
      <div className="grid gap-6 md:grid-cols-[minmax(0,20rem)_1fr]">
        <div>
          <div className="flex items-center gap-4">
            <WeaponIcon weaponKey={weapon.key} size="lg" />
            <div>
              <Link
                href={weaponHref(weapon.key)}
                className="font-bold text-gold hover:underline"
              >
                {weaponName(weapon.key)}
              </Link>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Chip>Lv. {weapon.level}</Chip>
                <Chip>R{weapon.refinement}</Chip>
                {rarity && (
                  <Chip>
                    <Stars rarity={rarity} />
                  </Chip>
                )}
              </div>
            </div>
          </div>
          {stats && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Chip>Base ATK {stats.baseAtk}</Chip>
              {stats.substat && (
                <Chip>
                  {stats.substat.name} {stats.substat.value}
                </Chip>
              )}
            </div>
          )}
        </div>
        {/* Phones: the passive waits behind a button, so the artifacts come sooner. */}
        <div>
          <button
            type="button"
            aria-expanded={showPassive}
            aria-controls="character-weapon-passive"
            onClick={() => setShowPassive(!showPassive)}
            className="inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
          >
            <ChevronRight
              aria-hidden="true"
              className={cn("h-4 w-4 transition-transform duration-150 ease-out-strong motion-reduce:transition-none", showPassive && "rotate-90")}
            />
            {showPassive ? "Hide the passive" : "Show the passive"}
          </button>
          <div id="character-weapon-passive" className={cn("sm:block", showPassive ? "mt-3 block" : "hidden")}>
            <WeaponPassive weaponKey={weapon.key} owned={[weapon.refinement]} />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Active set bonuses beside the five pieces, each with its main stat and substats.
 * Under the bonuses, the pieces' score for this character (Phase 10), with a
 * Rolls / % of best switch remembered on this device.
 */
function ArtifactsPanel({ artifacts, characterKey, name }: { artifacts: GoodArtifact[]; characterKey: string; name: string }) {
  const { travelerElement } = useGenshinData();
  const [savedMode, setMode] = useRememberedState<ScoreMode>("characterScore:mode", "rolls", "device");
  const mode = usableScoreMode(savedMode);
  const pieces = [...artifacts].sort(
    (a, b) => SLOT_ORDER.indexOf(a.slotKey) - SLOT_ORDER.indexOf(b.slotKey)
  );
  const entry = getSubstatWeights(characterKey, travelerElement);
  const score = entry ? { weights: entry.weights, mode, name } : undefined;
  return (
    <section className={PANEL}>
      <PanelHeading>Artifacts</PanelHeading>
      {pieces.length === 0 ? (
        <p className="text-muted-foreground">No artifacts equipped.</p>
      ) : (
        // From `lg` up the pieces come first at their own height, with the bonuses and the score in a
        // band under them (design "A" from `.mockups/artifacts-panel-space.html`); below that, the
        // bonuses and score come first, as before.
        <div className="flex flex-col gap-6">
          <div className="grid gap-x-6 text-sm lg:order-2 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
            <div className="space-y-2">
              <ArtifactSetBonuses pieces={pieces} />
            </div>
            <CharacterScoreBox
              wide
              name={name}
              entry={entry}
              total={entry ? scoreBuild(pieces, entry.weights) : { rolls: 0, best: 0 }}
              pieces={pieces}
              mode={mode}
              onModeChange={setMode}
              needsElement={isTraveler(characterKey) && !travelerElement}
              guideName={isTraveler(characterKey) && travelerElement ? `${travelerElement} Traveler` : name}
            />
          </div>
          {/* Phones: one row per piece (icon beside its stats), divided by rules. */}
          <div className="grid grid-cols-1 lg:order-1 max-sm:divide-y max-sm:divide-line/45 sm:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-5">
            {pieces.map((piece, i) => (
              <ArtifactSlotCard key={`${piece.slotKey}-${i}`} artifact={piece} score={score} rowOnPhone />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
