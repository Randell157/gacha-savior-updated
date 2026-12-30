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

/** True when a source URL points to an official KQM infographic image. */
export const isKqmInfographicUrl = (url: string): boolean =>
  /^https:\/\/kqm-uploads\.keqingmains\.com\//.test(url);

/** Community team terms shown with an anchored explanation tooltip. */
export const COMMUNITY_TERMS = {
  PHEC: "Pyro, Hydro, Electro, or Cryo. This is also the Swirl priority order.",
  FFXX: "Usually Faruzan, Furina, Xianyun, and Xiao. Players use this name for Xiao's main plunge team.",
  Kloverload: "Players use this name for Klee's Overloaded teams, which use Pyro and Electro.",
} as const;

export type CommunityTermKey = keyof typeof COMMUNITY_TERMS;

const COMMUNITY_TERM_PATTERN = /\b(PHEC|FFXX|Kloverload)\b/g;

/** Finds unique community terms appearing in an archetype's name or flex slot labels, in order. */
export function findCommunityTerms(
  archetype: Pick<TeamArchetype, "name" | "slots">,
): CommunityTermKey[] {
  const found: CommunityTermKey[] = [];
  const seen = new Set<CommunityTermKey>();
  const scan = (text: string) => {
    for (const match of text.matchAll(COMMUNITY_TERM_PATTERN)) {
      const term = match[1] as CommunityTermKey;
      if (!seen.has(term)) {
        seen.add(term);
        found.push(term);
      }
    }
  };
  scan(archetype.name);
  for (const slot of archetype.slots) {
    if (!isFixedSlot(slot)) scan(slot.label);
  }
  return found;
}

