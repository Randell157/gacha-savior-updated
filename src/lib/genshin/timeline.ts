import { buildEquipmentIndex } from "./equipment.ts";
import { totalCritValue } from "./showcaseBuild.ts";
import type { GenshinData } from "./types.ts";

// The Timeline tab's data: one small summary point per upload, kept in
// users/{uid}/games/genshin/timeline/points as { points: TimelinePoint[] }.
// Accounts from before 1.4 get one point seeded from their saved upload.

export interface TimelinePoint {
  /** When the upload was saved, as an ISO date-time */
  at: string;
  characters: number;
  fiveStarCharacters: number;
  weapons: number;
  artifacts: number;
  /** Average Total CV of the characters wearing all five pieces; null when nobody does */
  averageCv: number | null;
  /** Characters at level 90 or higher */
  level90: number;
  /** Average character level, to one decimal place; 0 with no characters */
  averageLevel: number;
  /** Made from an upload saved before the timeline existed */
  seeded?: true;
  /**
   * Character and weapon keys this upload has that the one before it didn't
   * (from 1.4 on; left out on a first upload and on seeded points). The
   * "Your account" view dates things with no wish by these.
   */
  added?: TimelineAdded;
}

export interface TimelineAdded {
  characters: string[];
  weapons: string[];
  /**
   * Characters whose constellation went up since the upload before (newer
   * points only; left out when none did), with the constellation now. A new
   * character counts from C0. The "Your account" view dates constellations no
   * wish accounts for (free ones) by these.
   */
  constellations?: Record<string, number>;
}

export type TimelineMetric = Exclude<keyof TimelinePoint, "at" | "seeded" | "added">;

/** The seven numbers the Timeline tab can chart, in its tiles' order. */
export const TIMELINE_METRICS: { key: TimelineMetric; label: string; decimals: number }[] = [
  { key: "characters", label: "Characters", decimals: 0 },
  { key: "fiveStarCharacters", label: "5★ characters", decimals: 0 },
  { key: "weapons", label: "Weapons", decimals: 0 },
  { key: "artifacts", label: "Artifacts", decimals: 0 },
  { key: "averageCv", label: "Average Total CV", decimals: 1 },
  { key: "level90", label: "At level 90", decimals: 0 },
  { key: "averageLevel", label: "Average level", decimals: 1 },
];

const oneDecimal = (n: number) => Number(n.toFixed(1));

/**
 * The character keys and 4★ and 5★ weapon keys (by `weaponRarity`) in `data`
 * that `previous` didn't have, each once, in the upload's order. Lower weapons
 * are left out to keep the points small, since the Timeline never lists them.
 */
export function addedSince(
  previous: GenshinData,
  data: GenshinData,
  weaponRarity: (key: string) => number | undefined
): TimelineAdded {
  const fresh = (now: { key: string }[], before: { key: string }[]) => {
    const had = new Set(before.map((x) => x.key));
    return [...new Set(now.map((x) => x.key).filter((k) => !had.has(k)))];
  };
  const was = new Map(previous.characters.map((c) => [c.key, c.constellation]));
  const constellations: Record<string, number> = {};
  for (const c of data.characters) {
    if (c.constellation > (was.get(c.key) ?? 0)) constellations[c.key] = c.constellation;
  }
  return {
    characters: fresh(data.characters, previous.characters),
    weapons: fresh(data.weapons, previous.weapons).filter((k) => (weaponRarity(k) ?? 0) >= 4),
    ...(Object.keys(constellations).length ? { constellations } : {}),
  };
}

/**
 * The summary point for an upload. `rarityOf` gives a character key's rarity
 * (the site passes the roster's, where any Traveler counts as 5★). `previous`
 * is the upload it replaces, when there was one, for what's new in it, with
 * `weaponRarity` picking its 4★ and 5★ weapons.
 */
