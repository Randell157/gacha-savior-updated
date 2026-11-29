import { cn } from "@/lib/utils";

export const WEAPON_TYPES = ["Sword", "Claymore", "Polearm", "Bow", "Catalyst"];

/** Rarity chips: edged and written in the rarity's color (Codex), plain below 3★. */
export const RARITY_CHIP: Record<string, string> = {
  "5": "border-rarity-5 text-rarity-5-text",
  "4": "border-rarity-4 text-rarity-4-text",
  "3": "border-rarity-3 text-rarity-3-text",
  "2": "",
  "1": "",
};

/**
 * A toggle chip for filters: a square chip with a control border, filled with
 * ink (gold at night) when pressed. `colors` (a rarity edge and text, or an
 * element class) styles the chip while it isn't pressed; on the hover fill it
 * turns ink, since those text shades are measured on ground and panel only.
 */
export function FilterChip({
  pressed,
  onClick,
  colors,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  colors?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "press inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        pressed
          ? "border-primary bg-primary text-primary-foreground"
          : cn("border-input text-foreground hover:bg-accent", colors, "hover:text-foreground")
      )}
    >
      {children}
    </button>
  );
}

/** "Clear filters (N)"; shows nothing until a filter is on. */
export function ClearFilters({ count, onClick }: { count: number; onClick: () => void }) {
  if (count === 0) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-sm font-medium text-gold hover:underline underline-offset-2"
    >
      Clear filters ({count})
    </button>
  );
}

/**
 * The message for an empty list, with a link that clears whatever is narrowing
 * it. A remembered filter or search is easy to forget, so the way out sits right
 * beside the message. Goes inside the page's own text, and shows no link when
 * nothing can be cleared.
 */
export function NoMatches({
  message,
  filters,
  search,
  onClear,
}: {
  message: string;
  filters: boolean;
  search: boolean;
  onClear: () => void;
}) {
  const action = filters && search ? "Clear filters and search" : filters ? "Clear filters" : search ? "Clear search" : null;
  return (
    <>
      {message}
      {action && (
        <>
          {" "}
          <button
            type="button"
            onClick={onClear}
            className="font-medium text-gold hover:underline underline-offset-2"
          >
            {action}
          </button>
        </>
      )}
    </>
  );
}
