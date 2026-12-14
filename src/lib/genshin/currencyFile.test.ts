import { test } from "node:test";
import assert from "node:assert/strict";
import { readCurrencyFile, scanDay } from "./currencyFile.ts";

const NAME = "genshinData_currency_2026_12_14_00_30.json";
const FILE = {
  primogems: 14_320,
  intertwinedFate: 9,
  acquaintFate: 31,
  masterlessStarglitter: 67,
  masterlessStardust: 425,
  pullsAvailable: 111,
};

test("reads the fork's planned file and the scan's day from its name", () => {
  assert.deepEqual(readCurrencyFile(JSON.stringify(FILE), NAME), {
    ok: true,
    counts: { primogems: 14_320, intertwinedFate: 9, acquaintFate: 31, starglitter: 67, stardust: 425 },
    scannedOn: "2026-12-14",
  });
  // pullsAvailable is the fork's own sum; the site works its own out, so a missing one doesn't matter.
  const { pullsAvailable: _, ...noPulls } = FILE;
  assert.equal(readCurrencyFile(JSON.stringify(noPulls), NAME).ok, true);
});

test("a missing or non-number count makes it not a counts file", () => {
  const { masterlessStardust: _, ...missing } = FILE;
  assert.deepEqual(readCurrencyFile(JSON.stringify(missing), NAME), { ok: false, reason: "notCounts" });
  assert.deepEqual(readCurrencyFile(JSON.stringify({ ...FILE, primogems: "14320" }), NAME), {
    ok: false,
    reason: "notCounts",
  });
  assert.deepEqual(readCurrencyFile(JSON.stringify({ ...FILE, primogems: null }), NAME), {
    ok: false,
    reason: "notCounts",
  });
});

test("negative or fractional counts are refused; huge ones are held at the cap", () => {
  assert.equal(readCurrencyFile(JSON.stringify({ ...FILE, intertwinedFate: -1 }), NAME).ok, false);
  assert.equal(readCurrencyFile(JSON.stringify({ ...FILE, masterlessStarglitter: 6.5 }), NAME).ok, false);
  const big = readCurrencyFile(JSON.stringify({ ...FILE, primogems: 1e12 }), NAME);
  assert.ok(big.ok);
  assert.equal(big.counts.primogems, 10_000_000);
});

test("other files: not JSON, a GOOD export, an array", () => {
  assert.deepEqual(readCurrencyFile("not json {", NAME), { ok: false, reason: "notJson" });
  const good = { format: "GOOD", version: 2, source: "Inventory_Kamera", characters: [], materials: { Primogem: 100 } };
  assert.deepEqual(readCurrencyFile(JSON.stringify(good), "genshinData_GOOD_2026_12_14_00_16.json"), {
    ok: false,
    reason: "notCounts",
  });
  assert.deepEqual(readCurrencyFile("[1,2,3]", NAME), { ok: false, reason: "notCounts" });
});

test("the scan's day comes only from a real date in the name", () => {
  assert.equal(scanDay("genshinData_currency_2026_12_14_00_30.json"), "2026-12-14");
  assert.equal(scanDay("genshinData_currency_2026_12_14_00_30 (1).json"), "2026-12-14");
  assert.equal(scanDay("my counts.json"), null);
  assert.equal(scanDay("genshinData_currency_2026_02_30_00_00.json"), null);
  const renamed = readCurrencyFile(JSON.stringify(FILE), "counts.json");
  assert.ok(renamed.ok);
  assert.equal(renamed.scannedOn, null);
});
