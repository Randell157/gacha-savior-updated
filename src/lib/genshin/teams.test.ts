import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_LINEUPS,
  MAX_TEAMS,
  abyssFloorPickKeys,
  abyssPickKey,
  alignTravelerTeams,
  checkLineup,
  checkTeamReadiness,
  cleanName,
  countCharacterRepeats,
  findRepeatedCharacters,
  isKqmSourceUrl,
  isValidTeamName,
  lineupsUsingTeam,
  matchEndgameTeams,
  normalizeLineups,
  normalizeTeams,
  otherPickedCharacters,
  removeTeamFromLineups,
  sameAbyssHalves,
  stygianPickKey,
  teamOverlaps,
  type SavedLineup,
  type SavedTeam,
  type TeamArchetype,
} from "./teams.ts";
import type { AbyssFloor, EndgameCharacter } from "./endgame.ts";
import type { GenshinData } from "./types.ts";

const makeGenshinData = (
  characters: { key: string; level: number }[],
  weapons: { key: string; location?: string }[] = [],
  artifacts: { location?: string; slotKey: string }[] = [],
): GenshinData => ({
  format: "GOOD",
  version: 3,
  characters: characters.map((c) => ({ key: c.key, level: c.level, constellation: 0 })),
  weapons: weapons.map((w) => ({ key: w.key, level: 90, refinement: 1, location: w.location })),
  artifacts: artifacts.map((a) => ({
    setKey: "EmblemOfSeveredFate",
    slotKey: a.slotKey,
    level: 20,
    rarity: 5,
    location: a.location,
    substats: [],
  })),
  materials: {},
});

test("normalizeTeams enforces MAX_TEAMS, 4 slots, cleaned names, and deduplicates Traveler", () => {
  assert.deepEqual(normalizeTeams("bad"), []);
  assert.equal(isValidTeamName("   "), false);
  assert.equal(isValidTeamName("Mavuika Melt"), true);

  const many = Array.from({ length: MAX_TEAMS + 5 }, (_, i) => ({
    id: `t-${i}`,
    name: `  Team   ${i}  `,
    slots: ["Mavuika", "Citlali", "Xilonen", "Bennett", "ExtraIgnored"],
  }));
  const capped = normalizeTeams(many);
  assert.equal(capped.length, MAX_TEAMS);
  assert.equal(capped[0].name, "Team 0");
  assert.equal(capped[0].slots.length, 4);

  const cleaned = normalizeTeams([
    { id: "dup", name: "  ", slots: ["TravelerAnemo", "TravelerPyro", "Furina"] },
    { id: "dup", name: "Ignored duplicate id", slots: ["Bennett"] },
    { id: "", name: "Missing id", slots: [] },
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].name, "Team 1");
  assert.deepEqual(cleaned[0].slots, ["TravelerAnemo", null, "Furina", null]);

  // Code-point truncation keeps surrogate pairs intact, and long slot strings are capped at 64 chars.
  const emojiName = `${"a".repeat(39)}🔥`;
  assert.equal(cleanName(emojiName, 40), emojiName);
  assert.equal(cleanName(emojiName, 39), "a".repeat(39));
  const longSlot = normalizeTeams([{ id: "long", name: "Long", slots: ["X".repeat(100)] }]);
  assert.equal(longSlot[0].slots[0]?.length, 64);
});

