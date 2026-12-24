import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { currentTicks, farmingDay, farmingList, localResetTime, timeLeft, toggleTick, weekdayNames, type FarmingPlan } from "./farming.ts";
import { listWords } from "../listWords.ts";
import { planCharacter, planWeapon, type MaterialCosts } from "./materialPlanner.ts";

const costs: MaterialCosts = JSON.parse(readFileSync("src/data/genshin/materialCosts.json", "utf8"));
const ten = { auto: 10, skill: 10, burst: 10 };
const one = { auto: 1, skill: 1, burst: 1 };

// Bennett's talents use Resistance books (Tuesday and Friday, Forsaken Rift);
// a Favonius Sword ascends with Decarabian materials (Monday and Thursday, Cecilia Garden).
const bennett = (owned: Record<string, number> = {}): FarmingPlan => ({
  label: "Bennett",
  plan: planCharacter(costs, { key: "Bennett", level: 90, ascension: 6, talent: one }, { level: 90, talent: ten }, owned)!,
});
const favonius = (owned: Record<string, number> = {}): FarmingPlan => ({
  label: "Favonius Sword (Bennett)",
  plan: planWeapon(costs, 4, { key: "FavoniusSword", level: 1, ascension: 0 }, 90, owned)!,
});
// 2026-11-15 is a Sunday; on the Asia server (UTC+8) noon is 04:00 UTC.
const asia = (iso: string) => farmingDay(new Date(iso), 8);
const SUNDAY = asia("2026-11-15T04:00:00Z");
const MONDAY = asia("2026-11-16T04:00:00Z");
const TUESDAY = asia("2026-11-17T04:00:00Z");
const WEDNESDAY = asia("2026-11-18T04:00:00Z");

test("the cost data has weekdays and a domain for every talent book and weapon material", () => {
  const scheduled = Object.keys(costs.farming).length;
  assert.equal(scheduled, 168);
  const freedom = costs.materials.findIndex(([key]) => key === "teachingsoffreedom");
  const [days, domain] = costs.farming[String(freedom)];
  assert.deepEqual(weekdayNames(days), ["Monday", "Thursday", "Sunday"]);
  assert.deepEqual(costs.domains[domain], ["Forsaken Rift", "Mondstadt"]);
  // Every domain is open on Sunday.
  for (const [bits] of Object.values(costs.farming)) assert.ok(bits & 1);
});

test("the day turns over at 4 AM on the UID's server", () => {
  // Asia, UTC+8: 03:59 Monday there is still Sunday's game day.
  assert.equal(asia("2026-11-15T19:59:00Z").weekday, 0);
  assert.equal(asia("2026-11-15T19:59:00Z").key, "2026-11-15");
  assert.equal(asia("2026-11-15T20:00:00Z").weekday, 1);
  assert.equal(asia("2026-11-15T20:00:00Z").key, "2026-11-16");
  assert.equal(asia("2026-11-15T19:59:00Z").endsAt.toISOString(), "2026-11-15T20:00:00.000Z");
  // America, UTC−5: 4 AM there is 09:00 UTC.
  const america = (iso: string) => farmingDay(new Date(iso), -5);
  assert.equal(america("2026-11-16T08:59:00Z").weekday, 0);
  assert.equal(america("2026-11-16T09:00:00Z").weekday, 1);
  assert.equal(america("2026-11-16T09:00:00Z").endsAt.toISOString(), "2026-11-17T09:00:00.000Z");
  // Europe, UTC+1: 4 AM there is 03:00 UTC.
  assert.equal(farmingDay(new Date("2026-11-16T02:59:00Z"), 1).weekday, 0);
  assert.equal(farmingDay(new Date("2026-11-16T03:00:00Z"), 1).weekday, 1);
});

test("without a UID the day turns over at 4 AM local time", () => {
  const before = farmingDay(new Date(2026, 10, 16, 3, 59), null);
  const after = farmingDay(new Date(2026, 10, 16, 4, 0), null);
  assert.equal(before.weekday, 0);
  assert.equal(before.key, "2026-11-15");
  assert.equal(after.weekday, 1);
  assert.equal(after.key, "2026-11-16");
  assert.equal(before.endsAt.getTime(), new Date(2026, 10, 16, 4, 0).getTime());
  assert.equal(after.endsAt.getTime(), new Date(2026, 10, 17, 4, 0).getTime());
});

