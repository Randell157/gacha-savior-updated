import { test } from "node:test";
import assert from "node:assert/strict";
import { maskEmail } from "./maskEmail.ts";

test("maskEmail keeps the first letter and the domain, with always five dots", () => {
  assert.equal(maskEmail("traveler.lumine@gmail.com"), "t•••••@gmail.com");
  assert.equal(maskEmail("ab@example.com"), "a•••••@example.com");
});

test("maskEmail gives a one-letter name the same five dots", () => {
  assert.equal(maskEmail("r@example.com"), "r•••••@example.com");
});

test("maskEmail splits at the last @ and copes with odd addresses", () => {
  assert.equal(maskEmail('"a@b"@example.com'), '"•••••@example.com');
  assert.equal(maskEmail("@example.com"), "•••••@example.com");
  assert.equal(maskEmail("noatsign"), "n•••••");
  assert.equal(maskEmail("😀fan@example.com"), "😀•••••@example.com");
});

test("maskEmail shows a dash when there's no email", () => {
  assert.equal(maskEmail(""), "—");
  assert.equal(maskEmail(null), "—");
  assert.equal(maskEmail(undefined), "—");
});
