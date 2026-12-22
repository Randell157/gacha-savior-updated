import { WifiOff } from "lucide-react";
import type { OfflineLock } from "@/hooks/useOfflineLock";
import { OFFLINE_REASON } from "@/lib/offline";
import { cn } from "@/lib/utils";

/** The one quiet line per group saying why its controls are off (line 1 in `.mockups/offline.html`). Nothing while online. */
export default function OfflineNote({
  lock,
  className,
  children = OFFLINE_REASON,
}: {
  lock: Pick<OfflineLock, "offline" | "id">;
  className?: string;
  children?: string;
}) {
  if (!lock.offline) return null;
  return (
    <p id={lock.id} className={cn("mt-2 flex items-start gap-1.5 text-left text-[13px] leading-snug text-muted-foreground", className)}>
      <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
