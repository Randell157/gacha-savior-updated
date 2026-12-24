"use client";

import { lazyFile, useLazyFile } from "@/hooks/useLazyFile";
import {
  getCharacterBaseStats,
  getCharacterTexts,
  type BaseStat,
  type CharacterExtrasFile,
  type CharacterTexts,
} from "@/lib/genshin/characterExtras";
import { rosterKey } from "@/lib/genshinCharacters";

const EXTRAS = lazyFile(
  async () => (await import("@/data/genshin/characterExtras.json")).default as unknown as CharacterExtrasFile,
  "Couldn't load character details:"
);

export interface CharacterExtras extends CharacterTexts {
  loading: boolean;
  stats: BaseStat[] | null;
}

/**
 * A character's talent and constellation text and base stats at a level. The
 * data file is large, so it's fetched the first time this runs on a page, not
 * with the site's main code. If that fails, everything stays empty and the
 * pieces showing it hide themselves.
 */
export function useCharacterExtras(
  characterKey: string,
  travelerElement: string | null,
  level: number,
  ascension: number
): CharacterExtras {
  const { file, failed } = useLazyFile(EXTRAS);

  if (!file) return { loading: !failed, stats: null, talents: null, constellations: null };
  const id = rosterKey(characterKey);
  return {
    loading: false,
    stats: getCharacterBaseStats(file, id, level, ascension),
    ...getCharacterTexts(file, id, travelerElement),
  };
}