test("normalizeLineups enforces MAX_LINEUPS, mode lengths, and validTeamIds", () => {
  const valid = new Set(["t1", "t2", "t3"]);
  const lineups = normalizeLineups(
    [
      { id: "l1", name: "  Abyss 12  ", mode: "abyss", teamIds: ["t1", "t1", "t3"] },
      { id: "l2", name: "", mode: "stygian", teamIds: ["t1", "deleted", "t3"] },
      { id: "l3", name: "Bad mode", mode: "theater", teamIds: ["t1"] },
    ],
    valid,
  );
  assert.equal(lineups.length, 2);
  assert.deepEqual(lineups[0], { id: "l1", name: "Abyss 12", mode: "abyss", teamIds: ["t1", null] });
  assert.deepEqual(lineups[1], {
    id: "l2",
    name: "Lineup 2",
    mode: "stygian",
    teamIds: ["t1", null, "t3"],
  });

  const many = Array.from({ length: MAX_LINEUPS + 3 }, (_, i) => ({
    id: `l-${i}`,
    name: `L${i}`,
    mode: "abyss",
    teamIds: ["t1", "t2"],
  }));
  assert.equal(normalizeLineups(many).length, MAX_LINEUPS);
});

test("alignTravelerTeams moves Traveler keys and casing to match the latest upload", () => {
  const teams: SavedTeam[] = [
    { id: "t1", name: "Pyro", slots: ["TravelerAnemo", "hutao", "Furina", null] },
    { id: "t2", name: "Dup", slots: ["Traveler", "TravelerPyro", null, null] },
  ];
  const aligned = alignTravelerTeams(teams, ["Traveler", "HuTao", "Furina"]);
  assert.deepEqual(aligned[0].slots, ["Traveler", "HuTao", "Furina", null]);
  assert.deepEqual(aligned[1].slots, ["Traveler", null, null, null]);
});

