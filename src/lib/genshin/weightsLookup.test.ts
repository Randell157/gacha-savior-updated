import { test } from "node:test";
import assert from "node:assert/strict";
import { isKqmGuide, ownEntry } from "./weightsLookup.ts";

test("only a table's own keys find an entry", () => {
  const table: Record<string, { build: string }> = { Furina: { build: "Off-field" } };
  assert.deepEqual(ownEntry(table, "Furina"), { build: "Off-field" });
  assert.equal(ownEntry(table, "Nahida"), null);
  for (const key of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    assert.equal(ownEntry(table, key), null, key);
  }
});

test("a guide link counts only as an https page on keqingmains.com", () => {
  assert.equal(isKqmGuide("https://keqingmains.com/q/furina-quickguide/"), true);
  for (const url of [
    "http://keqingmains.com/q/furina-quickguide/",
    "javascript:alert(1)",
    "https://keqingmains.com.example.com/",
    "https://example.com/?https://keqingmains.com/",
    "https://evil@example.com/keqingmains.com",
    "not a url",
    "",
  ]) {
    assert.equal(isKqmGuide(url), false, url);
  }
});
