import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { finishWipe, finishesWithin, isWipeUnfinished, saveWhenOnline, savesUnderWay, setWipeUnfinished, untilSaved } from "./savedData.ts";

type Request = { onsuccess?: () => void; onerror?: () => void; error?: Error };
const site = globalThis as unknown as { window?: unknown };
let store: Map<string, string>;
let deleted: { name: string; request: Request }[];
const realError = console.error;

beforeEach(() => {
  store = new Map();
  deleted = [];
  console.error = () => {};
  site.window = {
    // Object.keys(localStorage) lists what's saved, as in a browser.
    localStorage: new Proxy({
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    }, {
      ownKeys: () => [...store.keys()],
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    }),
    indexedDB: {
      deleteDatabase: (name: string) => {
        const request: Request = {};
        deleted.push({ name, request });
        return request;
      },
    },
  };
});
afterEach(() => {
  console.error = realError;
  delete site.window;
});

test("a wipe is unfinished until the leftover database is really gone", () => {
  assert.equal(isWipeUnfinished(), false);
  setWipeUnfinished(true);
  finishWipe("firestore/x/main");
  assert.equal(deleted[0].name, "firestore/x/main");
  // Another tab still holds it: nothing has happened yet.
  assert.equal(isWipeUnfinished(), true);
  deleted[0].request.onsuccess!();
  assert.equal(isWipeUnfinished(), false);
});

test("a finished wipe takes Firestore's leftover notes with it, and nothing else", () => {
  const notes = ["firestore_mutations_firestore/x_1_uid", "firestore_targets_firestore/x_10"];
  const others = ["theme", "firestore_clients_firestore/x_tab", "gachasavior:signing-out"];
  for (const key of [...notes, ...others]) store.set(key, "1");
  setWipeUnfinished(true);
  finishWipe("firestore/x/main");
  assert.ok(notes.every((key) => store.has(key)));
  deleted[0].request.onsuccess!();
  assert.deepEqual([...store.keys()], others);
});

test("a wipe that fails stays unfinished, and blocked storage doesn't throw", () => {
  setWipeUnfinished(true);
  finishWipe("firestore/x/main");
  deleted[0].request.onerror!();
  assert.equal(isWipeUnfinished(), true);
  site.window = {};
  assert.equal(isWipeUnfinished(), false);
  setWipeUnfinished(true);
  finishWipe("firestore/x/main");
  delete site.window;
  assert.equal(isWipeUnfinished(), false);
});

test("finishesWithin: true when done in time, false when late or failed", async () => {
  assert.equal(await finishesWithin(1000, () => Promise.resolve()), true);
  assert.equal(await finishesWithin(5, () => new Promise(() => {})), false);
  assert.equal(await finishesWithin(1000, () => Promise.reject(new Error("no"))), false);
  const throws = () => {
    throw new Error("already stopped");
  };
  assert.equal(await finishesWithin(1000, throws), false);
});

test("finishing a wipe also drops the keys Firestore names after the account", () => {
  store.set("firestore_mutations_firestore/x_1_someuid", "{}");
  store.set("gachasavior:search:recent", "[]");
  finishWipe("firestore/x/main");
  deleted[0].request.onsuccess!();
  assert.deepEqual([...store.keys()], ["gachasavior:search:recent"]);
});

test("saves under way are waited for until they settle, saved or not", async () => {
  let save!: () => void;
  let fail!: (error: Error) => void;
  untilSaved(new Promise<void>((resolve) => (save = resolve)));
  const failing = untilSaved(new Promise<void>((_, reject) => (fail = reject)));
  assert.equal(await finishesWithin(5, savesUnderWay), false);
  save();
  fail(new Error("no"));
  await assert.rejects(failing);
  assert.equal(await finishesWithin(1000, savesUnderWay), true);
});

test("a transaction cut off by the connection runs again when it's back; any other failure doesn't", async () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const network = { onLine: false };
  Object.defineProperty(globalThis, "navigator", { value: network, configurable: true });
  let back!: () => void;
  const waiting = new Promise<void>((resolve) => {
    Object.assign(site.window as object, {
      addEventListener: (_: string, listener: () => void) => {
        back = listener;
        resolve();
      },
    });
  });
  try {
    let runs = 0;
    const save = saveWhenOnline(async () => {
      if (++runs === 1) throw new Error("unavailable");
      return "saved";
    });
    await waiting;
    assert.equal(runs, 1);
    network.onLine = true;
    back();
    assert.equal(await save, "saved");
    await assert.rejects(saveWhenOnline(() => Promise.reject(new Error("refused"))), /refused/);
  } finally {
    if (real) Object.defineProperty(globalThis, "navigator", real);
  }
});
