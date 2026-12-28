/**
 * Spiral Abyss cycles, Imaginarium Theater seasons, and Stygian Onslaught
 * seasons (Phase 11 step 4; Stygian added in Phase 13 step 5): the hand-written
 * files in src/data/genshin/abyss/, theater/, and stygian/, which one covers
 * today, and how the player's characters line up against it. Pure, with no
 * `@/` imports, so `npm test` can load it; the caller passes each character's
 * element (the Traveler's is the one the player picked).
 */

import { itemKey } from "./itemKey.ts";

/** "YYYY-MM-DD HH:MM:SS" on each server's own clock (Abyss and Theater reset at 04:00; Stygian uses its own start/end times). */
interface Window {
  start: string;
  /** The moment this one ends; not included. */
  end: string;
}

export interface Enemy {
  name: string;
  count: number;
}

/** A chamber with both its halves, which share the enemies' level. */
export interface AbyssChamber {
  chamber: number;
  level: number;
  /** The half's waves in order, each the enemies that come together; one wave when they all start at once */
  first: Enemy[][];
  second: Enemy[][];
}

export type AbyssHalfName = "first" | "second";
export const ABYSS_HALVES: AbyssHalfName[] = ["first", "second"];

export interface AbyssHalf {
  /** The half's Ley Line Disorder, one effect per line, in the site's own words */
  disorder: string[];
  /** Hand-picked: the elements that suit this half. The site's picks, not game data. */
  elements: string[];
  /** One line on why those elements */
  why: string;
}

export interface AbyssFloor {
  /** 11 or 12 */
  floor: number;
  /** Each half's disorder and suited elements: one team plays every chamber's first half, another every second half. */
  halves: Record<AbyssHalfName, AbyssHalf>;
  /** Chambers 1 to 3, each with its two halves */
  chambers: AbyssChamber[];
}

/** The floors that change each cycle and count toward its stars. */
export const ABYSS_FLOORS = [11, 12];

export interface AbyssCycle extends Window {
  /** Applies to every floor */
  blessing: { name: string; summary: string };
  /** Floors 11 and 12, in that order */
  floors: AbyssFloor[];
}

export interface TheaterMode {
  name: string;
  /** Characters the player must add to start the show */
  characters: number;
  /** The lowest level a character can be to take part in this mode */
  minLevel: number;
}

export interface TheaterSeason extends Window {
  season: number;
  elements: string[];
  /** Roster keys. The game lends these as trials, so they don't count toward a mode's characters. */
  openingCharacters: string[];
  /** Roster keys. Usable whatever their element, but only when owned (or borrowed from a friend). */
  specialGuests: string[];
  enemies: { name: string; level: number }[];
  modes: TheaterMode[];
}

export interface StygianBossMechanics {
  /** Base fight mechanics on Menacing, in the site's own words */
  menacing: string[];
  /** Extra or modified mechanics on Fearless and Dire, in the site's own words */
  fearlessDire: string[];
}

export interface StygianBoss {
  /** Battlefield 1, 2, or 3 */
  battlefield: number;
  name: string;
  /** Hand-picked: the elements that suit this boss. The site's picks, not game data. */
  elements: string[];
  /** One line on why those elements */
  why: string;
  /** Optional fight mechanics summary for Menacing and Fearless/Dire */
  mechanics?: StygianBossMechanics;
}

export interface StygianDifficulty {
  name: string;
  level: number;
  /** Time limit per boss in seconds */
  timeLimitSeconds: number;
  /** Whether weapons and artifacts also cannot repeat across the three bosses */
  noRepeatGear: boolean;
  /** Short rules in the site's own words */
  rules: string[];
}

export interface StygianSeason extends Window {
  season: number;
  name: string;
  /** Three bosses, battlefields 1 to 3, in order */
  bosses: StygianBoss[];
  /** Top three no-repeat difficulties (Menacing, Fearless, Dire) in ascending order */
  difficulties: StygianDifficulty[];
}

/** One owned character as the endgame views need it. */
export interface EndgameCharacter {
  key: string;
  level: number;
  /** "Pyro", "Hydro", ...; null when unknown (a Traveler with no element picked) */
  element: string | null;
}

export const ABYSS_READY_LEVEL = 80;
export const THEATER_READY_LEVEL = 70;
export const STYGIAN_READY_LEVEL = 80;
/** Each floor takes two teams of four, and no character can be on both. */
export const ABYSS_TEAM_SIZE = 4;
/** Menacing, Fearless, and Dire each take three teams of four with nobody repeated across bosses. */
export const STYGIAN_TEAM_SIZE = 4;
export const STYGIAN_BOSSES = 3;
export const STYGIAN_DIFFICULTIES = ["Menacing", "Fearless", "Dire"] as const;