test("findRepeatedCharacters and checkLineup flag repeats (Traveler once) and gear issues", () => {
  const repeats = findRepeatedCharacters([
    ["Mavuika", "TravelerAnemo", "Bennett", "Xilonen"],
    ["Furina", "TravelerPyro", "Bennett", "Kazuha"],
  ]);
  assert.deepEqual(repeats, ["TravelerAnemo", "Bennett"]);

  const data = makeGenshinData(
    [
      { key: "Mavuika", level: 90 },
      { key: "Bennett", level: 70 },
      { key: "TravelerAnemo", level: 80 },
    ],
    [
      { key: "AThousandBlazingSuns", location: "Mavuika" },
      { key: "FavoniusSword", location: "Traveler" },
    ],
    [
      { location: "Mavuika", slotKey: "flower" },
      { location: "Mavuika", slotKey: "plume" },
      { location: "Mavuika", slotKey: "sands" },
      { location: "Mavuika", slotKey: "goblet" },
      { location: "Mavuika", slotKey: "circlet" },
      { location: "Bennett", slotKey: "flower" },
    ],
  );

  const teamCheck = checkTeamReadiness(["Mavuika", "Bennett", "Traveler", "UnownedChar"], data);
  assert.deepEqual(teamCheck.missingFromUpload, ["UnownedChar"]);
  assert.equal(teamCheck.gearWarnings.length, 2);
  assert.deepEqual(teamCheck.gearWarnings[0], {
    key: "Bennett",
    level: 70,
    hasWeapon: false,
    artifactCount: 1,
    issues: ["missing-weapon", "incomplete-artifacts", "under-level"],
  });
  assert.deepEqual(teamCheck.gearWarnings[1], {
    key: "TravelerAnemo",
    level: 80,
    hasWeapon: true,
    artifactCount: 0,
    issues: ["incomplete-artifacts"],
  });

  const teamsById = new Map<string, SavedTeam>([
    ["t1", { id: "t1", name: "Half 1", slots: ["Mavuika", "Traveler", null, null] }],
    ["t2", { id: "t2", name: "Half 2", slots: ["TravelerPyro", "Bennett", null, null] }],
  ]);
  const lineup: SavedLineup = { id: "l1", name: "Floor 12", mode: "abyss", teamIds: ["t1", "t2"] };
  const result = checkLineup(lineup, teamsById, data);
  assert.equal(result.hasWarnings, true);
  assert.equal(result.hasEmptySlots, false);
  assert.equal(result.hasPartialTeams, true);
  assert.equal(result.isReady, false);
  assert.deepEqual(result.repeatedCharacters, ["Traveler"]);
  assert.deepEqual(result.repeatCounts, { mavuika: 1, traveler: 2, bennett: 1 });

  // Strict Ready check: empty lineup slots or partial teams are never Ready even with zero gear/repeat warnings.
  const readyData = makeGenshinData(
    [
      { key: "Neuvillette", level: 90 },
      { key: "Furina", level: 90 },
      { key: "KaedeharaKazuha", level: 90 },
      { key: "Xilonen", level: 90 },
      { key: "Arlecchino", level: 90 },
      { key: "Bennett", level: 90 },
      { key: "Yelan", level: 90 },
      { key: "Zhongli", level: 90 },
    ],
    ["Neuvillette", "Furina", "KaedeharaKazuha", "Xilonen", "Arlecchino", "Bennett", "Yelan", "Zhongli"].map((loc) => ({
      key: "FavoniusSword",
      location: loc,
    })),
    ["Neuvillette", "Furina", "KaedeharaKazuha", "Xilonen", "Arlecchino", "Bennett", "Yelan", "Zhongli"].flatMap((loc) =>
      ["flower", "plume", "sands", "goblet", "circlet"].map((slotKey) => ({ location: loc, slotKey }))
    ),
  );
  const fullTeams = new Map<string, SavedTeam>([
    ["a", { id: "a", name: "Team A", slots: ["Neuvillette", "Furina", "KaedeharaKazuha", "Xilonen"] }],
    ["b", { id: "b", name: "Team B", slots: ["Arlecchino", "Bennett", "Yelan", "Zhongli"] }],
    ["partial", { id: "partial", name: "Partial", slots: ["Arlecchino", "Bennett", "Yelan", null] }],
  ]);

  const cleanFull = checkLineup({ id: "l-ok", name: "Clean", mode: "abyss", teamIds: ["a", "b"] }, fullTeams, readyData);
  assert.equal(cleanFull.isReady, true);
  assert.equal(cleanFull.hasEmptySlots, false);
  assert.equal(cleanFull.hasPartialTeams, false);
  assert.equal(cleanFull.hasWarnings, false);

  const withEmptySlot = checkLineup({ id: "l-empty", name: "Empty", mode: "abyss", teamIds: ["a", null] }, fullTeams, readyData);
  assert.equal(withEmptySlot.hasWarnings, false);
  assert.equal(withEmptySlot.hasEmptySlots, true);
  assert.equal(withEmptySlot.isReady, false);

  const withPartialTeam = checkLineup({ id: "l-part", name: "Part", mode: "abyss", teamIds: ["a", "partial"] }, fullTeams, readyData);
  assert.equal(withPartialTeam.hasWarnings, false);
  assert.equal(withPartialTeam.hasPartialTeams, true);
  assert.equal(withPartialTeam.isReady, false);

  // Removing a team clears its slots in lineups and finds affected lineups.
  const allLineups: SavedLineup[] = [
    { id: "l-ok", name: "Abyss", mode: "abyss", teamIds: ["a", "b"] },
    { id: "l-sty", name: "Stygian", mode: "stygian", teamIds: ["a", "b", "partial"] },
  ];
  assert.deepEqual(lineupsUsingTeam(allLineups, "partial").map((l) => l.id), ["l-sty"]);
  assert.deepEqual(removeTeamFromLineups(allLineups, "b"), [
    { id: "l-ok", name: "Abyss", mode: "abyss", teamIds: ["a", null] },
    { id: "l-sty", name: "Stygian", mode: "stygian", teamIds: ["a", null, "partial"] },
  ]);
  assert.deepEqual(countCharacterRepeats([["TravelerAnemo", "Bennett"], ["TravelerPyro", "Bennett"]]), {
    traveler: 2,
    bennett: 2,
  });
});

