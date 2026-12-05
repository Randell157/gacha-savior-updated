import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MemoryDays,
  MemoryWindows,
  pacificDay,
  routeAllows,
  takeDaily,
  takeHit,
  takeHitAndDay,
} from "./rateWindow.ts";
import { MAX_USERNAME_LENGTH, emailFrom, usernameFrom, usernameProblem } from "./usernames.ts";

const MINUTE = 60_000;

test("a rolling window allows max tries, then refuses without counting", () => {
  let saved: unknown = undefined;
  for (let i = 0; i < 3; i++) {
    const result = takeHit(saved, 1_000 + i, 3, MINUTE);
    assert.equal(result.allowed, true);
    saved = result.hits;
  }
  const refused = takeHit(saved, 2_000, 3, MINUTE);
  assert.equal(refused.allowed, false);
  assert.deepEqual(refused.hits, [1_000, 1_001, 1_002]);
});

test("old tries leave the window one by one, so a boundary can't double the limit", () => {
  const saved = [0, 30_000, 50_000];
  // Just under a minute after the first try, all three still count.
  assert.equal(takeHit(saved, 59_999, 3, MINUTE).allowed, false);
  // At exactly a minute the first leaves, and only one new try fits.
  const next = takeHit(saved, MINUTE, 3, MINUTE);
  assert.equal(next.allowed, true);
  assert.deepEqual(next.hits, [30_000, 50_000, MINUTE]);
  assert.equal(takeHit(next.hits, MINUTE + 1, 3, MINUTE).allowed, false);
});

test("saved data that isn't a list of past times counts as no tries", () => {
  for (const saved of [undefined, null, "x", { 0: 1 }, [null, "1", Number.NaN]]) {
    assert.deepEqual(takeHit(saved, 5_000, 1, MINUTE), { allowed: true, hits: [5_000] });
  }
  // A time in the future (a clock that jumped back) doesn't count either.
  assert.deepEqual(takeHit([9_000], 5_000, 1, MINUTE).hits, [5_000]);
});

test("the Pacific day turns over at midnight in California, winter and summer", () => {
  // 2026-11-27 07:59 UTC is 23:59 on the 26th in PST (UTC-8).
  assert.equal(pacificDay(Date.UTC(2026, 10, 27, 7, 59)), "2026-11-26");
  assert.equal(pacificDay(Date.UTC(2026, 10, 27, 8, 0)), "2026-11-27");
  // In July it's PDT (UTC-7).
  assert.equal(pacificDay(Date.UTC(2026, 6, 4, 6, 59)), "2026-07-03");
  assert.equal(pacificDay(Date.UTC(2026, 6, 4, 7, 0)), "2026-07-04");
});

test("a daily cap counts up to max and starts again the next Pacific day", () => {
  const now = Date.UTC(2026, 10, 27, 12);
  assert.deepEqual(takeDaily(undefined, now, 100), { allowed: true, day: "2026-11-27", count: 1 });
  assert.deepEqual(takeDaily({ day: "2026-11-27", count: 99 }, now, 100), {
    allowed: true,
    day: "2026-11-27",
    count: 100,
  });
  assert.equal(takeDaily({ day: "2026-11-27", count: 100 }, now, 100).allowed, false);
  assert.deepEqual(takeDaily({ day: "2026-11-26", count: 100 }, now, 100).count, 1);
  assert.equal(takeDaily({ day: "2026-11-27", count: "junk" }, now, 100).count, 1);
});

// The reset route's per-IP limits (version 1.4.2): 3 per 15 minutes and 5 a Pacific day.
const RESET_LIMIT = { max: 3, windowMs: 15 * 60_000 };

