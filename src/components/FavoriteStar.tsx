"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import OfflineNote from "@/components/OfflineNote";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { toggleFavorite } from "@/lib/genshin/characterNotes";
import { OFFLINE_FAVORITE } from "@/lib/offline";
import { cn } from "@/lib/utils";

/**
 * The favorite star beside an owned character's name (design "1A" from
 * `.mockups/favorites.html`): outlined grey when off, filled gold when on,
 * one press with no editing. Saved with the account.
 */
export default function FavoriteStar({ characterKey, name }: { characterKey: string; name: string }) {
  const { favorites, setFavorites } = useGenshinData();
  const [failed, setFailed] = useState(false);
  const lock = useOfflineLock();
  const on = favorites.includes(characterKey);

  const toggle = async () => {
    setFailed(false);
    const ok = await setFavorites(toggleFavorite(favorites, characterKey));
    if (!ok) setFailed(true);
  };

  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        aria-label={`Favorite ${name}`}
        title={on ? "Remove from favorites" : "Add to favorites"}
        onClick={toggle}
        {...lock.control}
        className={cn(
          "press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-input hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          on ? "text-gold" : "text-muted-foreground hover:text-gold"
        )}
      >
        <Star className={cn("h-5 w-5", on && "fill-current")} aria-hidden />
      </button>
      <OfflineNote lock={lock} className="mt-0">
        {OFFLINE_FAVORITE}
      </OfflineNote>
      {failed && (
        <p role="alert" className="text-sm text-danger-text">
          Couldn&apos;t save. Check your connection and try again.
        </p>
      )}
    </>
  );
}
