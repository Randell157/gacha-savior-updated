import { cn } from "@/lib/utils";

/**
 * The "GS" monogram: the letters in a gold diamond, for the dark top bar.
 * public/gs-mark.svg is used as a mask over the current text color, so the
 * mark takes any color and its letters aren't text in the page (a link around
 * it is named by its aria-label alone). The favicon (src/app/icon.svg) is the
 * same mark on the bar's color.
 */
export default function Logo({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block h-8 w-8 shrink-0 bg-current text-rail-gold", className)}
      style={{ mask: "url(/gs-mark.svg) center / contain no-repeat", WebkitMask: "url(/gs-mark.svg) center / contain no-repeat" }}
    />
  );
}
