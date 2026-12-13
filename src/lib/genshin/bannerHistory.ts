/**
 * The banners view (Phase 10 step 4): puts each event wish on the banner it was
 * made on, from the hand-written list in src/data/genshin/banners.json. Pure
 * functions, with the list passed in, so `npm test` covers them.
 */
import { byOrder, poolOf, poolStats, uigfTimezone, type FiveStarPull, type Pull } from "./wishes.ts";

export type BannerType = "character" | "weapon" | "chronicled";

/** One entry of banners.json. A phase's two Character Event banners are one entry. */
export interface Banner {
  version: string;
  phase: number;
  type: BannerType;
  /** "YYYY-MM-DD HH:MM:SS": on each server's own clock when `startLocal`, otherwise in Asia server time (UTC+8). */
  start: string;
  end: string;
  startLocal: boolean;
  endLocal: boolean;
  /** Keys like characters.json and weapons.json: the name in lowercase letters and digits. */
  fiveStars: string[];
  fourStars: string[];
}

/** One banner with the wishes made on it. */
export interface BannerPulls {
  banner: Banner;
  /** Its start and end on the account's server clock; as written (Asia time) with no UID. */
  start: string;
  end: string;
  wishes: number;
  /** The 5★s pulled on it, with pity counted across banners (as on the History view) and the 50/50. */
  fiveStars: FiveStarPull[];
  /** Featured 4★ key to copies pulled on it. */
  featuredFourStars: Record<string, number>;
  /** 4★s pulled on it that weren't featured. */
  otherFourStars: number;
  /** Wishes since the last 5★ after the banner's last wish, carried on to the next banner; null with no wishes. */
  pityCarried: number | null;
}

/** A version phase: its banners of each type, when it has one. */
export interface BannerPhase {
  version: string;
  phase: number;
  /** The phase's earliest banner start and latest end, on the server clock as for its banners. */
  start: string;
  end: string;
  character?: BannerPulls;
  weapon?: BannerPulls;
  chronicled?: BannerPulls;
}

export interface BannerHistory {
  /**
   * Newest first, from the phase of the newest placed wish back to the phase of the first. Later phases are
   * left out: the history says nothing about them until the next import.
   */
  phases: BannerPhase[];
  /** Event wishes that fall on no listed banner, such as ones newer than the list. */
  unplaced: number;
}

/** An item's key from its English name, as banners.json writes it. */
export const itemKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

const ASIA_OFFSET = 8;
/** The most a server's clock can be behind Asia's (America, UTC−5). */
const MOST_BEHIND = 13;

/** Adds hours to a "YYYY-MM-DD HH:MM:SS" time. */
export function shiftTime(time: string, hours: number): string {
  if (hours === 0) return time;
  const ms = Date.parse(time.replace(" ", "T") + "Z") + Math.round(hours * 3_600_000);
  return new Date(ms).toISOString().slice(0, 19).replace("T", " ");
}

/**
 * A banner's start and end on the account's server clock, which pull times use.
 * Edges that follow each server's own clock stay as written; worldwide ones move
 * from Asia time to the server's. With no UID (paimon.moe files) the server is
 * unknown, so worldwide starts move as early as any server's and ends stay;
 * `bannerHistory` then keeps each start after the banner before it ends (2.6
 * phase 2 ran on to the 2.7 maintenance, so their windows would overlap).
 */
export function bannerWindow(banner: Banner, uid: string): { start: string; end: string } {
  const known = /^\d{9,10}$/.test(uid);
  const shift = known ? uigfTimezone(uid) - ASIA_OFFSET : null;
  return {
    start: banner.startLocal ? banner.start : shiftTime(banner.start, shift ?? -MOST_BEHIND),
    end: banner.endLocal ? banner.end : shiftTime(banner.end, shift ?? 0),
  };
}

const EVENT_TYPES = new Set<string>(["character", "weapon", "chronicled"]);

