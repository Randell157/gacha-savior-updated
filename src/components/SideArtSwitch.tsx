"use client";

import { useSyncExternalStore } from "react";
import { DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";

/*
 * The account menu's switch for the wide-screen side art (`SideArt.tsx`), kept apart so the top bar
 * doesn't load the Genshin data hook. Stored on this device; on by default.
 */
const KEY = "gachasavior:sideArt";
const listeners = new Set<() => void>();

function readEnabled() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function setEnabled(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
  listeners.forEach((listener) => listener());
}

/** Whether side art is on; on during server rendering, before the stored choice is known. */
export function useSideArtEnabled() {
  return useSyncExternalStore(subscribe, readEnabled, () => true);
}

/** The "Side art" switch, for the account menu. */
export function SideArtMenuItem() {
  const on = useSideArtEnabled();
  return (
    <DropdownMenuCheckboxItem
      checked={on}
      onCheckedChange={(checked) => setEnabled(checked === true)}
      // Keeps the menu open, like the theme items, so the change can be seen and undone.
      onSelect={(event) => event.preventDefault()}
      className="cursor-pointer"
    >
      Side art on wide screens
    </DropdownMenuCheckboxItem>
  );
}

