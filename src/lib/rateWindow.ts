// The counting behind the signed-out routes' limits (`src/lib/rateLimit.ts`),
// kept apart so it can be tested without Firestore.

/**
 * A rolling window: the saved try times still inside it, plus this one if it's
 * allowed. At `max` tries in the last `windowMs`, the try isn't allowed and
 * isn't counted. Anything that isn't a list of times counts as no tries.
 */
export function takeHit(saved: unknown, now: number, max: number, windowMs: number) {
  const hits = Array.isArray(saved)
    ? saved.filter((time): time is number => typeof time === "number" && time > now - windowMs && time <= now)
    : [];
  if (hits.length >= max) return { allowed: false, hits };
  return { allowed: true, hits: [...hits, now] };
}

/**
 * Rolling windows kept in this server instance's memory, keyed by name. Checked
 * before Firestore, so a flood is turned away without costing a read or write.
 * Past `maxKeys` live keys the expired ones are dropped, and if that isn't
 * enough everything is (a flood of new keys then gets through to Firestore,
 * which still counts each one).
 */
export class MemoryWindows {
  private readonly windows = new Map<string, { hits: number[]; until: number }>();

  private readonly maxKeys: number;

  constructor(maxKeys = 10_000) {
    this.maxKeys = maxKeys;
  }

  /** Whether a try under `key` would be allowed now, without counting it. */
  allows(key: string, now: number, max: number, windowMs: number) {
    return takeHit(this.windows.get(key)?.hits, now, max, windowMs).allowed;
  }

  /** Counts a try under `key`; false if `max` were already made in the last `windowMs` (nothing counted then). */
  take(key: string, now: number, max: number, windowMs: number) {
    if (this.windows.size >= this.maxKeys && !this.windows.has(key)) {
      for (const [k, entry] of this.windows) if (entry.until <= now) this.windows.delete(k);
      if (this.windows.size >= this.maxKeys) this.windows.clear();
    }
    const result = takeHit(this.windows.get(key)?.hits, now, max, windowMs);
    const last = result.hits[result.hits.length - 1] ?? now;
    this.windows.set(key, { hits: result.hits, until: last + windowMs });
    return result.allowed;
  }

  get size() {
    return this.windows.size;
  }
}

/**
 * One try against an IP's window and its route's ceiling, as `isRateLimited`
 * does: both are checked before either counts, so a try refused by one costs
 * nothing in the other. The ceilings live in their own map, so a flood of new
 * IPs that fills `perIp` and clears it can't clear them.
 */
export function routeAllows(
  perIp: MemoryWindows,
  ceilings: MemoryWindows,
  route: string,
  ip: string,
  now: number,
  limit: { max: number; windowMs: number },
  ceiling: { max: number; windowMs: number }
) {
  const key = `${route}:${ip}`;
  if (!perIp.allows(key, now, limit.max, limit.windowMs)) return false;
  if (!ceilings.allows(route, now, ceiling.max, ceiling.windowMs)) return false;
  perIp.take(key, now, limit.max, limit.windowMs);
  ceilings.take(route, now, ceiling.max, ceiling.windowMs);
  return true;
}

const PACIFIC = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The date in California ("2026-11-27"), since Google's daily quotas reset at midnight Pacific time. */
export function pacificDay(now: number) {
  return PACIFIC.format(now);
}

/** Counts one more against a daily cap; `allowed` is false (and nothing counted) once `max` is reached. */
export function takeDaily(saved: { day?: unknown; count?: unknown } | undefined, now: number, max: number) {
  const day = pacificDay(now);
  const count = saved?.day === day ? Number(saved.count) || 0 : 0;
  if (count >= max) return { allowed: false, day, count };
  return { allowed: true, day, count: count + 1 };
}

/**
 * One try against a rolling window and a daily cap kept together (one IP's
 * document in rateLimits/, with `hits`, `day` and `count`): allowed only if
 * both allow, and then both count. A refused try counts in neither.
 */
export function takeHitAndDay(
  saved: { hits?: unknown; day?: unknown; count?: unknown } | undefined,
  now: number,
  limit: { max: number; windowMs: number },
  dailyMax: number
) {
  const window = takeHit(saved?.hits, now, limit.max, limit.windowMs);
  const daily = takeDaily(saved, now, dailyMax);
  if (!window.allowed || !daily.allowed) return { allowed: false as const };
  return { allowed: true as const, hits: window.hits, day: daily.day, count: daily.count };
}

/**
 * Daily counts kept in this server instance's memory, keyed by name, checked
 * before Firestore like `MemoryWindows`. Past `maxKeys` keys, the ones from
 * earlier days are dropped, and if that isn't enough everything is.
 */
export class MemoryDays {
  private readonly days = new Map<string, { day: string; count: number }>();

  private readonly maxKeys: number;

  constructor(maxKeys = 10_000) {
    this.maxKeys = maxKeys;
  }

  /** Whether one more under `key` would be allowed today, without counting it. */
  allows(key: string, now: number, max: number) {
    return takeDaily(this.days.get(key), now, max).allowed;
  }

  /** Counts one under `key`; false (nothing counted) once `max` were counted today. */
  take(key: string, now: number, max: number) {
    if (this.days.size >= this.maxKeys && !this.days.has(key)) {
      const today = pacificDay(now);
      for (const [k, entry] of this.days) if (entry.day !== today) this.days.delete(k);
      if (this.days.size >= this.maxKeys) this.days.clear();
    }
    const result = takeDaily(this.days.get(key), now, max);
    if (result.allowed) this.days.set(key, { day: result.day, count: result.count });
    return result.allowed;
  }

  get size() {
    return this.days.size;
  }
}
