"use client";

import { useMemo } from "react";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useWishData } from "@/hooks/useWishData";
import { accountHistory, type HistoryHow } from "@/lib/genshin/accountHistory";
import { datesForOwned } from "@/lib/genshin/ownedDates";
import { hasObtainedOrder } from "@/lib/genshin/roster";
import { uigfTimezone } from "@/lib/genshin/wishes";
import { getCharacterRarity } from "@/lib/genshinCharacters";

export interface OwnedSince {
  /** "YYYY-MM-DD" */
  day: string;
  /** Its moment, for sorting */
  t: number;
  /** Where the day came from: the Character Archive, a wish or an upload */
  how: HistoryHow;
}

/**
 * When each owned character was got, by the upload's key: the Timeline's own
 * dates ("Your account"), so the character page and the roster agree with it
 * (Phase 9 step 10). `loading` is true until the upload and the wishes are in.
 */
export function useOwnedSince(): { loading: boolean; since: Map<string, OwnedSince> } {
  const { data, timeline, ownedDates, loading } = useGenshinData();
  const { wishes, loading: wishesLoading } = useWishData();
  const since = useMemo(() => {
    const map = new Map<string, OwnedSince>();
    if (!data) return map;
    const history = accountHistory({
      pulls: wishes?.pulls ?? [],
      serverOffset: wishes?.gameUid ? uigfTimezone(wishes.gameUid) : null,
      characters: data.characters.map((c) => ({ key: c.key, constellation: c.constellation })),
      weapons: [],
      placeByOrder: hasObtainedOrder(data),
      points: timeline,
      characterRarity: getCharacterRarity,
      weaponRarity: () => undefined,
      archiveDates: datesForOwned(ownedDates, data.characters.map((c) => c.key)),
    });
    const owned = new Set(data.characters.map((c) => c.key));
    // A day placed by the upload's order is only a guess, so it's left out: the
    // roster puts those characters in the upload's order after the dated ones.
    for (const e of history.entries) {
      if (e.kind === "character" && e.constellation === 0 && e.how.type !== "placed" && owned.has(e.key) && !map.has(e.key)) {
        map.set(e.key, { day: e.day, t: e.t, how: e.how });
      }
    }
    return map;
  }, [data, timeline, ownedDates, wishes]);
  return { loading: loading || wishesLoading, since };
}