test("one IP's sixth reset of the Pacific day is refused, though its 15-minute window has room", () => {
  const start = Date.UTC(2026, 11, 5, 18); // 10 AM Pacific
  let saved: { hits?: unknown; day?: unknown; count?: unknown } | undefined;
  // Five tries spread out, so the 15-minute window never fills.
  for (let i = 0; i < 5; i++) {
    const result = takeHitAndDay(saved, start + i * 20 * 60_000, RESET_LIMIT, 5);
    assert.equal(result.allowed, true, `try ${i + 1}`);
    saved = result;
  }
  assert.equal((saved as { count: number }).count, 5);
  assert.equal(takeHitAndDay(saved, start + 5 * 20 * 60_000, RESET_LIMIT, 5).allowed, false);
  // After midnight Pacific the same IP starts again.
  const nextDay = Date.UTC(2026, 11, 6, 8, 1);
  assert.deepEqual(takeHitAndDay(saved, nextDay, RESET_LIMIT, 5), {
    allowed: true,
    hits: [nextDay],
    day: "2026-12-06",
    count: 1,
  });
});

test("a try refused by the 15-minute window doesn't count toward the day", () => {
  const now = Date.UTC(2026, 11, 5, 18);
  const saved = { hits: [now - 3, now - 2, now - 1], day: "2026-12-05", count: 3 };
  assert.equal(takeHitAndDay(saved, now, RESET_LIMIT, 5).allowed, false);
  // Saved data from before the daily count (only `hits`) starts the day at zero.
  const older = takeHitAndDay({ hits: [] }, now, RESET_LIMIT, 5);
  assert.equal(older.allowed && older.count, 1);
});

test("memory days count each IP apart, so another IP isn't affected", () => {
  const days = new MemoryDays();
  const now = Date.UTC(2026, 11, 5, 18);
  for (let i = 0; i < 5; i++) assert.equal(days.take("reset:a", now + i, 5), true);
  assert.equal(days.allows("reset:a", now + 5, 5), false);
  assert.equal(days.take("reset:a", now + 5, 5), false);
  assert.equal(days.take("reset:b", now + 5, 5), true);
  assert.equal(days.take("reset:a", Date.UTC(2026, 11, 6, 8, 1), 5), true);
});

test("memory days drop earlier days' keys when full, and clear if that isn't enough", () => {
  const days = new MemoryDays(2);
  const yesterday = Date.UTC(2026, 11, 4, 18);
  const today = Date.UTC(2026, 11, 5, 18);
  days.take("old", yesterday, 5);
  days.take("kept", today, 5);
  days.take("new", today, 5);
  assert.equal(days.size, 2);
  assert.equal(days.allows("kept", today, 1), false);
  days.take("another", today, 5);
  assert.equal(days.size, 1);
});

