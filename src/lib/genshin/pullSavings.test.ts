import { test } from "node:test";
import assert from "node:assert/strict";
import { dayNumber } from "../dates.ts";
import { addDays, clampCount, monthlyResets, pullSavings, readSavings, type SavingsInput } from "./pullSavings.ts";

const input = (over: Partial<SavingsInput> = {}): SavingsInput => ({
  primogems: 12_480,
  fates: 14,
  starglitter: 0,
  stardust: 0,
  income: 60,
  per: "day",
  date: "2027-01-03",
  ...over,
});
const TODAY = "2026-12-13";

const ok = (result: ReturnType<typeof pullSavings>) => {
  assert.equal(result.status, "ok");
  return result as Extract<typeof result, { status: "ok" }>;
};

test("the mockup's numbers: 6 pity on a 50/50 reaches hard pity but not a sure featured 5★", () => {
  const r = ok(pullSavings(input(), TODAY, { pity: 6, guaranteed: false }));
  assert.equal(r.days, 21);
  assert.equal(r.earned, 1_260);
  assert.equal(r.primogems, 13_740);
  assert.equal(r.fromPrimogems, 85);
  assert.equal(r.leftOver, 140);
  assert.equal(r.wishes, 99);
  assert.equal(r.toHardPity, 84);
  assert.equal(r.toSure, 174);
  assert.equal(r.answer, "hardPity");
});

test("guaranteed: reaching hard pity is a sure featured 5★", () => {
  const r = ok(pullSavings(input(), TODAY, { pity: 52, guaranteed: true }));
  assert.equal(r.toHardPity, 38);
  assert.equal(r.toSure, 38);
  assert.equal(r.answer, "sure");
  const sameOn5050 = ok(pullSavings(input(), TODAY, { pity: 52, guaranteed: false }));
  assert.equal(sameOn5050.toSure, 128);
  assert.equal(sameOn5050.answer, "hardPity");
});

test("no wish history counts from 0 pity on a 50/50", () => {
  const r = ok(pullSavings(input({ primogems: 0, fates: 0, income: 0 }), TODAY, null));
  assert.equal(r.pity, 0);
  assert.equal(r.guaranteed, false);
  assert.equal(r.toHardPity, 90);
  assert.equal(r.toSure, 180);
  assert.equal(r.wishes, 0);
  assert.equal(r.answer, "short");
});

test("exactly enough counts as reached", () => {
  // 84 to hard pity from 6: 84 fates, nothing else.
  const r = ok(pullSavings(input({ primogems: 0, fates: 84, income: 0 }), TODAY, { pity: 6, guaranteed: false }));
  assert.equal(r.answer, "hardPity");
  const short = ok(pullSavings(input({ primogems: 159, fates: 83, income: 0 }), TODAY, { pity: 6, guaranteed: false }));
  assert.equal(short.wishes, 83);
  assert.equal(short.answer, "short");
});

test("zero income: only what you have now", () => {
  const r = ok(pullSavings(input({ income: 0 }), TODAY, { pity: 6, guaranteed: false }));
  assert.equal(r.earned, 0);
  assert.equal(r.wishes, 78 + 14);
});

test("a date in the past, no date, and today", () => {
  assert.deepEqual(pullSavings(input({ date: "2026-12-12" }), TODAY, null), { status: "past" });
  assert.deepEqual(pullSavings(input({ date: "" }), TODAY, null), { status: "noDate" });
  assert.deepEqual(pullSavings(input({ date: "2026-02-30" }), TODAY, null), { status: "noDate" });
  const r = ok(pullSavings(input({ date: TODAY }), TODAY, null));
  assert.equal(r.days, 0);
  assert.equal(r.earned, 0);
});

test("per patch spreads the income over 42 days, rounded down", () => {
  const r = ok(pullSavings(input({ income: 10_000, per: "patch", date: addDays(TODAY, 21) }), TODAY, null));
  assert.equal(r.earned, 5_000);
  const odd = ok(pullSavings(input({ income: 100, per: "patch", date: addDays(TODAY, 1) }), TODAY, null));
  assert.equal(odd.earned, 2);
  const whole = ok(pullSavings(input({ income: 9_000, per: "patch", date: addDays(TODAY, 42) }), TODAY, null));
  assert.equal(whole.earned, 9_000);
});