export function summarize(
  data: GenshinData,
  at: Date,
  rarityOf: (key: string) => number | undefined,
  seeded = false,
  previous: GenshinData | null = null,
  weaponRarity: (key: string) => number | undefined = () => undefined
): TimelinePoint {
  const gear = buildEquipmentIndex(data);
  const built = data.characters
    .map((c) => gear.get(c.key)?.artifacts ?? [])
    .filter((pieces) => new Set(pieces.map((p) => p.slotKey)).size === 5);
  const levels = data.characters.map((c) => c.level);
  return {
    at: at.toISOString(),
    characters: data.characters.length,
    fiveStarCharacters: data.characters.filter((c) => rarityOf(c.key) === 5).length,
    weapons: data.weapons.length,
    artifacts: data.artifacts.length,
    averageCv: built.length
      ? oneDecimal(built.reduce((sum, pieces) => sum + totalCritValue(pieces), 0) / built.length)
      : null,
    level90: levels.filter((l) => l >= 90).length,
    averageLevel: levels.length ? oneDecimal(levels.reduce((a, b) => a + b, 0) / levels.length) : 0,
    ...(seeded ? { seeded: true as const } : {}),
    ...(previous && !seeded ? { added: addedSince(previous, data, weaponRarity) } : {}),
  };
}

const keyList = (v: unknown) =>
  Array.isArray(v) ? v.filter((k): k is string => typeof k === "string" && k.length > 0) : [];

/** A point's constellation changes: keys to whole numbers 1–6, the rest dropped. */
function constellationMap(v: unknown): Record<string, number> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(v)) {
    if (k.length > 0 && Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 6) out[k] = n as number;
  }
  return Object.keys(out).length ? out : null;
}

const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

function readAdded(a: Record<string, unknown>): TimelineAdded {
  const constellations = constellationMap(a.constellations);
  return {
    characters: keyList(a.characters),
    weapons: keyList(a.weapons),
    ...(constellations ? { constellations } : {}),
  };
}

/** The stored points, dropping malformed ones, oldest first. */
export function readTimeline(value: unknown): TimelinePoint[] {
  if (!Array.isArray(value)) return [];
  const points: TimelinePoint[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.at !== "string" || Number.isNaN(Date.parse(r.at))) continue;
    const nums = [r.characters, r.fiveStarCharacters, r.weapons, r.artifacts, r.level90, r.averageLevel].map(count);
    if (nums.some((n) => n === null)) continue;
    const [characters, fiveStarCharacters, weapons, artifacts, level90, averageLevel] = nums as number[];
    points.push({
      at: r.at,
      characters,
      fiveStarCharacters,
      weapons,
      artifacts,
      averageCv: count(r.averageCv),
      level90,
      averageLevel,
      ...(r.seeded === true ? { seeded: true as const } : {}),
      ...(r.added && typeof r.added === "object" ? { added: readAdded(r.added as Record<string, unknown>) } : {}),
    });
  }
  return points.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** Most points kept in the timeline document. */
export const MAX_TIMELINE_POINTS = 500;
/** Most characters of JSON the points may take, well under Firestore's 1 MiB per document. */
export const MAX_TIMELINE_CHARS = 512 * 1024;

/**
 * The points thinned to at most `maxPoints` and `maxChars` of JSON, so the
 * timeline document never nears Firestore's 1 MiB limit. The first and last
 * points always stay; otherwise, of the two uploads closest together in time
 * (the oldest pair on a tie), the earlier goes, so the chart keeps its shape
 * across the whole span. A dropped point's `added` keys move to the next point,
 * the close one, so "Your account" still dates them, a little later. Returns
 * `points` itself when nothing is dropped. Expects them oldest first, as
 * `readTimeline` gives them.
 */
export function capTimeline(
  points: TimelinePoint[],
  maxPoints = MAX_TIMELINE_POINTS,
  maxChars = MAX_TIMELINE_CHARS
): TimelinePoint[] {
  let size = JSON.stringify(points).length;
  if (points.length <= maxPoints && size <= maxChars) return points;
  const kept = points.map((p) => ({ ...p }));
  while (kept.length > 2 && (kept.length > maxPoints || size > maxChars)) {
    let drop = 1;
    let smallest = Infinity;
    // The two uploads closest together lose the earlier one (never the first).
    for (let i = 2; i < kept.length; i++) {
      const gap = Date.parse(kept[i].at) - Date.parse(kept[i - 1].at);
      if (gap < smallest) {
        smallest = gap;
        drop = i - 1;
      }
    }
    const [gone] = kept.splice(drop, 1);
    // The array loses the point and its comma.
    size -= JSON.stringify(gone).length + 1;
    if (gone.added) {
      const next = kept[drop];
      const before = JSON.stringify(next).length;
      const merge = (a: string[], b: string[]) => [...new Set([...a, ...b])];
      // A constellation seen earlier is still owned by the next upload, so the higher one stays.
      const constellations = { ...gone.added.constellations };
      for (const [k, n] of Object.entries(next.added?.constellations ?? {})) constellations[k] = Math.max(n, constellations[k] ?? 0);
      next.added = {
        characters: merge(gone.added.characters, next.added?.characters ?? []),
        weapons: merge(gone.added.weapons, next.added?.weapons ?? []),
        ...(Object.keys(constellations).length ? { constellations } : {}),
      };
      size += JSON.stringify(next).length - before;
    }
  }
  return kept;
}

