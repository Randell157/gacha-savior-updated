import { buildEquipmentIndex, isTravelerKey } from "./equipment.ts";
import { SLOT_ORDER } from "./showcaseBuild.ts";
import { STAT_LABELS } from "./stats.ts";
import { usernameProblem } from "../usernames.ts";
import type { NamedShowcase, ShowcaseOptions } from "./firestoreStore";
import type { GenshinData, GoodArtifact, GoodCharacter, GoodWeapon } from "./types";

// What a public profile shows of an upload. Anyone can read it, so every field
// is picked by name here: a field added to the upload later stays private until
// someone adds it to this file. Owned dates, locks, notes, spare gear and
// characters outside the showcases are left out.

export type PublicWeapon = Pick<GoodWeapon, "key" | "level" | "refinement" | "ascension">;
export type PublicArtifact = Pick<
  GoodArtifact,
  "setKey" | "slotKey" | "level" | "rarity" | "mainStatKey" | "substats"
>;
/** A showcased character with their gear, as the build card takes it */
export type PublicCharacter = Pick<GoodCharacter, "key" | "level" | "constellation" | "ascension" | "talent"> & {
  weapon?: PublicWeapon;
  artifacts: PublicArtifact[];
};

export interface PublicShowcase {
  /** The showcases with at least one character, in the player's order */
  showcases: NamedShowcase[];
  showcaseOptions: ShowcaseOptions;
  /** Only when the Traveler is in a showcase */
  travelerElement: string | null;
  /** Each showcased character once, whichever showcases they're in */
  characters: PublicCharacter[];
}

export interface PublicProfileData extends PublicShowcase {
  username: string;
  avatar: string | null;
  avatarImage: string | null;
  updatedAt: Date | null;
}

const MAX_SHOWCASES = 5;
const SHOWCASE_SIZE = 5;
const SHOWCASE_TITLE_MAX = 40;
const DEFAULT_SHOWCASE_TITLE = "Showcase";
const MAX_PUBLIC_CHARACTERS = 25;
const MAX_AVATAR_LEN = 100;
const MAX_AVATAR_IMAGE_LEN = 200_000;
const MAX_SUBSTATS = 4;
const MAX_SUBSTAT_VALUE = 2000;
const JPEG_DATA_URL = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const SAFE_KEY = /^[A-Za-z0-9_-]+$/;
const RESERVED_DOC_ID = /^__.*__$/;
const VALID_SLOTS = new Set<string>(SLOT_ORDER);
const VALID_ELEMENTS = new Set(["Anemo", "Geo", "Electro", "Dendro", "Hydro", "Pyro", "Cryo"]);

/** True when a trimmed username can be read as a `publicProfiles/{lowercased}` document ID. */
export function canBePublicProfileId(trimmed: string): boolean {
  return !usernameProblem(trimmed) && !RESERVED_DOC_ID.test(trimmed);
}

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const isSafeKey = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= max && SAFE_KEY.test(v);
const isStatKey = (v: unknown): v is string => typeof v === "string" && Object.hasOwn(STAT_LABELS, v);
const isRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

function parseDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (isRecord(value) && typeof value.toDate === "function") {
    try {
      const converted = (value.toDate as () => unknown)();
      return converted instanceof Date && !Number.isNaN(converted.getTime()) ? converted : null;
    } catch {
      return null;
    }
  }
  if (typeof value === "string" || (typeof value === "number" && Number.isFinite(value))) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function parsePublicWeapon(raw: unknown): PublicWeapon | undefined {
  if (!isRecord(raw)) return undefined;
  if (!isSafeKey(raw.key, 100) || !isRange(raw.level, 1, 90) || !isRange(raw.refinement, 1, 5)) {
    return undefined;
  }
  const weapon: PublicWeapon = { key: raw.key, level: raw.level, refinement: raw.refinement };
  if (isRange(raw.ascension, 0, 6)) weapon.ascension = raw.ascension;
  return weapon;
}

function parsePublicArtifact(raw: unknown): PublicArtifact | null {
  if (!isRecord(raw)) return null;
  if (
    !isSafeKey(raw.setKey, 100) ||
    typeof raw.slotKey !== "string" ||
    !VALID_SLOTS.has(raw.slotKey) ||
    !isRange(raw.level, 0, 20) ||
    !isRange(raw.rarity, 1, 5)
  ) {
    return null;
  }
  const substats = Array.isArray(raw.substats)
    ? raw.substats
        .slice(0, MAX_SUBSTATS)
        .filter(
          (s): s is Raw =>
            isRecord(s) &&
            isStatKey(s.key) &&
            typeof s.value === "number" &&
            Number.isFinite(s.value) &&
            s.value >= 0 &&
            s.value <= MAX_SUBSTAT_VALUE
        )
        .map(({ key, value }) => ({ key: key as string, value: value as number }))
    : [];
  const artifact: PublicArtifact = {
    setKey: raw.setKey,
    slotKey: raw.slotKey,
    level: raw.level,
    rarity: raw.rarity,
    substats,
  };
  if (isStatKey(raw.mainStatKey)) artifact.mainStatKey = raw.mainStatKey;
  return artifact;
}