/** Formats a list of names as natural English ("A", "A and B", "A, B, and C"). */
export function formatNameList(names: readonly string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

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

/** Canonical sorted identity key for comparing whether two teams contain the same characters. */
export function teamCharacterSignature(slots: readonly (string | null)[]): string {
  const ids = new Set<string>();
  for (const slot of slots) {
    if (!slot) continue;
    ids.add(characterIdentity(slot));
  }
  return [...ids].sort().join("|");
}

/** True when a non-empty team matches any saved team's exact set of characters (ignoring slot order). */
export function isTeamSaved(
  memberKeys: readonly (string | null)[],
  savedTeams: readonly SavedTeam[],
): boolean {
  const target = teamCharacterSignature(memberKeys);
  if (!target) return false;
  return savedTeams.some((team) => teamCharacterSignature(team.slots) === target);
}

/**
 * The saved team a new or edited one would copy: the same characters, whatever the name or
 * order. An edited team (`editing`) that keeps its characters is never a copy, so a team
 * that already has one can still be renamed.
 */
export function findTeamCopy(
  slots: readonly (string | null)[],
  savedTeams: readonly SavedTeam[],
  editing: SavedTeam | null = null,
): SavedTeam | null {
  const target = teamCharacterSignature(slots);
  if (!target || (editing && teamCharacterSignature(editing.slots) === target)) return null;
  return savedTeams.find((team) => team.id !== editing?.id && teamCharacterSignature(team.slots) === target) ?? null;
}

/** True when a character (or Traveler with their picked element) is listed in `noGuideYet`. */
export function isNoGuideYet(
  characterKey: string,
  travelerElement: string | null,
  noGuideYet: readonly string[],
): boolean {
  if (isTravelerKey(characterKey)) {
    if (!travelerElement) return false;
    return noGuideYet.includes(`Traveler (${travelerElement})`);
  }
  const target = characterIdentity(characterKey);
  return noGuideYet.some((entry) => !entry.startsWith("Traveler (") && characterIdentity(entry) === target);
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

/** Session pick for one Abyss half or Stygian battlefield. */
export interface EndgamePickedTeam {
  archetypeId: string;
  name: string;
  /** Always 4 owned character export keys. */
  members: string[];
}

export interface NormalizeEndgamePicksOptions {
  travelerElement?: string | null;
  catalog?: readonly TeamArchetype[];
}

/**
 * Normalizes remembered Endgame picks from `sessionStorage`: enforces valid
 * slot keys, unique 4-character teams, owned characters, and (when `options`
 * is passed) valid catalog IDs and a picked Traveler element. A fixed Traveler
 * slot needs the guide's element; a flex slot takes any, since players can put
 * characters from outside the guide there.
 */
export function normalizeEndgamePicks(
  raw: unknown,
  validSlotKeys?: readonly string[],
  ownedKeys?: readonly string[],
  options?: NormalizeEndgamePicksOptions,
): Record<string, EndgamePickedTeam> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const allowedSlots = validSlotKeys ? new Set(validSlotKeys) : null;
  const ownedSet = ownedKeys ? new Set(ownedKeys) : null;
  const catalogById = options?.catalog ? new Map(options.catalog.map((t) => [t.id, t])) : null;
  const checkTraveler = options !== undefined;
  const travelerElement = options?.travelerElement ?? null;
  const out: Record<string, EndgamePickedTeam> = {};

  for (const [slotKey, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (allowedSlots && !allowedSlots.has(slotKey)) continue;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const archetypeId = cleanId(obj.archetypeId);
    const name = typeof obj.name === "string" ? cleanName(obj.name, TEAM_NAME_MAX) : "";
    if (!archetypeId || !name || !Array.isArray(obj.members) || obj.members.length !== TEAM_SIZE) {
      continue;
    }
    const archetype = catalogById ? catalogById.get(archetypeId) : undefined;
    if (catalogById && (!archetype || archetype.slots.length !== TEAM_SIZE)) {
      continue;
    }
    const members: string[] = [];
    const seen = new Set<string>();
    let valid = true;
    for (let i = 0; i < obj.members.length; i++) {
      const m = obj.members[i];
      if (typeof m !== "string" || !m.trim()) {
        valid = false;
        break;
      }
      const key = m.trim().slice(0, 64);
      const resolved = ownedKeys && ownedKeys.length > 0 ? ownedCharacterKey(key, ownedKeys) : key;
      if (ownedSet && !ownedSet.has(resolved)) {
        valid = false;
        break;
      }
      if (checkTraveler && isTravelerKey(resolved)) {
        if (!travelerElement) {
          valid = false;
          break;
        }
        const slot = archetype?.slots[i];
        if (slot && isFixedSlot(slot)) {
          const parsed = parseSlotEntry(slot.character);
          if (!parsed.isTraveler || (parsed.element !== null && parsed.element !== travelerElement)) {
            valid = false;
            break;
          }
        }
      }
      const id = characterIdentity(resolved);
      if (seen.has(id)) {
        valid = false;
        break;
      }
      seen.add(id);
      members.push(resolved);
    }
    if (valid && members.length === TEAM_SIZE) {
      out[slotKey] = { archetypeId, name, members };
    }
  }
  return out;
}

/** Owned characters by identity, so the Traveler is there once; the highest-level copy wins, as in the matcher. */
export function ownedByCharacterIdentity(
  characters: readonly EndgameCharacter[],
): Map<string, EndgameCharacter> {
  const owned = new Map<string, EndgameCharacter>();
  for (const char of characters) {
    const id = characterIdentity(char.key);
    const prev = owned.get(id);
    if (!prev || char.level > prev.level) owned.set(id, char);
  }
  return owned;
}

/**
 * The member a flex slot gets when `key` is put there: one of the guide's options, or any other
 * owned character (a custom pick). Null for a fixed slot, a character who isn't owned, and a
 * Traveler with no element picked. The caller checks that they aren't on the team already.
 */
export function swapFlexMember(
  member: ResolvedTeamMember,
  key: string,
  owned: ReadonlyMap<string, EndgameCharacter>,
  readyLevel = TEAM_READY_LEVEL,
): ResolvedTeamMember | null {
  if (member.flexLabel === null) return null;
  const id = characterIdentity(key);
  const option = member.flexOptions.find((o) => characterIdentity(o.key) === id);
  const character = option ?? owned.get(id);
  if (!character || (id === "traveler" && character.element === null)) return null;
  return {
    ...member,
    key: character.key,
    level: character.level,
    element: character.element ?? "",
    needsLeveling: character.level < readyLevel,
  };
}

/** True when a flex slot holds a character the guide doesn't list for it ("Your pick"). */
export function isCustomPick(member: ResolvedTeamMember): boolean {
  if (member.flexLabel === null) return false;
  const id = characterIdentity(member.key);
  return !member.flexOptions.some((o) => characterIdentity(o.key) === id);
}

/**
 * Restores currently picked members (including manual flex swaps, characters from
 * outside the guide, and merged-floor picks that were excluded from the solver) onto
 * matched suggestions so reopening a dialog always shows the exact picked team. With `clickedKey`, a pick without
 * that character is left alone, so "Team ideas for X" always shows teams with X.
 */
export function applyEndgamePickedMembers(
  suggestions: readonly MatchedEndgameTeam[],
  currentPicks: Readonly<Record<string, EndgamePickedTeam>>,
  controlledSlotKeys: readonly string[],
  suggestedElements: readonly string[],
  characters: readonly EndgameCharacter[],
  readyLevel = TEAM_READY_LEVEL,
  clickedKey?: string,
): MatchedEndgameTeam[] {
  const owned = ownedByCharacterIdentity(characters);
  const clickedId = clickedKey === undefined ? null : characterIdentity(clickedKey);
  const suggestedSet = new Set(suggestedElements);
  const updated = suggestions.map((item, index) => {
    // On a merged floor both halves can hold this team type, so take the one with the clicked character.
    const pick = controlledSlotKeys
      .map((slotKey) => currentPicks[slotKey])
      .find(
        (p) =>
          p?.archetypeId === item.archetype.id &&
          (clickedId === null || p.members.some((k) => characterIdentity(k) === clickedId)),
      );
    if (!pick || pick.members.length !== item.members.length) return { item, index };

    const restored: ResolvedTeamMember[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < item.members.length; i++) {
      const member = item.members[i];
      const pickKey = pick.members[i];
      const pickId = characterIdentity(pickKey);
      if (seen.has(pickId)) return { item, index };
      if (member.flexLabel === null) {
        if (pickId !== characterIdentity(member.key)) return { item, index };
        seen.add(pickId);
        restored.push(member);
      } else {
        const swapped = swapFlexMember(member, pickKey, owned, readyLevel);
        if (!swapped) return { item, index };
        seen.add(pickId);
        restored.push(swapped);
      }
    }

    const memberElements = new Set(restored.map((m) => m.element));
    const elementMatchCount = [...memberElements].filter((el) => suggestedSet.has(el)).length;
    return {
      item: {
        ...item,
        members: restored,
        needsLeveling: restored.some((m) => m.needsLeveling),
        elementMatchCount,
        fitsSuggestedElements: elementMatchCount > 0,
      },
      index,
    };
  });

  // Re-sort with the same order as matchEndgameTeams so swapped under-80 picks never sit above ready teams.
  updated.sort((a, b) => {
    if (a.item.fitsSuggestedElements !== b.item.fitsSuggestedElements) {
      return a.item.fitsSuggestedElements ? -1 : 1;
    }
    if (a.item.needsLeveling !== b.item.needsLeveling) {
      return a.item.needsLeveling ? 1 : -1;
    }
    if (a.item.elementMatchCount !== b.item.elementMatchCount) {
      return b.item.elementMatchCount - a.item.elementMatchCount;
    }
    const aTotal = a.item.members.reduce((sum, m) => sum + m.level, 0);
    const bTotal = b.item.members.reduce((sum, m) => sum + m.level, 0);
    if (aTotal !== bTotal) {
      return bTotal - aTotal;
    }
    return a.index - b.index;
  });

  return updated.map((entry) => entry.item);
}

export interface SuggestionOverlaps {
  /** Each repeated character's identity, with how many teams they'd be on (this one included) */
  ids: Map<string, number>;
  sentences: string[];
  otherPickedIds: Set<string>;
}

/** True when `pick` is this archetype with these same characters (the same team type can be filled differently). */
export function isSamePick(
  pick: EndgamePickedTeam | undefined,
  archetypeId: string,
  memberKeys: readonly string[],
): boolean {
  return pick?.archetypeId === archetypeId && teamCharacterSignature(pick.members) === teamCharacterSignature(memberKeys);
}

/**
 * Computes character overlaps for a suggestion card against other picked slots.
 * Skips a slot only when it is controlled by the open dialog (merged floors)
 * AND holds this very team, so unmerged halves and Stygian battlefields still
 * flag picking the exact same team twice, and a different four of the same team
 * type is flagged everywhere.
 */
export function computeSuggestionOverlaps(options: {
  memberKeys: readonly string[];
  archetypeId: string;
  otherPickedBySlot: readonly { slotKey: string; members: readonly string[] }[];
  currentPicks: Readonly<Record<string, EndgamePickedTeam>>;
  controlledSlotKeys: readonly string[];
  slotLabelMap: Readonly<Record<string, string>>;
  displayName: (key: string) => string;
}): SuggestionOverlaps {
  const controlledSet = new Set(options.controlledSlotKeys);
  const ids = new Map<string, number>();
  const sentences: string[] = [];
  const otherPickedIds = new Set<string>();

  for (const other of options.otherPickedBySlot) {
    if (
      controlledSet.has(other.slotKey) &&
      isSamePick(options.currentPicks[other.slotKey], options.archetypeId, options.memberKeys)
    ) {
      continue;
    }
    const otherIds = new Set<string>();
    for (const k of other.members) {
      const id = characterIdentity(k);
      otherIds.add(id);
      otherPickedIds.add(id);
    }
    const sharedNames: string[] = [];
    for (const k of options.memberKeys) {
      const id = characterIdentity(k);
      if (otherIds.has(id)) {
        ids.set(id, (ids.get(id) ?? 1) + 1);
        sharedNames.push(options.displayName(k));
      }
    }
    if (sharedNames.length > 0) {
      const where = options.slotLabelMap[other.slotKey] ?? other.slotKey;
      sentences.push(`Repeats ${formatNameList(sharedNames)} from ${where}`);
    }
  }

  return { ids, sentences, otherPickedIds };
}

/** A new id for a saved team or lineup. */
export function makeSquadId(kind: "team" | "lineup"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${kind}-${crypto.randomUUID()}`;
  }
  return `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

interface PickedLineupInput {
  mode: LineupMode;
  /** The name to start from, like "Floor 12, Dec 16" */
  baseName: string;
  /** One entry per half or boss, in order */
  picks: readonly (EndgamePickedTeam | undefined)[];
  savedTeams: readonly SavedTeam[];
  lineups: readonly SavedLineup[];
}

export interface PickedLineupStatus {
  /** Positions with no team picked */
  empty: number[];
  /** Two positions with the same characters: they'd be one saved team, which a lineup holds once */
  samePair: [number, number] | null;
  /** The saved lineup that already has these teams in this order */
  saved: SavedLineup | null;
  /** The name a new lineup would get, numbered when another one has it */
  name: string;
  /** How many of the teams aren't in My teams yet */
  newTeams: number;
  /** How many characters are on more than one of the teams */
  repeated: number;
}

/** What "Save as a lineup" would do with an Endgame floor's or season's picked teams. */
export function pickedLineupStatus({ mode, baseName, picks, savedTeams, lineups }: PickedLineupInput): PickedLineupStatus {
  const signatures = picks.map((pick) => (pick ? teamCharacterSignature(pick.members) : ""));
  const empty = signatures.flatMap((signature, i) => (signature ? [] : [i]));

  let samePair: [number, number] | null = null;
  signatures.forEach((signature, i) => {
    const first = signatures.indexOf(signature);
    if (signature && first < i) samePair ??= [first, i];
  });

  const signatureById = new Map(savedTeams.map((team) => [team.id, teamCharacterSignature(team.slots)]));
  const saved =
    empty.length > 0
      ? null
      : (lineups.find(
          (lineup) =>
            lineup.mode === mode &&
            lineup.teamIds.length === signatures.length &&
            lineup.teamIds.every((id, i) => id !== null && signatureById.get(id) === signatures[i]),
        ) ?? null);

  const names = new Set(lineups.map((lineup) => lineup.name));
  let name = baseName;
  for (let n = 2; names.has(name); n++) name = `${baseName} (${n})`;

  const timesPicked = new Map<string, number>();
  for (const pick of picks) {
    for (const id of new Set(pick?.members.map(characterIdentity))) {
      timesPicked.set(id, (timesPicked.get(id) ?? 0) + 1);
    }
  }

  return {
    empty,
    samePair,
    saved,
    name,
    newTeams: picks.filter((pick) => pick && !isTeamSaved(pick.members, savedTeams)).length,
    repeated: [...timesPicked.values()].filter((times) => times > 1).length,
  };
}

/**
 * The lists after saving the picked teams as a lineup: teams already in My teams are used
 * as they are, and the rest are added. Null when it can't be saved (a team is missing, two
 * are the same, it's saved already, or there's no room). `teams` is the same array when
 * nothing was added to it.
 */
export function addPickedLineup(
  input: PickedLineupInput,
): { name: string; teams: SavedTeam[]; lineups: SavedLineup[] } | null {
  const { mode, picks, savedTeams, lineups } = input;
  const status = pickedLineupStatus(input);
  if (status.empty.length > 0 || status.samePair || status.saved) return null;
  if (lineups.length >= MAX_LINEUPS || savedTeams.length + status.newTeams > MAX_TEAMS) return null;

  const added: SavedTeam[] = [];
  const teamIds = picks.map((pick) => {
    if (!pick) return null;
    const signature = teamCharacterSignature(pick.members);
    const existing = savedTeams.find((team) => teamCharacterSignature(team.slots) === signature);
    if (existing) return existing.id;
    const team: SavedTeam = { id: makeSquadId("team"), name: cleanName(pick.name), slots: [...pick.members] };
    added.push(team);
    return team.id;
  });
  return {
    name: status.name,
    teams: added.length > 0 ? [...savedTeams, ...added] : (savedTeams as SavedTeam[]),
    lineups: [...lineups, { id: makeSquadId("lineup"), name: status.name, mode, teamIds }],
  };
}

/** Lists picked teams from other slots of the same Abyss floor or Stygian season. */
export function otherPickedTeamsBySlot(
  picks: Readonly<Record<string, EndgamePickedTeam>>,
  currentSlotKey: string,
  scopeKeys?: readonly string[],
): { slotKey: string; members: string[] }[] {
  const allowed = scopeKeys ? new Set(scopeKeys) : null;
  const out: { slotKey: string; members: string[] }[] = [];
  for (const [slotKey, pick] of Object.entries(picks)) {
    if (slotKey === currentSlotKey) continue;
    if (allowed && !allowed.has(slotKey)) continue;
    out.push({ slotKey, members: pick.members });
  }
  return out;
}

export interface OwnedFlexOption {
  key: string;
  level: number;
  element: string;
  needsLeveling: boolean;
}

export interface ResolvedTeamMember {
  key: string;
  level: number;
  element: string;
  needsLeveling: boolean;
  /** Flex slot label when filled from a flex slot, null for a fixed slot. */
  flexLabel: string | null;
  /** All owned fitting options for this flex slot (Lv 80+ first, then level, KQM order); empty for fixed slots. */
  flexOptions: OwnedFlexOption[];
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
      const flexOptions: OwnedFlexOption[] = isFixedSlot(slot)
        ? []
        : slotCandidates[i].map((opt) => ({
            key: opt.key,
            level: opt.level,
            element: opt.element,
            needsLeveling: opt.level < readyLevel,
          }));
      return {
        key: cand.key,
        level: cand.level,
        element: cand.element,
        needsLeveling: cand.level < readyLevel,
        flexLabel: isFixedSlot(slot) ? null : slot.label,
        flexOptions,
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
