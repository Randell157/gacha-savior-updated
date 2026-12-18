/**
 * Spiral Abyss cycles and Imaginarium Theater seasons (Phase 11 step 4): the
 * hand-written files in src/data/genshin/abyss/ and theater/, which one covers
 * today, and how the player's characters line up against it. Pure, with no
 * `@/` imports, so `npm test` can load it; the caller passes each character's
 * element (the Traveler's is the one the player picked).
 */

/** "YYYY-MM-DD HH:MM:SS" on each server's own clock (both modes reset at 04:00 server time). */
interface Window {
  start: string;
  /** The moment the next one starts; not included. */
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

/** One owned character as the endgame views need it. */
export interface EndgameCharacter {
  key: string;
  level: number;
  /** "Pyro", "Hydro", ...; null when unknown (a Traveler with no element picked) */
  element: string | null;
}

export const ABYSS_READY_LEVEL = 80;
export const THEATER_READY_LEVEL = 70;
/** Each floor takes two teams of four, and no character can be on both. */
export const ABYSS_TEAM_SIZE = 4;

export const keyOf = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, "");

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
    const k = keyOf(c.key);
    const seen = best.get(k);
    if (!seen || c.level > seen.level) best.set(k, c);
  }
  return [...best.values()].sort((a, b) => b.level - a.level || keyOf(a.key).localeCompare(keyOf(b.key)));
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
  const readyCount = new Set([...halves.first.ready, ...halves.second.ready].map((c) => keyOf(c.key))).size;
  // With two teams to fill, four each is possible exactly when each half has four and there are eight in all.
  const eightReady = first >= ABYSS_TEAM_SIZE && second >= ABYSS_TEAM_SIZE && readyCount >= 2 * ABYSS_TEAM_SIZE;
  // Each half takes at most four, and nobody plays both, so no more than the different characters ready.
  const placeable = Math.min(Math.min(first, ABYSS_TEAM_SIZE) + Math.min(second, ABYSS_TEAM_SIZE), readyCount);
  return { floor: floor.floor, halves, readyCount, placeable, eightReady };
}

/** Fewer ready than this of a suggested element and the summary names it. */
export const THIN_BELOW = 2;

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
  const owned = new Set(all.map((c) => keyOf(c.key)));
  const elements = new Set(season.elements);
  const opening = new Set(season.openingCharacters.map(keyOf));
  const guests = new Set(season.specialGuests.map(keyOf));
  const cast = all.filter(
    (c) => !opening.has(keyOf(c.key)) && ((c.element !== null && elements.has(c.element)) || guests.has(keyOf(c.key))),
  );
  return {
    cast: split(cast, THEATER_READY_LEVEL),
    openingOwned: season.openingCharacters.filter((k) => owned.has(keyOf(k))),
    missingGuests: season.specialGuests.filter((k) => !owned.has(keyOf(k))),
    modes: season.modes.map((m) => {
      const have = cast.filter((c) => c.level >= m.minLevel).length;
      return { ...m, have, enough: have >= m.characters };
    }),
  };
}
