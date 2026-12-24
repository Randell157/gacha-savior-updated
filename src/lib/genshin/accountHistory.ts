import { DAY, type TimelinePoint } from "./timeline.ts";
import { byOrder, itemKey, poolOf, pullDate, type Pull, type WishPool } from "./wishes.ts";

// The Timeline tab's "Your account" view (Phase 9 step 6, .mockups/account-history.html):
// when the player got each character (and each constellation) and each 4★ and
// 5★ weapon. They come from four places:
//   0. the Character Archive's day for a character (Phase 9 step 10), which wins
//      for when they were got; their wishes still date the constellations;
//   1. the wish history: a character's first wish is when they got it, each
//      later one their next constellation (to C6); a weapon's first wish;
//   2. uploads from 1.4 on: a timeline point's `added` keys, "first seen" then;
//   3. for an Irminsul upload, which lists characters in the order the account
//      got them, a character with no date is placed between its dated neighbours.
// Constellations past the wishes' (ones bought in the shop or free from events, or from
// before the wish history starts) are dated
// by the first upload that saw them, when a point records it.
// Whatever is left goes in the "No date" group.

export type HistoryHow =
  | { type: "wish"; pool: WishPool | undefined }
  /** The day the game's Character Archive gives */
  | { type: "archive" }
  /** First seen in the upload saved at `at` (ISO) */
  | { type: "upload"; at: string }
  /** Placed by the upload's order between two dated characters' days ("YYYY-MM-DD"); either may be missing */
  | { type: "placed"; after: string | null; before: string | null };

export interface HistoryEntry {
  /** Unique within the history */
  id: string;
  kind: "character" | "weapon";
  /** The upload's key when it's owned, else one made from the wish's name */
  key: string;
  /** The wish's English name, when it came from a wish */
  name: string | null;
  rarity: number;
  /** 0 when this is getting the character or weapon, 1–6 for a constellation */
  constellation: number;
  how: HistoryHow;
  /** The day it's listed under, "YYYY-MM-DD", in the server's time when known */
  day: string;
  /** Its moment, for the order and the chart (a placed one sits between its neighbours) */
  t: number;
}

export interface UndatedItem {
  kind: "character" | "weapon";
  key: string;
  rarity: number;
  /** A character's constellations with no date (not from a wish, not seen by an upload), lowest and highest */
  constellations?: { from: number; to: number };
  /** True when the character has a date and only these constellations don't */
  onlyConstellations?: true;
}

export interface AccountHistory {
  /** Oldest first */
  entries: HistoryEntry[];
  /** Owned characters, constellations and 4★ and 5★ weapons with no date: characters, then constellations only, then weapons, each by rarity */
  undated: UndatedItem[];
  /** The first and last wish's day, or null with no wish history */
  firstWish: string | null;
  lastWish: string | null;
  /** The day of the first character got by a wish, for "before your first wish" */
  firstCharacterWish: string | null;
}

export interface HistoryInput {
  pulls: Pull[];
  /** The server's UTC offset in hours (`uigfTimezone`), or null to use this device's time zone */
  serverOffset: number | null;
  /** Owned characters in the upload's order */
  characters: { key: string; constellation: number }[];
  /** Owned weapon keys (repeats are fine) */
  weapons: string[];
  /** True for an Irminsul upload, whose character order is the order they were got */
  placeByOrder: boolean;
  /** The timeline's points, for what each upload added */
  points: TimelinePoint[];
  characterRarity: (key: string) => number | undefined;
  weaponRarity: (key: string) => number | undefined;
  /** The Character Archive's day ("YYYY-MM-DD") for owned characters, by the upload's key */
  archiveDates?: Record<string, string>;
}

/**
 * Matches a wish's name, an upload key and a roster key: lowercase letters and
 * digits only. Every Traveler key is one ("TravelerCryo" in one upload is
 * "Traveler" in another); no wish is named after them.
 */
const matchKey = (s: string) => {
  const k = itemKey(s);
  return k.startsWith("traveler") ? "traveler" : k;
};

/** A key for something not in the upload, from its wish's name: "Hu Tao" to "HuTao". */
const keyFromName = (name: string) => name.replace(/[^A-Za-z0-9]/g, "");

const pad = (n: number) => String(n).padStart(2, "0");

