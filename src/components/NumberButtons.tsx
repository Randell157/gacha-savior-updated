import { cn } from "@/lib/utils";

/**
 * Joined buttons for picking a numbered thing to read about: R1 to R5 on a
 * weapon, C0 to C6 for an owned character's constellations (C1 to C6 in the
 * quick view). The ones the player has get a star.
 */
export default function NumberButtons({
  label,
  prefix,
  count,
  start = 1,
  selected,
  onSelect,
  isMarked,
  markLabel,
  markTitle,
  dimUnmarked = false,
}: {
  /** What the group is called for screen readers */
  label: string;
  prefix: string;
  /** How many buttons, from `start` up */
  count: number;
  /** The first number: 1 for R1–R5, 0 for C0–C6 on an owned character */
  start?: number;
  selected: number;
  onSelect: (n: number) => void;
  /** Which buttons get a star; none if left out */
  isMarked?: (n: number) => boolean;
  /** Read out after a starred button's name, e.g. "yours" */
  markLabel?: string;
  markTitle?: string;
  /** Show the buttons without a star in a quieter color */
  dimUnmarked?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-md border border-input p-0.5"
    >
      {Array.from({ length: count }, (_, i) => i + start).map((n) => {
        const marked = isMarked?.(n) ?? false;
        const pressed = n === selected;
        return (
          <button
            key={n}
            type="button"
            aria-pressed={pressed}
            title={marked ? markTitle : undefined}
            onClick={() => onSelect(n)}
            className={cn(
              // Narrower on phones, so C0 to C6 with stars fit in 375 px.
              "press inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-xs sm:gap-1.5 sm:px-2.5 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              pressed
                ? "bg-primary text-primary-foreground"
                : cn(
                    "hover:bg-accent",
                    dimUnmarked && !marked
                      ? "text-muted-foreground"
                      : "text-ink-2"
                  )
            )}
          >
            {prefix}
            {n}
            {marked && (
              <>
                {/* Codex: a small diamond marks the ones you own. */}
                <span
                  aria-hidden="true"
                  className={cn("ornament inline-block h-[6px] w-[6px] rotate-45", pressed ? "bg-primary-foreground" : "bg-gold")}
                />
                {markLabel && <span className="sr-only">({markLabel})</span>}
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