test("Tuesday lists Bennett's books; the weapon's materials wait for Thursday", () => {
  const list = farmingList(costs, [bennett(), favonius()], {}, TUESDAY);
  assert.equal(list.today.length, 1);
  const [books] = list.today;
  assert.equal(books.domain, "Forsaken Rift");
  assert.equal(books.region, "Mondstadt");
  assert.equal(books.kind, "talent");
  assert.deepEqual(books.for, ["Bennett"]);
  assert.deepEqual(
    books.materials.map((m) => [m.name, m.missing]),
    [
      ["Teachings of Resistance", 9],
      ["Guide to Resistance", 63],
      ["Philosophies of Resistance", 114],
    ]
  );
  assert.equal(list.later.length, 1);
  assert.equal(list.later[0].kind, "weapon");
  assert.equal(list.later[0].domain, "Cecilia Garden");
  assert.deepEqual(list.later[0].for, ["Favonius Sword (Bennett)"]);
  assert.equal(list.next, null);
});

test("Sunday has everything open", () => {
  const list = farmingList(costs, [bennett(), favonius()], {}, SUNDAY);
  assert.deepEqual(
    list.today.map((g) => g.kind),
    ["talent", "weapon"]
  );
  assert.equal(list.later.length, 0);
});

test("a day with nothing names the next day with something", () => {
  // Bennett alone: Wednesday has nothing; Friday is two days away.
  const wednesday = farmingList(costs, [bennett()], {}, WEDNESDAY);
  assert.equal(wednesday.today.length, 0);
  assert.deepEqual(wednesday.next, { weekday: 5, inDays: 2 });
  // Monday: Tuesday, the next day.
  assert.deepEqual(farmingList(costs, [bennett()], {}, MONDAY).next, { weekday: 2, inDays: 1 });
  // No plans at all: nothing today and no next day.
  const empty = farmingList(costs, [], {}, MONDAY);
  assert.deepEqual([empty.today, empty.later, empty.next], [[], [], null]);
});

test("only materials still missing count, and a covered plan drops off", () => {
  const some = { TeachingsOfResistance: 9, GuideToResistance: 10 };
  const partly = farmingList(costs, [bennett(some)], some, TUESDAY);
  assert.deepEqual(
    partly.today[0].materials.map((m) => [m.key, m.missing]),
    [
      ["guidetoresistance", 53],
      ["philosophiesofresistance", 114],
    ]
  );
  const all = { TeachingsOfResistance: 9, GuideToResistance: 63, PhilosophiesOfResistance: 114 };
  const covered = farmingList(costs, [bennett(all)], all, TUESDAY);
  assert.equal(covered.today.length, 0);
  assert.equal(covered.next, null);
});

test("what crafting from lower tiers covers isn't listed to farm", () => {
  // 30 spare Guides craft 10 of the 114 Philosophies; 342 spare would craft them all.
  const part = { TeachingsOfResistance: 9, GuideToResistance: 63 + 30 };
  const partly = farmingList(costs, [bennett(part)], part, TUESDAY);
  assert.deepEqual(partly.today[0].materials.map((m) => [m.key, m.missing]), [["philosophiesofresistance", 104]]);
  const all = { TeachingsOfResistance: 9, GuideToResistance: 63 + 342 };
  assert.equal(farmingList(costs, [bennett(all)], all, TUESDAY).today.length, 0);
});

test("plans sharing books are compared once with what you have, and each is named", () => {
  // Diluc and Bennett both use Resistance books; 120 Philosophies cover one but not both.
  const owned = { PhilosophiesOfResistance: 120 };
  const diluc: FarmingPlan = {
    label: "Diluc",
    plan: planCharacter(costs, { key: "Diluc", level: 90, ascension: 6, talent: one }, { level: 90, talent: ten }, owned)!,
  };
  const list = farmingList(costs, [bennett(owned), diluc], owned, TUESDAY);
  assert.equal(list.today.length, 1);
  assert.deepEqual(list.today[0].for, ["Bennett", "Diluc"]);
  assert.equal(list.today[0].materials.find((m) => m.key === "philosophiesofresistance")?.missing, 228 - 120);
});

test("ticks clear when the game day changes", () => {
  const ticked = toggleTick(null, TUESDAY, "1:38");
  assert.deepEqual(ticked, { day: "2026-11-17", done: ["1:38"] });
  assert.deepEqual(currentTicks(ticked, TUESDAY), ["1:38"]);
  // Tuesday 03:59 on the next day is still Tuesday's game day.
  assert.deepEqual(currentTicks(ticked, asia("2026-11-17T19:59:00Z")), ["1:38"]);
  assert.deepEqual(currentTicks(ticked, asia("2026-11-17T20:00:00Z")), []);
  // Unticking, and ticking on a new day starting fresh.
  assert.deepEqual(toggleTick(ticked, TUESDAY, "1:38").done, []);
  assert.deepEqual(toggleTick(ticked, WEDNESDAY, "2:73"), { day: "2026-11-18", done: ["2:73"] });
  // Anything malformed reads as no ticks.
  for (const bad of [undefined, "x", { day: "2026-11-17", done: "1:38" }, { done: ["1:38"] }]) {
    assert.deepEqual(currentTicks(bad, TUESDAY), []);
  }
});

