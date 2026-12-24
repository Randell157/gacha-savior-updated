import { test } from "node:test";
import assert from "node:assert/strict";
import { firstLetter, formatCharacterDisplayName, formatCharacterIconFilename, ownEntry, safeDecode } from "./utils.ts";

test("ownEntry: a table's own keys only, never inherited ones like constructor", () => {
  const table: Record<string, number> = { furina: 5, bennett: 4 };
  assert.equal(ownEntry(table, "furina"), 5);
  assert.equal(ownEntry(table, "constructor"), undefined);
  assert.equal(ownEntry(table, "__proto__"), undefined);
  assert.equal(ownEntry(table, "tostring"), undefined);
  assert.equal(ownEntry(table, "nobody"), undefined);
});

test("safeDecode: decodes valid escapes and keeps a broken one as it came", () => {
  assert.equal(safeDecode("Hu%20Tao"), "Hu Tao");
  assert.equal(safeDecode("Furina"), "Furina");
  assert.equal(safeDecode("%E0%A4"), "%E0%A4");
  assert.equal(safeDecode("100%"), "100%");
});

test("formatCharacterDisplayName and formatCharacterIconFilename ignore inherited keys", () => {
  assert.equal(formatCharacterDisplayName("HuTao"), "Hu Tao");
  assert.equal(formatCharacterDisplayName("constructor"), "constructor");
  assert.equal(formatCharacterDisplayName("__proto__"), "proto");
  assert.equal(formatCharacterDisplayName("toString"), "to String");
  assert.equal(formatCharacterIconFilename("HuTao"), "Hu_Tao_Icon.png");
  assert.equal(formatCharacterIconFilename("constructor"), "constructor_Icon.png");
  assert.equal(formatCharacterIconFilename("__proto__"), "__proto___Icon.png");
  assert.equal(formatCharacterIconFilename("toString"), "toString_Icon.png");
});

test("firstLetter: the first whole character in capitals", () => {
  assert.equal(firstLetter("Hu Tao"), "H");
  assert.equal(firstLetter("  wanderer"), "W");
  assert.equal(firstLetter("\u{10428}x"), "\u{10400}");
  assert.equal(firstLetter(""), "");
});
