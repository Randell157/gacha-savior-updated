import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, clampCount, dayNumber, pullSavings, readSavings, type SavingsInput } from "./pullSavings.ts";

const input = (over: Partial<SavingsInput> = {}): SavingsInput => ({
  primogems: 12_480,
  fates: 14,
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
  assert.deepEqual(readSavings(null), { primogems: 0, fates: 0, income: 0, per: "day", date: "" });
  assert.deepEqual(
    readSavings({ primogems: 1600, fates: "3", income: 60, per: "patch", date: "2027-01-03", extra: true }),
    { primogems: 1600, fates: 3, income: 60, per: "patch", date: "2027-01-03" }
  );
  assert.deepEqual(readSavings({ primogems: 1e12, per: "week", date: "tomorrow" }), {
    primogems: 10_000_000,
    fates: 0,
    income: 0,
    per: "day",
    date: "",
  });
});
