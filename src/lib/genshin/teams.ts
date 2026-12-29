/**
 * Curated KQM team archetypes, saved teams/lineups normalization, lineup
 * conflict and gear-readiness checks, and Endgame team matching (Phase 14
 * step 3). Pure, with no `@/` imports, so `npm test` can load it directly.
 */

import {
  ABYSS_READY_LEVEL,
  type AbyssFloor,
  type AbyssHalfName,
  type EndgameCharacter,
  type StygianBoss,
} from "./endgame.ts";
import { buildEquipmentIndex, isTravelerKey, ownedCharacterKey } from "./equipment.ts";
import { itemKey } from "./itemKey.ts";
import type { GenshinData } from "./types.ts";

/** Limits for saved teams and grouped endgame lineups. */
export const MAX_TEAMS = 20;
export const TEAM_SIZE = 4;
export const TEAM_NAME_MAX = 40;
export const MAX_LINEUPS = 10;
export const LINEUP_NAME_MAX = 40;
export const TEAM_READY_LEVEL = ABYSS_READY_LEVEL;
export const REQUIRED_ARTIFACTS = 5;

export type LineupMode = "abyss" | "stygian";

export const LINEUP_TEAM_COUNT: Record<LineupMode, number> = {
  abyss: 2,
  stygian: 3,
};

export interface SavedTeam {
  id: string;
  name: string;
  /** Always length TEAM_SIZE (4); each entry is an export character key or null. */
  slots: (string | null)[];
}

export interface SavedLineup {
  id: string;
  name: string;
  mode: LineupMode;
  /** Length 2 for Abyss, 3 for Stygian; each entry is a SavedTeam id or null. */
  teamIds: (string | null)[];
}

export interface TeamSlotFixed {
  character: string;
}

export interface TeamSlotFlex {
  label: string;
  options: string[];
}

export type TeamSlot = TeamSlotFixed | TeamSlotFlex;

export interface TeamArchetype {
  id: string;
  name: string;
  elements: string[];
  reactions: string[];
  slots: TeamSlot[];
  source: string;
}

export interface TeamCatalog {
  infographicOnly: string[];
  noGuideYet: string[];
  teams: TeamArchetype[];
}

export const isFixedSlot = (slot: TeamSlot): slot is TeamSlotFixed => "character" in slot;

/** Strict allowlist for KeqingMains quick guides and official KQM infographics. */
export const isKqmSourceUrl = (url: string): boolean =>
  /^https:\/\/(kqm-uploads\.)?keqingmains\.com\//.test(url);

/**
 * Canonical identity for repeat checks: every Traveler key ("Traveler",
 * "TravelerAnemo", "Traveler:Pyro", etc.) shares one identity so Traveler
 * is only counted once across teams in a lineup or Endgame floor/season.
 */
export function characterIdentity(key: string): string {
  return isTravelerKey(key) ? "traveler" : itemKey(key);
}

/** Trims and collapses whitespace in a team or lineup name, capped at `max` code points. */
export function cleanName(raw: string, max = TEAM_NAME_MAX): string {
  const collapsed = raw.replace(/\s+/g, " ").trim();
  return Array.from(collapsed).slice(0, max).join("").trim();
}

export function isValidTeamName(raw: string): boolean {
  return cleanName(raw, TEAM_NAME_MAX).length > 0;
}

export function isValidLineupName(raw: string): boolean {
  return cleanName(raw, LINEUP_NAME_MAX).length > 0;
}

function cleanId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().slice(0, 64);
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Reads saved teams from Firestore or untrusted input: enforces `MAX_TEAMS`,
 * 4 slots per team, unique IDs, cleaned names, and no repeated characters
 * (counting Traveler once) within a single team.
 */
export function normalizeTeams(raw: unknown): SavedTeam[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedTeam[] = [];
  const seenIds = new Set<string>();
  for (const entry of raw) {
    if (out.length >= MAX_TEAMS) break;
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const id = cleanId(obj.id);
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);

    const rawName = typeof obj.name === "string" ? cleanName(obj.name, TEAM_NAME_MAX) : "";
    const name = rawName || `Team ${out.length + 1}`;

    const rawSlots = Array.isArray(obj.slots) ? obj.slots : [];
    const slots: (string | null)[] = [];
    const seenMembers = new Set<string>();
    for (let i = 0; i < TEAM_SIZE; i++) {
      const value = rawSlots[i];
      if (typeof value === "string" && value.trim().length > 0) {
        const key = value.trim().slice(0, 64);
        const identity = characterIdentity(key);
        if (seenMembers.has(identity)) {
          slots.push(null);
        } else {
          seenMembers.add(identity);
          slots.push(key);
        }
      } else {
        slots.push(null);
      }
    }

    out.push({ id, name, slots });
  }
  return out;
}

