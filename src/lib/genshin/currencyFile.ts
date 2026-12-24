// Reads the counts file from the user's Inventory Kamera fork (1.9.0 and up):
// `genshinData_currency_<YYYY_MM_DD_HH_MM>.json`, written next to its GOOD export,
// with whole-number `primogems`, `intertwinedFate`, `acquaintFate`,
// `masterlessStarglitter`, `masterlessStardust` and `pullsAvailable`. Every field is
// always written; a number the scan couldn't read is `null`, and no file is written when
// nothing was read. Pull savings (Phase 10 step 8) fills its fields from it. Pure, so it
// runs under `npm test`.

import { dayNumber } from "../dates.ts";
import { SAVINGS_LIMITS } from "./pullSavings.ts";

/** Larger files can't be a counts file; they're refused before reading. */
export const CURRENCY_FILE_MAX_BYTES = 64 * 1024;

/** Each count, or null when the scan couldn't read it. */
export interface CurrencyCounts {
  primogems: number | null;
  intertwinedFate: number | null;
  acquaintFate: number | null;
  starglitter: number | null;
  stardust: number | null;
}

export type CurrencyFileResult =
  | {
      ok: true;
      counts: CurrencyCounts;
      /** The scan's day from the file name (`YYYY-MM-DD`), or null when the name doesn't carry one. */
      scannedOn: string | null;
    }
  /**
   * Not JSON at all; JSON without the five counts (another export, say); or a counts file
   * in which the scan read none of them.
   */
  | { ok: false; reason: "notJson" | "notCounts" | "nothingRead" };

const NAME_DATE = /genshinData_currency_(\d{4})_(\d{2})_(\d{2})/;

/** The scan's day from a name like `genshinData_currency_2026_12_14_00_30.json`, or null. */
export function scanDay(fileName: string): string | null {
  const match = NAME_DATE.exec(fileName);
  if (!match) return null;
  const day = `${match[1]}-${match[2]}-${match[3]}`;
  return Number.isNaN(dayNumber(day)) ? null : day;
}

const NOT_A_COUNT = Symbol("not a count");

/**
 * A count as the fork writes it: a whole number, 0 or more (held at the cap above it), or
 * null when the scan couldn't read it. Anything else, a missing key included, isn't one.
 */
function count(value: unknown, max: number): number | null | typeof NOT_A_COUNT {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return NOT_A_COUNT;
  return Math.min(value, max);
}

/** Reads a counts file's text; `fileName` gives the scan's day. */
export function readCurrencyFile(text: string, fileName: string): CurrencyFileResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "notJson" };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return { ok: false, reason: "notCounts" };
  const raw = data as Record<string, unknown>;

  const counts = {
    primogems: count(raw.primogems, SAVINGS_LIMITS.primogems),
    intertwinedFate: count(raw.intertwinedFate, SAVINGS_LIMITS.fates),
    acquaintFate: count(raw.acquaintFate, SAVINGS_LIMITS.fates),
    starglitter: count(raw.masterlessStarglitter, SAVINGS_LIMITS.starglitter),
    stardust: count(raw.masterlessStardust, SAVINGS_LIMITS.stardust),
  };
  const values = Object.values(counts);
  if (values.some((n) => n === NOT_A_COUNT)) return { ok: false, reason: "notCounts" };
  // Acquaint Fates alone fill nothing (Pull savings doesn't count them), so that's nothing read too.
  const { acquaintFate: _acquaint, ...counted } = counts;
  if (Object.values(counted).every((n) => n === null)) return { ok: false, reason: "nothingRead" };
  return { ok: true, counts: counts as CurrencyCounts, scannedOn: scanDay(fileName) };
}
