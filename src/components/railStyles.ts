import { cn } from "@/lib/utils";

/** Focus ring for controls on the dark top bar: the bar's gold, drawn inside so the bar doesn't clip it. */
export const RAIL_FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rail-gold focus-visible:ring-offset-0";

/** Ghost controls on the top bar: muted until hovered, a faint lift on hover or while open. */
export const RAIL_BUTTON = cn(
  "text-rail-muted hover:bg-rail-foreground/10 hover:text-rail-foreground data-[state=open]:bg-rail-foreground/10 data-[state=open]:text-rail-foreground",
  RAIL_FOCUS
);
