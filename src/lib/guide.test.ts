import { test } from "node:test";
import assert from "node:assert/strict";
import { guideSeen, markGuideSeen, shouldOpenGuide, spotLayout } from "./guide.ts";

test("points only when the target is on screen with room for the arrow above the card", () => {
  const view = { width: 1280, height: 800 };
  const card = { width: 448, height: 250 };
  const box = { left: 65, top: 216, width: 1136, height: 190 };
  const spot = spotLayout(box, card, view);
  assert.equal(spot?.cardCenter, 800 - 18 - 125);
  assert.match(spot!.arrow, /^M814 528Q/);
  assert.equal(spotLayout({ ...box, height: 300 }, card, view), null);
  assert.equal(spotLayout({ ...box, top: -10 }, card, view), null);
  assert.equal(spotLayout(box, { ...card, height: 700 }, view), null);
});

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
