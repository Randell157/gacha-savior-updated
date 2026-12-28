import { test } from "node:test";
import assert from "node:assert/strict";
import { guideSeen, markGuideSeen, shouldOpenGuide } from "./guide.ts";

const stored = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  },
});

const fresh = { hasData: false, loadError: null, offline: false };

test("opens for an account with no upload, but not with data, a load error or offline", () => {
  assert.equal(shouldOpenGuide("a", fresh), true);
  assert.equal(shouldOpenGuide("a", { ...fresh, hasData: true }), false);
  assert.equal(shouldOpenGuide("a", { ...fresh, loadError: "Failed" }), false);
  assert.equal(shouldOpenGuide("a", { ...fresh, offline: true }), false);
});

test("seen is remembered per account", () => {
  markGuideSeen("b");
  assert.equal(guideSeen("b"), true);
  assert.equal(shouldOpenGuide("b", fresh), false);
  assert.equal(shouldOpenGuide("c", fresh), true);
  assert.equal(stored.get("gachasavior:guide:seen:b"), "1");
});

test("a flag saved by an earlier visit counts", () => {
  stored.set("gachasavior:guide:seen:d", "1");
  assert.equal(guideSeen("d"), true);
});

test("blocked storage still remembers for this page load", () => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("blocked");
    },
  });
  assert.equal(guideSeen("e"), false);
  markGuideSeen("e");
  assert.equal(guideSeen("e"), true);
});
