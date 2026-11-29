import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEquipmentIndex, ownedCharacterKey } from "./equipment.ts";
import type { GenshinData } from "./types.ts";

test("ownedCharacterKey: any Traveler key finds the Traveler you own", () => {
  assert.equal(ownedCharacterKey("Traveler", ["Furina", "TravelerAnemo"]), "TravelerAnemo");
  assert.equal(ownedCharacterKey("TravelerAnemo", ["Traveler", "Furina"]), "Traveler");
  assert.equal(ownedCharacterKey("Traveler", ["Traveler"]), "Traveler");
  assert.equal(ownedCharacterKey("Traveler", ["Furina"]), "Traveler", "no Traveler owned: unchanged");
  assert.equal(ownedCharacterKey("Furina", ["Furina", "TravelerAnemo"]), "Furina");
});

test("buildEquipmentIndex: gear held by \"Traveler\" goes to a \"TravelerAnemo\" character", () => {
  const data = {
    characters: [{ key: "TravelerAnemo" }, { key: "Furina" }],
    weapons: [
      { key: "FavoniusSword", location: "Traveler" },
      { key: "SplendorOfTranquilWaters", location: "Furina" },
      { key: "DullBlade", location: "" },
    ],
    artifacts: [
      { setKey: "ViridescentVenerer", slotKey: "flower", location: "Traveler" },
      { setKey: "GoldenTroupe", slotKey: "flower", location: "Furina" },
    ],
  } as unknown as GenshinData;
  const index = buildEquipmentIndex(data);
  assert.equal(index.get("TravelerAnemo")?.weapon?.key, "FavoniusSword");
  assert.equal(index.get("TravelerAnemo")?.artifacts.length, 1);
  assert.equal(index.get("Furina")?.weapon?.key, "SplendorOfTranquilWaters");
  assert.equal(index.has("Traveler"), false);
});
