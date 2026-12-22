// Whether the browser has a connection, shared by every component and by the
// data contexts. Read it in React through src/hooks/useConnection.ts. No React
// and no @/ imports, so Node's test runner can load it.

/** "back" is the few seconds after a connection returns, while the banner says so. */
export type Connection = "online" | "offline" | "back";

/** How long "You're back online." stays. */
export const BACK_FOR = 5000;

let connection: Connection = "online";
/** How many times the connection has come back: the data contexts reload when it changes. */
let reconnects = 0;
let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Connection) {
  if (next === connection) return;
  connection = next;
  listeners.forEach((listener) => listener());
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (isOffline()) connection = "offline";
  window.addEventListener("offline", () => {
    clearTimeout(timer);
    set("offline");
  });
  window.addEventListener("online", () => {
    if (connection !== "offline") return;
    reconnects++;
    set("back");
    timer = setTimeout(() => set("online"), BACK_FOR);
  });
}

/** Right now, for code outside React. */
export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

export function subscribeConnection(listener: () => void): () => void {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getConnection(): Connection {
  start();
  return connection;
}

export function getReconnects(): number {
  return reconnects;
}