/**
 * Reads saved lineups from Firestore or untrusted input: enforces
 * `MAX_LINEUPS`, valid mode ("abyss" or "stygian"), 2 or 3 team slots,
 * unique IDs, and optionally drops references to deleted team IDs.
 */
export function normalizeLineups(
  raw: unknown,
  validTeamIds?: ReadonlySet<string>,
): SavedLineup[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedLineup[] = [];
  const seenIds = new Set<string>();
  for (const entry of raw) {
    if (out.length >= MAX_LINEUPS) break;
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const id = cleanId(obj.id);
    if (!id || seenIds.has(id)) continue;
    if (obj.mode !== "abyss" && obj.mode !== "stygian") continue;
    seenIds.add(id);

    const mode: LineupMode = obj.mode;
    const count = LINEUP_TEAM_COUNT[mode];
    const rawName = typeof obj.name === "string" ? cleanName(obj.name, LINEUP_NAME_MAX) : "";
    const name = rawName || `Lineup ${out.length + 1}`;

    const rawTeamIds = Array.isArray(obj.teamIds) ? obj.teamIds : [];
    const teamIds: (string | null)[] = [];
    const seenTeams = new Set<string>();
    for (let i = 0; i < count; i++) {
      const tid = cleanId(rawTeamIds[i]);
      if (!tid || seenTeams.has(tid) || (validTeamIds && !validTeamIds.has(tid))) {
        teamIds.push(null);
      } else {
        seenTeams.add(tid);
        teamIds.push(tid);
      }
    }

    out.push({ id, name, mode, teamIds });
  }
  return out;
}

/**
 * Aligns saved team slots to the latest upload's export keys (for example,
 * moving "TravelerAnemo" to "Traveler" or fixing casing) via `ownedCharacterKey`.
 */
export function alignTravelerTeams(
  teams: readonly SavedTeam[],
  ownedKeys: readonly string[],
): SavedTeam[] {
  if (ownedKeys.length === 0) return teams.map((t) => ({ ...t, slots: [...t.slots] }));
  return teams.map((team) => {
    const seen = new Set<string>();
    const slots = team.slots.map((slot) => {
      if (!slot) return null;
      const aligned = ownedCharacterKey(slot, ownedKeys);
      const identity = characterIdentity(aligned);
      if (seen.has(identity)) return null;
      seen.add(identity);
      return aligned;
    });
    return { ...team, slots };
  });
}

/**
 * Returns a copy of `lineups` with any slot referencing `teamId` cleared to null.
 */
export function removeTeamFromLineups(
  lineups: readonly SavedLineup[],
  teamId: string,
): SavedLineup[] {
  return lineups.map((lineup) => ({
    ...lineup,
    teamIds: lineup.teamIds.map((id) => (id === teamId ? null : id)),
  }));
}

/** Returns the lineups that currently reference `teamId`. */
export function lineupsUsingTeam(
  lineups: readonly SavedLineup[],
  teamId: string,
): SavedLineup[] {
  return lineups.filter((lineup) => lineup.teamIds.includes(teamId));
}

/**
 * Counts how many teams in a lineup include each character identity (Traveler
 * counted once regardless of element or GOOD key spelling).
 */
