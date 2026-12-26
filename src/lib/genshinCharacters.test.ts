import { test } from "node:test";
import assert from "node:assert/strict";
import { characterHref, characterPageName, properCharacterKey } from "./genshinCharacters.ts";

test("properCharacterKey: any capitals give the roster's spelling", () => {
  assert.equal(properCharacterKey("anastasya"), "Anastasya");
  assert.equal(properCharacterKey("ANASTASYA"), "Anastasya");
  assert.equal(properCharacterKey("Anastasya"), "Anastasya");
  assert.equal(properCharacterKey("hutao"), "HuTao");
  assert.equal(properCharacterKey("hu_tao"), "HuTao");
  assert.equal(properCharacterKey("Hu Tao"), "HuTao");
});

test("properCharacterKey: a Traveler keeps their element", () => {
  assert.equal(properCharacterKey("traveler"), "Traveler");
  assert.equal(properCharacterKey("travelerpyro"), "TravelerPyro");
  assert.equal(properCharacterKey("TRAVELERANEMO"), "TravelerAnemo");
});

test("characterHref: every Traveler's address is plain Traveler", () => {
  assert.equal(characterHref("TravelerCryo"), "/genshin/characters/Traveler");
  assert.equal(characterHref("Traveler"), "/genshin/characters/Traveler");
  assert.equal(characterHref("HuTao"), "/genshin/characters/HuTao");
});

test("characterPageName: a Traveler is just Traveler, others get their name", () => {
  assert.equal(characterPageName("TravelerCryo"), "Traveler");
  assert.equal(characterPageName("travelerpyro"), "Traveler");
  assert.equal(characterPageName("hutao"), "Hu Tao");
  assert.equal(characterPageName("nobody"), "nobody");
});

test("properCharacterKey: a name nobody has comes back as it came", () => {
  assert.equal(properCharacterKey("nobody"), "nobody");
  assert.equal(properCharacterKey("constructor"), "constructor");
  assert.equal(properCharacterKey("__proto__"), "__proto__");
  assert.equal(properCharacterKey(""), "");
});
