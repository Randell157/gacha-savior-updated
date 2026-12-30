"use client";

import Image from "next/image";
import { ELEMENT_CLASS } from "@/components/CharacterGameInfo";
import type { OfflineLock } from "@/hooks/useOfflineLock";
import { getCharacterDetails, isTraveler } from "@/lib/genshin/characterDetails";
import { isTravelerKey, ownedCharacterKey } from "@/lib/genshin/equipment";
import {
  characterIdentity,
  checkLineup,
  checkTeamReadiness,
  TEAM_SIZE,
  type CharacterGearWarning,
  type GearIssue,
  type LineupMode,
  type SavedLineup,
  type SavedTeam,
} from "@/lib/genshin/teams";
import type { GenshinData } from "@/lib/genshin/types";
import { characterPageName, getCharacterPortrait, getCharacterRarity, rarityEdge } from "@/lib/genshinCharacters";
import { isSmallIcon } from "@/lib/smallIcons";
import { cn, ownEntry } from "@/lib/utils";

const SLOT_LABELS: Record<LineupMode, readonly string[]> = {
  abyss: ["First half", "Second half"],
  stygian: ["Battlefield 1", "Battlefield 2", "Battlefield 3"],
};

function formatIssues(warning: CharacterGearWarning): string[] {
  const parts: string[] = [];
  for (const issue of warning.issues) {
    parts.push(formatIssue(issue, warning));
  }
  return parts;
}

function formatIssue(issue: GearIssue, warning: CharacterGearWarning): string {
  if (issue === "missing-weapon") return "no weapon";
  if (issue === "incomplete-artifacts") return `${warning.artifactCount}/5 artifacts`;
  return `Lv. ${warning.level}`;
}

function displayName(key: string): string {
  return characterPageName(key);
}

function CharacterSlotTile({
  slotKey,
  data,
  ownedKeys,
  travelerElement,
  warning,
  missing,
  repeatCount,
}: {
  slotKey: string | null;
  data: GenshinData;
  ownedKeys: readonly string[];
  travelerElement: string | null;
  warning?: CharacterGearWarning;
  missing: boolean;
  repeatCount: number;
}) {
  if (!slotKey) {
    return (
      <div className="flex min-w-0 flex-col">
        <div
          aria-hidden="true"
          className="grid aspect-square w-full max-w-[96px] place-items-center rounded-br-[10px] border border-dashed border-input bg-background text-[11px] text-muted-foreground"
        >
          Empty
        </div>
        <span className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight text-muted-foreground sm:text-xs">
          Empty slot
        </span>
        <span className="text-[11px] text-muted-foreground" aria-hidden="true">
          &nbsp;
        </span>
      </div>
    );
  }

  const resolvedKey = ownedCharacterKey(slotKey, ownedKeys);
  const name = displayName(resolvedKey);
  const repeated = repeatCount > 1;
  const repeatBadge = repeated && (
    <span
      aria-hidden="true"
      className="absolute right-1 top-1 inline-grid h-[18px] min-w-[18px] place-items-center rounded-[2px] border border-danger-text bg-card px-1 text-[10.5px] font-bold leading-none text-danger-text"
    >
      {repeatCount}×
    </span>
  );

  if (missing) {
    return (
      <div className="flex min-w-0 flex-col">
        <div className="relative grid aspect-square w-full max-w-[96px] place-items-center rounded-br-[10px] border border-dashed border-danger-text bg-background text-xs font-bold text-danger-text">
          <span aria-hidden="true">?</span>
          {repeatBadge}
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 inline-grid h-[18px] min-w-[18px] place-items-center rounded-[2px] border border-gold bg-card px-1 text-[10.5px] font-bold leading-none text-gold"
          >
            !
          </span>
        </div>
        <span className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight text-foreground sm:text-xs">
          {name}
        </span>
        <span className="text-[11px] font-semibold text-danger-text">Missing</span>
        <span className="sr-only">
          {name}: {repeated ? `used in ${repeatCount} teams; ` : ""}not in your latest upload
        </span>
      </div>
    );
  }

  const char = data.characters.find((c) => c.key === resolvedKey);
  const element = isTraveler(resolvedKey)
    ? travelerElement
    : (getCharacterDetails(resolvedKey)?.element ?? null);
  const elClass = element ? ownEntry(ELEMENT_CLASS, element) : undefined;
  const rarity = getCharacterRarity(resolvedKey);
  const portrait = getCharacterPortrait(resolvedKey);
  const issueParts = warning ? formatIssues(warning) : [];
  const hasGear = issueParts.length > 0;

  const srParts: string[] = [];
  if (repeated) srParts.push(`used in ${repeatCount} teams`);
  if (hasGear) srParts.push(issueParts.join(", "));

  return (
    <div className="flex min-w-0 flex-col">
      <div
        className={cn(
          "relative aspect-square w-full max-w-[96px] overflow-hidden rounded-br-[10px] border bg-art",
          rarityEdge(rarity),
          elClass && [elClass, "el-glow"]
        )}
      >
        <Image
          src={portrait}
          alt=""
          fill
          sizes="96px"
          unoptimized={isSmallIcon(portrait)}
          className="object-cover"
        />
        {elClass && <span aria-hidden="true" className="el-pip absolute left-[5px] top-[5px]" />}
        {repeatBadge}
        {hasGear && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 inline-grid h-[18px] min-w-[18px] place-items-center rounded-[2px] border border-gold bg-card px-1 text-[10.5px] font-bold leading-none text-gold"
          >
            !
          </span>
        )}
      </div>
      <span className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight text-foreground sm:text-xs">
        {name}
      </span>
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {char ? `Lv. ${char.level}` : ""}
      </span>
      {srParts.length > 0 && (
        <span className="sr-only">
          {name}: {srParts.join("; ")}
        </span>
      )}
    </div>
  );
}

