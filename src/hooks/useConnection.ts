"use client";

import { useSyncExternalStore } from "react";
import { getConnection, getReconnects, subscribeConnection, type Connection } from "@/lib/connection";

/** "online", "offline", or "back" for the few seconds after a connection returns. The server says "online". */
export function useConnection(): Connection {
  return useSyncExternalStore(subscribeConnection, getConnection, () => "online" as const);
}

export function useOffline(): boolean {
  return useConnection() === "offline";
}

/** How many times the connection has come back since the page loaded. */
export function useReconnects(): number {
  return useSyncExternalStore(subscribeConnection, getReconnects, () => 0);
}