/**
 * The time on the account's server clock, as the files write it. With no
 * known server (`serverOffset` null) the viewer's own clock stands in.
 */
export function serverClock(now: Date, serverOffset: number | null): string {
  const d =
    serverOffset === null
      ? new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
      : new Date(now.getTime() + serverOffset * 3_600_000);
  return d.toISOString().slice(0, 19).replace("T", " ");
}

/** The cycle or season running at `now`, or undefined when no file covers it. */
export function coveringNow<T extends Window>(entries: T[], now: Date, serverOffset: number | null): T | undefined {
  const t = serverClock(now, serverOffset);
  return entries.find((e) => e.start <= t && t < e.end);
}

/** Each character once (the highest level if a key repeats), highest level first, then by key. */
function sorted(characters: EndgameCharacter[]): EndgameCharacter[] {
  const best = new Map<string, EndgameCharacter>();
  for (const c of characters) {
    const k = itemKey(c.key);
    const seen = best.get(k);
    if (!seen || c.level > seen.level) best.set(k, c);
  }
  return [...best.values()].sort((a, b) => b.level - a.level || itemKey(a.key).localeCompare(itemKey(b.key)));
}

export interface ReadySplit {
  ready: EndgameCharacter[];
  notReady: EndgameCharacter[];
}

function split(characters: EndgameCharacter[], level: number): ReadySplit {
  return {
    ready: characters.filter((c) => c.level >= level),
    notReady: characters.filter((c) => c.level < level),
  };
}

export interface AbyssFloorReadiness {
  floor: number;
  /** Per half: owned characters of its elements, ready (level 80+) or not */
  halves: Record<AbyssHalfName, ReadySplit>;
  /** Different ready characters across both halves */
  readyCount: number;
  /** How many of the 8 places ready characters can fill, nobody on both teams (at most 4 per half) */
  placeable: number;
  /** Four ready for each half without using anyone twice */
  eightReady: boolean;
}

/** Each floor of the cycle, in its order, with the player's characters lined up against it. */
export function abyssReadiness(cycle: AbyssCycle, characters: EndgameCharacter[]): AbyssFloorReadiness[] {
  const all = sorted(characters);
  return cycle.floors.map((floor) => floorReadiness(floor, all));
}

function floorReadiness(floor: AbyssFloor, all: EndgameCharacter[]): AbyssFloorReadiness {
  const ofHalf = (h: AbyssHalfName) => {
    const elements = new Set(floor.halves[h].elements);
    return split(all.filter((c) => c.element !== null && elements.has(c.element)), ABYSS_READY_LEVEL);
  };
  const halves = { first: ofHalf("first"), second: ofHalf("second") };
  const first = halves.first.ready.length;
  const second = halves.second.ready.length;
  const readyCount = new Set([...halves.first.ready, ...halves.second.ready].map((c) => itemKey(c.key))).size;
  // Each half takes at most four, and nobody plays both, so no more than the different characters ready.
  const placeable = Math.min(Math.min(first, ABYSS_TEAM_SIZE) + Math.min(second, ABYSS_TEAM_SIZE), readyCount);
  return { floor: floor.floor, halves, readyCount, placeable, eightReady: placeable === 2 * ABYSS_TEAM_SIZE };
}

/** Fewer ready than this of a suggested element and the summary names it. */
const THIN_BELOW = 2;

export interface ThinSpot {
  half: AbyssHalfName;
  element: string;
  ready: number;
}

/**
 * A floor's suggested elements the player has fewer than `THIN_BELOW` ready
 * characters of, per half in order, so the summary can say what's short rather
 * than only "8 ready".
 */
export function thinSpots(floor: AbyssFloor, readiness: AbyssFloorReadiness): ThinSpot[] {
  return ABYSS_HALVES.flatMap((half) =>
    floor.halves[half].elements
      .map((element) => ({ half, element, ready: readiness.halves[half].ready.filter((c) => c.element === element).length }))
      .filter((s) => s.ready < THIN_BELOW),
  );
}

export interface TheaterModeCount extends TheaterMode {
  /** Owned characters who count toward this mode (its elements or a guest, at its level) */
  have: number;
  enough: boolean;
}

export interface TheaterReadiness {
  /** Owned characters of the season's elements and owned guests, less the opening characters; ready is level 70+ */
  cast: ReadySplit;
  /** Opening characters the player owns (the rest are trials) */
  openingOwned: string[];
  /** Special guests the player doesn't own */
  missingGuests: string[];
  modes: TheaterModeCount[];
}

