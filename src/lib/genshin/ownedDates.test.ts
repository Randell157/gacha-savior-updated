import { test } from "node:test";
import assert from "node:assert/strict";
import {
  datesForOwned,
  dayOneDay,
  datesFromCharacters,
  formatOwnedDay,
  isOwnedDay,
  mergeOwnedDates,
  ownedDateOf,
  readDatesFile,
  readOwnedDates,
} from "./ownedDates.ts";

const NOW = new Date(2026, 11, 3, 19, 0);
const KNOWN = new Set(["Amber", "Clorinde", "Vesna", "TravelerCryo", "Traveler"]);
const isKnown = (k: string) => KNOWN.has(k);

test("an owned day is a real calendar day from the game's first day to tomorrow", () => {
  assert.equal(isOwnedDay("2020-09-27", NOW), true);
  assert.equal(isOwnedDay("2026-10-12", NOW), true);
  assert.equal(isOwnedDay("2026-12-04", NOW), true, "tomorrow, for a time zone ahead of this one");
  assert.equal(isOwnedDay("2026-12-05", NOW), false, "the future");
  assert.equal(isOwnedDay("2020-09-26", NOW), false, "before the game opened");
  assert.equal(isOwnedDay("2025-02-30", NOW), false, "no such day");
  assert.equal(isOwnedDay("2025-2-3", NOW), false);
  assert.equal(isOwnedDay("2025-02-03T00:00:00Z", NOW), false);
  assert.equal(isOwnedDay(20250203, NOW), false);
  assert.equal(isOwnedDay(undefined, NOW), false);
});

test("reads Inventory Kamera's dates-only file, with unknown keys and bad days set aside", () => {
  const file = readDatesFile(
    { Amber: "2020-09-27", Clorinde: "2026-10-12", NewOne: "2026-11-01", Vesna: "2030-01-01", TravelerCryo: "2020-09-27" },
    isKnown,
    NOW
  );
  assert.ok(file);
  assert.deepEqual(file.dates, { Amber: "2020-09-27", Clorinde: "2026-10-12", Traveler: "2020-09-27" });
  assert.deepEqual(file.unknown, ["NewOne"]);
  assert.equal(file.badDays, 1);
});

test("a file that isn't a dates file isn't read as one", () => {
  assert.equal(readDatesFile({ format: "GOOD", characters: [] }, isKnown, NOW), null);
  assert.equal(readDatesFile({ Amber: "2020-09-27", format: "GOOD" }, isKnown, NOW), null);
  assert.equal(readDatesFile({ Amber: 5 }, isKnown, NOW), null);
  assert.equal(readDatesFile({ Amber: "Sep 27" }, isKnown, NOW), null);
  assert.equal(readDatesFile({ "Hu Tao": "2021-03-02" }, isKnown, NOW), null);
  assert.equal(readDatesFile({}, isKnown, NOW), null);
  assert.equal(readDatesFile([["Amber", "2020-09-27"]], isKnown, NOW), null);
  assert.equal(readDatesFile("2020-09-27", isKnown, NOW), null);
  assert.equal(readDatesFile(null, isKnown, NOW), null);
});

test("dates come from a GOOD upload's characters, the Traveler under one key", () => {
  assert.deepEqual(
    datesFromCharacters([{ key: "Amber", obtained: "2020-09-27" }, { key: "Furina" }, { key: "TravelerAnemo", obtained: "2020-09-27" }]),
    { Amber: "2020-09-27", Traveler: "2020-09-27" }
  );
});

test("merging keeps saved dates and lets a newer read replace one", () => {
  const saved = { Amber: "2020-09-27", Clorinde: "2026-10-13" };
  assert.deepEqual(mergeOwnedDates(saved, {}), saved, "an upload without dates keeps them");
  assert.deepEqual(mergeOwnedDates(saved, { Clorinde: "2026-10-12", TravelerCryo: "2020-09-27" }), {
    Amber: "2020-09-27",
    Clorinde: "2026-10-12",
    Traveler: "2020-09-27",
  });
});

test("saved dates read back with anything malformed left out", () => {
  assert.deepEqual(readOwnedDates({ Amber: "2020-09-27", Bad: 5, "Hu Tao": "2021-03-02", Lisa: "soon", TravelerGeo: "2020-09-27" }), {
    Amber: "2020-09-27",
    Traveler: "2020-09-27",
  });
  assert.deepEqual(readOwnedDates(null), {});
  assert.deepEqual(readOwnedDates(["2020-09-27"]), {});
});

test("any Traveler key finds the Traveler's date, and dates are keyed by the upload's own keys", () => {
  const dates = { Traveler: "2020-09-27", Amber: "2020-09-27" };
  assert.equal(ownedDateOf(dates, "TravelerCryo"), "2020-09-27");
  assert.equal(ownedDateOf(dates, "Furina"), undefined);
  assert.deepEqual(datesForOwned(dates, ["TravelerCryo", "Furina", "Amber"]), { TravelerCryo: "2020-09-27", Amber: "2020-09-27" });
});

test("formats a day for the page", () => {
  assert.equal(formatOwnedDay("2026-10-12"), "Oct 12, 2026");
  assert.equal(formatOwnedDay("2020-09-27"), "Sep 27, 2020");
});

test("Amber on the game's first day, Sep 27 or 28, 2020, makes a Day One Player", () => {
  assert.equal(dayOneDay({ Amber: "2020-09-27" }), "2020-09-27");
  assert.equal(dayOneDay({ Amber: "2020-09-28", Kaeya: "2020-09-28" }), "2020-09-28");
  assert.equal(dayOneDay({ Amber: "2020-09-29" }), null);
  assert.equal(dayOneDay({ Kaeya: "2020-09-27", Lisa: "2020-09-28" }), null);
  assert.equal(dayOneDay({}), null);
  assert.equal(dayOneDay(null), null);
  assert.equal(dayOneDay(undefined), null);
  // Only her own date: nothing inherited from the object's prototype counts.
  assert.equal(dayOneDay(Object.create({ Amber: "2020-09-27" })), null);
});

test("a character with no saved date has none, whatever its key", () => {
  assert.equal(ownedDateOf({ Amber: "2024-01-01" }, "constructor"), undefined);
  assert.deepEqual(datesForOwned({ Amber: "2024-01-01" }, ["Amber", "constructor"]), { Amber: "2024-01-01" });
});
