import { test } from "node:test";
import assert from "node:assert/strict";
import { TitleCache } from "./titleCache.ts";

const reader = (answer: string | null) => {
  const read = async () => {
    read.count++;
    return answer;
  };
  read.count = 0;
  return read;
};

test("an answer, even 'no such profile', is remembered for a minute", async () => {
  const cache = new TitleCache();
  const alice = reader("Alice");
  const nobody = reader(null);
  for (const now of [0, 1, 59_999]) {
    assert.equal(await cache.get("alice", now, alice), "Alice");
    assert.equal(await cache.get("nobody", now, nobody), null);
  }
  assert.deepEqual([alice.count, nobody.count], [1, 1]);
  await cache.get("alice", 60_000, alice);
  assert.equal(alice.count, 2);
});

test("requests that arrive together share one read", async () => {
  const cache = new TitleCache();
  const alice = reader("Alice");
  assert.deepEqual(await Promise.all([1, 2, 3].map(() => cache.get("alice", 0, alice))), ["Alice", "Alice", "Alice"]);
  assert.equal(alice.count, 1);
});

test("past the hourly limit nothing more is read, and an old answer isn't given", async () => {
  const cache = new TitleCache(60_000, 2);
  await cache.get("alice", 0, reader("Alice"));
  await cache.get("bob", 0, reader("Bob"));
  const late = reader("Someone");
  assert.equal(await cache.get("carol", 1, late), null);
  assert.equal(await cache.get("alice", 1, late), "Alice");
  assert.equal(await cache.get("alice", 120_000, late), null);
  assert.equal(late.count, 0);
  assert.equal(await cache.get("carol", 60 * 60 * 1000 + 1, late), "Someone");
});

test("a failed read gives nothing and is tried again", async () => {
  const cache = new TitleCache();
  assert.equal(await cache.get("alice", 0, () => Promise.reject(new Error("down"))), null);
  assert.equal(await cache.get("alice", 1, reader("Alice")), "Alice");
});

test("only so many names are kept, the oldest going first", async () => {
  const cache = new TitleCache(60_000, 100, 2);
  for (const name of ["a", "b", "c"]) await cache.get(name, 0, reader(name));
  assert.equal(cache.size, 2);
  const again = reader("a");
  await cache.get("a", 1, again);
  assert.equal(again.count, 1);
});