const SAMPLE_CATALOG: TeamArchetype[] = [
  {
    id: "mavuika-melt",
    name: "Mavuika Melt",
    elements: ["Pyro", "Cryo"],
    reactions: ["Melt"],
    slots: [
      { character: "Mavuika" },
      { label: "Cryo", options: ["Citlali", "Rosaria", "Kaeya"] },
      { label: "Buffer", options: ["Xilonen", "KaedeharaKazuha"] },
      { character: "Bennett" },
    ],
    source: "https://keqingmains.com/q/mavuika-quickguide/",
  },
  {
    id: "mavuika-vaporize",
    name: "Mavuika Vaporize",
    elements: ["Pyro", "Hydro"],
    reactions: ["Vaporize"],
    slots: [
      { character: "Mavuika" },
      { label: "Hydro", options: ["Furina", "Yelan", "Xingqiu"] },
      { label: "Buffer", options: ["Xilonen", "KaedeharaKazuha"] },
      { character: "Bennett" },
    ],
    source: "https://keqingmains.com/q/mavuika-quickguide/",
  },
  {
    id: "shared-flex-pool",
    name: "Shared Flex Pool",
    elements: ["Pyro", "Hydro"],
    reactions: ["Vaporize"],
    slots: [
      { character: "HuTao" },
      { label: "Hydro 1", options: ["Yelan", "Xingqiu"] },
      { label: "Hydro 2", options: ["Yelan", "Furina"] },
      { character: "Zhongli" },
    ],
    source: "https://keqingmains.com/q/hu-tao-quickguide/",
  },
  {
    id: "pyro-traveler-team",
    name: "Wriothesley Pyro Traveler Melt",
    elements: ["Cryo", "Pyro"],
    reactions: ["Melt"],
    slots: [
      { character: "Wriothesley" },
      { character: "Traveler:Pyro" },
      { character: "Bennett" },
      { label: "Flex", options: ["Xilonen", "KaedeharaKazuha"] },
    ],
    source: "https://keqingmains.com/q/wriothesley-quickguide/",
  },
];

test("matchEndgameTeams sorts suggested-element and Lv 80+ ready teams first, owned-only", () => {
  const roster: EndgameCharacter[] = [
    { key: "Mavuika", level: 90, element: "Pyro" },
    { key: "Bennett", level: 90, element: "Pyro" },
    { key: "Xilonen", level: 90, element: "Geo" },
    { key: "Rosaria", level: 70, element: "Cryo" }, // needs leveling
    { key: "Furina", level: 90, element: "Hydro" },
    { key: "Xingqiu", level: 80, element: "Hydro" },
  ];

  // Boss suggests Cryo: Melt fits suggested elements (even though Rosaria is Lv 70) and appears before Vaporize (non-Cryo),
  // while if Boss suggests Pyro (both match), ready Vaporize ranks above needs-leveling Melt.
  const cryoBoss = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Cryo"],
    characters: roster,
    catalog: SAMPLE_CATALOG,
  });
  assert.deepEqual(
    cryoBoss.suggestions.map((s) => s.archetype.id),
    ["mavuika-melt", "mavuika-vaporize"],
  );
  assert.equal(cryoBoss.suggestions[0].fitsSuggestedElements, true);
  assert.equal(cryoBoss.suggestions[0].needsLeveling, true);
  assert.equal(cryoBoss.suggestions[1].fitsSuggestedElements, false);
  assert.equal(cryoBoss.suggestions[1].needsLeveling, false);

  const pyroBoss = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Pyro"],
    characters: roster,
    catalog: SAMPLE_CATALOG,
  });
  assert.deepEqual(
    pyroBoss.suggestions.map((s) => s.archetype.id),
    ["mavuika-vaporize", "mavuika-melt"],
  );
  // Flex slot picks Furina (Lv 90) over Xingqiu (Lv 80).
  assert.equal(pyroBoss.suggestions[0].members[1].key, "Furina");
});

