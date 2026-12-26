import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { it } from "node:test";
import { getCharacterPortrait } from "./genshinCharacters.ts";
import { isSmallIcon } from "./smallIcons.ts";

/** The site address of the first file in a folder of public/. */
const firstIn = (folder: string) => `/${folder}/${readdirSync(new URL(`../../public/${folder}`, import.meta.url))[0]}`;

it("serves weapon, artifact, material and enemy icons as they are", () => {
  for (const folder of ["weapon-icons", "artifact-icons", "material-icons", "enemy-icons"]) {
    assert.equal(isSmallIcon(firstIn(folder)), true, folder);
  }
});

it("still resizes portraits and splash art", () => {
  assert.equal(isSmallIcon(getCharacterPortrait("Ganyu")), false);
  assert.equal(isSmallIcon(firstIn("character-splash")), false);
});
