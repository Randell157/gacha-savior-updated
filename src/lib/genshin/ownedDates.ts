// Owned dates from the game's Character Archive (Phase 9 step 10). The user's
// Inventory Kamera fork (1.8.0) reads the day each character was got and
// exports it two ways: `"obtained": "YYYY-MM-DD"` on each character of a GOOD
// export, or, when only dates are read, a file of its own,
// `genshinData_obtained_{date}.json`, holding `{ "GoodKey": "YYYY-MM-DD", … }`.
// The dates are saved with the account as one map, kept through uploads that
// have none, and a newer date for a character replaces the old one.

/** Character key → the day they were got, "YYYY-MM-DD". The Traveler is always under `TRAVELER`. */
export type OwnedDates = Record<string, string>;

/** One key for the Traveler, whatever element the export names them by. */
export const TRAVELER = "Traveler";

/** The game opened on Sep 28, 2020 in Asia's time, which was still Sep 27 in the Americas. */
export const FIRST_DAY = "2020-09-27";

/** More than the game has characters, so it only guards against a broken document. */
const MAX_DATES = 300;

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const KEY = /^[A-Za-z0-9]+$/;

const pad = (n: number) => String(n).padStart(2, "0");

/** Tomorrow on this device, so a date read in a time zone ahead of it still counts. */
function latestDay(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A real calendar day from the game's first day to tomorrow. */
export function isOwnedDay(value: unknown, now: Date = new Date()): value is string {
  if (typeof value !== "string") return false;
  const m = DAY.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return false;
  return value >= FIRST_DAY && value <= latestDay(now);
}

const isTravelerKey = (key: string) => key.toLowerCase().startsWith("traveler");

/** The key a date is saved under: the Traveler's one, or the export's. */
export const datesKey = (key: string) => (isTravelerKey(key) ? TRAVELER : key);

/** Saved dates, with anything malformed left out. */
export function readOwnedDates(value: unknown): OwnedDates {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: OwnedDates = {};
  for (const [key, day] of Object.entries(value).slice(0, MAX_DATES)) {
    // Read back as saved, without the future check: a date that was fine stays fine.
    if (KEY.test(key) && typeof day === "string" && DAY.test(day)) out[datesKey(key)] = day;
  }
  return out;
}

/** The dates a GOOD upload's characters carry. */
export function datesFromCharacters(characters: readonly { key: string; obtained?: string }[]): OwnedDates {
  const out: OwnedDates = {};
  for (const c of characters) if (c.obtained) out[datesKey(c.key)] = c.obtained;
  return out;
}

/** The saved dates with the new ones on top: a newer read of a character replaces the old one. */
export function mergeOwnedDates(saved: OwnedDates, incoming: OwnedDates): OwnedDates {
  const out: OwnedDates = { ...saved };
  for (const [key, day] of Object.entries(incoming)) out[datesKey(key)] = day;
  return out;
}

/** A character's date, by the export key the upload uses (any Traveler key finds the Traveler's). */
export function ownedDateOf(dates: OwnedDates, key: string): string | undefined {
  return dates[datesKey(key)];
}

/** The saved dates keyed by the upload's own character keys, for the characters it has. */
export function datesForOwned(dates: OwnedDates, ownedKeys: readonly string[]): OwnedDates {
  const out: OwnedDates = {};
  for (const key of ownedKeys) {
    const day = ownedDateOf(dates, key);
    if (day) out[key] = day;
  }
  return out;
}

export interface DatesFile {
  /** The dates of characters the site knows */
  dates: OwnedDates;
  /** Keys the site doesn't know yet, as written in the file */
  unknown: string[];
  /** How many entries had a day that isn't a real one from the game's first day to today */
  badDays: number;
}

/**
 * Reads Inventory Kamera's dates-only file, or returns null when the JSON
 * isn't one: an object with no `format`, whose every key is a GOOD key and
 * every value a "YYYY-MM-DD" day. `isKnown` says whether the site knows a
 * character key.
 */
export function readDatesFile(json: unknown, isKnown: (key: string) => boolean, now: Date = new Date()): DatesFile | null {
  if (!json || typeof json !== "object" || Array.isArray(json) || "format" in json) return null;
  const entries = Object.entries(json);
  if (!entries.length || entries.length > MAX_DATES) return null;
  if (!entries.every(([key, day]) => KEY.test(key) && typeof day === "string" && DAY.test(day))) return null;
  const file: DatesFile = { dates: {}, unknown: [], badDays: 0 };
  for (const [key, day] of entries) {
    if (!isKnown(key)) file.unknown.push(key);
    else if (!isOwnedDay(day, now)) file.badDays++;
    else file.dates[datesKey(key)] = day as string;
  }
  return file;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Oct 12, 2026" */
export function formatOwnedDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/**
 * Day One Player (version 1.4.1): every account starts with Amber, so the
 * Character Archive's day for her is the day the account began. Sep 27 and 28,
 * 2020 were the game's first day (Sep 28 in Asia's time, still Sep 27 in the
 * Americas). Only the archive date counts: Amber is never wished for, and
 * uploads start years later.
 */
export const DAY_ONE_DAYS: readonly string[] = [FIRST_DAY, "2020-09-28"];

/** Amber's archive day when it makes the account a Day One Player, else null. */
export function dayOneDay(dates: OwnedDates | null | undefined): string | null {
  const day = dates && Object.hasOwn(dates, "Amber") ? dates.Amber : null;
  return day && DAY_ONE_DAYS.includes(day) ? day : null;
}