test("matchEndgameTeams solves overlapping flex pools without greedy failure", () => {
  // Player owns Yelan (90) and Xingqiu (80), NOT Furina.
  // Greedy Slot 2 picking Yelan would leave Slot 3 empty; exact assignment places Xingqiu in Slot 2 and Yelan in Slot 3.
  const roster: EndgameCharacter[] = [
    { key: "HuTao", level: 90, element: "Pyro" },
    { key: "Yelan", level: 90, element: "Hydro" },
    { key: "Xingqiu", level: 80, element: "Hydro" },
    { key: "Zhongli", level: 90, element: "Geo" },
  ];
  const res = matchEndgameTeams({
    clickedKey: "HuTao",
    suggestedElements: ["Pyro"],
    characters: roster,
    catalog: SAMPLE_CATALOG,
  });
  assert.equal(res.suggestions.length, 1);
  assert.deepEqual(
    res.suggestions[0].members.map((m) => m.key),
    ["HuTao", "Xingqiu", "Yelan", "Zhongli"],
  );
});

test("matchEndgameTeams omits unpicked Traveler and enforces picked Traveler element", () => {
  const base: EndgameCharacter[] = [
    { key: "Wriothesley", level: 90, element: "Cryo" },
    { key: "Bennett", level: 90, element: "Pyro" },
    { key: "Xilonen", level: 90, element: "Geo" },
  ];

  // Unpicked Traveler
  const unpicked = matchEndgameTeams({
    clickedKey: "Wriothesley",
    suggestedElements: ["Cryo"],
    characters: [...base, { key: "Traveler", level: 90, element: null }],
    catalog: SAMPLE_CATALOG,
  });
  assert.equal(unpicked.travelerUnpicked, true);
  assert.equal(unpicked.suggestions.length, 0);

  // Wrong Traveler element (Cryo instead of Pyro)
  const wrongEl = matchEndgameTeams({
    clickedKey: "Wriothesley",
    suggestedElements: ["Cryo"],
    characters: [...base, { key: "Traveler", level: 90, element: "Cryo" }],
    catalog: SAMPLE_CATALOG,
  });
  assert.equal(wrongEl.travelerUnpicked, false);
  assert.equal(wrongEl.suggestions.length, 0);

  // Matching Pyro Traveler
  const rightEl = matchEndgameTeams({
    clickedKey: "Traveler",
    suggestedElements: ["Pyro"],
    characters: [...base, { key: "Traveler", level: 90, element: "Pyro" }],
    catalog: SAMPLE_CATALOG,
  });
  assert.equal(rightEl.suggestions.length, 1);
  assert.equal(rightEl.suggestions[0].archetype.id, "pyro-traveler-team");
});

