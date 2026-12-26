"use client";

import { useState } from "react";
import Image from "next/image";
import { rarityBackground } from "@/lib/genshinCharacters";
import { isSmallIcon } from "@/lib/smallIcons";
import { cn } from "@/lib/utils";

/**
 * A game item's icon on the art ground with an edge in its rarity's color and
 * the bottom-right corner cut (Codex), `size` pixels square. It's always
 * shown next to the item's name, so the image itself has no alt text. With no
 * `src` (an item newer than the game data), or if the image fails to load, it
 * shows the placeholder.
 */
export default function RarityIcon({
  src,
  rarity,
  size,
  dashed = false,
}: {
  src: string | null;
  rarity: number | undefined;
  size: number;
  /** A dashed edge, for something whose date is only about right (the Timeline's placed characters) */
  dashed?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const shown = !src || failed ? "/placeholder.svg" : src;
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden",
        size >= 72 ? "rounded-br-[14px]" : size >= 44 ? "rounded-br-[10px]" : "rounded-br-[6px]",
        rarityBackground(rarity),
        dashed && "border-dashed opacity-85"
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src={shown}
        alt=""
        fill
        sizes={`${size}px`}
        // Portraits come through here too, and those are resized.
        unoptimized={isSmallIcon(shown)}
        className="object-contain"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
