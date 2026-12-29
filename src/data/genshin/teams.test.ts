import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TEAM_SIZE,
  characterIdentity,
  findCommunityTerms,
  isFixedSlot,
  isKqmSourceUrl,
  type TeamCatalog,
} from "../../lib/genshin/teams.ts";

/** Checks the curated KQM team archetypes (Phase 14 step 3) against the roster. */

const raw = readFileSync("src/data/genshin/teams.json", "utf8");
const data: TeamCatalog = JSON.parse(raw);

const ELEMENTS = new Set(["Pyro", "Hydro", "Electro", "Cryo", "Anemo", "Geo", "Dendro"]);

// The roster file imports "@/" paths in other contexts, so read its keys directly as text like substatWeights.test.ts.
const rosterKeys = new Set(
  [...readFileSync("src/lib/genshinCharacters.ts", "utf8").matchAll(/\{ key: "([^"]+)"/g)].map(
    (m) => m[1],
  ),
);
const travelerElements = new Set(
  Object.keys(JSON.parse(readFileSync("src/data/genshin/reactions.json", "utf8")).travelerReactions),
);

function isValidSlotMember(entry: string): boolean {
  if (entry.startsWith("Traveler:")) {
    return travelerElements.has(entry.slice("Traveler:".length));
  }
  return entry !== "Traveler" && rosterKeys.has(entry);
}

test("every archetype has a unique id, valid elements, 4 valid slots, and a KQM source URL", () => {
  assert.ok(data.teams.length > 0, "teams.json has no teams");
  const seenIds = new Set<string>();

  for (const team of data.teams) {
    assert.ok(team.id && /^[a-z0-9-]+$/.test(team.id), `invalid id: "${team.id}"`);
    assert.ok(!seenIds.has(team.id), `duplicate team id: "${team.id}"`);
    seenIds.add(team.id);

    assert.ok(team.name.trim().length > 0, `${team.id} needs a name`);
    assert.ok(team.elements.length > 0, `${team.id} needs elements`);
    for (const el of team.elements) {
      assert.ok(ELEMENTS.has(el), `${team.id}: "${el}" isn't an element`);
    }
    assert.ok(team.reactions.length > 0, `${team.id} needs reactions`);
    assert.ok(
      isKqmSourceUrl(team.source),
      `${team.id}'s source "${team.source}" must be on keqingmains.com`,
    );

    assert.equal(team.slots.length, TEAM_SIZE, `${team.id} must have ${TEAM_SIZE} slots`);
    const fixedIds = new Set<string>();
    for (const slot of team.slots) {
      if (isFixedSlot(slot)) {
        assert.ok(
          isValidSlotMember(slot.character),
          `${team.id}: "${slot.character}" isn't a valid roster key or Traveler:<Element>`,
        );
        const id = characterIdentity(slot.character);
        assert.ok(!fixedIds.has(id), `${team.id} repeats fixed character "${slot.character}"`);
        fixedIds.add(id);
      } else {
        assert.ok(slot.label.trim().length > 0, `${team.id} flex slot needs a label`);
        assert.ok(slot.options.length > 0, `${team.id} flex slot "${slot.label}" needs options`);
        const seenOpts = new Set<string>();
        for (const opt of slot.options) {
          assert.ok(
            isValidSlotMember(opt),
            `${team.id} (${slot.label}): "${opt}" isn't a valid roster key or Traveler:<Element>`,
          );
          assert.ok(!seenOpts.has(opt), `${team.id} (${slot.label}) repeats option "${opt}"`);
          seenOpts.add(opt);
        }
      }
    }
  }
});

test("every playable character and Traveler element is covered or listed in noGuideYet", () => {
  const covered = new Set<string>();
  for (const team of data.teams) {
    for (const slot of team.slots) {
      if (isFixedSlot(slot)) covered.add(slot.character);
      else for (const opt of slot.options) covered.add(opt);
    }
  }

  const noGuide = new Set(data.noGuideYet);
  const infographic = new Set(data.infographicOnly);

  for (const entry of [...data.noGuideYet, ...data.infographicOnly]) {
    if (entry.startsWith("Traveler (") && entry.endsWith(")")) {
      const el = entry.slice("Traveler (".length, -1);
      assert.ok(travelerElements.has(el), `"${entry}" isn't a valid Traveler element`);
    } else {
      assert.ok(rosterKeys.has(entry) && entry !== "Traveler", `"${entry}" isn't a roster character`);
    }
  }

  for (const entry of infographic) {
    assert.ok(!noGuide.has(entry), `"${entry}" cannot be in both infographicOnly and noGuideYet`);
    const slotKey =
      entry.startsWith("Traveler (") && entry.endsWith(")")
        ? `Traveler:${entry.slice("Traveler (".length, -1)}`
        : entry;
    const hasInfographicTeam = data.teams.some(
      (t) =>
        t.source.startsWith("https://kqm-uploads.keqingmains.com/") &&
        t.slots.some((s) => (isFixedSlot(s) ? s.character === slotKey : s.options.includes(slotKey))),
    );
    assert.ok(hasInfographicTeam, `infographicOnly entry "${entry}" has no infographic-backed team`);
  }

  // Every character is either in at least one team or listed in noGuideYet
  // (a noGuideYet character may still appear as a KQM flex option on another character's infographic).
  for (const key of rosterKeys) {
    if (key === "Traveler") continue;
    assert.ok(
      covered.has(key) || noGuide.has(key),
      `${key} isn't in any team archetype and isn't in noGuideYet`,
    );
  }

  for (const el of travelerElements) {
    const slotKey = `Traveler:${el}`;
    const label = `Traveler (${el})`;
    assert.ok(
      covered.has(slotKey) || noGuide.has(label),
      `${label} isn't in any team archetype and isn't in noGuideYet`,
    );
  }
});

test("community terms match real entries in teams.json", () => {
  const matched = new Set<string>();
  const phecTeams: string[] = [];
  for (const team of data.teams) {
    const terms = findCommunityTerms(team);
    for (const term of terms) matched.add(term);
    if (terms.includes("PHEC")) phecTeams.push(team.id);
  }
  assert.ok(matched.has("PHEC"), "expected PHEC in real catalog labels");
  assert.ok(matched.has("FFXX"), "expected FFXX in real catalog names");
  assert.ok(matched.has("Kloverload"), "expected Kloverload in real catalog names");
  assert.ok(phecTeams.includes("chasca-rainbow"), "expected Chasca team to use PHEC label");
  assert.ok(phecTeams.includes("varka-double-anemo"), "expected Varka team to use PHEC label");
});
