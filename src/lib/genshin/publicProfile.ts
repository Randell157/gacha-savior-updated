import { buildEquipmentIndex, isTravelerKey } from "./equipment.ts";
import { SLOT_ORDER } from "./showcaseBuild.ts";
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
