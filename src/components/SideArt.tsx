"use client";

import { useSideArtEnabled } from "@/components/SideArtSwitch";
import { useGenshinData } from "@/hooks/useGenshinData";
import { getSplashArt } from "@/lib/genshin/splashArt";
import { pickSideArt, type SideArtPick } from "@/lib/genshin/sideArt";
import { cn } from "@/lib/utils";

/*
 * Wide-screen sides (Phase 9 step 9, option C of `.mockups/wide-sides.html`): from 1,440 px, the first
 * showcase's characters stand faded into the margins beside the 1,180 px column on the Genshin pages.
 * The account menu's switch (`SideArtSwitch.tsx`) turns it off.
 */

/** The two sides' art, for PageShell's backdrop. Renders nothing until there's a character to show. */
export default function SideArt() {
  const on = useSideArtEnabled();
  const { showcases } = useGenshinData();
  const { left, right } = pickSideArt(showcases[0]?.picks ?? [], getSplashArt);
  if (!on || (!left && !right)) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden min-[1440px]:block">
      {left && <Side pick={left} side="left" />}
      {right && <Side pick={right} side="right" />}
    </div>
  );
}

// Each side reaches 30 px under the column, its gutter, so the art centred in its margin fades out gently
// and is gone by where the page's content starts, keeping the text there as readable as on plain ground.
function Side({ pick, side }: { pick: SideArtPick; side: "left" | "right" }) {
  return (
    <div
      className={cn(
        "absolute inset-y-0 overflow-hidden",
        side === "left" ? "left-0 right-[calc(50%+560px)]" : "left-[calc(50%+560px)] right-0"
      )}
    >
      {/* A plain img: the box is sized by its height, and next/image wants a width. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={pick.key}
        src={pick.src}
        alt=""
        decoding="async"
        // Lazy, so phones and narrow windows, where the sides are hidden, don't download it.
        loading="lazy"
        className={cn(
          // Centred in the margin (the box less the 30 px under the column).
          "fade-in absolute top-10 h-[min(820px,calc(100%-40px))] w-auto max-w-none -translate-x-1/2 opacity-30 saturate-[.8] dark:opacity-[.38]",
          "[mask-image:linear-gradient(to_bottom,#000_55%,transparent_95%)]",
          side === "left" ? "left-[calc(50%-15px)]" : "left-[calc(50%+15px)]"
        )}
      />
      {/* Fades the art into the ground over the inner part of the margin and the gutter. */}
      <div
        className={cn(
          "absolute inset-y-0 w-[55%] from-transparent to-background",
          side === "left" ? "right-0 bg-gradient-to-r" : "left-0 bg-gradient-to-l"
        )}
      />
    </div>
  );
}
