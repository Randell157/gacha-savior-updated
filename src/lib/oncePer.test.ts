import assert from "node:assert/strict";
import { test } from "node:test";
import { oncePer } from "./oncePer.ts";

test("oncePer works once per object, even when the answer is empty", () => {
  let runs = 0;
  const first = oncePer((bag: Record<string, number>) => {
    runs++;
    return Object.keys(bag)[0];
  });
  const a = { Mora: 1 };
  const empty = {};
  assert.deepEqual([first(a), first(a), first(empty), first(empty)], ["Mora", "Mora", undefined, undefined]);
  assert.equal(runs, 2);
  // Another object with the same contents, as after a new upload, is read again.
  assert.equal(first({ Mora: 1 }), "Mora");
  assert.equal(runs, 3);
});
