"use client";

import { useState } from "react";
import { getCharacterRarity } from "@/lib/genshinCharacters";
import { cn, firstLetter, formatCharacterDisplayName } from "@/lib/utils";

/**
 * Whether a build card shows the name's letter instead of a portrait. A character missing
 * from the roster has no picture, so the letter is there from the first draw: saving draws a
 * fresh copy of the card. `onError` covers a roster picture that doesn't load.
 */
export function useNoPortrait(characterKey: string) {
  const [failedKey, setFailedKey] = useState<string | null>(null);
  return {
    noPortrait: getCharacterRarity(characterKey) === undefined || failedKey === characterKey,
    onError: () => setFailedKey(characterKey),
  };
}

/** The first letter of a character's name in gold, centered in its (positioned) box. The name is beside it, so it isn't read out. */
export function NameLetter({ characterKey, className, size }: { characterKey: string; className?: string; size?: number }) {
  return (
    <span
      data-name-letter=""
      aria-hidden="true"
      className={cn("absolute inset-0 grid place-items-center font-display font-semibold leading-none text-gold", className)}
      style={{ fontSize: size }}
    >
      {firstLetter(formatCharacterDisplayName(characterKey))}
    </span>
  );
}
