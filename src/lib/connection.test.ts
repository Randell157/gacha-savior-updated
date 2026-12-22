import assert from "node:assert/strict";
import { it, mock } from "node:test";

it("follows the browser: offline, back for a few seconds, then online, counting each return", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const browser = new EventTarget();
  let onLine = false;
  Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
  Object.defineProperty(globalThis, "navigator", { value: { get onLine() { return onLine; } }, configurable: true });
  const { BACK_FOR, getConnection, getReconnects, isOffline, subscribeConnection } = await import("./connection.ts");

  const seen: string[] = [];
  const stop = subscribeConnection(() => seen.push(getConnection()));
  // Opened with no connection.
  assert.equal(getConnection(), "offline");
  assert.equal(isOffline(), true);
  assert.equal(getReconnects(), 0);

  const go = (to: boolean) => {
    onLine = to;
    browser.dispatchEvent(new Event(to ? "online" : "offline"));
  };
  go(true);
  assert.equal(getReconnects(), 1);
  // Gone again before "back" ran out: its timer must not say "online".
  go(false);
  mock.timers.tick(BACK_FOR);
  assert.equal(getConnection(), "offline");
  go(true);
  mock.timers.tick(BACK_FOR);
  assert.deepEqual(seen, ["back", "offline", "back", "online"]);
  assert.equal(getReconnects(), 2);
  // A stray "online" with nothing lost isn't a return.
  go(true);
  assert.equal(getReconnects(), 2);

  stop();
  go(false);
  assert.equal(seen.length, 4);
  mock.timers.reset();
});
