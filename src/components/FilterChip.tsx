import { cn } from "@/lib/utils";

export const WEAPON_TYPES = ["Sword", "Claymore", "Polearm", "Bow", "Catalyst"];

/** Rarity chips: edged and written in the rarity's color (Codex), plain below 3★. */
/**
 * The star's shade on a rarity chip. Only the star wears it, and only while the chip
 * isn't pressed, so an unpressed 5★ doesn't look switched on (design critique of
 * 2026-12-17, `.mockups/filter-bar.html`; the whole chip used to be colored).
 */
const RARITY_STAR: Record<string, string> = {
  "5": "text-rarity-5-text",
  "4": "text-rarity-4-text",
  "3": "text-rarity-3-text",
};

/**
 * A toggle chip for filters: a square chip with a control border, filled with
 * ink (gold at night) when pressed. `colors` (an element class) styles the chip
 * while it isn't pressed; on the hover fill it turns ink, since those text shades
 * are measured on ground and panel only. `rarity` adds a star after the text, in
 * the rarity's shade until pressed.
 */
export function FilterChip({
  pressed,
  onClick,
  colors,
  rarity,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  colors?: string;
  rarity?: number | string;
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
      {rarity === undefined ? (
        children
      ) : (
        // One inline span, so the chip's name stays "5★": parts of a flex button are
        // read as separate words ("5 ★").
        <span>
          {children}
          <span className={cn(!pressed && RARITY_STAR[String(rarity)])}>★</span>
        </span>
      )}
    </button>
  );
}

/**
 * One labeled row of filters ("Element", "Rarity"…), so the rows line up the same way on
 * Characters, Weapons and Artifacts (design "A" from `.mockups/filter-bar.html`).
 */
export function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="w-16 shrink-0 text-xs font-bold text-muted-foreground">{label}</span>
      {children}
    </div>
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
