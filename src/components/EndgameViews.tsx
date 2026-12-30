"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import EndgameLineupBar from "@/components/EndgameLineupBar";
import EndgamePickedStrip from "@/components/EndgamePickedStrip";
import { CharacterTile, ElementChip, ElementGroup, EnemyIcon, fileDay, Label, NothingOnFile, Waves } from "@/components/EndgameParts";
import TeamSuggestionsDialog, { type EndgamePickSlotOption } from "@/components/TeamSuggestionsDialog";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { useRememberedState } from "@/hooks/useRememberedState";
import {
  ABYSS_HALVES,
  ABYSS_READY_LEVEL,
  ABYSS_TEAM_SIZE,
  abyssReadiness,
  STYGIAN_READY_LEVEL,
  STYGIAN_TEAM_SIZE,
  stygianReadiness,
  stygianThinSpots,
  THEATER_READY_LEVEL,
  theaterReadiness,
  thinSpots,
  type AbyssCycle,
  type AbyssFloor,
  type AbyssFloorReadiness,
  type AbyssHalfName,
  type EndgameCharacter,
  type StygianBoss,
  type StygianBossReadiness,
  type StygianDifficulty,
  type StygianReadiness,
  type StygianSeason,
  type StygianThinSpot,
  type TheaterSeason,
} from "@/lib/genshin/endgame";
import { itemKey } from "@/lib/genshin/itemKey";
import { TEAM_CATALOG } from "@/lib/genshin/teamCatalog";
import {
  abyssFloorPickKeys,
  abyssPickKey,
  addPickedLineup,
  isTeamSaved,
  makeSquadId,
  MAX_TEAMS,
  normalizeEndgamePicks,
  otherPickedTeamsBySlot,
  sameAbyssHalves,
  stygianPickKey,
  type EndgamePickedTeam,
  type LineupMode,
  type SavedLineup,
  type SavedTeam,
} from "@/lib/genshin/teams";
import { dateLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

type SaveTeam = (team: SavedTeam) => Promise<boolean>;
type SaveSquads = (teams: SavedTeam[], lineups: SavedLineup[]) => Promise<boolean>;

const SAVE_TEAM_FAILED = "Couldn't save your team. Check your connection and try again.";
const SAVE_LINEUP_FAILED = "Couldn't save your lineup. Check your connection and try again.";

/** Saving picked teams, one at a time or together as a lineup, with one save from the page at a time. */
function useEndgameSaves({
  picks,
  savedTeams,
  lineups,
  onSaveTeam,
  onSaveSquads,
  onStatus,
}: {
  picks: Record<string, EndgamePickedTeam>;
  savedTeams: SavedTeam[];
  lineups: SavedLineup[];
  onSaveTeam?: SaveTeam;
  onSaveSquads?: SaveSquads;
  onStatus: (message: string) => void;
}) {
  const lock = useOfflineLock();
  const [savingSlots, setSavingSlots] = useState<string[] | null>(null);
  const atTeamCap = savedTeams.length >= MAX_TEAMS;
  const saveBusy = savingSlots !== null;

  const picksNow = useRef(picks);
  useEffect(() => {
    picksNow.current = picks;
  }, [picks]);
  /** The strip and the bar show a failed save themselves, unless its picks have changed since. */
  const failedMessage = (slotKeys: string[], message: string) => {
    const teams = (from: Record<string, EndgamePickedTeam>) => slotKeys.map((k) => from[k]?.members.join(",")).join("|");
    return teams(picks) === teams(picksNow.current) ? "" : message;
  };

  /** Says when a pick gives the last empty slot its team, and that they can be saved together if they can. */
  const announcePick = (
    mode: LineupMode,
    baseName: string,
    slotKeys: string[],
    slotKey: string,
    team: EndgamePickedTeam | null,
    moveFrom?: string,
  ) => {
    const after = slotKeys.map((k) => (k === slotKey ? (team ?? undefined) : k === moveFrom ? undefined : picks[k]));
    if (slotKeys.every((k) => picks[k]) || !after.every(Boolean)) {
      onStatus("");
      return;
    }
    const canSave = !lock.offline && addPickedLineup({ mode, baseName, picks: after, savedTeams, lineups }) !== null;
    onStatus(
      `${slotKeys.length === 2 ? "Both" : "All three"} teams picked.${canSave ? " You can save them as a lineup below." : ""}`,
    );
  };

  const savePick = async (slotKey: string, pick: EndgamePickedTeam): Promise<boolean> => {
    if (!onSaveTeam || lock.offline || atTeamCap || saveBusy) return false;
    setSavingSlots([slotKey]);
    const ok = await onSaveTeam({ id: makeSquadId("team"), name: pick.name, slots: pick.members });
    setSavingSlots(null);
    onStatus(ok ? `Saved "${pick.name}" to My teams.` : failedMessage([slotKey], SAVE_TEAM_FAILED));
    return ok;
  };

  const saveLineup = async (mode: LineupMode, baseName: string, slotKeys: string[]): Promise<boolean> => {
    if (!onSaveSquads || lock.offline || saveBusy) return false;
    const next = addPickedLineup({ mode, baseName, picks: slotKeys.map((k) => picks[k]), savedTeams, lineups });
    if (!next) return false;
    setSavingSlots(slotKeys.filter((k) => !isTeamSaved(picks[k].members, savedTeams)));
    const ok = await onSaveSquads(next.teams, next.lineups);
    setSavingSlots(null);
    onStatus(ok ? `Saved "${next.name}" to My teams.` : failedMessage(slotKeys, SAVE_LINEUP_FAILED));
    return ok;
  };

  return { atTeamCap, saveBusy, savingSlots: savingSlots ?? [], announcePick, savePick, saveLineup };
}

/** "Dec 16", for a lineup's name */
const shortDay = (start: string) => fileDay(start).split(",")[0];

const CLICK_TILE_CUE = "Select a character to see KQM team ideas built from characters you own.";

// The Endgame tab's two views (Phase 11 step 5; picks A, A and 1 from
// `.mockups/endgame.html`, with the critique's fixes). `characters` is null when
// there's nobody to line up: signed out, or signed in with no upload; the facts
// still show.

const HALF_TITLE: Record<AbyssHalfName, string> = {
  first: "First half",
  second: "Second half",
};

function SourceLine({ uploadedAt }: { uploadedAt: Date | null }) {
  if (!uploadedAt) return null;
  return (
    <p className="mt-1 text-xs text-muted-foreground">
      From your upload on{" "}
      {dateLabel(uploadedAt)}
      .
    </p>
  );
}

/** A gold "✓ 8 ready"; the tick is left out for screen readers. */
function Ticked({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-extrabold text-gold">
      <span aria-hidden="true">✓ </span>
      {children}
    </span>
  );
}

const sameHalves = sameAbyssHalves;

export function AbyssView({
  cycle,
  last,
  characters,
  uploadedAt,
  travelerElement = null,
  savedTeams = [],
  lineups = [],
  onSaveTeam,
  onSaveSquads,
}: {
  cycle: AbyssCycle | undefined;
  last: AbyssCycle | undefined;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
  travelerElement?: string | null;
  savedTeams?: SavedTeam[];
  lineups?: SavedLineup[];
  onSaveTeam?: SaveTeam;
  onSaveSquads?: SaveSquads;
}) {
  if (!cycle) return <NothingOnFile title="Spiral Abyss" what="Spiral Abyss cycle" last={last} />;
  return (
    <AbyssLoaded
      cycle={cycle}
      characters={characters}
      uploadedAt={uploadedAt}
      travelerElement={travelerElement}
      savedTeams={savedTeams}
      lineups={lineups}
      onSaveTeam={onSaveTeam}
      onSaveSquads={onSaveSquads}
    />
  );
}

interface AbyssDialogTarget {
  floor: AbyssFloor;
  halves: AbyssHalfName[];
  clickedKey: string;
}

function AbyssLoaded({
  cycle,
  characters,
  uploadedAt,
  travelerElement,
  savedTeams,
  lineups,
  onSaveTeam,
  onSaveSquads,
}: {
  cycle: AbyssCycle;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
  travelerElement: string | null;
  savedTeams: SavedTeam[];
  lineups: SavedLineup[];
  onSaveTeam?: SaveTeam;
  onSaveSquads?: SaveSquads;
}) {
  const ownedKeys = useMemo(() => (characters ? characters.map((c) => c.key) : []), [characters]);
  const validSlotKeys = useMemo(
    () => cycle.floors.flatMap((floor) => abyssFloorPickKeys(floor)),
    [cycle],
  );
  const [rawPicks, setRawPicks] = useRememberedState<Record<string, EndgamePickedTeam>>(
    `endgame:abyssPicks:${cycle.start}`,
    {},
  );
  const picks = useMemo(
    () =>
      characters
        ? normalizeEndgamePicks(rawPicks, validSlotKeys, ownedKeys, {
            travelerElement,
            catalog: TEAM_CATALOG.teams,
          })
        : {},
    [characters, rawPicks, validSlotKeys, ownedKeys, travelerElement],
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTarget, setDialogTarget] = useState<AbyssDialogTarget | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const { atTeamCap, saveBusy, savingSlots, announcePick, savePick, saveLineup } = useEndgameSaves({
    picks,
    savedTeams,
    lineups,
    onSaveTeam,
    onSaveSquads,
    onStatus: setStatusMessage,
  });

  const floors = characters ? abyssReadiness(cycle, characters) : null;

  const openSuggestions = (floor: AbyssFloor, halves: AbyssHalfName[], characterKey: string, trigger: HTMLElement) => {
    returnFocusRef.current = trigger;
    setDialogTarget({ floor, halves, clickedKey: characterKey });
    setDialogOpen(true);
  };

  const lineupName = (floor: AbyssFloor) => `Floor ${floor.floor}, ${shortDay(cycle.start)}`;

  /** Under both cards, or on a floor with identical halves inside its one card, right under the two teams. */
  const lineupBar = (floor: AbyssFloor) => {
    const slotKeys = abyssFloorPickKeys(floor);
    if (!characters || !onSaveSquads || !slotKeys.some((k) => picks[k])) return null;
    const title = `Floor ${floor.floor}`;
    const baseName = lineupName(floor);
    return (
      <EndgameLineupBar
        title={title}
        mode="abyss"
        slots={slotKeys.map((slotKey, i) => ({ slotKey, label: HALF_TITLE[ABYSS_HALVES[i]] }))}
        picks={picks}
        baseName={baseName}
        savedTeams={savedTeams}
        lineups={lineups}
        saveBusy={saveBusy}
        onSave={() => saveLineup("abyss", baseName, slotKeys)}
        className={sameHalves(floor) ? "mb-3 bg-background" : undefined}
      />
    );
  };

  const slotLabelMap: Record<string, string> = {};
  for (const f of cycle.floors) {
    slotLabelMap[abyssPickKey(f.floor, "first")] = "First half";
    slotLabelMap[abyssPickKey(f.floor, "second")] = "Second half";
  }

  const pickSlotOptions: EndgamePickSlotOption[] = dialogTarget
    ? dialogTarget.halves.map((h) => {
        const shortLabel = h === "first" ? "First half" : "Second half";
        return {
          slotKey: abyssPickKey(dialogTarget.floor.floor, h),
          shortLabel,
          fullLabel: dialogTarget.halves.length === 2 ? `Pick ${shortLabel}` : `Pick for ${shortLabel}`,
          pickedLabel: dialogTarget.halves.length === 2 ? shortLabel : `Picked for ${shortLabel}`,
        };
      })
    : [];

  const targetScopeKeys = dialogTarget ? abyssFloorPickKeys(dialogTarget.floor) : [];
  const otherPickedBySlot = dialogTarget
    ? dialogTarget.halves.length === 1
      ? otherPickedTeamsBySlot(picks, abyssPickKey(dialogTarget.floor.floor, dialogTarget.halves[0]), targetScopeKeys)
      : targetScopeKeys.filter((k) => Boolean(picks[k])).map((k) => ({ slotKey: k, members: picks[k].members }))
    : [];
  let otherContextLabel = "this floor";
  if (dialogTarget) {
    if (dialogTarget.halves.length === 1) {
      otherContextLabel = dialogTarget.halves[0] === "first" ? "Second half" : "First half";
    } else {
      const [firstSlot, secondSlot] = targetScopeKeys;
      const hasFirst = Boolean(picks[firstSlot]);
      const hasSecond = Boolean(picks[secondSlot]);
      if (hasFirst && !hasSecond) otherContextLabel = "First half";
      else if (hasSecond && !hasFirst) otherContextLabel = "Second half";
    }
  }

  return (
    <>
      <section className="frame" aria-labelledby="abyss-title">
        <h2 id="abyss-title" className="font-display text-xl font-semibold tracking-[0.02em]">
          Spiral Abyss
        </h2>
        <p className="text-sm text-ink-2">
          {fileDay(cycle.start)} to {fileDay(cycle.end, true)} · resets at 4:00 server time
        </p>
        <div className={cn("mt-4 grid gap-6", floors && "md:grid-cols-[1.3fr_1fr]")}>
          <div>
            <Label className="mb-1.5">Blessing of the Abyssal Moon</Label>
            <p className="text-sm leading-relaxed text-ink-2">
              <span className="font-bold text-foreground">{cycle.blessing.name}:</span> {cycle.blessing.summary}
            </p>
          </div>
          {floors && (
            <div>
              <Label className="mb-1.5">Your characters</Label>
              <ul className="space-y-1.5">
                {floors.map((f, i) => (
                  <FloorSummary key={f.floor} floor={cycle.floors[i]} readiness={f} />
                ))}
              </ul>
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Floors, enemies and disorders come from the game, written up by Gacha Savior. The suggested elements are our own picks.
          {floors && ` Ready means level ${ABYSS_READY_LEVEL} or higher; talents and artifacts aren't checked.`}
        </p>
        <SourceLine uploadedAt={floors ? uploadedAt : null} />
      </section>

      <div
        role="status"
        aria-live="polite"
        className={cn(statusMessage ? "mt-4 border border-line bg-accent px-3 py-2 text-xs text-foreground" : "sr-only")}
      >
        {statusMessage}
      </div>

      {cycle.floors.map((floor, i) => (
        <FloorSection
          key={floor.floor}
          floor={floor}
          readiness={floors?.[i] ?? null}
          characters={characters}
          picks={picks}
          savedTeams={savedTeams}
          atTeamCap={atTeamCap}
          savingSlots={savingSlots}
          saveBusy={saveBusy}
          lineupBar={lineupBar(floor)}
          onSelectCharacter={
            characters && onSaveTeam
              ? (halves, key, trigger) => openSuggestions(floor, halves, key, trigger)
              : undefined
          }
          onSavePick={savePick}
          onClearPick={(slotKey, label) => {
            setRawPicks((prev) => {
              const next = { ...prev };
              delete next[slotKey];
              return next;
            });
            setStatusMessage(`Cleared ${label} pick.`);
          }}
        />
      ))}

      {characters && onSaveTeam && dialogTarget && (
        <TeamSuggestionsDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          mode="endgame"
          clickedKey={dialogTarget.clickedKey}
          subtitle={`Floor ${dialogTarget.floor.floor} · ${dialogTarget.halves.length === 2 ? "Both halves" : HALF_TITLE[dialogTarget.halves[0]]} · ${dialogTarget.floor.halves[dialogTarget.halves[0]].elements.join(", ")}`}
          suggestedElements={dialogTarget.floor.halves[dialogTarget.halves[0]].elements}
          otherContextLabel={otherContextLabel}
          otherPickedBySlot={otherPickedBySlot}
          slotLabelMap={slotLabelMap}
          pickSlotOptions={pickSlotOptions}
          currentPicks={picks}
          characters={characters}
          travelerElement={travelerElement}
          savedTeams={savedTeams}
          onSaveTeam={onSaveTeam}
          onFailedAfterClose={() => setStatusMessage(SAVE_TEAM_FAILED)}
          onPickTeam={(slotKey, team, moveFromSlotKey) => {
            announcePick("abyss", lineupName(dialogTarget.floor), targetScopeKeys, slotKey, team, moveFromSlotKey);
            setRawPicks((prev) => {
              const next = { ...prev };
              if (moveFromSlotKey) delete next[moveFromSlotKey];
              if (team) next[slotKey] = team;
              else delete next[slotKey];
              return next;
            });
          }}
          onUpdatePickedMembers={(slotKey, members) => {
            setRawPicks((prev) => (prev[slotKey] ? { ...prev, [slotKey]: { ...prev[slotKey], members } } : prev));
          }}
          onCloseFocus={() => {
            const el = returnFocusRef.current;
            returnFocusRef.current = null;
            if (el && el.isConnected) el.focus();
          }}
        />
      )}
    </>
  );
}

/** ", and the first half has fewer than 4" (or both halves), when a half is short. */
function shortHalves(r: AbyssFloorReadiness): string {
  const short = ABYSS_HALVES.filter((h) => r.halves[h].ready.length < ABYSS_TEAM_SIZE);
  if (short.length === 2) return `, and both halves have fewer than ${ABYSS_TEAM_SIZE}`;
  return short.length ? `, and the ${short[0]} half has fewer than ${ABYSS_TEAM_SIZE}` : "";
}

/** A floor's line in the summary: 8 ready or not, each half's count, and any suggested element that's thin. */
function FloorSummary({ floor, readiness }: { floor: AbyssFloor; readiness: AbyssFloorReadiness }) {
  const merged = sameHalves(floor);
  const thin = thinSpots(floor, readiness).filter((t) => !merged || t.half === "first");
  return (
    <li className="border-b border-line/45 pb-1.5 text-sm">
      <div className="flex items-center justify-between gap-3">
        <a
          href={`#floor-${floor.floor}`}
          className="inline-flex min-h-6 items-center underline decoration-line underline-offset-[3px] hover:text-gold"
        >
          Floor {floor.floor}
        </a>
        {readiness.eightReady ? (
          <Ticked>8 ready</Ticked>
        ) : (
          <span className="font-extrabold text-foreground">{readiness.placeable} of 8 ready</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {merged
          ? `${readiness.readyCount} ready for both halves`
          : `First half ${readiness.halves.first.ready.length} ready · second half ${readiness.halves.second.ready.length}`}
      </p>
      {thin.length > 0 && (
        <p className="text-pretty text-xs text-ink-2">
          <span className="font-bold text-foreground">Few ready:</span>{" "}
          {thin.map((t) => `${t.ready} ${t.element}${merged ? "" : ` (${t.half} half)`}`).join(", ")}
        </p>
      )}
    </li>
  );
}

function FloorSection({
  floor,
  readiness,
  characters,
  picks,
  savedTeams,
  atTeamCap,
  savingSlots,
  saveBusy,
  lineupBar,
  onSelectCharacter,
  onSavePick,
  onClearPick,
}: {
  floor: AbyssFloor;
  readiness: AbyssFloorReadiness | null;
  characters: EndgameCharacter[] | null;
  picks: Record<string, EndgamePickedTeam>;
  savedTeams: SavedTeam[];
  atTeamCap: boolean;
  /** Slots whose picked team is being saved */
  savingSlots: string[];
  saveBusy: boolean;
  lineupBar: React.ReactNode;
  onSelectCharacter?: (halves: AbyssHalfName[], characterKey: string, trigger: HTMLElement) => void;
  onSavePick: (slotKey: string, pick: EndgamePickedTeam) => Promise<boolean>;
  onClearPick: (slotKey: string, label: string) => void;
}) {
  const merged = sameHalves(floor);
  const [firstKey, secondKey] = abyssFloorPickKeys(floor);
  const floorHasAnyPick = Boolean(picks[firstKey] || picks[secondKey]);
  return (
    <section id={`floor-${floor.floor}`} className="mt-6 scroll-mt-24 space-y-3.5" aria-labelledby={`floor-${floor.floor}-title`}>
      <h2 id={`floor-${floor.floor}-title`} className="section-title">
        Floor {floor.floor}
      </h2>
      <Chambers floor={floor} />
      {readiness && (
        <>
          {readiness.eightReady ? (
            <p className="text-pretty text-[15px] text-ink-2">
              <Ticked>8 ready</Ticked>{" "}
              for the two teams, with {readiness.readyCount} to choose from
            </p>
          ) : (
            <p className="text-[15px] text-ink-2">
              <span className="font-bold text-foreground">Not ready yet:</span> you have {readiness.placeable} of the 8 characters you need for two teams
              {shortHalves(readiness)}
            </p>
          )}
          {onSelectCharacter && (
            <p className="text-xs text-muted-foreground">{CLICK_TILE_CUE}</p>
          )}
        </>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {merged ? (
          <TeamCard
            floor={floor}
            halves={ABYSS_HALVES}
            readiness={readiness}
            characters={characters}
            picks={picks}
            showPicks={floorHasAnyPick}
            savedTeams={savedTeams}
            atTeamCap={atTeamCap}
            savingSlots={savingSlots}
            saveBusy={saveBusy}
            lineupBar={lineupBar}
            onSelectCharacter={onSelectCharacter ? (key, trigger) => onSelectCharacter(ABYSS_HALVES, key, trigger) : undefined}
            onSavePick={onSavePick}
            onClearPick={onClearPick}
          />
        ) : (
          ABYSS_HALVES.map((h) => (
            <TeamCard
              key={h}
              floor={floor}
              halves={[h]}
              readiness={readiness}
              characters={characters}
              picks={picks}
              showPicks={floorHasAnyPick}
              savedTeams={savedTeams}
              atTeamCap={atTeamCap}
              savingSlots={savingSlots}
              saveBusy={saveBusy}
              onSelectCharacter={onSelectCharacter ? (key, trigger) => onSelectCharacter([h], key, trigger) : undefined}
              onSavePick={onSavePick}
              onClearPick={onClearPick}
            />
          ))
        )}
      </div>
      {!merged && lineupBar}
    </section>
  );
}

/** The chambers: a ledger with both halves side by side, or each chamber's halves stacked on phones. */
function Chambers({ floor }: { floor: AbyssFloor }) {
  return (
    <div className="border border-line bg-card p-4 sm:px-5">
      <table className="ledger hidden w-full sm:table">
        <caption className="sr-only">Floor {floor.floor} enemies by chamber</caption>
        <thead>
          <tr>
            <th scope="col">Chamber</th>
            <th scope="col">First half</th>
            <th scope="col">Second half</th>
          </tr>
        </thead>
        <tbody>
          {floor.chambers.map((c) => (
            <tr key={c.chamber} className="align-top">
              <th scope="row" className="w-28 whitespace-nowrap !py-2.5 font-bold text-foreground">
                Chamber {c.chamber}
                <span className="block text-xs font-semibold text-muted-foreground">Lv {c.level}</span>
              </th>
              <td className="!py-2.5">
                <Waves waves={c.first} />
              </td>
              <td className="!py-2.5">
                <Waves waves={c.second} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-3 sm:hidden">
        {floor.chambers.map((c, i) => (
          <div key={c.chamber} className={cn(i > 0 && "border-t border-line/45 pt-3")}>
            <h3 className="font-extrabold">
              Chamber {c.chamber} <span className="font-semibold text-muted-foreground">· Lv {c.level}</span>
            </h3>
            {ABYSS_HALVES.map((h) => (
              <Fragment key={h}>
                <h4 className="mb-0.5 mt-2 font-display text-[13px] font-semibold text-gold">{HALF_TITLE[h]}</h4>
                <Waves waves={c[h]} />
              </Fragment>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamCard({
  floor,
  halves,
  readiness,
  characters,
  picks,
  showPicks,
  savedTeams,
  atTeamCap,
  savingSlots,
  saveBusy,
  lineupBar,
  onSelectCharacter,
  onSavePick,
  onClearPick,
}: {
  floor: AbyssFloor;
  halves: AbyssHalfName[];
  readiness: AbyssFloorReadiness | null;
  characters: EndgameCharacter[] | null;
  picks: Record<string, EndgamePickedTeam>;
  showPicks: boolean;
  savedTeams: SavedTeam[];
  atTeamCap: boolean;
  savingSlots: string[];
  saveBusy: boolean;
  /** Only on a card with both halves */
  lineupBar?: React.ReactNode;
  onSelectCharacter?: (characterKey: string, trigger: HTMLElement) => void;
  onSavePick: (slotKey: string, pick: EndgamePickedTeam) => Promise<boolean>;
  onClearPick: (slotKey: string, label: string) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const half = floor.halves[halves[0]];
  const both = halves.length === 2;
  const pool = readiness?.halves[halves[0]];
  const floorScope = abyssFloorPickKeys(floor);
  const slotLabelMap: Record<string, string> = {
    [floorScope[0]]: "First half",
    [floorScope[1]]: "Second half",
  };
  const handleClear = (slotKey: string, targetLabel: string) => {
    onClearPick(slotKey, targetLabel);
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const singleHalf = halves[0];
  const singleSlotKey = abyssPickKey(floor.floor, singleHalf);
  const singlePick = picks[singleSlotKey] ?? null;
  const singleTargetLabel = HALF_TITLE[singleHalf];
  return (
    <div className={cn("border border-line bg-card p-4 sm:px-5", both && "md:col-span-2")}>
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="mb-1.5 rounded-sm font-display text-base font-semibold tracking-[0.02em] outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {both ? "Both halves" : HALF_TITLE[halves[0]]}
      </h3>
      <ul className="mb-2.5 list-disc pl-4 text-[13px] text-ink-2">
        {half.disorder.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-1.5">
        <Label as="span">Suggested</Label>
        {half.elements.map((e) => (
          <ElementChip key={e} element={e} />
        ))}
      </div>
      <p className="mb-2.5 mt-1 text-pretty text-xs text-muted-foreground">{half.why} Our pick, not the game&apos;s.</p>
      {characters && showPicks && (
        both ? (
          <div className="grid gap-2 md:grid-cols-2">
            {halves.map((h) => {
              const slotKey = abyssPickKey(floor.floor, h);
              const pick = picks[slotKey] ?? null;
              const targetLabel = HALF_TITLE[h];
              return (
                <EndgamePickedStrip
                  key={slotKey}
                  label={`Picked for ${targetLabel}`}
                  clearTargetLabel={targetLabel}
                  pick={pick}
                  characters={characters}
                  otherPickedBySlot={otherPickedTeamsBySlot(picks, slotKey, floorScope)}
                  slotLabelMap={slotLabelMap}
                  savedTeams={savedTeams}
                  atTeamCap={atTeamCap}
                  saving={savingSlots.includes(slotKey)}
                  saveBusy={saveBusy}
                  onSaveTeam={async () => (pick ? onSavePick(slotKey, pick) : false)}
                  onClear={() => handleClear(slotKey, targetLabel)}
                />
              );
            })}
            {lineupBar && <div className="md:col-span-2">{lineupBar}</div>}
          </div>
        ) : (
          <EndgamePickedStrip
            label={`Picked for ${singleTargetLabel}`}
            clearTargetLabel={singleTargetLabel}
            pick={singlePick}
            characters={characters}
            otherPickedBySlot={otherPickedTeamsBySlot(picks, singleSlotKey, floorScope)}
            slotLabelMap={slotLabelMap}
            savedTeams={savedTeams}
            atTeamCap={atTeamCap}
            saving={savingSlots.includes(singleSlotKey)}
            saveBusy={saveBusy}
            onSaveTeam={async () => (singlePick ? onSavePick(singleSlotKey, singlePick) : false)}
            onClear={() => handleClear(singleSlotKey, singleTargetLabel)}
          />
        )
      )}
      {pool && (
        <>
          {both && (
            <p className="mb-2 text-sm font-bold">Both halves share this disorder, so pick 8 different characters: 4 for each team.</p>
          )}
          <div className="space-y-3.5">
            {half.elements.map((e) => (
              <ElementGroup
                key={e}
                element={e}
                label={e}
                ready={pool.ready.filter((c) => c.element === e)}
                notReady={pool.notReady.filter((c) => c.element === e)}
                level={ABYSS_READY_LEVEL}
                onSelect={onSelectCharacter}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function TheaterView({
  season,
  last,
  characters,
  uploadedAt,
}: {
  season: TheaterSeason | undefined;
  last: TheaterSeason | undefined;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
}) {
  if (!season) return <NothingOnFile title="Imaginarium Theater" what="Imaginarium Theater season" last={last} />;
  const r = characters ? theaterReadiness(season, characters) : null;
  const guests = new Set(season.specialGuests.map(itemKey));
  const allCovered = r ? r.modes.every((m) => m.enough) : false;
  // The "You" column, until every mode is covered.
  const counts = r && !allCovered ? r.modes : null;
  const top = Math.max(...season.modes.map((m) => m.minLevel));
  const atTop = r ? r.cast.ready.concat(r.cast.notReady).filter((c) => c.level >= top).length : 0;
  return (
    <>
      <section className="frame" aria-labelledby="theater-title">
        <h2 id="theater-title" className="font-display text-xl font-semibold tracking-[0.02em]">
          Imaginarium Theater · Season {season.season}
        </h2>
        <p className="text-sm text-ink-2">
          {fileDay(season.start)} to {fileDay(season.end, true)} · resets at 4:00 server time
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {season.elements.map((e) => (
            <ElementChip key={e} element={e} />
          ))}
        </div>
        <div className="mt-4 grid gap-6 md:grid-cols-[1.3fr_1fr]">
          <div>
            <Label className="mb-1.5">How it counts</Label>
            <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-ink-2">
              Each mode needs a set number of characters at its level or higher. Only characters of this season&apos;s elements and special
              guests count. Opening characters are lent to everyone as trials, so they don&apos;t count.
            </p>
            <p className="mt-2.5 border border-line bg-background px-3 py-2 text-[13px] text-ink-2">
              Imaginarium Theater limits which characters you can use in each act, so this view shows your cast instead of preset teams.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              The season&apos;s elements, characters and modes come from the game, written up by Gacha Savior.
              {r && ` Ready means level ${THEATER_READY_LEVEL} or higher; talents and artifacts aren't checked.`}
            </p>
            <SourceLine uploadedAt={r ? uploadedAt : null} />
          </div>
          <div>
            <table className="ledger w-full">
              <caption className="sr-only">Characters each mode needs</caption>
              <thead>
                <tr>
                  <th scope="col">Mode</th>
                  <th scope="col">Needs</th>
                  <th scope="col">From level</th>
                  {counts && <th scope="col">You</th>}
                </tr>
              </thead>
              <tbody>
                {season.modes.map((m, i) => (
                  <tr key={m.name}>
                    <th scope="row" className="font-bold text-foreground">
                      {m.name}
                    </th>
                    <td>{m.characters}</td>
                    <td>{m.minLevel}</td>
                    {counts && (
                      <td>
                        {counts[i].enough ? (
                          <Ticked>Covered</Ticked>
                        ) : (
                          <span className="font-extrabold text-foreground">
                            {counts[i].have} of {m.characters}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {allCovered && (
              <p className="mt-2 text-sm text-ink-2">
                <Ticked>Every mode covered</Ticked>
                , with {atTop} of your cast at level {top} or higher.
              </p>
            )}
          </div>
        </div>
      </section>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="border border-line bg-card p-4 sm:px-5">
          <h3 className="font-display text-base font-semibold tracking-[0.02em]">Opening characters</h3>
          <p className="mb-2.5 mt-0.5 text-pretty text-xs text-muted-foreground">
            Everyone gets these as trials. If you own one, your copy gets +20% HP, ATK and DEF this season.
          </p>
          <ul className="flex flex-wrap gap-2.5">
            {season.openingCharacters.map((k) => (
              <SeasonTile key={k} characterKey={k} owned={r && r.openingOwned.includes(k)} no="Trial" />
            ))}
          </ul>
        </div>
        {season.specialGuests.length > 0 && (
          <div className="border border-line bg-card p-4 sm:px-5">
            <h3 className="font-display text-base font-semibold tracking-[0.02em]">Special guests</h3>
            <p className="mb-2.5 mt-0.5 text-pretty text-xs text-muted-foreground">
              They count whatever their element, as long as you own them or borrow one from a friend.
            </p>
            <ul className="flex flex-wrap gap-2.5">
              {season.specialGuests.map((k) => (
                <SeasonTile key={k} characterKey={k} owned={r && !r.missingGuests.includes(k)} no="Not owned" />
              ))}
            </ul>
          </div>
        )}
      </div>
      {r && (
        <section className="mt-6" aria-labelledby="cast-title">
          <h2 id="cast-title" className="section-title mb-3.5">
            Your cast
          </h2>
          <div className="space-y-3.5 border border-line bg-card p-4 sm:px-5">
            <p className="text-sm text-ink-2">
              <span className="font-bold text-foreground">{r.cast.ready.length} ready</span> (level {THEATER_READY_LEVEL} or higher), not counting
              the opening characters.
            </p>
            {season.elements.map((e) => (
              <ElementGroup
                key={e}
                element={e}
                label={e}
                ready={r.cast.ready.filter((c) => c.element === e && !guests.has(itemKey(c.key)))}
                notReady={r.cast.notReady.filter((c) => c.element === e && !guests.has(itemKey(c.key)))}
                level={THEATER_READY_LEVEL}
                heading="h3"
              />
            ))}
            {season.specialGuests.length > 0 && (
              <ElementGroup
                element={null}
                label="Special guests"
                ready={r.cast.ready.filter((c) => guests.has(itemKey(c.key)))}
                notReady={r.cast.notReady.filter((c) => guests.has(itemKey(c.key)))}
                level={THEATER_READY_LEVEL}
                heading="h3"
              />
            )}
          </div>
        </section>
      )}
    </>
  );
}

/** A character the season names, tagged "Yours" or with `no`; without a tag when `owned` is null. */
function SeasonTile({ characterKey, owned, no }: { characterKey: string; owned: boolean | null; no: string }) {
  return (
    <CharacterTile
      className="w-[76px]"
      characterKey={characterKey}
      dim={owned === false}
      tag={owned === null ? undefined : owned ? "Yours" : no}
      tagGold={owned === true}
    />
  );
}

/** "4:00" from "2027-01-26 04:00:00". */
function clockTime(time: string): string {
  const [h, m] = time.slice(11, 16).split(":");
  return `${Number(h)}:${m}`;
}

/** Pulls out rules shared by every difficulty so the ledger table shows only what changes per tier. */
function splitDifficultyRules(difficulties: StygianDifficulty[]) {
  const first = difficulties[0]?.rules ?? [];
  const shared = first.filter((rule) => difficulties.every((d) => d.rules.includes(rule)));
  const sharedSet = new Set(shared);
  return {
    shared,
    perDifficulty: difficulties.map((d) => ({
      ...d,
      uniqueRules: d.rules.filter((r) => !sharedSet.has(r)),
    })),
  };
}

/** Explains the 12-place readiness summary, naming short battlefields or shared-pool limits. */
function stygianSummaryReason(r: StygianReadiness): string {
  if (r.twelveReady) return `${r.readyCount} ready characters to choose from.`;
  const short = r.bosses.filter((b) => b.characters.ready.length < STYGIAN_TEAM_SIZE).map((b) => b.battlefield);
  if (short.length === 0) {
    return `Each character can fight only once, so your ${r.readyCount} ready characters fill just ${r.placeable} of 12 places.`;
  }
  if (short.length === r.bosses.length) {
    return `Each battlefield has fewer than ${STYGIAN_TEAM_SIZE} ready.`;
  }
  const shortText =
    short.length === 1
      ? `Battlefield ${short[0]} has fewer than ${STYGIAN_TEAM_SIZE} ready`
      : `Battlefields ${short[0]} and ${short[1]} have fewer than ${STYGIAN_TEAM_SIZE} ready`;
  const cappedSum = r.bosses.reduce((n, b) => n + Math.min(b.characters.ready.length, STYGIAN_TEAM_SIZE), 0);
  if (r.placeable < cappedSum) {
    return `${shortText}, and some characters suit more than one boss (${r.readyCount} ready in total).`;
  }
  return `${shortText}.`;
}

/** Groups thin spots by element so repeated elements read "1 Anemo (Battlefields 1, 2, 3)". */
function formatStygianThinSpots(spots: StygianThinSpot[]): string {
  const grouped = new Map<string, { ready: number; battlefields: number[] }>();
  for (const s of spots) {
    const entry = grouped.get(s.element);
    if (entry) entry.battlefields.push(s.battlefield);
    else grouped.set(s.element, { ready: s.ready, battlefields: [s.battlefield] });
  }
  return [...grouped.entries()]
    .map(([el, { ready, battlefields }]) => {
      const bf = battlefields.length === 1 ? `Battlefield ${battlefields[0]}` : `Battlefields ${battlefields.join(", ")}`;
      return `${ready} ${el} (${bf})`;
    })
    .join(", ");
}

/** Returns the earlier battlefield number when two bosses share the exact same suggested elements. */
function sameElementsAs(bosses: StygianBoss[], index: number): number | null {
  const sig = [...bosses[index].elements].sort().join("|");
  for (let i = 0; i < index; i++) {
    if ([...bosses[i].elements].sort().join("|") === sig) return bosses[i].battlefield;
  }
  return null;
}

export function StygianView({
  season,
  last,
  characters,
  uploadedAt,
  travelerElement = null,
  savedTeams = [],
  lineups = [],
  onSaveTeam,
  onSaveSquads,
}: {
  season: StygianSeason | undefined;
  last: StygianSeason | undefined;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
  travelerElement?: string | null;
  savedTeams?: SavedTeam[];
  lineups?: SavedLineup[];
  onSaveTeam?: SaveTeam;
  onSaveSquads?: SaveSquads;
}) {
  if (!season) return <NothingOnFile title="Stygian Onslaught" what="Stygian Onslaught season" last={last} endDayBefore={false} />;
  return (
    <StygianLoaded
      season={season}
      characters={characters}
      uploadedAt={uploadedAt}
      travelerElement={travelerElement}
      savedTeams={savedTeams}
      lineups={lineups}
      onSaveTeam={onSaveTeam}
      onSaveSquads={onSaveSquads}
    />
  );
}

function StygianLoaded({
  season,
  characters,
  uploadedAt,
  travelerElement,
  savedTeams,
  lineups,
  onSaveTeam,
  onSaveSquads,
}: {
  season: StygianSeason;
  characters: EndgameCharacter[] | null;
  uploadedAt: Date | null;
  travelerElement: string | null;
  savedTeams: SavedTeam[];
  lineups: SavedLineup[];
  onSaveTeam?: SaveTeam;
  onSaveSquads?: SaveSquads;
}) {
  const ownedKeys = useMemo(() => (characters ? characters.map((c) => c.key) : []), [characters]);
  const validSlotKeys = useMemo(() => season.bosses.map((b) => stygianPickKey(b)), [season]);
  const slotLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of season.bosses) map[stygianPickKey(b)] = `Battlefield ${b.battlefield}`;
    return map;
  }, [season]);
  const [rawPicks, setRawPicks] = useRememberedState<Record<string, EndgamePickedTeam>>(
    `endgame:stygianPicks:${season.season}`,
    {},
  );
  const picks = useMemo(
    () =>
      characters
        ? normalizeEndgamePicks(rawPicks, validSlotKeys, ownedKeys, {
            travelerElement,
            catalog: TEAM_CATALOG.teams,
          })
        : {},
    [characters, rawPicks, validSlotKeys, ownedKeys, travelerElement],
  );
  const hasAnyPick = Object.keys(picks).length > 0;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTarget, setDialogTarget] = useState<{ boss: StygianBoss; clickedKey: string } | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const { atTeamCap, saveBusy, savingSlots, announcePick, savePick, saveLineup } = useEndgameSaves({
    picks,
    savedTeams,
    lineups,
    onSaveTeam,
    onSaveSquads,
    onStatus: setStatusMessage,
  });
  const lineupName = `Stygian Onslaught, ${shortDay(season.start)}`;

  const r = characters ? stygianReadiness(season, characters) : null;
  const thin = r ? stygianThinSpots(season, r) : [];
  const { shared, perDifficulty } = splitDifficultyRules(season.difficulties);

  const activeSlotKey = dialogTarget ? stygianPickKey(dialogTarget.boss) : "";
  const activeLabel = dialogTarget ? `Battlefield ${dialogTarget.boss.battlefield}` : "";
  const otherPickedBySlot = dialogTarget
    ? otherPickedTeamsBySlot(picks, activeSlotKey, validSlotKeys)
    : [];

  return (
    <>
      <section className="frame" aria-labelledby="stygian-title">
        <h2 id="stygian-title" className="font-display text-xl font-semibold tracking-[0.02em]">
          Stygian Onslaught · Season {season.season}: {season.name}
        </h2>
        <p className="text-sm text-ink-2">
          {fileDay(season.start)} to {fileDay(season.end)} · ends at {clockTime(season.end)} server time
        </p>
        <div className={cn("mt-4 grid gap-6", r && "md:grid-cols-[1.35fr_1fr]")}>
          <div>
            <Label className="mb-1.5">Menacing, Fearless and Dire</Label>
            {shared.length > 0 && (
              <ul className="mb-3 list-disc space-y-1 pl-4 text-sm text-ink-2">
                {shared.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            )}
            <table className="ledger hidden w-full sm:table">
              <caption className="sr-only">Stygian Onslaught difficulties and rules</caption>
              <thead>
                <tr>
                  <th scope="col">Difficulty</th>
                  <th scope="col">Boss Lv</th>
                  <th scope="col">What changes</th>
                </tr>
              </thead>
              <tbody>
                {perDifficulty.map((d) => (
                  <tr key={d.name} className="align-top">
                    <th scope="row" className="whitespace-nowrap font-bold text-foreground">
                      {d.name}
                    </th>
                    <td className="whitespace-nowrap text-foreground">Lv {d.level}</td>
                    <td className="text-ink-2">{d.uniqueRules.length ? d.uniqueRules.join(" ") : "Same rules."}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line/45 sm:hidden">
              {perDifficulty.map((d) => (
                <li key={d.name} className="py-2 first:pt-0 last:pb-0">
                  <h4 className="flex items-baseline justify-between text-sm font-bold text-foreground">
                    <span>{d.name}</span>
                    <span className="tabular-nums">Lv {d.level}</span>
                  </h4>
                  <p className="mt-0.5 text-[13px] text-ink-2">{d.uniqueRules.length ? d.uniqueRules.join(" ") : "Same rules."}</p>
                </li>
              ))}
            </ul>
          </div>
          {r && (
            <div>
              <Label className="mb-1.5">Your characters</Label>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 border-b border-gold pb-2 text-sm">
                <span className="text-ink-2">Three teams of 4, no repeats</span>
                {r.twelveReady ? (
                  <Ticked>12 ready</Ticked>
                ) : (
                  <span className="font-extrabold tabular-nums text-foreground">{r.placeable} of 12 ready</span>
                )}
              </div>
              <p className="mb-2 text-pretty text-xs text-ink-2">{stygianSummaryReason(r)}</p>
              <ul className="divide-y divide-line/45">
                {season.bosses.map((b, i) => {
                  const count = r.bosses[i]?.characters.ready.length ?? 0;
                  return (
                    <li key={b.battlefield} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                      <a
                        href={`#battlefield-${b.battlefield}`}
                        className="inline-flex min-h-6 items-center underline decoration-line underline-offset-[3px] hover:text-gold"
                      >
                        Battlefield {b.battlefield} · {b.name}
                      </a>
                      {count >= STYGIAN_TEAM_SIZE ? (
                        <span className="shrink-0 text-[13px] tabular-nums">
                          <Ticked>{count} ready</Ticked>
                        </span>
                      ) : (
                        <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-foreground">
                          {count} of {STYGIAN_TEAM_SIZE} ready
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {thin.length > 0 && (
                <p className="mt-2 text-pretty text-xs text-ink-2">
                  <span className="font-bold text-foreground">Few ready:</span> {formatStygianThinSpots(thin)}
                </p>
              )}
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Bosses, levels and rules come from the game, written up by Gacha Savior. The suggested elements are our own picks.
          {r && ` Ready means level ${STYGIAN_READY_LEVEL} or higher; talents and artifacts aren't checked.`}
        </p>
        <SourceLine uploadedAt={r ? uploadedAt : null} />
      </section>

      <div
        role="status"
        aria-live="polite"
        className={cn(statusMessage ? "mt-4 border border-line bg-accent px-3 py-2 text-xs text-foreground" : "sr-only")}
      >
        {statusMessage}
      </div>

      <section className="mt-6" aria-labelledby="battlefields-title">
        <h2 id="battlefields-title" className="section-title">
          Battlefields
        </h2>
        <p className={cn("mt-1 text-[13px] text-ink-2", r && onSaveTeam ? "mb-1" : "mb-3.5")}>
          Each character can fight only one of these bosses.
        </p>
        {r && onSaveTeam && (
          <p className="mb-3.5 text-xs text-muted-foreground">{CLICK_TILE_CUE}</p>
        )}
        <div className="space-y-4">
          {season.bosses.map((boss, i) => {
            const slotKey = stygianPickKey(boss);
            const pick = picks[slotKey] ?? null;
            const targetLabel = `Battlefield ${boss.battlefield}`;
            return (
              <StygianBossCard
                key={boss.battlefield}
                boss={boss}
                sameAs={sameElementsAs(season.bosses, i)}
                readiness={r?.bosses[i] ?? null}
                characters={characters}
                pick={pick}
                showPick={hasAnyPick}
                otherPickedBySlot={otherPickedTeamsBySlot(picks, slotKey, validSlotKeys)}
                slotLabelMap={slotLabelMap}
                savedTeams={savedTeams}
                atTeamCap={atTeamCap}
                saving={savingSlots.includes(slotKey)}
                saveBusy={saveBusy}
                onSelectCharacter={
                  characters && onSaveTeam
                    ? (key, trigger) => {
                        returnFocusRef.current = trigger;
                        setDialogTarget({ boss, clickedKey: key });
                        setDialogOpen(true);
                      }
                    : undefined
                }
                onSavePick={async () => (pick ? savePick(slotKey, pick) : false)}
                onClearPick={() => {
                  setRawPicks((prev) => {
                    const next = { ...prev };
                    delete next[slotKey];
                    return next;
                  });
                  setStatusMessage(`Cleared ${targetLabel} pick.`);
                }}
              />
            );
          })}
          {characters && onSaveSquads && hasAnyPick && (
            <EndgameLineupBar
              title="Stygian Onslaught"
              mode="stygian"
              slots={validSlotKeys.map((slotKey) => ({ slotKey, label: slotLabelMap[slotKey] }))}
              picks={picks}
              baseName={lineupName}
              savedTeams={savedTeams}
              lineups={lineups}
              saveBusy={saveBusy}
              onSave={() => saveLineup("stygian", lineupName, validSlotKeys)}
            />
          )}
        </div>
      </section>

      {characters && onSaveTeam && dialogTarget && (
        <TeamSuggestionsDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          mode="endgame"
          clickedKey={dialogTarget.clickedKey}
          subtitle={`${activeLabel} · ${dialogTarget.boss.name}`}
          suggestedElements={dialogTarget.boss.elements}
          otherContextLabel="other battlefields"
          otherPickedBySlot={otherPickedBySlot}
          slotLabelMap={slotLabelMap}
          pickSlotOptions={[
            {
              slotKey: activeSlotKey,
              shortLabel: activeLabel,
              fullLabel: `Pick for ${activeLabel}`,
              pickedLabel: `Picked for ${activeLabel}`,
            },
          ]}
          currentPicks={picks}
          characters={characters}
          travelerElement={travelerElement}
          savedTeams={savedTeams}
          onSaveTeam={onSaveTeam}
          onFailedAfterClose={() => setStatusMessage(SAVE_TEAM_FAILED)}
          onPickTeam={(slotKey, team) => {
            announcePick("stygian", lineupName, validSlotKeys, slotKey, team);
            setRawPicks((prev) => {
              const next = { ...prev };
              if (team) next[slotKey] = team;
              else delete next[slotKey];
              return next;
            });
          }}
          onUpdatePickedMembers={(slotKey, members) => {
            setRawPicks((prev) => (prev[slotKey] ? { ...prev, [slotKey]: { ...prev[slotKey], members } } : prev));
          }}
          onCloseFocus={() => {
            const el = returnFocusRef.current;
            returnFocusRef.current = null;
            if (el && el.isConnected) el.focus();
          }}
        />
      )}
    </>
  );
}

function StygianBossCard({
  boss,
  sameAs,
  readiness,
  characters,
  pick,
  showPick,
  otherPickedBySlot,
  slotLabelMap,
  savedTeams,
  atTeamCap,
  saving,
  saveBusy,
  onSelectCharacter,
  onSavePick,
  onClearPick,
}: {
  boss: StygianBoss;
  sameAs: number | null;
  readiness: StygianBossReadiness | null;
  characters: EndgameCharacter[] | null;
  pick: EndgamePickedTeam | null;
  showPick: boolean;
  otherPickedBySlot: { slotKey: string; members: string[] }[];
  slotLabelMap: Record<string, string>;
  savedTeams: SavedTeam[];
  atTeamCap: boolean;
  saving: boolean;
  saveBusy: boolean;
  onSelectCharacter?: (characterKey: string, trigger: HTMLElement) => void;
  onSavePick: () => Promise<boolean>;
  onClearPick: () => void;
}) {
  const [showMechanics, setShowMechanics] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const readyCount = readiness?.characters.ready.length ?? 0;
  const targetLabel = `Battlefield ${boss.battlefield}`;

  return (
    <article
      id={`battlefield-${boss.battlefield}`}
      aria-labelledby={`battlefield-${boss.battlefield}-title`}
      className="scroll-mt-24 border border-line bg-card p-4 sm:px-5"
    >
      <div className="flex items-center gap-3">
        <EnemyIcon name={boss.name} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-muted-foreground">
                Battlefield {boss.battlefield}
              </p>
              <h3
                ref={headingRef}
                tabIndex={-1}
                id={`battlefield-${boss.battlefield}-title`}
                className="text-balance rounded-sm font-display text-base font-semibold tracking-[0.02em] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {boss.name}
              </h3>
            </div>
            {readiness &&
              (readyCount >= STYGIAN_TEAM_SIZE ? (
                <span className="shrink-0 text-[13px] tabular-nums">
                  <Ticked>{readyCount} ready</Ticked>
                </span>
              ) : (
                <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-foreground">
                  {readyCount} of {STYGIAN_TEAM_SIZE} ready
                </span>
              ))}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Label as="span">Suggested</Label>
        {boss.elements.map((e) => (
          <ElementChip key={e} element={e} />
        ))}
      </div>
      <p className="mt-1.5 text-pretty text-xs text-muted-foreground">
        {boss.why} Our pick, not the game&apos;s.{sameAs !== null && ` Same elements as Battlefield ${sameAs}.`}
      </p>

      {characters && showPick && (
        <div className="mt-2.5">
          <EndgamePickedStrip
            label={`Picked for ${targetLabel}`}
            clearTargetLabel={targetLabel}
            pick={pick}
            characters={characters}
            otherPickedBySlot={otherPickedBySlot}
            slotLabelMap={slotLabelMap}
            savedTeams={savedTeams}
            atTeamCap={atTeamCap}
            saving={saving}
            saveBusy={saveBusy}
            onSaveTeam={onSavePick}
            onClear={() => {
              onClearPick();
              requestAnimationFrame(() => headingRef.current?.focus());
            }}
          />
        </div>
      )}

      {boss.mechanics && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={showMechanics}
            onClick={() => setShowMechanics((v) => !v)}
            className="inline-flex min-h-6 items-center text-[13px] font-bold text-gold underline underline-offset-2"
          >
            {showMechanics ? "Hide boss mechanics" : "Show boss mechanics"}
            <span className="sr-only"> for {boss.name}</span>
          </button>
          {showMechanics && (
            <div className="mt-2 space-y-2 border border-line/60 bg-background p-3 text-[13px] text-ink-2">
              <div>
                <h4 className="mb-1 text-xs font-bold uppercase tracking-[0.06em] text-foreground">Menacing</h4>
                <ul className="list-disc space-y-1 pl-4">
                  {boss.mechanics.menacing.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="mb-1 text-xs font-bold uppercase tracking-[0.06em] text-foreground">Fearless and Dire changes</h4>
                <ul className="list-disc space-y-1 pl-4">
                  {boss.mechanics.fearlessDire.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {readiness && (
        <div className="mt-3.5 grid gap-4 border-t border-line/45 pt-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {boss.elements.map((e) => (
            <ElementGroup
              key={e}
              element={e}
              label={e}
              ready={readiness.characters.ready.filter((c) => c.element === e)}
              notReady={readiness.characters.notReady.filter((c) => c.element === e)}
              level={STYGIAN_READY_LEVEL}
              onSelect={onSelectCharacter}
            />
          ))}
        </div>
      )}
    </article>
  );
}