/**
 * How much a number changed from the first point that has it to the last; null
 * when fewer than two points have it (average Total CV is missing while nobody
 * wears five pieces).
 */
export function metricChange(points: TimelinePoint[], key: TimelineMetric): number | null {
  const values = points.map((p) => p[key]).filter((v): v is number => v !== null);
  if (values.length < 2) return null;
  return oneDecimal(values[values.length - 1] - values[0]);
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * The chart's time span (option 5a): from a little before the first upload to
 * now, or the past year when there's only one point (so it isn't a dot on an
 * empty axis).
 */
export function timelineSpan(points: TimelinePoint[], now: Date): { start: Date; end: Date } {
  if (points.length === 0) return { start: new Date(now.getTime() - 365 * DAY), end: now };
  const first = Date.parse(points[0].at);
  const last = Date.parse(points[points.length - 1].at);
  // A point a little ahead of this device's clock still lands on the chart.
  const end = Math.max(now.getTime(), last);
  // A little room before the first point, about 3% of the span (at least a day).
  const pad = Math.max(DAY, (end - first) * 0.03);
  // One point: the past year, or from just before it when it's older than that.
  const start = points.length === 1 ? Math.min(end - 365 * DAY, first - pad) : first - pad;
  return { start: new Date(start), end: new Date(end) };
}

/**
 * The y axis's ticks for values from `lo` to `hi`: about `ticks` round steps
 * (1, 2, 2.5 or 5 × 10ⁿ), never finer than the number's own precision (1 for
 * counts, 0.1 for one-decimal numbers), with how many decimals the labels need.
 */
export function axisTicks(lo: number, hi: number, ticks: number, decimals: number) {
  const smallest = 10 ** -decimals;
  if (hi - lo < smallest) {
    lo = Math.max(0, lo - smallest * 2);
    hi = hi + smallest * 2;
  }
  const raw = (hi - lo) / ticks;
  const power = 10 ** Math.floor(Math.log10(raw));
  // 2.5 only from 10 up: 2.5 points or 0.25 levels aren't values these numbers take.
  const steps = power >= 10 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
  const step = Math.max(smallest, (steps.find((m) => m * power >= raw - 1e-9) ?? 10) * power);
  const from = Math.max(0, Math.floor(lo / step + 1e-9) * step);
  const to = Math.ceil(hi / step - 1e-9) * step;
  const values: number[] = [];
  for (let v = from; v <= to + step / 2; v += step) values.push(Number(v.toFixed(6)));
  return { values, from, to, decimals: Number.isInteger(Number(step.toFixed(6))) ? 0 : 1 };
}

/**
 * A pull's time as the game wrote it ("YYYY-MM-DD HH:MM:SS", the server's
 * local time) as a moment, using the server's UTC offset in hours when known
 * (`uigfTimezone`), else this device's time zone. Null when unreadable.
 */
export function pullDate(time: string, serverOffset: number | null): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(time);
  if (!m) return null;
  const [y, mo, d, h, mi, se] = m.slice(1).map(Number);
  const date =
    serverOffset === null
      ? new Date(y, mo - 1, d, h, mi, se)
      : new Date(Date.UTC(y, mo - 1, d, h, mi, se) - serverOffset * 3600 * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Rows for the 5★ lane: each mark goes in the first row whose last mark is at
 * least `gap` pixels to its left, or the last row when none is free. `xs` must
 * be sorted.
 */
export function laneRows(xs: number[], gap: number, maxRows: number): number[] {
  const lastX: number[] = [];
  return xs.map((x) => {
    let row = 0;
    while (row < maxRows - 1 && lastX[row] !== undefined && x - lastX[row] < gap) row++;
    lastX[row] = x;
    return row;
  });
}
