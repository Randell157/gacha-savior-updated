import { cn } from "@/lib/utils";

/**
 * An on/off switch with its label (option A from `.mockups/showcase-settings.html`),
 * a button with `role="switch"` so screen readers say "on" or "off".
 */
export default function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  busy = false,
  describedBy,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Marks a save in flight with aria-busy/aria-disabled while keeping keyboard focus on the switch. */
  busy?: boolean;
  describedBy?: string;
  children: React.ReactNode;
}) {
  const inactive = disabled || busy;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => {
        if (inactive) return;
        onChange(!checked);
      }}
      className={cn(
        "group inline-flex min-h-11 items-center gap-2 rounded-md text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:py-1",
        inactive ? "cursor-not-allowed text-muted-foreground" : "text-foreground"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative h-5 w-9 flex-none rounded-full transition-colors motion-reduce:transition-none",
          busy
            ? "border border-line bg-muted"
            : disabled
              ? "border border-dashed border-input bg-transparent"
              : checked
                ? "bg-gold"
                : "bg-input"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full shadow-sm transition-[left] motion-reduce:transition-none",
            busy
              ? "left-2.5 bg-muted-foreground"
              : disabled
                ? "-mt-px left-0.5 bg-input"
                : checked
                  ? "left-[18px] bg-card"
                  : "left-0.5 bg-card"
          )}
        />
      </span>
      {children}
    </button>
  );
}