test("usernames follow sign-up's rules and a length cap", () => {
  assert.equal(usernameProblem("Zach"), null);
  for (const bad of ["", "a/b", "a@b", ".", ".."]) assert.match(usernameProblem(bad) ?? "", /can't be empty/);
  assert.equal(usernameProblem("x".repeat(MAX_USERNAME_LENGTH)), null);
  assert.match(usernameProblem("x".repeat(MAX_USERNAME_LENGTH + 1)) ?? "", /at most 64/);
  assert.equal(usernameFrom({ username: "  Zach " }), "Zach");
  assert.equal(usernameFrom({ username: "x".repeat(65) }), "");
  assert.equal(usernameFrom({ username: 5 }), "");
  assert.equal(usernameFrom(null), "");
});

test("emails are trimmed and need a shape like an address", () => {
  assert.equal(emailFrom({ email: " a@b.test " }), "a@b.test");
  for (const bad of ["", "ab.test", "a@b", "a b@c.test", `${"x".repeat(320)}@b.test`, 5]) {
    assert.equal(emailFrom({ email: bad }), "", String(bad));
  }
});

test("memory windows count each key apart and refuse past max without counting", () => {
  const windows = new MemoryWindows();
  for (let i = 0; i < 3; i++) assert.equal(windows.take("login:a", i, 3, MINUTE), true);
  assert.equal(windows.take("login:a", 10, 3, MINUTE), false);
  assert.equal(windows.take("login:b", 10, 3, MINUTE), true);
  // A refused try isn't counted: once the first leaves the window, one more fits.
  assert.equal(windows.take("login:a", MINUTE, 3, MINUTE), true);
  assert.equal(windows.take("login:a", MINUTE, 3, MINUTE), false);
});

// The real check from isRateLimited, with fresh maps per test.
const HOUR_MS = 60 * MINUTE;
function makeRoute(ceilingMax: number, ceilingMs = HOUR_MS, perIpKeys = 10_000) {
  const perIp = new MemoryWindows(perIpKeys);
  const ceilings = new MemoryWindows(100);
  const allowed = (ip: string, now: number, ceilingOverride = ceilingMax) =>
    routeAllows(perIp, ceilings, "login", ip, now, { max: 10, windowMs: MINUTE }, { max: ceilingOverride, windowMs: ceilingMs });
  return { perIp, ceilings, allowed };
}

test("a route ceiling refuses many IPs together, each under its own limit", () => {
  const { allowed } = makeRoute(200);
  let passed = 0;
  for (let ip = 0; ip < 300; ip++) if (allowed(String(ip), ip)) passed++;
  assert.equal(passed, 200);
  // An hour after the first tries, the ceiling has room again.
  assert.equal(allowed("999", HOUR_MS), true);
});

test("one IP flooding within a minute doesn't use up the route's ceiling", () => {
  const { allowed } = makeRoute(20);
  for (let i = 0; i < 500; i++) allowed("flooder", i);
  let others = 0;
  for (let ip = 0; ip < 10; ip++) if (allowed(String(ip), 1_000)) others++;
  assert.equal(others, 10);
});

test("memory windows drop expired keys when full, and clear if that isn't enough", () => {
  const windows = new MemoryWindows(3);
  windows.take("a", 0, 5, MINUTE);
  windows.take("b", 0, 5, MINUTE);
  windows.take("c", MINUTE / 2, 5, MINUTE);
  // At a minute "a" and "b" have expired, so they go and "d" fits beside "c".
  windows.take("d", MINUTE, 5, MINUTE);
  assert.equal(windows.size, 2);
  windows.take("e", MINUTE, 5, MINUTE);
  // Full of live keys: everything is cleared for the new one.
  windows.take("f", MINUTE, 5, MINUTE);
  assert.equal(windows.size, 1);
});

test("allows checks a window without counting the try", () => {
  const windows = new MemoryWindows();
  for (let i = 0; i < 5; i++) assert.equal(windows.allows("k", i, 1, MINUTE), true);
  windows.take("k", 10, 1, MINUTE);
  assert.equal(windows.allows("k", 11, 1, MINUTE), false);
});

test("a visitor refused by a full ceiling keeps their own budget", () => {
  const { allowed } = makeRoute(3);
  for (let ip = 0; ip < 3; ip++) assert.equal(allowed(String(ip), 0), true);
  // The ceiling is full: ten refused tries from a new visitor...
  for (let i = 0; i < 10; i++) assert.equal(allowed("late", 1), false);
  // ...aren't counted, so once the ceiling frees they still have all ten.
  for (let i = 0; i < 10; i++) assert.equal(allowed("late", HOUR_MS + i, 100), true);
});

test("a paced visitor from one IP can fill the ceiling (the accepted trade-off)", () => {
  const { allowed } = makeRoute(200);
  let passed = 0;
  // 10 tries a minute stays under the IP's limit, so every try is let through
  // until the route's 200 an hour are used up, after 20 minutes.
  for (let minute = 0; minute < 30; minute++)
    for (let i = 0; i < 10; i++) if (allowed("pacer", minute * MINUTE + i)) passed++;
  assert.equal(passed, 200);
  assert.equal(allowed("someone-else", 30 * MINUTE), false);
});

test("a flood of new IPs that clears the per-IP map doesn't clear the ceiling", () => {
  // A per-IP map of 3 keys clears itself on the 4th live key.
  const { perIp, allowed } = makeRoute(3, HOUR_MS, 3);
  for (let ip = 0; ip < 3; ip++) assert.equal(allowed(String(ip), 0), true);
  // The ceiling is full; a 4th IP is refused...
  assert.equal(allowed("3", 1), false);
  // ...and even after the per-IP map has been cleared by new keys, it still is.
  for (let ip = 10; ip < 20; ip++) allowed(String(ip), 2);
  assert.ok(perIp.size <= 3);
  assert.equal(allowed("new", 3), false);
});
