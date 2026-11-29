"use client";

import { useState } from "react";
import NumberButtons from "@/components/NumberButtons";
import { canRefine, getWeaponDescription, getWeaponPassive } from "@/lib/genshin/weaponDetails";

/**
 * A weapon's passive with its changing numbers in bold, and its flavour text.
 * R1 to R5 buttons preview other refinements, with a star on each one the
 * player owns. It opens on the highest of those.
 */
export default function WeaponPassive({
  weaponKey,
  owned,
  showKey = false,
}: {
  weaponKey: string;
  /** The refinements the player has */
  owned: number[];
  /** Explain the star under the buttons */
  showKey?: boolean;
}) {
  const [shown, setShown] = useState<number | null>(null);
  // A weapon you don't have opens on R1, with no refinement marked as yours.
  const refinement = shown ?? (owned.length ? Math.max(...owned) : 1);
  const passive = getWeaponPassive(weaponKey, refinement);
  const description = getWeaponDescription(weaponKey);
  if (!passive && !description) return null;
  return (
    <div className="space-y-3">
      {passive && canRefine(weaponKey) && (
        <div>
          <NumberButtons
            label="Refinement"
            prefix="R"
            count={5}
            selected={refinement}
            onSelect={setShown}
            isMarked={(r) => owned.includes(r)}
            markLabel="yours"
            markTitle="Your refinement"
          />
          {showKey && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span aria-hidden="true" className="ornament inline-block h-[6px] w-[6px] rotate-45 bg-gold" />A refinement you own
            </p>
          )}
        </div>
      )}
      {passive && (
        <div>
          <p className="font-display text-lg font-semibold tracking-[0.03em] text-foreground">
            {passive.name}{" "}
            <span className="ml-1 rounded-sm border border-line bg-accent px-1.5 py-0.5 font-sans text-xs font-bold tracking-normal text-foreground">
              R{refinement}
            </span>
          </p>
          <p className="mt-1.5 text-[15px] leading-relaxed text-foreground" aria-live="polite">
            {passive.parts.map((part, i) =>
              part.value ? (
                <strong key={i} className="font-semibold text-gold">
                  {part.text}
                </strong>
              ) : (
                <span key={i}>{part.text}</span>
              )
            )}
          </p>
        </div>
      )}
      {description && <p className="text-sm italic text-ink-2">{description}</p>}
    </div>
  );
}
