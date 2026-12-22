import { test } from "node:test";
import assert from "node:assert/strict";
import { hasUnmatchableCapitals, usernameFrom, usernameProblem } from "./usernames.ts";

test("only capitals outside A to Z are ones the rules can't lowercase", () => {
  for (const name of ["Zach", "zach 99", "\u00e9a", "\u96ea", "A_B-c"]) assert.equal(hasUnmatchableCapitals(name), false, name);
  for (const name of ["\u00c9a", "Z\u00c9", "\u0416uk"]) assert.equal(hasUnmatchableCapitals(name), true, name);
});

test("names Firestore keeps for itself are refused", () => {
  for (const name of ["__a__", "____", "__proto__", "__A b__"]) {
    assert.match(usernameProblem(name) ?? "", /two underscores/, name);
    assert.equal(usernameFrom({ username: ` ${name} ` }), "", name);
  }
  for (const name of ["__a", "a__", "_a_", "___", "a__b"]) assert.equal(usernameProblem(name), null, name);
});