/** A moment's day, "YYYY-MM-DD", on the server's clock when its offset is known, else this device's. */
export function dayOf(t: number, serverOffset: number | null): string {
  if (serverOffset === null) {
    const d = new Date(t);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  const d = new Date(t + serverOffset * 3600 * 1000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** A moment inside a day: its noon, on the server's clock when its offset is known, else this device's. */
function noonOf(day: string, serverOffset: number | null): number {
  const [y, m, d] = day.split("-").map(Number);
  if (serverOffset === null) return new Date(y, m - 1, d, 12).getTime();
  return Date.UTC(y, m - 1, d, 12) - serverOffset * 3600 * 1000;
}

export function accountHistory(input: HistoryInput): AccountHistory {
  const { serverOffset } = input;
  // The wishes with a time that can be read, oldest first, each with its moment.
  const wishes = [...input.pulls].sort(byOrder).flatMap((pull) => {
    const t = pullDate(pull.time, serverOffset)?.getTime();
    return t === undefined ? [] : [{ pull, t }];
  });
  const ownedChars = new Map(input.characters.map((c) => [matchKey(c.key), c]));
  const ownedWeapons = new Map(input.weapons.map((k) => [matchKey(k), k]));
  const entries: HistoryEntry[] = [];
  /** When each character (by `matchKey`) was got */
  const gotChar = new Map<string, { t: number; day: string }>();
  const gotWeapon = new Set<string>();

  // What uploads from 1.4 on first saw. A "first seen" day is when it was
  // already owned, so it's the latest it could have been got: it wins over a
  // later wish (an event character wished for afterwards, a shop weapon).
  type Seen = { t: number; day: string; key: string; at: string; rarity: number };
  const seenChar = new Map<string, Seen>();
  const seenWeapon = new Map<string, Seen>();
  for (const point of input.points) {
    if (!point.added) continue;
    const t = Date.parse(point.at);
    const day = dayOf(t, serverOffset);
    const see = (seen: Map<string, Seen>, key: string, rarity: number) => {
      const k = matchKey(key);
      if (!seen.has(k)) seen.set(k, { t, day, key, at: point.at, rarity });
    };
    for (const key of point.added.characters) {
      const rarity = input.characterRarity(key);
      if (rarity) see(seenChar, key, rarity);
    }
    for (const key of point.added.weapons) {
      const rarity = input.weaponRarity(key);
      if (rarity && rarity >= 4) see(seenWeapon, key, rarity);
    }
  }
  /** The moment of each item's first wish, by its type and `matchKey` */
  const firstWishAt = new Map<string, number>();
  for (const { pull, t } of wishes) {
    const k = `${pull.type}:${matchKey(pull.name)}`;
    if (!firstWishAt.has(k)) firstWishAt.set(k, t);
  }
  /** True when an upload saw it before its first wish */
  const seenFirst = (type: Pull["type"], k: string, seen: Seen | undefined) =>
    !!seen && seen.t < (firstWishAt.get(`${type}:${k}`) ?? Infinity);

  // 0. The Character Archive's days, by `matchKey`, for owned characters the roster knows.
  // The archive's day can be a day off the wish's server day (the game shows it
  // on another clock), so one within a day of the first wish is that wish.
  type Archived = { t: number; day: string; key: string; rarity: number; isFirstWish: boolean };
  const archived = new Map<string, Archived>();
  for (const [key, day] of Object.entries(input.archiveDates ?? {})) {
    const k = matchKey(key);
    const owned = ownedChars.get(k);
    const rarity = input.characterRarity(key);
    if (!owned || !rarity) continue;
    const wished = firstWishAt.get(`Character:${k}`);
    const isFirstWish =
      wished !== undefined && Math.abs(noonOf(dayOf(wished, serverOffset), serverOffset) - noonOf(day, serverOffset)) <= 1.5 * DAY;
    // That wish's moment keeps the constellations wished for the same day after it.
    const t = isFirstWish ? wished : noonOf(day, serverOffset);
    archived.set(k, { t, day, key: owned.key, rarity, isFirstWish });
  }
  /**
   * With an archive day, a character's first wish is getting them unless the
   * archive day is more than a day earlier (got another way, then wished for):
   * then every wish is a constellation. Without one, an upload that saw them
   * first does the same.
   */
  const firstIsConstellation = (k: string) => {
    const a = archived.get(k);
    if (!a) return seenFirst("Character", k, seenChar.get(k));
    const wished = firstWishAt.get(`Character:${k}`);
    return wished !== undefined && !a.isFirstWish && a.day < dayOf(wished, serverOffset);
  };

  // 1. Wishes: a character's first is when they were got (unless an upload saw
  // them earlier: then every wish is a constellation), each later one their
  // next constellation, none past C6; a 4★ or 5★ weapon's first wish.
  const wishCount = new Map<string, number>();
  for (const { pull: p, t } of wishes) {
    const day = p.time.slice(0, 10);
    const k = matchKey(p.name);
    const how: HistoryHow = { type: "wish", pool: poolOf(p.gachaType) };
    if (p.type === "Character") {
      const n = wishCount.get(k) ?? 0;
      wishCount.set(k, n + 1);
      const constellation = n + (firstIsConstellation(k) ? 1 : 0);
      if (constellation > 6) continue;
      // Getting an archived character is listed by the archive's day instead (below).
      if (constellation === 0 && archived.has(k)) continue;
      const key = ownedChars.get(k)?.key ?? keyFromName(p.name);
      entries.push({ id: `wish-${p.id}`, kind: "character", key, name: p.name, rarity: p.rarity, constellation, how, day, t });
      if (constellation === 0) gotChar.set(k, { t, day });
    } else {
      if (p.rarity < 4 || gotWeapon.has(k) || seenFirst("Weapon", k, seenWeapon.get(k))) continue;
      gotWeapon.add(k);
      const key = ownedWeapons.get(k) ?? keyFromName(p.name);
      entries.push({ id: `wish-${p.id}`, kind: "weapon", key, name: p.name, rarity: p.rarity, constellation: 0, how, day, t });
    }
  }
  // The archive's days, which win over a wish and an upload for when a character was got.
  for (const [k, a] of archived) {
    gotChar.set(k, { t: a.t, day: a.day });
    entries.push({ id: `archive-${a.key}`, kind: "character", key: a.key, name: null, rarity: a.rarity, constellation: 0, how: { type: "archive" }, day: a.day, t: a.t });
  }
  // Only wish and archive days are exact, so only they anchor the placing in step 3.
  const anchors = new Map(gotChar);

  // 2. First seen in an upload, for what no earlier wish dates.
  for (const [k, s] of seenChar) {
    if (gotChar.has(k)) continue;
    gotChar.set(k, s);
    const how: HistoryHow = { type: "upload", at: s.at };
    // The upload's key, since an older point may name the Traveler differently.
    const key = ownedChars.get(k)?.key ?? s.key;
    entries.push({ id: `upload-${s.at}-${key}`, kind: "character", key, name: null, rarity: s.rarity, constellation: 0, how, day: s.day, t: s.t });
  }
  for (const [k, s] of seenWeapon) {
    if (gotWeapon.has(k)) continue;
    gotWeapon.add(k);
    const how: HistoryHow = { type: "upload", at: s.at };
    entries.push({ id: `upload-${s.at}-${s.key}`, kind: "weapon", key: s.key, name: null, rarity: s.rarity, constellation: 0, how, day: s.day, t: s.t });
  }

  // 3. Placing by the upload's order: between the nearest characters before and after it got by a wish.
  const undated: UndatedItem[] = [];
  const order = input.characters;
  const dated = order.map((c) => anchors.get(matchKey(c.key)) ?? null);
  order.forEach((c, i) => {
    if (gotChar.has(matchKey(c.key))) return;
    const rarity = input.characterRarity(c.key);
    if (!rarity) return;
    let prev: { t: number; day: string } | null = null;
    let next: { t: number; day: string } | null = null;
    if (input.placeByOrder) {
      for (let j = i - 1; j >= 0 && !prev; j--) prev = dated[j];
      for (let j = i + 1; j < order.length && !next; j++) next = dated[j];
    }
    if (!prev && !next) {
      undated.push({ kind: "character", key: c.key, rarity });
      return;
    }
    // Neighbours out of order (a later one dated earlier) still give a span: earlier first.
    let [after, before] = [prev, next];
    if (after && before && after.t > before.t) [after, before] = [before, after];
    const t = after && before ? (after.t + before.t) / 2 : before ? before.t - 1 : after!.t + 1;
    entries.push({
      id: `placed-${c.key}`,
      kind: "character",
      key: c.key,
      name: null,
      rarity,
      constellation: 0,
      how: { type: "placed", after: after?.day ?? null, before: before?.day ?? null },
      day: before && !after ? before.day : after && !before ? after.day : dayOf(t, serverOffset),
      t,
    });
  });

  // Constellations no wish accounts for: the first upload that saw each, else No date.
  const topDated = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "character") continue;
    const k = matchKey(e.key);
    topDated.set(k, Math.max(e.constellation, topDated.get(k) ?? 0));
  }
  const seenCons: { t: number; day: string; at: string; seen: Map<string, number> }[] = input.points
    .filter((p) => p.added?.constellations)
    .map((p) => {
      const t = Date.parse(p.at);
      return {
        t,
        day: dayOf(t, serverOffset),
        at: p.at,
        seen: new Map(Object.entries(p.added!.constellations!).map(([key, n]) => [matchKey(key), n])),
      };
    })
    .sort((a, b) => a.t - b.t);
  for (const c of input.characters) {
    const k = matchKey(c.key);
    const rarity = input.characterRarity(c.key);
    const owned = Math.min(6, c.constellation);
    if (!rarity) continue;
    const missing: number[] = [];
    for (let level = (topDated.get(k) ?? 0) + 1; level <= owned; level++) {
      const seen = seenCons.find((p) => (p.seen.get(k) ?? 0) >= level);
      if (!seen) {
        missing.push(level);
        continue;
      }
      const how: HistoryHow = { type: "upload", at: seen.at };
      entries.push({ id: `upload-${seen.at}-${c.key}-C${level}`, kind: "character", key: c.key, name: null, rarity, constellation: level, how, day: seen.day, t: seen.t });
    }
    if (!missing.length) continue;
    const constellations = { from: missing[0], to: missing[missing.length - 1] };
    const item = undated.find((u) => u.kind === "character" && matchKey(u.key) === k);
    if (item) item.constellations = constellations;
    else undated.push({ kind: "character", key: c.key, rarity, constellations, onlyConstellations: true });
  }

  // Weapons with no date: the 4★ and 5★ ones owned, each once.
  const listed = new Set<string>();
  for (const key of input.weapons) {
    const k = matchKey(key);
    if (gotWeapon.has(k) || listed.has(k)) continue;
    const rarity = input.weaponRarity(key);
    if (!rarity || rarity < 4) continue;
    listed.add(k);
    undated.push({ kind: "weapon", key, rarity });
  }
  // Characters with no date, then ones with only constellations without one, then weapons; higher rarity first.
  const group = (u: UndatedItem) => (u.kind === "weapon" ? 2 : u.onlyConstellations ? 1 : 0);
  undated.sort((a, b) => group(a) - group(b) || b.rarity - a.rarity);

  // Oldest first; on the same moment, getting someone comes before their constellations.
  entries.sort((a, b) => a.t - b.t || a.constellation - b.constellation);
  const firstCharacterWish = entries.find((e) => e.kind === "character" && e.constellation === 0 && e.how.type === "wish");
  return {
    entries,
    undated,
    firstWish: wishes.length ? wishes[0].pull.time.slice(0, 10) : null,
    lastWish: wishes.length ? wishes[wishes.length - 1].pull.time.slice(0, 10) : null,
    firstCharacterWish: firstCharacterWish?.day ?? null,
  };
}

export type HistoryMetric = "characters" | "fiveStarCharacters" | "weapons";

/** Whether an entry counts toward a chart's number: getting a character (or a 5★ one), or a weapon. */
export function countsToward(e: HistoryEntry, metric: HistoryMetric): boolean {
  if (metric === "weapons") return e.kind === "weapon";
  return e.kind === "character" && e.constellation === 0 && (metric === "characters" || e.rarity === 5);
}

/** The chart's steps: how many were owned after each dated one, oldest first. */
export function ownedOverTime(entries: HistoryEntry[], metric: HistoryMetric): { t: number; v: number }[] {
  let v = 0;
  return entries.filter((e) => countsToward(e, metric)).map((e) => ({ t: e.t, v: ++v }));
}

export type MonthRow = { type: "one"; entry: HistoryEntry } | { type: "many"; key: string; entries: HistoryEntry[] };

/**
 * A month's entries as rows: a character with several (getting them and
 * constellations, or several constellations) becomes one row holding them all,
 * placed where their newest one was. `entries` must be newest first; each row's
 * entries stay newest first.
 */
export function monthRows(entries: HistoryEntry[]): MonthRow[] {
  const byKey = new Map<string, HistoryEntry[]>();
  for (const e of entries) {
    if (e.kind !== "character") continue;
    byKey.set(e.key, [...(byKey.get(e.key) ?? []), e]);
  }
  const rows: MonthRow[] = [];
  const done = new Set<string>();
  for (const e of entries) {
    const group = e.kind === "character" ? byKey.get(e.key)! : [e];
    if (group.length === 1) rows.push({ type: "one", entry: e });
    else if (!done.has(e.key)) {
      done.add(e.key);
      rows.push({ type: "many", key: e.key, entries: group });
    }
  }
  return rows;
}

/** The entries grouped by month ("YYYY-MM"), newest month first and newest first inside it. */
export function byMonth(entries: HistoryEntry[]): { month: string; entries: HistoryEntry[] }[] {
  const months = new Map<string, HistoryEntry[]>();
  for (const e of [...entries].sort((a, b) => b.t - a.t || b.constellation - a.constellation)) {
    const m = e.day.slice(0, 7);
    months.set(m, [...(months.get(m) ?? []), e]);
  }
  return [...months.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([month, list]) => ({ month, entries: list }));
}