/** Every event wish placed on its banner, grouped into version phases. */
export function bannerHistory(pulls: Pull[], banners: Banner[], uid: string): BannerHistory {
  const known = /^\d{9,10}$/.test(uid);
  const windows = banners.map((b) => ({ banner: b, ...bannerWindow(b, uid) }));
  // With no UID, starts moved 13 hours earlier could reach back into the banner before; start just after it ends.
  for (const type of EVENT_TYPES) {
    const ofType = windows.filter((w) => w.banner.type === type).sort((a, b) => a.start.localeCompare(b.start));
    ofType.forEach((w, i) => {
      const before = ofType[i - 1];
      if (before && w.start <= before.end) w.start = shiftTime(before.end, 1 / 3600);
    });
  }
  const byBanner = new Map<Banner, BannerPulls>(
    windows.map((w) => [
      w.banner,
      {
        banner: w.banner,
        start: known ? w.start : w.banner.start,
        end: known ? w.end : w.banner.end,
        wishes: 0,
        fiveStars: [],
        featuredFourStars: {},
        otherFourStars: 0,
        pityCarried: null,
      },
    ]),
  );
  let unplaced = 0;

  for (const type of EVENT_TYPES as Set<BannerType>) {
    const list = pulls.filter((p) => poolOf(p.gachaType) === type).sort(byOrder);
    const fiveStar = new Map(poolStats(list, type).fiveStars.map((f) => [f.pull, f]));
    const ofType = windows.filter((w) => w.banner.type === type);
    let since5 = 0;
    for (const pull of list) {
      since5 = pull.rarity === 5 ? 0 : since5 + 1;
      const w = ofType.find((x) => x.start <= pull.time && pull.time <= x.end);
      if (!w) {
        unplaced++;
        continue;
      }
      const entry = byBanner.get(w.banner)!;
      entry.wishes++;
      entry.pityCarried = since5;
      const key = itemKey(pull.name);
      if (pull.rarity === 5) entry.fiveStars.push(fiveStar.get(pull)!);
      else if (pull.rarity === 4 && w.banner.fourStars.includes(key))
        entry.featuredFourStars[key] = (entry.featuredFourStars[key] ?? 0) + 1;
      else if (pull.rarity === 4) entry.otherFourStars++;
    }
  }

  const phases: BannerPhase[] = [];
  for (const b of [...banners].sort((x, y) => x.start.localeCompare(y.start))) {
    const entry = byBanner.get(b)!;
    let phase = phases.find((p) => p.version === b.version && p.phase === b.phase);
    if (!phase) phases.push((phase = { version: b.version, phase: b.phase, start: entry.start, end: entry.end }));
    if (entry.start < phase.start) phase.start = entry.start;
    if (entry.end > phase.end) phase.end = entry.end;
    phase[b.type] = entry;
  }
  const first = phases.findIndex(phaseHasWishes);
  const last = phases.findLastIndex(phaseHasWishes);
  return { phases: first < 0 ? [] : phases.slice(first, last + 1).reverse(), unplaced };
}

/** Whether a phase had any wishes, on any of its banners. */
export const phaseHasWishes = (p: BannerPhase) => [p.character, p.weapon, p.chronicled].some((x) => x && x.wishes > 0);

/** "7.2" to "7". */
export const majorOf = (version: string) => version.split(".")[0];

/** Runs of phases that share a major version, in the order given (newest first in the view). */
export function chapters(phases: BannerPhase[]): { major: string; phases: BannerPhase[] }[] {
  const out: { major: string; phases: BannerPhase[] }[] = [];
  for (const phase of phases) {
    const major = majorOf(phase.version);
    const last = out.at(-1);
    if (last?.major === major) last.phases.push(phase);
    else out.push({ major, phases: [phase] });
  }
  return out;
}

/** The newest version in the list for a major version: "7" to "7.2". */
export function newestVersion(banners: Banner[], major: string): string | undefined {
  return banners
    .map((b) => b.version)
    .filter((v) => majorOf(v) === major)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .at(-1);
}

/** How many phases to show so a major version's chapter is shown in full (0 when it isn't in the list). */
export function phasesThrough(phases: BannerPhase[], major: string): number {
  let last = -1;
  phases.forEach((p, i) => {
    if (majorOf(p.version) === major) last = i;
  });
  return last + 1;
}

/** How many phases to show so every phase of a version is shown (0 when it isn't in the list). */
export function phasesThroughVersion(phases: BannerPhase[], version: string): number {
  let last = -1;
  phases.forEach((p, i) => {
    if (p.version === version) last = i;
  });
  return last + 1;
}

/** The table of contents: each chapter's major version and its versions, newest first, with the day each began. */
export function contents(phases: BannerPhase[]): { major: string; versions: { version: string; start: string }[] }[] {
  return chapters(phases).map((chapter) => {
    const versions: { version: string; start: string }[] = [];
    for (const phase of chapter.phases) {
      const entry = versions.find((v) => v.version === phase.version);
      if (!entry) versions.push({ version: phase.version, start: phase.start });
      else if (phase.start < entry.start) entry.start = phase.start;
    }
    return { major: chapter.major, versions };
  });
}