export function theaterReadiness(season: TheaterSeason, characters: EndgameCharacter[]): TheaterReadiness {
  const all = sorted(characters);
  const owned = new Set(all.map((c) => itemKey(c.key)));
  const elements = new Set(season.elements);
  const opening = new Set(season.openingCharacters.map(itemKey));
  const guests = new Set(season.specialGuests.map(itemKey));
  const cast = all.filter(
    (c) => !opening.has(itemKey(c.key)) && ((c.element !== null && elements.has(c.element)) || guests.has(itemKey(c.key))),
  );
  return {
    cast: split(cast, THEATER_READY_LEVEL),
    openingOwned: season.openingCharacters.filter((k) => owned.has(itemKey(k))),
    missingGuests: season.specialGuests.filter((k) => !owned.has(itemKey(k))),
    modes: season.modes.map((m) => {
      const have = cast.filter((c) => c.level >= m.minLevel).length;
      return { ...m, have, enough: have >= m.characters };
    }),
  };
}

export interface StygianBossReadiness {
  battlefield: number;
  name: string;
  /** Owned characters of this boss's suited elements, ready (level 80+) or not */
  characters: ReadySplit;
}

export interface StygianReadiness {
  /** Each boss in battlefield order, with owned characters of its suited elements */
  bosses: StygianBossReadiness[];
  /** Different ready characters across all bosses */
  readyCount: number;
  /** How many of the 12 places ready characters can fill across the 3 bosses, nobody used twice (at most 4 per boss) */
  placeable: number;
  /** Four ready for each boss without using anyone twice */
  twelveReady: boolean;
}

/**
 * Maximum places ready characters can fill across all bosses (up to
 * `STYGIAN_TEAM_SIZE` per boss, each character used at most once), via
 * augmenting-path bipartite matching so overlapping suited elements are solved
 * exactly.
 */
function maxPlaceable(bosses: StygianBoss[], ready: EndgameCharacter[]): number {
  const sets = bosses.map((b) => new Set(b.elements));
  const slotCount = bosses.length * STYGIAN_TEAM_SIZE;
  const match = new Array<number>(slotCount).fill(-1);

  const canMatch = (charIdx: number, visited: boolean[]): boolean => {
    const el = ready[charIdx].element;
    if (el === null) return false;
    for (let b = 0; b < bosses.length; b++) {
      if (!sets[b].has(el)) continue;
      const base = b * STYGIAN_TEAM_SIZE;
      for (let k = 0; k < STYGIAN_TEAM_SIZE; k++) {
        const slot = base + k;
        if (visited[slot]) continue;
        visited[slot] = true;
        if (match[slot] === -1 || canMatch(match[slot], visited)) {
          match[slot] = charIdx;
          return true;
        }
      }
    }
    return false;
  };

  let matched = 0;
  for (let i = 0; i < ready.length; i++) {
    if (matched === slotCount) break;
    if (canMatch(i, new Array<boolean>(slotCount).fill(false))) matched++;
  }
  return matched;
}

/** How the player's roster lines up against a Stygian Onslaught season's three bosses. */
export function stygianReadiness(season: StygianSeason, characters: EndgameCharacter[]): StygianReadiness {
  const all = sorted(characters);
  const bosses: StygianBossReadiness[] = season.bosses.map((boss) => {
    const elements = new Set(boss.elements);
    return {
      battlefield: boss.battlefield,
      name: boss.name,
      characters: split(all.filter((c) => c.element !== null && elements.has(c.element)), STYGIAN_READY_LEVEL),
    };
  });
  const readyByKey = new Map<string, EndgameCharacter>();
  for (const b of bosses) {
    for (const c of b.characters.ready) readyByKey.set(itemKey(c.key), c);
  }
  const uniqueReady = [...readyByKey.values()];
  const placeable = maxPlaceable(season.bosses, uniqueReady);
  const needed = season.bosses.length * STYGIAN_TEAM_SIZE;
  return {
    bosses,
    readyCount: uniqueReady.length,
    placeable,
    twelveReady: placeable === needed,
  };
}

export interface StygianThinSpot {
  battlefield: number;
  element: string;
  ready: number;
}

/**
 * Each boss's suggested elements the player has fewer than `THIN_BELOW` ready
 * characters of, in battlefield order.
 */
export function stygianThinSpots(season: StygianSeason, readiness: StygianReadiness): StygianThinSpot[] {
  return season.bosses.flatMap((boss, i) => {
    const ready = readiness.bosses[i]?.characters.ready ?? [];
    return boss.elements
      .map((element) => ({ battlefield: boss.battlefield, element, ready: ready.filter((c) => c.element === element).length }))
      .filter((s) => s.ready < THIN_BELOW);
  });
}