function parsePublicCharacter(raw: unknown): PublicCharacter | null {
  if (!isRecord(raw)) return null;
  if (!isSafeKey(raw.key, 80) || !isRange(raw.level, 1, 100) || !isRange(raw.constellation, 0, 6)) {
    return null;
  }
  const artifacts: PublicArtifact[] = [];
  if (Array.isArray(raw.artifacts)) {
    const seenSlots = new Set<string>();
    for (const item of raw.artifacts) {
      if (artifacts.length >= SLOT_ORDER.length) break;
      const parsed = parsePublicArtifact(item);
      if (parsed && !seenSlots.has(parsed.slotKey)) {
        seenSlots.add(parsed.slotKey);
        artifacts.push(parsed);
      }
    }
  }
  const character: PublicCharacter = {
    key: raw.key,
    level: raw.level,
    constellation: raw.constellation,
    artifacts,
  };
  if (isRange(raw.ascension, 0, 6)) character.ascension = raw.ascension;
  if (
    isRecord(raw.talent) &&
    isRange(raw.talent.auto, 1, 15) &&
    isRange(raw.talent.skill, 1, 15) &&
    isRange(raw.talent.burst, 1, 15)
  ) {
    character.talent = { auto: raw.talent.auto, skill: raw.talent.skill, burst: raw.talent.burst };
  }
  const weapon = parsePublicWeapon(raw.weapon);
  if (weapon) character.weapon = weapon;
  return character;
}

/**
 * Validates a document read from `publicProfiles/{username}` before showing it.
 * Firestore rules can't inspect inside lists, so anything malformed, oversized
 * or unexpected is dropped here.
 */
export function parsePublicProfile(raw: unknown): PublicProfileData | null {
  if (!isRecord(raw)) return null;
  const username = typeof raw.username === "string" ? raw.username.trim() : "";
  if (usernameProblem(username)) return null;

  const avatar = isSafeKey(raw.avatar, MAX_AVATAR_LEN) ? raw.avatar : null;
  const avatarImage =
    typeof raw.avatarImage === "string" &&
    raw.avatarImage.length <= MAX_AVATAR_IMAGE_LEN &&
    JPEG_DATA_URL.test(raw.avatarImage)
      ? raw.avatarImage
      : null;

  const rawOptions = isRecord(raw.showcaseOptions) ? raw.showcaseOptions : {};
  const showcaseOptions: ShowcaseOptions = {
    elementColors: rawOptions.elementColors === true,
    pieceCv: rawOptions.pieceCv === true,
  };

  const travelerElement =
    typeof raw.travelerElement === "string" && VALID_ELEMENTS.has(raw.travelerElement)
      ? raw.travelerElement
      : null;

  const charMap = new Map<string, PublicCharacter>();
  if (Array.isArray(raw.characters)) {
    for (const item of raw.characters.slice(0, MAX_PUBLIC_CHARACTERS)) {
      const parsed = parsePublicCharacter(item);
      if (parsed && !charMap.has(parsed.key)) charMap.set(parsed.key, parsed);
    }
  }

  const showcases: NamedShowcase[] = [];
  const referenced = new Set<string>();
  if (Array.isArray(raw.showcases)) {
    for (const item of raw.showcases.slice(0, MAX_SHOWCASES)) {
      if (!isRecord(item)) continue;
      const rawTitle = typeof item.title === "string" ? item.title.trim().slice(0, SHOWCASE_TITLE_MAX) : "";
      const title = rawTitle || DEFAULT_SHOWCASE_TITLE;
      const rawPicks = Array.isArray(item.picks) ? item.picks.slice(0, SHOWCASE_SIZE) : [];
      const seenPicks = new Set<string>();
      const picks = Array.from({ length: SHOWCASE_SIZE }, (_, i) => {
        const key = rawPicks[i];
        if (typeof key !== "string" || !charMap.has(key) || seenPicks.has(key)) return null;
        seenPicks.add(key);
        return key;
      });
      if (!picks.some(Boolean)) continue;
      for (const key of picks) {
        if (key) referenced.add(key);
      }
      showcases.push({ title, picks });
    }
  }

  const characters = [...referenced].map((key) => charMap.get(key)!);
  return {
    username,
    avatar,
    avatarImage,
    updatedAt: parseDate(raw.updatedAt),
    showcases,
    showcaseOptions,
    travelerElement,
    characters,
  };
}

const publicWeapon = ({ key, level, refinement, ascension }: GoodWeapon): PublicWeapon => ({
  key,
  level,
  refinement,
  ascension,
});

const publicArtifact = ({ setKey, slotKey, level, rarity, mainStatKey, substats }: GoodArtifact): PublicArtifact => ({
  setKey,
  slotKey,
  level,
  rarity,
  mainStatKey,
  substats: substats.map(({ key, value }) => ({ key, value })),
});

/** The public copy of an upload's showcases and the builds in them. */
export function publicShowcase(
  data: GenshinData,
  showcases: NamedShowcase[],
  showcaseOptions: ShowcaseOptions,
  travelerElement: string | null
): PublicShowcase {
  const owned = new Map(data.characters.map((character) => [character.key, character]));
  // As on the overview, a slot whose character isn't in the latest upload is empty.
  const shown = showcases
    .map(({ title, picks }) => ({ title, picks: picks.map((key) => (key && owned.has(key) ? key : null)) }))
    .filter(({ picks }) => picks.some(Boolean));
  const keys = [...new Set(shown.flatMap(({ picks }) => picks))].filter((key) => key !== null);
  const equipment = buildEquipmentIndex(data);
  return {
    showcases: shown,
    showcaseOptions: { elementColors: showcaseOptions.elementColors, pieceCv: showcaseOptions.pieceCv },
    travelerElement: keys.some(isTravelerKey) ? travelerElement : null,
    characters: keys.map((key) => {
      const { level, constellation, ascension, talent } = owned.get(key)!;
      const gear = equipment.get(key);
      return {
        key,
        level,
        constellation,
        ascension,
        talent: talent && { auto: talent.auto, skill: talent.skill, burst: talent.burst },
        weapon: gear?.weapon && publicWeapon(gear.weapon),
        // A character wears five pieces; a broken file naming more can't swell the copy.
        artifacts: (gear?.artifacts ?? []).slice(0, SLOT_ORDER.length).map(publicArtifact),
      };
    }),
  };
}
