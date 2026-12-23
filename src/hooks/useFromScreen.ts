"use client";

import { useSyncExternalStore } from "react";

const subscribeResize = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};

/** A value worked out from the window's size, kept current as it changes. `server` is used until the page knows its size. */
export function useFromScreen<T extends string | boolean>(read: () => T, server: T): T {
  return useSyncExternalStore(subscribeResize, read, () => server);
}
