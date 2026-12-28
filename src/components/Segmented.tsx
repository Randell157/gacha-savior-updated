"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A row of joined toggle buttons, such as All / Equipped / Unequipped. The
 * highlight sits inside the chosen button, so it's right before the JavaScript
 * loads, and slides over from the button chosen before.
 */
export default function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
  guideTarget,
}: {
  label: string;
  /** Extra classes for the group, such as a grid of rows on phones */
  className?: string;
  /** Optional `data-guide` marker so a page guide can spotlight this switcher tightly */
  guideTarget?: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: React.ReactNode; icon?: React.ReactNode }[];
}) {
  const group = useRef<HTMLDivElement>(null);
  const previous = useRef(value);

  useLayoutEffect(() => {
    const from = previous.current;
    if (from === value) return;
    previous.current = value;
    const buttons = Array.from(group.current?.querySelectorAll<HTMLElement>("[data-value]") ?? []);
    const before = buttons.find((button) => button.dataset.value === from);
    const highlight = group.current?.querySelector("[data-highlight]");
    if (!before || !highlight || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = before.getBoundingClientRect();
    const end = highlight.getBoundingClientRect();
    if (!end.width || !end.height) return;
    highlight.animate(
      [
        {
          transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})`,
        },
        { transform: "none" },
      ],
      { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }, [value]);

  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      data-guide={guideTarget}
      className={cn("inline-flex rounded-md border border-input p-0.5", className)}
    >
      {options.map((option) => {
        const chosen = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            data-value={option.value}
            aria-pressed={chosen}
            onClick={() => onChange(option.value)}
            className={cn(
              // Unchosen buttons sit above, so the highlight passes behind their labels.
              // after:-inset-y-1.5 makes each 32 px button 44 px tall to tap, without changing its look.
              "press relative flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm font-semibold after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              chosen
                ? "isolate z-0 text-primary-foreground"
                : "z-10 text-ink-2 hover:bg-accent"
            )}
          >
            {chosen && (
              <span
                data-highlight=""
                aria-hidden="true"
                className="absolute inset-0 -z-10 origin-top-left rounded-sm bg-primary"
              />
            )}
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
