"use client";

import { useId } from "react";
import { useOffline } from "@/hooks/useConnection";

const stop = (event: React.SyntheticEvent) => event.preventDefault();
const PRESS_KEYS = new Set(["Enter", " ", "ArrowDown", "ArrowUp"]);
const stopPress = (event: React.KeyboardEvent) => {
  // Letters too: a closed Radix select picks an option by its first letters.
  const typing = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
  if (PRESS_KEYS.has(event.key) || typing) event.preventDefault();
};

type LockLook = "box" | "text";

function controlProps(id: string, look: LockLook) {
  return {
    "aria-disabled": true,
    "aria-describedby": id,
    "data-offline-lock": look,
    // Radix's triggers check for a prevented event, so this also keeps menus,
    // popovers and dialogs shut when it's on the button inside one.
    onClick: stop,
    onPointerDown: stop,
    onKeyDown: stopPress,
  } as const;
}

export interface OfflineLock {
  offline: boolean;
  /** The id of the group's reason line (`OfflineNote`) */
  id: string;
  /** For a button, checkbox or select that saves something. Spread it last. */
  control: Partial<ReturnType<typeof controlProps>>;
  /** The same for one that's only words or an icon, so it gets no box */
  link: Partial<ReturnType<typeof controlProps>>;
  /** For a text field that's no use offline. Spread it last. */
  field: { readOnly?: boolean; "aria-disabled"?: boolean; "aria-describedby"?: string; "data-offline-lock"?: LockLook };
}

/**
 * Switches a group of controls off while offline. They stay focusable
 * (`aria-disabled`, not `disabled`) and point to the group's one reason line, so
 * keyboard and screen reader users can find out why. Put an `<OfflineNote>` in the
 * same group, and make the handler itself check `offline` when something other
 * than a press can run it. `enabled` false leaves the group alone (samples that save nothing).
 */
export function useOfflineLock(enabled = true): OfflineLock {
  const offline = useOffline() && enabled;
  const id = useId();
  if (!offline) return { offline, id, control: {}, link: {}, field: {} };
  return {
    offline,
    id,
    control: controlProps(id, "box"),
    link: controlProps(id, "text"),
    field: { readOnly: true, "aria-disabled": true, "aria-describedby": id, "data-offline-lock": "box" },
  };
}
