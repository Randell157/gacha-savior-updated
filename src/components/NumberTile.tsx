import { cn } from "@/lib/utils";

/** One of the Timeline's number tiles: pressing it charts that number. */
export default function NumberTile({
  label,
  value,
  note,
  on,
  onClick,
}: {
  label: string;
  value: string;
  note: string;
  /** The number the chart shows now */
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex flex-col gap-0.5 border px-2.5 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3",
        on ? "border-gold bg-card shadow-[inset_0_-3px_0_hsl(var(--gold))]" : "border-line bg-background hover:bg-card"
      )}
    >
      <span className="text-xs font-bold text-muted-foreground">{label}</span>
      <span className={cn("font-display text-lg leading-tight sm:text-[22px]", on ? "text-gold" : "text-foreground")}>{value}</span>
      <span className="text-xs text-muted-foreground">{note}</span>
    </button>
  );
}
