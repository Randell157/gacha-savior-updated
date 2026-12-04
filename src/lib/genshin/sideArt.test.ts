import { test } from "node:test";
import assert from "node:assert/strict";
import { pickSideArt } from "./sideArt.ts";

const ART: Record<string, string> = { Furina: "/f.webp", Zhongli: "/z.webp", Eula: "/e.webp" };
const artFor = (key: string) => ART[key] ?? null;

test("the first two filled slots stand left and right, in slot order", () => {
  const { left, right } = pickSideArt(["Zhongli", "Furina", "Eula", null, null], artFor);
  assert.deepEqual(left, { key: "Zhongli", src: "/z.webp" });
  assert.deepEqual(right, { key: "Furina", src: "/f.webp" });
});

test("empty slots and characters without splash art are skipped", () => {
  const { left, right } = pickSideArt([null, "NoArt", "Eula", null, "Furina"], artFor);
  assert.equal(left?.key, "Eula");
  assert.equal(right?.key, "Furina");
});

test("one character stands on the right only", () => {
  assert.deepEqual(pickSideArt([null, "Eula", "NoArt", null, null], artFor), { left: null, right: { key: "Eula", src: "/e.webp" } });
});

test("no characters leaves both sides plain", () => {
  assert.deepEqual(pickSideArt([null, null, null, null, null], artFor), { left: null, right: null });
  assert.deepEqual(pickSideArt([], artFor), { left: null, right: null });
});

test("the same character twice stands only once", () => {
  assert.deepEqual(pickSideArt(["Eula", "Eula"], artFor), { left: null, right: { key: "Eula", src: "/e.webp" } });
});
