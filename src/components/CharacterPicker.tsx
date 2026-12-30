"use client";

import { useState } from "react";
import CharacterGrid from "@/components/CharacterGrid";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * A small grid of portraits (`CharacterGrid`) under a button, for choosing a
 * character. The search box has focus as soon as it opens, so typing a name and
 * pressing Enter picks the first match.
 */
export default function CharacterPicker({
  trigger,
  value,
  characterKeys,
  onChange,
  clearLabel,
  unavailable,
  locked = false,
}: {
  /** The button that opens it */
  trigger: React.ReactNode;
  value: string | null;
  /** Every owned character's GOOD key */
  characterKeys: string[];
  onChange: (characterKey: string | null) => void;
  /** The words on the button that clears the choice, such as "Clear slot"; none without it */
  clearLabel?: string;
  /** Why a character can't be picked, such as "in slot 2", or null if it can */
  unavailable?: (characterKey: string) => string | null;
  /** Closes it, when the connection drops while it's open; the trigger is switched off by whoever passes it */
  locked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Closed for good, or it would open again by itself on reconnecting.
  if (open && locked) setOpen(false);

  const choose = (key: string | null) => {
    onChange(key);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="w-[min(26rem,calc(100vw-1.5rem))] p-3"
      >
        <CharacterGrid
          value={value}
          characterKeys={characterKeys}
          onChoose={choose}
          unavailable={unavailable}
          gridClassName="max-h-[min(19rem,calc(var(--radix-popover-content-available-height)-5rem))]"
          aside={
            value &&
            clearLabel && (
              <button
                type="button"
                onClick={() => choose(null)}
                className="shrink-0 rounded text-sm font-semibold text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {clearLabel}
              </button>
            )
          }
        />
      </PopoverContent>
    </Popover>
  );
}
