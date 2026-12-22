import type { OfflineLock } from "@/hooks/useOfflineLock";
import { cn } from "@/lib/utils";

/**
 * An on/off switch with its label (option A from `.mockups/showcase-settings.html`),
 * a button with `role="switch"` so screen readers say "on" or "off". Switched off
 * itself (`disabled`, or `lock` while offline), it keeps its knob's place and says
 * "On" or "Off", so it's still clear which it is.
 */
export default function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  busy = false,
  describedBy,
  lock,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Marks a save in flight with aria-busy/aria-disabled while keeping keyboard focus on the switch. */
  busy?: boolean;
  describedBy?: string;
  /** From `useOfflineLock()`, for a switch that saves something */
  lock?: OfflineLock;
  children: React.ReactNode;
}) {
  const offline = !!lock?.offline;
  const off = disabled || offline;
  const inactive = off || busy;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-busy={busy || undefined}
      aria-disabled={busy || offline || undefined}
      aria-describedby={[describedBy, offline && lock.id].filter(Boolean).join(" ") || undefined}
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
          busy && !offline
            ? "border border-line bg-muted"
            : off
              ? "border border-dashed border-input bg-transparent"
              : checked
                ? "bg-gold"
                : "bg-input"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full shadow-sm transition-[left] motion-reduce:transition-none",
            busy && !offline
              ? "left-2.5 bg-muted-foreground"
              : off
                ? cn("-mt-px bg-muted-foreground shadow-none", checked ? "left-4" : "left-0.5")
                : checked
                  ? "left-[18px] bg-card"
                  : "left-0.5 bg-card"
          )}
        />
      </span>
      {children}
      {off && (
        <b aria-hidden="true" className="whitespace-nowrap">
          · {checked ? "On" : "Off"}
        </b>
      )}
    </button>
  );
}
