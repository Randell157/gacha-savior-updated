// Pull savings (Phase 10 step 7): how many Character Event wishes the player
// will have by a day they choose, and whether that reaches hard pity. Counts
// wishes only, never odds (Principle 1: answer a question, not a calculator).
// Pure functions, so they run under `npm test` too.

import { PRIMOGEMS_PER_WISH } from "./wishes.ts";

/** A patch runs six weeks; "per patch" income is spread over these days. */
export const PATCH_DAYS = 42;
/** Character Event's hard pity. */
export const CHARACTER_HARD_PITY = 90;

/** Caps on what can be typed and saved, well above anything a player holds. */
export const SAVINGS_LIMITS = { primogems: 10_000_000, fates: 100_000, income: 1_000_000 } as const;

export type IncomePer = "day" | "patch";

/** What the player types in, kept with the account. */
export interface SavingsInput {
  primogems: number;
  fates: number;
  income: number;
  per: IncomePer;
  /** The day to wish by, `YYYY-MM-DD` in the player's own calendar; "" when not chosen. */
  date: string;
}

/** Character Event pity and guarantee from the saved history, or null with none. */
export interface SavedPity {
  pity: number;
  guaranteed: boolean;
}

export type SavingsAnswer =
  /** Enough for a featured 5★ even after losing the 50/50 (or already guaranteed). */
  | "sure"
  /** Reaches hard pity, so at least one 5★, but not a sure featured one. */
  | "hardPity"
  /** Short of hard pity. */
  | "short";

export type SavingsResult =
  | { status: "noDate" }
  | { status: "past" }
  | {
      status: "ok";
      /** Whole days from today to the date; 0 when it's today. */
      days: number;
      /** Primogems earned by then. */
      earned: number;
      /** Primogems now plus earned. */
      primogems: number;
      fromPrimogems: number;
      /** Primogems left over after the last whole wish. */
      leftOver: number;
      /** Every wish by then: from Primogems plus fates. */
      wishes: number;
      pity: number;
      guaranteed: boolean;
      /** Wishes still needed to reach hard pity. */
      toHardPity: number;
      /** Wishes still needed for a sure featured 5★: hard pity, plus 90 more on a 50/50. */
      toSure: number;
      answer: SavingsAnswer;
    };

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1970 for a `YYYY-MM-DD` date, or NaN if it isn't a real date. */
export function dayNumber(date: string): number {
  const match = DAY.exec(date);
  if (!match) return NaN;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(y, m - 1, d);
  const back = new Date(time);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return NaN;
  return time / 86_400_000;
}

/** A date's `YYYY-MM-DD` in the local calendar. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `YYYY-MM-DD` the given number of days after another. */
export function addDays(date: string, days: number): string {
  const start = dayNumber(date);
  if (Number.isNaN(start)) return "";
  return new Date((start + days) * 86_400_000).toISOString().slice(0, 10);
}

/** A whole number from 0 to `max`; anything else (text, negatives, NaN) becomes 0 or the cap. */
export function clampCount(value: unknown, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.floor(n));
}

/** Reads saved inputs, keeping only valid values (the rest fall back to empty). */
export function readSavings(data: unknown): SavingsInput {
  const raw = (typeof data === "object" && data ? data : {}) as Record<string, unknown>;
  return {
    primogems: clampCount(raw.primogems, SAVINGS_LIMITS.primogems),
    fates: clampCount(raw.fates, SAVINGS_LIMITS.fates),
    income: clampCount(raw.income, SAVINGS_LIMITS.income),
    per: raw.per === "patch" ? "patch" : "day",
    date: typeof raw.date === "string" && !Number.isNaN(dayNumber(raw.date)) ? raw.date : "",
  };
}

/**
 * Works out the wishes by `input.date` from `today` (both `YYYY-MM-DD`), counting
 * on from the saved pity and guarantee, or from 0 pity on a 50/50 with no history.
 * Income counts every day after today up to and including the date; per-patch
 * income is spread over 42 days and rounded down.
 */
export function pullSavings(input: SavingsInput, today: string, saved: SavedPity | null): SavingsResult {
  const target = dayNumber(input.date);
  if (Number.isNaN(target)) return { status: "noDate" };
  const days = target - dayNumber(today);
  if (days < 0) return { status: "past" };

  const income = clampCount(input.income, SAVINGS_LIMITS.income);
  const earned = input.per === "day" ? income * days : Math.floor((income * days) / PATCH_DAYS);
  const primogems = clampCount(input.primogems, SAVINGS_LIMITS.primogems) + earned;
  const fromPrimogems = Math.floor(primogems / PRIMOGEMS_PER_WISH);
  const wishes = fromPrimogems + clampCount(input.fates, SAVINGS_LIMITS.fates);

  const pity = Math.min(CHARACTER_HARD_PITY - 1, clampCount(saved?.pity, CHARACTER_HARD_PITY));
  const guaranteed = saved?.guaranteed ?? false;
  const toHardPity = CHARACTER_HARD_PITY - pity;
  const toSure = guaranteed ? toHardPity : toHardPity + CHARACTER_HARD_PITY;
  const answer: SavingsAnswer = wishes >= toSure ? "sure" : wishes >= toHardPity ? "hardPity" : "short";

  return {
    status: "ok",
    days,
    earned,
    primogems,
    fromPrimogems,
    leftOver: primogems - fromPrimogems * PRIMOGEMS_PER_WISH,
    wishes,
    pity,
    guaranteed,
    toHardPity,
    toSure,
    answer,
  };
}