test("days count across months, years and leap days", () => {
  assert.equal(dayNumber("2028-03-01") - dayNumber("2028-02-28"), 2);
  assert.equal(dayNumber("2027-03-01") - dayNumber("2027-02-28"), 1);
  assert.equal(addDays("2026-12-13", 21), "2027-01-03");
  assert.equal(addDays("not a date", 1), "");
});

test("saved pity at or past 90 is held below hard pity", () => {
  const r = ok(pullSavings(input(), TODAY, { pity: 95, guaranteed: false }));
  assert.equal(r.pity, 89);
  assert.equal(r.toHardPity, 1);
});

test("clampCount and readSavings keep only valid values", () => {
  assert.equal(clampCount("12.9", 100), 12);
  assert.equal(clampCount(-5, 100), 0);
  assert.equal(clampCount("abc", 100), 0);
  assert.equal(clampCount(Infinity, 100), 0);
  assert.equal(clampCount(500, 100), 100);
  const empty = { primogems: 0, fates: 0, starglitter: 0, stardust: 0, income: 0, per: "day", date: "" };
  assert.deepEqual(readSavings(null), empty);
  // Numbers saved before step 8 have no Starglitter or Stardust: they read as 0.
  assert.deepEqual(
    readSavings({ primogems: 1600, fates: "3", income: 60, per: "patch", date: "2027-01-03", extra: true }),
    { primogems: 1600, fates: 3, starglitter: 0, stardust: 0, income: 60, per: "patch", date: "2027-01-03" }
  );
  assert.deepEqual(readSavings({ starglitter: 67.9, stardust: -4 }), { ...empty, starglitter: 67 });
  assert.deepEqual(readSavings({ primogems: 1e12, per: "week", date: "tomorrow" }), {
    primogems: 10_000_000,
    fates: 0,
    starglitter: 0,
    stardust: 0,
    income: 0,
    per: "day",
    date: "",
  });
});

test("Starglitter buys a fate per 5 with no limit", () => {
  const r = ok(pullSavings(input({ primogems: 0, fates: 0, income: 0, starglitter: 1_003 }), TODAY, null));
  assert.equal(r.fromStarglitter, 200);
  assert.equal(r.starglitterLeftOver, 3);
  assert.equal(r.wishes, 200);
});

test("Stardust buys at most 5 fates per shop reset after today, never this month's", () => {
  const only = { primogems: 0, fates: 0, income: 0 };
  // Dec 13 to Jan 3: the Jan 1 reset, so 5 of the 5 that 425 Stardust could buy.
  const jan = ok(pullSavings(input({ ...only, stardust: 425 }), TODAY, null));
  assert.equal(jan.resets, 1);
  assert.equal(jan.stardustFates, 5);
  assert.equal(jan.fromStardust, 5);
  // Before the next reset: none, however much Stardust there is.
  const dec = ok(pullSavings(input({ ...only, stardust: 10_000, date: "2026-12-31" }), TODAY, null));
  assert.equal(dec.resets, 0);
  assert.equal(dec.fromStardust, 0);
  // A reset on the chosen day counts; three resets allow 15, but 900 Stardust buys only 12.
  const mar = ok(pullSavings(input({ ...only, stardust: 900, date: "2027-03-01" }), TODAY, null));
  assert.equal(mar.resets, 3);
  assert.equal(mar.fromStardust, 12);
  // The mockup's scan: 14,320 + 60 × 21 Primogems, 9 fates, 67 Starglitter, 425 Stardust by Jan 3.
  const scan = ok(pullSavings(input({ primogems: 14_320, fates: 9, starglitter: 67, stardust: 425 }), TODAY, null));
  assert.equal(scan.wishes, 97 + 9 + 13 + 5);
});

test("monthly resets cross the year and ignore a today on the 1st", () => {
  assert.equal(monthlyResets("2026-12-01", "2026-12-31"), 0);
  assert.equal(monthlyResets("2026-12-01", "2027-01-01"), 1);
  assert.equal(monthlyResets("2026-11-30", "2028-01-01"), 14);
  assert.equal(monthlyResets("2026-12-13", "bad"), 0);
});