export function countCharacterRepeats(
  teams: readonly (readonly (string | null)[])[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const slots of teams) {
    const inThisTeam = new Set<string>();
    for (const key of slots) {
      if (!key) continue;
      const id = characterIdentity(key);
      if (inThisTeam.has(id)) continue;
      inThisTeam.add(id);
      counts[id] = (counts[id] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * Finds characters repeated across two or more teams in a lineup.
 * Traveler is counted once regardless of element or GOOD key spelling.
 */
export function findRepeatedCharacters(
  teams: readonly (readonly (string | null)[])[],
): string[] {
  const counts = new Map<string, { firstKey: string; count: number }>();
  for (const slots of teams) {
    const inThisTeam = new Set<string>();
    for (const key of slots) {
      if (!key) continue;
      const id = characterIdentity(key);
      if (inThisTeam.has(id)) continue;
      inThisTeam.add(id);
      const prev = counts.get(id);
      if (prev) prev.count += 1;
      else counts.set(id, { firstKey: key, count: 1 });
    }
  }
  return [...counts.values()].filter((v) => v.count > 1).map((v) => v.firstKey);
}

export type GearIssue = "missing-weapon" | "incomplete-artifacts" | "under-level";

export interface CharacterGearWarning {
  key: string;
  level: number;
  hasWeapon: boolean;
  artifactCount: number;
  issues: GearIssue[];
}

export interface TeamReadinessCheck {
  gearWarnings: CharacterGearWarning[];
  missingFromUpload: string[];
}

/**
 * Read-only gear-readiness check for one team against the current upload:
 * flags missing weapon, fewer than 5 artifacts, or level below `readyLevel` (80).
 */
export function checkTeamReadiness(
  slots: readonly (string | null)[],
  data: GenshinData,
  readyLevel = TEAM_READY_LEVEL,
): TeamReadinessCheck {
  const ownedKeys = data.characters.map((c) => c.key);
  const charsByKey = new Map(data.characters.map((c) => [c.key, c]));
  const equipment = buildEquipmentIndex(data);

  const gearWarnings: CharacterGearWarning[] = [];
  const missingFromUpload: string[] = [];

  for (const slot of slots) {
    if (!slot) continue;
    const resolvedKey = ownedCharacterKey(slot, ownedKeys);
    const char = charsByKey.get(resolvedKey);
    if (!char) {
      missingFromUpload.push(slot);
      continue;
    }
    const eq = equipment.get(resolvedKey);
    const hasWeapon = Boolean(eq?.weapon);
    const artifactCount = eq?.artifacts.length ?? 0;
    const issues: GearIssue[] = [];
    if (!hasWeapon) issues.push("missing-weapon");
    if (artifactCount < REQUIRED_ARTIFACTS) issues.push("incomplete-artifacts");
    if (char.level < readyLevel) issues.push("under-level");
    if (issues.length > 0) {
      gearWarnings.push({
        key: resolvedKey,
        level: char.level,
        hasWeapon,
        artifactCount,
        issues,
      });
    }
  }

  return { gearWarnings, missingFromUpload };
}

export interface LineupCheckResult {
  repeatedCharacters: string[];
  /** Number of teams containing each character identity (keyed by `characterIdentity`). */
  repeatCounts: Record<string, number>;
  teams: (TeamReadinessCheck | null)[];
  hasEmptySlots: boolean;
  hasPartialTeams: boolean;
  hasWarnings: boolean;
  /** True only when every lineup slot has a full 4-character team and zero warnings exist. */
  isReady: boolean;
}

/** Checks a grouped Abyss or Stygian lineup for repeated characters and gear readiness. */
export function checkLineup(
  lineup: SavedLineup,
  teamsById: ReadonlyMap<string, SavedTeam>,
  data: GenshinData,
  readyLevel = TEAM_READY_LEVEL,
): LineupCheckResult {
  const resolvedTeams = lineup.teamIds.map((id) => (id ? teamsById.get(id) ?? null : null));
  const slotLists = resolvedTeams.map((t) => (t ? t.slots : []));
  const repeatedCharacters = findRepeatedCharacters(slotLists);
  const repeatCounts = countCharacterRepeats(slotLists);
  const teams = resolvedTeams.map((t) => (t ? checkTeamReadiness(t.slots, data, readyLevel) : null));
  const hasEmptySlots = resolvedTeams.some((t) => t === null);
  const hasPartialTeams = resolvedTeams.some(
    (t) => t !== null && t.slots.filter((s) => s !== null).length < TEAM_SIZE,
  );
  const hasWarnings =
    repeatedCharacters.length > 0 ||
    teams.some((t) => t !== null && (t.gearWarnings.length > 0 || t.missingFromUpload.length > 0));
  const isReady = !hasEmptySlots && !hasPartialTeams && !hasWarnings;
  return {
    repeatedCharacters,
    repeatCounts,
    teams,
    hasEmptySlots,
    hasPartialTeams,
    hasWarnings,
    isReady,
  };
}

/** True when both halves of an Abyss floor share the exact same disorder and suggested elements. */
export function sameAbyssHalves(floor: AbyssFloor): boolean {
  return (
    JSON.stringify([floor.halves.first.disorder, floor.halves.first.elements]) ===
    JSON.stringify([floor.halves.second.disorder, floor.halves.second.elements])
  );
}

/** Session pick key for an Abyss floor half (even when `sameAbyssHalves` merges the card). */
export function abyssPickKey(floorNumber: number, half: AbyssHalfName): string {
  return `f${floorNumber}:${half}`;
}

/** Both pick keys for a floor (Half 1 and Half 2), including merged-half floors. */
export function abyssFloorPickKeys(floor: AbyssFloor): [string, string] {
  return [abyssPickKey(floor.floor, "first"), abyssPickKey(floor.floor, "second")];
}

/** Session pick key for a Stygian Onslaught battlefield boss. */
export function stygianPickKey(boss: Pick<StygianBoss, "battlefield">): string {
  return `b${boss.battlefield}`;
}

/** Collects characters already picked in other slots of the same Abyss floor or Stygian season. */
export function otherPickedCharacters(
  picks: Readonly<Record<string, readonly (string | null)[]>>,
  currentSlotKey: string,
  scopeKeys?: readonly string[],
): string[] {
  const allowed = scopeKeys ? new Set(scopeKeys) : null;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const [slotKey, members] of Object.entries(picks)) {
    if (slotKey === currentSlotKey) continue;
    if (allowed && !allowed.has(slotKey)) continue;
    for (const key of members) {
      if (!key) continue;
      const id = characterIdentity(key);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(key);
    }
  }
  return out;
}

/** Characters in `teamKeys` that overlap `otherKeys`, counting Traveler once regardless of element. */
export function teamOverlaps(
  teamKeys: readonly (string | null)[],
  otherKeys: readonly string[],
): string[] {
  const blocked = new Set(otherKeys.map(characterIdentity));
  const seen = new Set<string>();
  const overlaps: string[] = [];
  for (const key of teamKeys) {
    if (!key) continue;
    const id = characterIdentity(key);
    if (blocked.has(id) && !seen.has(id)) {
      seen.add(id);
      overlaps.push(key);
    }
  }
  return overlaps;
}

export interface ResolvedTeamMember {
  key: string;
  level: number;
  element: string;
  needsLeveling: boolean;
  /** Flex slot label when filled from a flex slot, null for a fixed slot. */
  flexLabel: string | null;
}

export interface MatchedEndgameTeam {
  archetype: TeamArchetype;
  members: ResolvedTeamMember[];
  /** True when the archetype's elements intersect the half's or boss's suggested elements. */
  fitsSuggestedElements: boolean;
  /** How many of the archetype's elements match the suggested elements. */
  elementMatchCount: number;
  /** True when at least one resolved member is below `readyLevel` (80). */
  needsLeveling: boolean;
  /** Characters in this team that overlap already-picked teams on the other half/bosses. */
  overlaps: string[];
}

export interface MatchEndgameTeamsOptions {
  clickedKey: string;
  suggestedElements: readonly string[];
  characters: readonly EndgameCharacter[];
  catalog: readonly TeamArchetype[];
  readyLevel?: number;
  /** Characters already picked in the other Abyss half or other Stygian bosses. */
  otherPickedKeys?: readonly string[];
  /** When true, omits teams that overlap `otherPickedKeys`. */
  excludeOverlaps?: boolean;
}

export interface EndgameTeamSuggestions {
  suggestions: MatchedEndgameTeam[];
  /** True when the player owns Traveler but has not picked their element yet. */
  travelerUnpicked: boolean;
}

interface ParsedSpec {
  isTraveler: boolean;
  element: string | null;
  identity: string;
}

function parseSlotEntry(entry: string): ParsedSpec {
  if (entry.startsWith("Traveler:")) {
    return {
      isTraveler: true,
      element: entry.slice("Traveler:".length),
      identity: "traveler",
    };
  }
  return {
    isTraveler: isTravelerKey(entry),
    element: null,
    identity: characterIdentity(entry),
  };
}

interface OwnedCandidate {
  key: string;
  level: number;
  element: string;
  identity: string;
  priority: number;
}

/**
 * Matches curated KQM archetypes against the player's owned roster for a
 * clicked character in an Abyss half or Stygian Onslaught boss.
 *
 * Rules (from docs/DESIGN.md Phase 14 Step 3):
 * - Owned characters only; skip an archetype if any slot has no owned fit.
 * - Unpicked Traveler (`element === null`) is omitted from all suggestions.
 * - Flex slots pick the player's highest-level fitting character (Lv 80+ first,
 *   then highest level below 80, then KQM list order as tie-breaker).
 * - Sorted: suggested-element matches first, then Lv 80+ ready teams before
 *   "Needs leveling" teams, then more matched elements, then higher total level.
 */
export function matchEndgameTeams(options: MatchEndgameTeamsOptions): EndgameTeamSuggestions {
  const {
    clickedKey,
    suggestedElements,
    characters,
    catalog,
    readyLevel = TEAM_READY_LEVEL,
    otherPickedKeys = [],
    excludeOverlaps = false,
  } = options;

  let travelerUnpicked = false;
  const ownedByIdentity = new Map<string, EndgameCharacter & { element: string }>();

  for (const char of characters) {
    const id = characterIdentity(char.key);
    if (id === "traveler" && char.element === null) {
      travelerUnpicked = true;
      continue;
    }
    if (char.element === null) continue;
    const prev = ownedByIdentity.get(id);
    if (!prev || char.level > prev.level) {
      ownedByIdentity.set(id, { key: char.key, level: char.level, element: char.element });
    }
  }

  const clickedId = characterIdentity(clickedKey);
  const clickedOwned = ownedByIdentity.get(clickedId);
  if (!clickedOwned) {
    return { suggestions: [], travelerUnpicked };
  }

  const suggestedSet = new Set(suggestedElements);
  const blockedIdentities = new Set(otherPickedKeys.map(characterIdentity));
  const matches: { item: MatchedEndgameTeam; totalLevel: number; catalogIndex: number }[] = [];

  for (let catalogIndex = 0; catalogIndex < catalog.length; catalogIndex++) {
    const archetype = catalog[catalogIndex];
    if (archetype.slots.length !== TEAM_SIZE) continue;

    // Build candidate lists per slot, keeping only owned characters that match the spec.
    const slotCandidates: OwnedCandidate[][] = [];
    let clickedCanFitAnySlot = false;
    let impossible = false;

    for (const slot of archetype.slots) {
      const specs = isFixedSlot(slot) ? [slot.character] : slot.options;
      const candidates: OwnedCandidate[] = [];
      const seenInSlot = new Set<string>();

      for (let priority = 0; priority < specs.length; priority++) {
        const parsed = parseSlotEntry(specs[priority]);
        if (seenInSlot.has(parsed.identity)) continue;
        const owned = ownedByIdentity.get(parsed.identity);
        if (!owned) continue;
        if (parsed.isTraveler && parsed.element !== null && owned.element !== parsed.element) {
          continue;
        }
        seenInSlot.add(parsed.identity);
        if (parsed.identity === clickedId) clickedCanFitAnySlot = true;
        candidates.push({
          key: owned.key,
          level: owned.level,
          element: owned.element,
          identity: parsed.identity,
          priority,
        });
      }

      if (candidates.length === 0) {
        impossible = true;
        break;
      }

      // Sort each slot's candidates: Lv 80+ first, then highest level, then KQM priority, then key.
      candidates.sort((a, b) => {
        const aReady = a.level >= readyLevel ? 1 : 0;
        const bReady = b.level >= readyLevel ? 1 : 0;
        if (aReady !== bReady) return bReady - aReady;
        if (a.level !== b.level) return b.level - a.level;
        if (a.priority !== b.priority) return a.priority - b.priority;
        return itemKey(a.key).localeCompare(itemKey(b.key));
      });
      slotCandidates.push(candidates);
    }

    if (impossible || !clickedCanFitAnySlot) continue;

    // Find the best valid 4-character assignment that includes `clickedId` with no repeats.
    // When `otherPickedKeys` is set, avoid blocked characters when possible (or exclude them when `excludeOverlaps` is true).
    const best = solveBestAssignment(
      slotCandidates,
      clickedId,
      readyLevel,
      blockedIdentities,
      excludeOverlaps,
    );
    if (!best) continue;

    const members: ResolvedTeamMember[] = best.map((cand, i) => {
      const slot = archetype.slots[i];
      return {
        key: cand.key,
        level: cand.level,
        element: cand.element,
        needsLeveling: cand.level < readyLevel,
        flexLabel: isFixedSlot(slot) ? null : slot.label,
      };
    });

    const overlaps = teamOverlaps(
      members.map((m) => m.key),
      otherPickedKeys,
    );
    if (excludeOverlaps && overlaps.length > 0) continue;

    const memberElements = new Set(members.map((m) => m.element));
    const elementMatchCount = [...memberElements].filter((el) => suggestedSet.has(el)).length;
    const fitsSuggestedElements = elementMatchCount > 0;
    const needsLeveling = members.some((m) => m.needsLeveling);
    const totalLevel = members.reduce((sum, m) => sum + m.level, 0);

    matches.push({
      item: {
        archetype,
        members,
        fitsSuggestedElements,
        elementMatchCount,
        needsLeveling,
        overlaps,
      },
      totalLevel,
      catalogIndex,
    });
  }

  matches.sort((a, b) => {
    if (a.item.fitsSuggestedElements !== b.item.fitsSuggestedElements) {
      return a.item.fitsSuggestedElements ? -1 : 1;
    }
    if (a.item.needsLeveling !== b.item.needsLeveling) {
      return a.item.needsLeveling ? 1 : -1;
    }
    if (a.item.elementMatchCount !== b.item.elementMatchCount) {
      return b.item.elementMatchCount - a.item.elementMatchCount;
    }
    if (a.totalLevel !== b.totalLevel) {
      return b.totalLevel - a.totalLevel;
    }
    return a.catalogIndex - b.catalogIndex;
  });

  return {
    suggestions: matches.map((m) => m.item),
    travelerUnpicked,
  };
}

/**
 * Picks one unique owned character per slot (4 slots max) such that `clickedId`
 * is present, preferring: (1) fewest overlaps with `blockedIdentities` (or
 * zero when `excludeOverlaps` is true), (2) fewest members below `readyLevel`,
 * (3) highest total level, (4) lowest sum of KQM priority ranks.
 */
function solveBestAssignment(
  slotCandidates: readonly (readonly OwnedCandidate[])[],
  clickedId: string,
  readyLevel: number,
  blockedIdentities: ReadonlySet<string>,
  excludeOverlaps: boolean,
): OwnedCandidate[] | null {
  let best: OwnedCandidate[] | null = null;
  let bestOverlaps = Infinity;
  let bestUnder = Infinity;
  let bestTotalLevel = -1;
  let bestPrioritySum = Infinity;

  const chosen: OwnedCandidate[] = new Array(slotCandidates.length);
  const used = new Set<string>();

  const search = (
    slotIdx: number,
    hasClicked: boolean,
    overlapCount: number,
    underCount: number,
    totalLevel: number,
    prioritySum: number,
  ) => {
    if (overlapCount > bestOverlaps) return;
    if (overlapCount === bestOverlaps && underCount > bestUnder) return;
    if (slotIdx === slotCandidates.length) {
      if (!hasClicked) return;
      const better =
        best === null ||
        overlapCount < bestOverlaps ||
        (overlapCount === bestOverlaps && underCount < bestUnder) ||
        (overlapCount === bestOverlaps && underCount === bestUnder && totalLevel > bestTotalLevel) ||
        (overlapCount === bestOverlaps &&
          underCount === bestUnder &&
          totalLevel === bestTotalLevel &&
          prioritySum < bestPrioritySum);
      if (better) {
        best = [...chosen];
        bestOverlaps = overlapCount;
        bestUnder = underCount;
        bestTotalLevel = totalLevel;
        bestPrioritySum = prioritySum;
      }
      return;
    }

    const candidates = slotCandidates[slotIdx];
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      if (used.has(cand.identity)) continue;
      const isBlocked = blockedIdentities.has(cand.identity);
      if (excludeOverlaps && isBlocked) continue;
      used.add(cand.identity);
      chosen[slotIdx] = cand;
      search(
        slotIdx + 1,
        hasClicked || cand.identity === clickedId,
        overlapCount + (isBlocked ? 1 : 0),
        underCount + (cand.level < readyLevel ? 1 : 0),
        totalLevel + cand.level,
        prioritySum + cand.priority,
      );
      used.delete(cand.identity);
    }
  };

  search(0, false, 0, 0, 0, 0);
  return best;
}