const ACTION_BTN =
  "press relative inline-flex items-center justify-center rounded-sm px-2 py-1 text-[13px] font-semibold leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:min-h-11 max-sm:min-w-11";

export function TeamCard({
  team,
  data,
  ownedKeys,
  travelerElement,
  lock,
  onEdit,
  onDelete,
}: {
  team: SavedTeam;
  data: GenshinData;
  ownedKeys: readonly string[];
  travelerElement: string | null;
  lock: OfflineLock;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const readiness = checkTeamReadiness(team.slots, data);
  const warningsByKey = new Map(readiness.gearWarnings.map((w) => [w.key, w]));
  const missingSet = new Set(readiness.missingFromUpload);
  const filled = team.slots.filter((s) => s !== null).length;

  const toFix: string[] = [];
  for (const w of readiness.gearWarnings) {
    toFix.push(`${displayName(w.key)}: ${formatIssues(w).join(", ")}`);
  }
  for (const key of readiness.missingFromUpload) {
    toFix.push(`${displayName(key)}: not in your latest upload`);
  }

  const issueCount = readiness.gearWarnings.length + readiness.missingFromUpload.length;
  const checkPhrase = `${issueCount} ${issueCount === 1 ? "character" : "characters"} to check`;
  const meta =
    filled < TEAM_SIZE
      ? `${filled} of ${TEAM_SIZE} slots filled${issueCount > 0 ? ` · ${checkPhrase}` : ""}`
      : issueCount > 0
        ? checkPhrase
        : "Ready · 4 characters";

  return (
    <li>
      <article className="flex h-full flex-col gap-3 border border-line bg-card p-3 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold leading-snug tracking-[0.02em] text-foreground">
              {team.name}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{meta}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={`Edit ${team.name}`}
              onClick={onEdit}
              className={cn(ACTION_BTN, "text-gold hover:underline")}
              {...lock.link}
            >
              Edit
            </button>
            <button
              type="button"
              aria-label={`Delete ${team.name}`}
              onClick={onDelete}
              className={cn(ACTION_BTN, "text-danger-text hover:underline")}
              {...lock.link}
            >
              Delete
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {team.slots.map((slotKey, i) => {
            const resolved = slotKey ? ownedCharacterKey(slotKey, ownedKeys) : null;
            return (
              <CharacterSlotTile
                key={i}
                slotKey={slotKey}
                data={data}
                ownedKeys={ownedKeys}
                travelerElement={travelerElement}
                warning={resolved ? warningsByKey.get(resolved) : undefined}
                missing={slotKey !== null && missingSet.has(slotKey)}
                repeatCount={1}
              />
            );
          })}
        </div>

        {toFix.length > 0 && (
          <div className="mt-auto border border-line bg-background px-2.5 py-2 text-xs leading-relaxed text-ink-2">
            <span className="font-bold text-gold">To fix:</span> {toFix.join(" · ")}
          </div>
        )}
      </article>
    </li>
  );
}

export function LineupCard({
  lineup,
  teamsById,
  data,
  ownedKeys,
  travelerElement,
  lock,
  onEdit,
  onDelete,
}: {
  lineup: SavedLineup;
  teamsById: ReadonlyMap<string, SavedTeam>;
  data: GenshinData;
  ownedKeys: readonly string[];
  travelerElement: string | null;
  lock: OfflineLock;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const result = checkLineup(lineup, teamsById, data);
  const labels = SLOT_LABELS[lineup.mode];

  // Deduplicate gear and missing-from-upload notices across repeated characters.
  const seenFix = new Set<string>();
  const toFix: string[] = [];
  for (const check of result.teams) {
    if (!check) continue;
    for (const w of check.gearWarnings) {
      const id = characterIdentity(w.key);
      if (seenFix.has(id)) continue;
      seenFix.add(id);
      toFix.push(`${displayName(w.key)} (${formatIssues(w).join(", ")})`);
    }
    for (const key of check.missingFromUpload) {
      const id = characterIdentity(key);
      if (seenFix.has(id)) continue;
      seenFix.add(id);
      toFix.push(`${displayName(key)} (not in your latest upload)`);
    }
  }

  const repeatNames = result.repeatedCharacters.map(displayName);
  const travelerRepeats = result.repeatedCharacters.some((key) => isTravelerKey(key));

  return (
    <li>
      <section
        aria-label={lineup.name}
        className="border border-line bg-card p-3 sm:p-4"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold leading-snug tracking-[0.02em] text-foreground">
              {lineup.name}
            </h2>
            <span className="inline-flex items-center border border-line bg-muted px-2 py-0.5 text-[11.5px] font-bold text-gold">
              {lineup.mode === "abyss" ? "Spiral Abyss · 2 teams" : "Stygian Onslaught · 3 teams"}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={`Edit ${lineup.name}`}
              onClick={onEdit}
              className={cn(ACTION_BTN, "text-gold hover:underline")}
              {...lock.link}
            >
              Edit
            </button>
            <button
              type="button"
              aria-label={`Delete ${lineup.name}`}
              onClick={onDelete}
              className={cn(ACTION_BTN, "text-danger-text hover:underline")}
              {...lock.link}
            >
              Delete
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          {result.isReady ? (
            <div className="border border-line/65 bg-background px-2.5 py-2 text-xs leading-relaxed text-ink-2">
              <span className="font-bold text-gold">
                <span aria-hidden="true">✓ </span>Ready
              </span>{" "}
              No repeated characters. Everyone is Lv. 80+ with a weapon and 5 artifacts.
            </div>
          ) : (
            <>
              {repeatNames.length > 0 && (
                <div className="border border-danger-text bg-background px-2.5 py-2 text-xs leading-relaxed text-ink-2">
                  <span className="font-bold text-danger-text">Repeated characters:</span>{" "}
                  {repeatNames.join(", ")} {repeatNames.length === 1 ? "is" : "are"} on more than one team.
                  {travelerRepeats ? " The Traveler counts once, whatever the element." : ""}
                </div>
              )}
              {toFix.length > 0 && (
                <div className="border border-line bg-background px-2.5 py-2 text-xs leading-relaxed text-ink-2">
                  <span className="font-bold text-gold">To fix:</span> {toFix.join(" · ")}
                </div>
              )}
              {result.hasEmptySlots ? (
                <div className="border border-line bg-background px-2.5 py-2 text-xs leading-relaxed text-ink-2">
                  <span className="font-bold text-gold">Incomplete:</span> Pick a team for every slot to check the whole
                  lineup.
                </div>
              ) : (
                result.hasPartialTeams && (
                  <div className="border border-line bg-background px-2.5 py-2 text-xs leading-relaxed text-ink-2">
                    <span className="font-bold text-gold">Incomplete:</span> Fill all 4 slots in every team to check the
                    whole lineup.
                  </div>
                )
              )}
            </>
          )}
        </div>

        <div
          className={cn(
            "mt-3 grid gap-3",
            lineup.mode === "abyss" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 lg:grid-cols-3"
          )}
        >
          {lineup.teamIds.map((teamId, i) => {
            const team = teamId ? teamsById.get(teamId) ?? null : null;
            const check = result.teams[i];
            if (!team) {
              return (
                <div
                  key={i}
                  className="flex min-h-[112px] flex-col justify-center gap-1 border border-dashed border-line/70 bg-background px-3 py-2.5"
                >
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-gold">
                    {labels[i]}
                  </span>
                  <span className="text-sm text-muted-foreground">No team picked yet</span>
                </div>
              );
            }
            const warningsByKey = new Map((check?.gearWarnings ?? []).map((w) => [w.key, w]));
            const missingSet = new Set(check?.missingFromUpload ?? []);
            return (
              <div key={i} className="flex flex-col gap-2 border border-line/70 bg-background p-2.5 sm:p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-gold">
                    {labels[i]}
                  </span>
                  <span className="text-sm font-bold text-foreground">{team.name}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {team.slots.map((slotKey, slotIdx) => {
                    const resolved = slotKey ? ownedCharacterKey(slotKey, ownedKeys) : null;
                    const repeatCount = slotKey ? (result.repeatCounts[characterIdentity(slotKey)] ?? 1) : 1;
                    return (
                      <CharacterSlotTile
                        key={slotIdx}
                        slotKey={slotKey}
                        data={data}
                        ownedKeys={ownedKeys}
                        travelerElement={travelerElement}
                        warning={resolved ? warningsByKey.get(resolved) : undefined}
                        missing={slotKey !== null && missingSet.has(slotKey)}
                        repeatCount={repeatCount}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </li>
  );
}