test("Abyss sameHalves and Stygian 3-boss no-repeat overlap helpers", () => {
  const mergedFloor: AbyssFloor = {
    floor: 11,
    halves: {
      first: { disorder: ["Pyro DMG +75%"], elements: ["Pyro"], why: "Pyro buff" },
      second: { disorder: ["Pyro DMG +75%"], elements: ["Pyro"], why: "Pyro buff" },
    },
    chambers: [],
  };
  assert.equal(sameAbyssHalves(mergedFloor), true);
  const [half1, half2] = abyssFloorPickKeys(mergedFloor);
  assert.equal(half1, abyssPickKey(11, "first"));
  assert.equal(half2, abyssPickKey(11, "second"));

  const picks: Record<string, string[]> = {
    [half1]: ["Mavuika", "Bennett", "Xilonen", "Citlali"],
    [stygianPickKey({ battlefield: 1 })]: ["TravelerAnemo", "Furina", "Yelan", "Jean"],
    [stygianPickKey({ battlefield: 2 })]: ["Arlecchino", "Chevreuse", "Fischl", "Durin"],
  };

  const otherForHalf2 = otherPickedCharacters(picks, half2, [half1, half2]);
  assert.deepEqual(otherForHalf2, ["Mavuika", "Bennett", "Xilonen", "Citlali"]);

  const otherForBoss3 = otherPickedCharacters(picks, "b3", ["b1", "b2", "b3"]);
  assert.deepEqual(teamOverlaps(["TravelerPyro", "Fischl", "Skirk", "Escoffier"], otherForBoss3), [
    "TravelerPyro",
    "Fischl",
  ]);

  // excludeOverlaps hides teams when a fixed slot overlaps
  const roster: EndgameCharacter[] = [
    { key: "Mavuika", level: 90, element: "Pyro" },
    { key: "Bennett", level: 90, element: "Pyro" },
    { key: "Xilonen", level: 90, element: "Geo" },
    { key: "KaedeharaKazuha", level: 90, element: "Anemo" },
    { key: "Citlali", level: 90, element: "Cryo" },
    { key: "Furina", level: 90, element: "Hydro" },
  ];
  const filtered = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Pyro"],
    characters: roster,
    catalog: SAMPLE_CATALOG,
    otherPickedKeys: ["Bennett"],
    excludeOverlaps: true,
  });
  assert.equal(filtered.suggestions.length, 0);

  // When a flex slot overlaps (Xilonen picked elsewhere), Kazuha fills it cleanly in both modes
  const avoidedExclude = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Cryo"],
    characters: roster,
    catalog: SAMPLE_CATALOG,
    otherPickedKeys: ["Xilonen"],
    excludeOverlaps: true,
  });
  assert.equal(avoidedExclude.suggestions[0].archetype.id, "mavuika-melt");
  assert.deepEqual(
    avoidedExclude.suggestions[0].members.map((m) => m.key),
    ["Mavuika", "Citlali", "KaedeharaKazuha", "Bennett"],
  );
  assert.deepEqual(avoidedExclude.suggestions[0].overlaps, []);

  const avoidedWarn = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Cryo"],
    characters: roster,
    catalog: SAMPLE_CATALOG,
    otherPickedKeys: ["Xilonen"],
    excludeOverlaps: false,
  });
  assert.deepEqual(
    avoidedWarn.suggestions[0].members.map((m) => m.key),
    ["Mavuika", "Citlali", "KaedeharaKazuha", "Bennett"],
  );
  assert.deepEqual(avoidedWarn.suggestions[0].overlaps, []);

  // Element fit uses resolved members' elements, not static archetype tags
  const multiStyleCatalog: TeamArchetype[] = [
    {
      id: "multi-style",
      name: "Multi Style",
      elements: ["Electro", "Pyro"],
      reactions: ["Overloaded"],
      slots: [
        { character: "RaidenShogun" },
        { character: "KujouSara" },
        { label: "Flex 1", options: ["KaedeharaKazuha"] },
        { label: "Flex 2", options: ["Jean", "Bennett"] },
      ],
      source: "https://keqingmains.com/q/raiden-quickguide/",
    },
  ];
  const noPyroFit = matchEndgameTeams({
    clickedKey: "RaidenShogun",
    suggestedElements: ["Pyro"],
    characters: [
      { key: "RaidenShogun", level: 90, element: "Electro" },
      { key: "KujouSara", level: 90, element: "Electro" },
      { key: "KaedeharaKazuha", level: 90, element: "Anemo" },
      { key: "Jean", level: 90, element: "Anemo" },
    ],
    catalog: multiStyleCatalog,
  });
  assert.equal(noPyroFit.suggestions[0].fitsSuggestedElements, false);
  assert.equal(noPyroFit.suggestions[0].elementMatchCount, 0);

  assert.equal(isKqmSourceUrl("https://keqingmains.com/q/mavuika-quickguide/"), true);
  assert.equal(
    isKqmSourceUrl("https://kqm-uploads.keqingmains.com/wp-content/uploads/2026/12/test.png"),
    true,
  );
  assert.equal(isKqmSourceUrl("http://keqingmains.com/q/mavuika-quickguide/"), false);
  assert.equal(isKqmSourceUrl("https://keqingmains.com.evil.example/q/mavuika-quickguide/"), false);
  assert.equal(isKqmSourceUrl("https://evil.example/keqingmains.com/"), false);
});