test("the countdown says the time left until the reset on each server and in local time", () => {
  const left = (iso: string, offset: number) => {
    const now = new Date(iso);
    return timeLeft(farmingDay(now, offset).endsAt, now);
  };
  // Asia, UTC+8: 00:48 there leaves 3h 12m until 4 AM.
  assert.deepEqual(left("2026-11-15T16:48:00Z", 8), { minutes: 192, text: "3h 12m" });
  // America, UTC−5: 03:18 there leaves 42m; 03:59:30 leaves under a minute.
  assert.deepEqual(left("2026-11-16T08:18:00Z", -5), { minutes: 42, text: "42m" });
  assert.deepEqual(left("2026-11-16T08:59:30Z", -5), { minutes: 0, text: "under a minute" });
  // Right at 4 AM the next day's countdown starts from 24 hours.
  assert.deepEqual(left("2026-11-16T09:00:00Z", -5), { minutes: 1440, text: "24h 0m" });
  // Europe, UTC+1: whole hours keep their "0m", and seconds round down.
  assert.equal(left("2026-11-16T02:00:00Z", 1).text, "1h 0m");
  assert.equal(left("2026-11-16T02:00:59Z", 1).text, "59m");
  // Without a UID, 00:48 on the device's clock leaves 3h 12m too.
  const local = new Date(2026, 10, 16, 0, 48);
  assert.equal(timeLeft(farmingDay(local, null).endsAt, local).text, "3h 12m");
  // A moment past the end never goes negative.
  assert.equal(timeLeft(new Date(0), new Date(60_000)).text, "under a minute");
});

test("without a UID the day still turns over at 4 AM on the days the clocks change", () => {
  const zone = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    // 2026-03-08: clocks go forward at 2 AM. 04:30 is the new day, with 23h 30m left.
    const spring = new Date(2026, 2, 8, 4, 30);
    assert.equal(farmingDay(spring, null).key, "2026-03-08");
    assert.equal(timeLeft(farmingDay(spring, null).endsAt, spring).text, "23h 30m");
    assert.equal(farmingDay(new Date(2026, 2, 8, 3, 59), null).key, "2026-03-07");
    // 2026-11-01: clocks go back at 2 AM. 03:30 is still the old day, with 30m left.
    const autumn = new Date(2026, 10, 1, 3, 30);
    assert.equal(farmingDay(autumn, null).key, "2026-10-31");
    assert.equal(timeLeft(farmingDay(autumn, null).endsAt, autumn).text, "30m");
    // The day before the clocks go back is 25 hours long.
    const evening = new Date(2026, 9, 31, 4, 0);
    assert.equal(timeLeft(farmingDay(evening, null).endsAt, evening).text, "25h 0m");
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test("the server's 4 AM is named on the player's own clock", () => {
  // America (UTC−5) resets at 09:00 UTC: 1 AM in Los Angeles in winter, 2 AM in summer.
  const america = (iso: string, zone: string) => localResetTime(farmingDay(new Date(iso), -5).endsAt, zone);
  assert.equal(america("2026-11-29T23:25:00Z", "America/Los_Angeles"), "1 AM");
  assert.equal(america("2026-07-15T23:25:00Z", "America/Los_Angeles"), "2 AM");
  assert.equal(america("2026-11-29T23:25:00Z", "America/New_York"), "4 AM");
  assert.equal(america("2026-07-15T23:25:00Z", "America/New_York"), "5 AM");
  // Asia (UTC+8) resets at 20:00 UTC: 4 AM in Shanghai, 1:30 AM in Kolkata.
  const asia = farmingDay(new Date("2026-11-15T16:48:00Z"), 8).endsAt;
  assert.equal(localResetTime(asia, "Asia/Shanghai"), "4 AM");
  assert.equal(localResetTime(asia, "Asia/Kolkata"), "1:30 AM");
  // Europe (UTC+1) resets at 03:00 UTC: 3 AM in London in winter.
  assert.equal(localResetTime(farmingDay(new Date("2026-11-16T02:00:00Z"), 1).endsAt, "Europe/London"), "3 AM");
});

test("listWords joins names the way a sentence does", () => {
  assert.equal(listWords([]), "");
  assert.equal(listWords(["Monday"]), "Monday");
  assert.equal(listWords(["Monday", "Thursday"]), "Monday and Thursday");
  assert.equal(listWords(["Monday", "Thursday", "Sunday"]), "Monday, Thursday and Sunday");
});
