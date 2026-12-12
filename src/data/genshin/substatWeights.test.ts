import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** Checks the hand-written substat weights (Phase 10 step 1) against the roster. */

const raw = readFileSync("src/data/genshin/substatWeights.json", "utf8");
const data: {
  characters: Record<string, Entry>;
  travelerWeights: Record<string, Entry>;
  noGuideYet: string[];
} = JSON.parse(raw);

interface Entry {
  build: string;
  weights: Record<string, number>;
  reason: string;
  source: string;
}

const SUBSTATS = new Set(["critRate_", "critDMG_", "atk_", "hp_", "def_", "eleMas", "enerRech_"]);

// The roster file imports "@/" paths, which plain Node can't load, so read its keys as text.
const rosterKeys = [
  ...readFileSync("src/lib/genshinCharacters.ts", "utf8").matchAll(/\{ key: "([^"]+)"/g),
].map((m) => m[1]);
const travelerElements = Object.keys(
  JSON.parse(readFileSync("src/data/genshin/reactions.json", "utf8")).travelerReactions,
);

const entries = (): [string, Entry][] => [
  ...Object.entries(data.characters),
  ...Object.entries(data.travelerWeights).map(([el, e]): [string, Entry] => [`Traveler (${el})`, e]),
];

test("every entry names real substats with a weight of 1 or 0.5", () => {
  for (const [name, entry] of entries()) {
    const keys = Object.keys(entry.weights);
    assert.ok(keys.length > 0, `${name} has no weights`);
    for (const key of keys) {
      assert.ok(SUBSTATS.has(key), `${name}: "${key}" isn't a substat`);
      assert.ok([1, 0.5].includes(entry.weights[key]), `${name}: ${key} is ${entry.weights[key]}`);
    }
    assert.ok(entry.build && entry.reason, `${name} needs a build and a reason`);
    assert.match(entry.source, /^https:\/\/keqingmains\.com\//, `${name}'s source isn't a KQM page`);
  }
});

test("every key is a roster character, listed once, and the Traveler is by element", () => {
  for (const key of Object.keys(data.characters)) {
    assert.ok(rosterKeys.includes(key), `${key} isn't in the roster`);
    assert.notEqual(key, "Traveler", "the Traveler goes in travelerWeights");
  }
  for (const element of Object.keys(data.travelerWeights)) {
    assert.ok(travelerElements.includes(element), `${element} isn't a Traveler element`);
  }
  // JSON.parse keeps the last of two equal keys, so count them in the text.
  for (const key of Object.keys(data.characters)) {
    const count = raw.split(`"${key}": {`).length - 1;
    assert.equal(count, 1, `${key} is listed ${count} times`);
  }
});

test("every playable character and Traveler element has weights, or waits for a guide", () => {
  const missing = [
    ...rosterKeys.filter((k) => k !== "Traveler" && !data.characters[k]),
    ...travelerElements.filter((e) => !data.travelerWeights[e]).map((e) => `Traveler (${e})`),
  ];
  assert.deepEqual(missing.sort(), [...data.noGuideYet].sort());
});

// The test above also rules out a name that is both waiting and weighted.
test("everyone waiting for a guide is a roster character or Traveler element", () => {
  for (const name of data.noGuideYet) {
    const element = /^Traveler \((\w+)\)$/.exec(name)?.[1];
    if (element) assert.ok(travelerElements.includes(element), `${name} isn't a Traveler element`);
    else assert.ok(rosterKeys.includes(name), `${name} isn't in the roster`);
  }
});
