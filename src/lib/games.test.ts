import { test } from "node:test";
import assert from "node:assert/strict";
import { GAMES, gameForPath, isCurrentLink } from "./games.ts";

const OVERVIEW = "/genshin";

test("a game's overview is current only on itself", () => {
  assert.equal(isCurrentLink("/genshin", "/genshin", OVERVIEW), true);
  assert.equal(isCurrentLink("/genshin", "/genshin/characters", OVERVIEW), false);
});

test("other links stay current on their sub-pages", () => {
  assert.equal(isCurrentLink("/genshin/characters", "/genshin/characters", OVERVIEW), true);
  assert.equal(isCurrentLink("/genshin/characters", "/genshin/characters/Furina", OVERVIEW), true);
  assert.equal(isCurrentLink("/genshin/weapons", "/genshin/characters", OVERVIEW), false);
});

test("a link isn't current on a path that only starts with the same letters", () => {
  assert.equal(isCurrentLink("/about", "/aboutx"), false);
  assert.equal(isCurrentLink("/dashboard", "/dashboard"), true);
});

test("a hash link to the home page isn't current on other pages", () => {
  assert.equal(isCurrentLink("/#features", "/about"), false);
});

test("Genshin's sections start with its overview, and only Genshin has a section today", () => {
  const genshin = GAMES.find((g) => g.id === "genshin");
  assert.equal(genshin?.sections?.[0]?.href, genshin?.href);
  assert.equal(gameForPath("/genshin/wishes")?.id, "genshin");
  assert.equal(gameForPath("/genshinx"), undefined);
  assert.equal(gameForPath("/dashboard"), undefined);
});

test("coming-soon games keep their planned sections but have no section to be inside yet", () => {
  for (const id of ["hsr", "zzz"] as const) {
    const game = GAMES.find((g) => g.id === id);
    assert.equal(game?.href, undefined);
    assert.equal(game?.sections?.length, 6);
    assert.equal(gameForPath(game!.sections![1].href), undefined);
  }
});
