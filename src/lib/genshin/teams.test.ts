import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_LINEUPS,
  MAX_TEAMS,
  abyssFloorPickKeys,
  abyssPickKey,
  addPickedLineup,
  alignTravelerTeams,
  applyEndgamePickedMembers,
  checkLineup,
  computeSuggestionOverlaps,
  checkTeamReadiness,
  cleanName,
  countCharacterRepeats,
  findRepeatedCharacters,
  findTeamCopy,
  isCustomPick,
  isKqmInfographicUrl,
  isKqmSourceUrl,
  isNoGuideYet,
  isSamePick,
  isTeamSaved,
  isValidTeamName,
  lineupsUsingTeam,
  matchEndgameTeams,
  normalizeEndgamePicks,
  normalizeLineups,
  normalizeTeams,
  otherPickedCharacters,
  otherPickedTeamsBySlot,
  ownedByCharacterIdentity,
  pickedLineupStatus,
  removeTeamFromLineups,
  sameAbyssHalves,
  stygianPickKey,
  swapFlexMember,
  teamCharacterSignature,
  teamOverlaps,
  findCommunityTerms,
  formatNameList,
  type EndgamePickedTeam,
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

test("Step 5 helpers: flexOptions, infographic URLs, signatures, noGuideYet, picks, terms, and name lists", () => {
  // flexOptions sorted Lv 80+ first, then highest level, then KQM order; Traveler filtered by element
  const roster: EndgameCharacter[] = [
    { key: "Chasca", level: 90, element: "Anemo" },
    { key: "Bennett", level: 90, element: "Pyro" },
    { key: "Citlali", level: 90, element: "Cryo" },
    { key: "Ororon", level: 70, element: "Electro" },
    { key: "Fischl", level: 90, element: "Electro" },
    { key: "Traveler", level: 90, element: "Pyro" },
  ];
  const flexCatalog: TeamArchetype[] = [
    {
      id: "chasca-flex-test",
      name: "Chasca Rainbow Carry",
      elements: ["Anemo", "Pyro", "Cryo", "Electro"],
      reactions: ["Swirl support"],
      slots: [
        { character: "Chasca" },
        { label: "Pyro or Traveler", options: ["Bennett", "Traveler:Hydro", "Traveler:Pyro"] },
        { label: "Cryo", options: ["Citlali"] },
        { label: "PHEC flex", options: ["Ororon", "Fischl", "Mavuika"] },
      ],
      source: "https://keqingmains.com/q/chasca-quickguide/",
    },
  ];
  const matched = matchEndgameTeams({
    clickedKey: "Chasca",
    suggestedElements: ["Anemo"],
    characters: roster,
    catalog: flexCatalog,
  }).suggestions[0];
  assert.deepEqual(matched.members[0].flexOptions, []);
  assert.deepEqual(
    matched.members[1].flexOptions.map((o) => o.key),
    ["Bennett", "Traveler"],
  );
  assert.deepEqual(
    matched.members[3].flexOptions.map((o) => ({ key: o.key, needsLeveling: o.needsLeveling })),
    [
      { key: "Fischl", needsLeveling: false },
      { key: "Ororon", needsLeveling: true },
    ],
  );

  assert.equal(isKqmInfographicUrl("https://kqm-uploads.keqingmains.com/wp-content/uploads/a.png"), true);
  assert.equal(isKqmInfographicUrl("https://keqingmains.com/q/mavuika-quickguide/"), false);

  assert.equal(formatNameList([]), "");
  assert.equal(formatNameList(["Furina"]), "Furina");
  assert.equal(formatNameList(["Furina", "Bennett"]), "Furina and Bennett");
  assert.equal(formatNameList(["Furina", "Bennett", "Citlali"]), "Furina, Bennett, and Citlali");

  const terms = findCommunityTerms({
    name: "Xiao Hypercarry (FFXX) vs Kloverload",
    slots: [
      { character: "Xiao" },
      { label: "PHEC flex", options: ["Furina"] },
      { label: "PHEC core", options: ["Bennett"] },
      { label: "Flex", options: ["Zhongli"] },
    ],
  });
  assert.deepEqual(terms, ["FFXX", "Kloverload", "PHEC"]);

  const saved: SavedTeam[] = [
    { id: "s1", name: "My Skirk", slots: ["Shenhe", "TravelerAnemo", "Skirk", "Escoffier"] },
  ];
  assert.equal(teamCharacterSignature(["Escoffier", "Skirk", "TravelerPyro", "Shenhe"]), teamCharacterSignature(saved[0].slots));
  assert.equal(isTeamSaved(["Escoffier", "Skirk", "Traveler", "Shenhe"], saved), true);
  assert.equal(isTeamSaved(["Escoffier", "Skirk", "Furina", "Shenhe"], saved), false);
  assert.equal(isTeamSaved([null, null, null, null], saved), false);

  assert.equal(isNoGuideYet("Danica", null, ["Danica", "Traveler (Dendro)"]), true);
  assert.equal(isNoGuideYet("Traveler", "Dendro", ["Danica", "Traveler (Dendro)"]), true);
  assert.equal(isNoGuideYet("Traveler", null, ["Traveler (Dendro)"]), false);
  assert.equal(isNoGuideYet("Chasca", null, ["Danica"]), false);

  const normalized = normalizeEndgamePicks(
    {
      "f12:first": { archetypeId: "a", name: "Good", members: ["Skirk", "TravelerAnemo", "Escoffier", "Shenhe"] },
      "f12:second": { archetypeId: "b", name: "Missing", members: ["Skirk", "Ghost", "Escoffier", "Shenhe"] },
      "f11:first": { archetypeId: "c", name: "Wrong slot", members: ["Skirk", "Traveler", "Escoffier", "Shenhe"] },
      bad: "nope",
      dup: { archetypeId: "d", name: "Dup Traveler", members: ["Traveler", "TravelerPyro", "Skirk", "Shenhe"] },
    },
    ["f12:first", "f12:second"],
    ["Skirk", "Traveler", "Escoffier", "Shenhe"],
  );
  assert.deepEqual(normalized, {
    "f12:first": { archetypeId: "a", name: "Good", members: ["Skirk", "Traveler", "Escoffier", "Shenhe"] },
  });
  assert.deepEqual(normalizeEndgamePicks(["not-an-object"]), {});

  const others = otherPickedTeamsBySlot(
    {
      b1: { archetypeId: "a", name: "One", members: ["Skirk", "Furina", "Escoffier", "Shenhe"] },
      b2: { archetypeId: "b", name: "Two", members: ["Chasca", "Bennett", "Furina", "Fischl"] },
      f12: { archetypeId: "c", name: "Other scope", members: ["Navia", "Chiori", "Xilonen", "Mavuika"] },
    },
    "b1",
    ["b1", "b2", "b3"],
  );
  assert.deepEqual(others, [
    { slotKey: "b2", members: ["Chasca", "Bennett", "Furina", "Fischl"] },
  ]);
});

test("review fixes: applyEndgamePickedMembers, computeSuggestionOverlaps, and Traveler-aware normalizeEndgamePicks", () => {
  // Bug 1: reopening a merged-floor or swapped pick restores the exact picked members
  const roster: EndgameCharacter[] = [
    { key: "Mavuika", level: 90, element: "Pyro" },
    { key: "Citlali", level: 90, element: "Cryo" },
    { key: "Xilonen", level: 90, element: "Geo" },
    { key: "Escoffier", level: 90, element: "Cryo" },
    { key: "Iansan", level: 90, element: "Electro" },
    { key: "Bennett", level: 90, element: "Pyro" },
  ];
  const mavuikaCatalog: TeamArchetype[] = [
    {
      id: "mavuika-melt",
      name: "Mavuika Melt",
      elements: ["Pyro", "Cryo"],
      reactions: ["Melt"],
      slots: [
        { character: "Mavuika" },
        { label: "Cryo", options: ["Citlali", "Escoffier"] },
        { label: "Support", options: ["Xilonen", "Iansan"] },
        { character: "Bennett" },
      ],
      source: "https://keqingmains.com/q/mavuika-quickguide/",
    },
  ];
  // Simulate reopening on a merged floor where the team's own members are passed as otherPickedKeys
  const rawMatch = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Electro", "Geo"],
    characters: roster,
    catalog: mavuikaCatalog,
    otherPickedKeys: ["Mavuika", "Citlali", "Xilonen", "Bennett"],
  }).suggestions;
  assert.deepEqual(
    rawMatch[0].members.map((m) => m.key),
    ["Mavuika", "Escoffier", "Iansan", "Bennett"],
  );
  const picks: Record<string, EndgamePickedTeam> = {
    "abyss-11-first": {
      archetypeId: "mavuika-melt",
      name: "Mavuika Melt",
      members: ["Mavuika", "Citlali", "Xilonen", "Bennett"],
    },
  };
  const restored = applyEndgamePickedMembers(
    rawMatch,
    picks,
    ["abyss-11-first", "abyss-11-second"],
    ["Electro", "Geo"],
    roster,
  );
  assert.deepEqual(
    restored[0].members.map((m) => m.key),
    ["Mavuika", "Citlali", "Xilonen", "Bennett"],
  );
  assert.equal(restored[0].fitsSuggestedElements, true);
  assert.equal(restored[0].elementMatchCount, 1);

  // Also restores a manual flex swap when reopening a non-merged slot
  const swappedPicks: Record<string, EndgamePickedTeam> = {
    "stygian-1": {
      archetypeId: "mavuika-melt",
      name: "Mavuika Melt",
      members: ["Mavuika", "Escoffier", "Iansan", "Bennett"],
    },
  };
  const cleanMatch = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Pyro"],
    characters: roster,
    catalog: mavuikaCatalog,
  }).suggestions;
  const restoredSwap = applyEndgamePickedMembers(cleanMatch, swappedPicks, ["stygian-1"], ["Pyro"], roster);
  assert.deepEqual(
    restoredSwap[0].members.map((m) => m.key),
    ["Mavuika", "Escoffier", "Iansan", "Bennett"],
  );

  // "Team ideas for X" never restores a pick that swapped X out
  const pickedMembers = swappedPicks["stygian-1"].members;
  const clickedOut = applyEndgamePickedMembers(cleanMatch, swappedPicks, ["stygian-1"], ["Pyro"], roster, 80, "Xilonen");
  assert.deepEqual(clickedOut, cleanMatch);
  const clickedIn = applyEndgamePickedMembers(cleanMatch, swappedPicks, ["stygian-1"], ["Pyro"], roster, 80, "Escoffier");
  assert.deepEqual(clickedIn[0].members.map((m) => m.key), pickedMembers);

  // With the same team type in both halves, it restores the one that has the clicked character
  const bothHalves = {
    "abyss-11-first": { archetypeId: "mavuika-melt", name: "Mavuika Melt", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] },
    "abyss-11-second": swappedPicks["stygian-1"],
  };
  const fromSecond = applyEndgamePickedMembers(cleanMatch, bothHalves, ["abyss-11-first", "abyss-11-second"], ["Pyro"], roster, 80, "Escoffier");
  assert.deepEqual(fromSecond[0].members.map((m) => m.key), pickedMembers);

  // A card is the pick only with the same characters, in any order
  const pick = swappedPicks["stygian-1"];
  assert.equal(isSamePick(pick, "mavuika-melt", [...pickedMembers].reverse()), true);
  assert.equal(isSamePick(pick, "mavuika-melt", ["Mavuika", "Citlali", "Xilonen", "Bennett"]), false);
  assert.equal(isSamePick(pick, "other-team", pickedMembers), false);
  assert.equal(isSamePick(undefined, "mavuika-melt", pickedMembers), false);

  // Re-sorts restored under-80 swapped pick below a ready Lv 80+ team
  const mixedRoster: EndgameCharacter[] = [
    ...roster.filter((c) => c.key !== "Escoffier"),
    { key: "Escoffier", level: 60, element: "Cryo" },
    { key: "Xiangling", level: 90, element: "Pyro" },
  ];
  const twoTeamCatalog: TeamArchetype[] = [
    ...mavuikaCatalog,
    {
      id: "mavuika-mono-pyro",
      name: "Mavuika Mono Pyro",
      elements: ["Pyro", "Geo"],
      reactions: ["Swirl"],
      slots: [
        { character: "Mavuika" },
        { character: "Bennett" },
        { character: "Xilonen" },
        { character: "Xiangling" },
      ],
      source: "https://keqingmains.com/q/mavuika-quickguide/",
    },
  ];
  const mixedMatch = matchEndgameTeams({
    clickedKey: "Mavuika",
    suggestedElements: ["Pyro"],
    characters: mixedRoster,
    catalog: twoTeamCatalog,
  }).suggestions;
  assert.equal(mixedMatch[0].archetype.id, "mavuika-melt");
  const resorted = applyEndgamePickedMembers(mixedMatch, swappedPicks, ["stygian-1"], ["Pyro"], mixedRoster);
  assert.deepEqual(
    resorted.map((t) => ({ id: t.archetype.id, needsLeveling: t.needsLeveling })),
    [
      { id: "mavuika-mono-pyro", needsLeveling: false },
      { id: "mavuika-melt", needsLeveling: true },
    ],
  );

  // Bug 2: same archetype is flagged across Stygian bosses and unmerged Abyss halves, skipped only on merged floors
  const stygianOverlap = computeSuggestionOverlaps({
    memberKeys: ["Mavuika", "Citlali", "Xilonen", "Bennett"],
    archetypeId: "mavuika-melt",
    otherPickedBySlot: [{ slotKey: "stygian-1", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] }],
    currentPicks: {
      "stygian-1": { archetypeId: "mavuika-melt", name: "Mavuika Melt", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] },
    },
    controlledSlotKeys: ["stygian-2"],
    slotLabelMap: { "stygian-1": "Battlefield 1", "stygian-2": "Battlefield 2" },
    displayName: (k) => k,
  });
  assert.equal(stygianOverlap.ids.size, 4);
  assert.deepEqual(stygianOverlap.sentences, ["Repeats Mavuika, Citlali, Xilonen, and Bennett from Battlefield 1"]);

  // Counts every team a character would be on, this one included
  const threeTeams = computeSuggestionOverlaps({
    memberKeys: ["Mavuika", "Citlali", "Xilonen", "Bennett"],
    archetypeId: "mavuika-melt",
    otherPickedBySlot: [
      { slotKey: "stygian-1", members: ["Bennett", "Xiangling", "Xingqiu", "Citlali"] },
      { slotKey: "stygian-2", members: ["Bennett", "Fischl", "Sucrose", "Beidou"] },
    ],
    currentPicks: {},
    controlledSlotKeys: ["stygian-3"],
    slotLabelMap: { "stygian-1": "Battlefield 1", "stygian-2": "Battlefield 2", "stygian-3": "Battlefield 3" },
    displayName: (k) => k,
  });
  assert.deepEqual([...threeTeams.ids].sort(), [["bennett", 3], ["citlali", 2]]);

  const unmergedOverlap = computeSuggestionOverlaps({
    memberKeys: ["Mavuika", "Citlali", "Xilonen", "Bennett"],
    archetypeId: "mavuika-melt",
    otherPickedBySlot: [{ slotKey: "abyss-12-first", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] }],
    currentPicks: {
      "abyss-12-first": { archetypeId: "mavuika-melt", name: "Mavuika Melt", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] },
    },
    controlledSlotKeys: ["abyss-12-second"],
    slotLabelMap: { "abyss-12-first": "First half", "abyss-12-second": "Second half" },
    displayName: (k) => k,
  });
  assert.equal(unmergedOverlap.ids.size, 4);
  assert.equal(unmergedOverlap.sentences.length, 1);

  const mergedSelf = computeSuggestionOverlaps({
    memberKeys: ["Mavuika", "Citlali", "Xilonen", "Bennett"],
    archetypeId: "mavuika-melt",
    otherPickedBySlot: [{ slotKey: "abyss-11-first", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] }],
    currentPicks: picks,
    controlledSlotKeys: ["abyss-11-first", "abyss-11-second"],
    slotLabelMap: { "abyss-11-first": "First half", "abyss-11-second": "Second half" },
    displayName: (k) => k,
  });
  assert.equal(mergedSelf.ids.size, 0);
  assert.deepEqual(mergedSelf.sentences, []);
  assert.equal(mergedSelf.otherPickedIds.size, 0);

  const mergedOther = computeSuggestionOverlaps({
    memberKeys: ["Escoffier", "Iansan", "Bennett", "Citlali"],
    archetypeId: "other-team",
    otherPickedBySlot: [{ slotKey: "abyss-11-first", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] }],
    currentPicks: picks,
    controlledSlotKeys: ["abyss-11-first", "abyss-11-second"],
    slotLabelMap: { "abyss-11-first": "First half", "abyss-11-second": "Second half" },
    displayName: (k) => k,
  });
  assert.deepEqual(mergedOther.sentences, ["Repeats Bennett and Citlali from First half"]);
  assert.ok(mergedOther.otherPickedIds.has("bennett"));

  // On a merged floor, a different four of the picked team type is another team, so it's flagged
  const mergedOtherFour = computeSuggestionOverlaps({
    memberKeys: ["Mavuika", "Escoffier", "Iansan", "Bennett"],
    archetypeId: "mavuika-melt",
    otherPickedBySlot: [{ slotKey: "abyss-11-first", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] }],
    currentPicks: {
      "abyss-11-first": { archetypeId: "mavuika-melt", name: "Mavuika Melt", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] },
    },
    controlledSlotKeys: ["abyss-11-first", "abyss-11-second"],
    slotLabelMap: { "abyss-11-first": "First half", "abyss-11-second": "Second half" },
    displayName: (k) => k,
  });
  assert.deepEqual(mergedOtherFour.sentences, ["Repeats Mavuika and Bennett from First half"]);

  // Bug 9: normalizeEndgamePicks drops a Traveler pick whose element no longer matches
  const travelerCatalog: TeamArchetype[] = [
    {
      id: "dendro-mc-team",
      name: "Hyperbloom",
      elements: ["Dendro", "Hydro", "Electro"],
      reactions: ["Hyperbloom"],
      slots: [
        { character: "Traveler:Dendro" },
        { character: "Xingqiu" },
        { character: "KukiShinobu" },
        { character: "Nahida" },
      ],
      source: "https://keqingmains.com/q/dendro-traveler-quickguide/",
    },
    ...mavuikaCatalog,
  ];
  const rawTravelerPicks = {
    s1: { archetypeId: "dendro-mc-team", name: "Hyperbloom", members: ["Traveler", "Xingqiu", "KukiShinobu", "Nahida"] },
    s2: { archetypeId: "mavuika-melt", name: "Mavuika Melt", members: ["Mavuika", "Citlali", "Xilonen", "Bennett"] },
  };
  const allOwned = ["Traveler", "Xingqiu", "KukiShinobu", "Nahida", "Mavuika", "Citlali", "Xilonen", "Bennett"];
  assert.deepEqual(
    Object.keys(normalizeEndgamePicks(rawTravelerPicks, ["s1", "s2"], allOwned, { travelerElement: "Pyro", catalog: travelerCatalog })),
    ["s2"],
  );
  assert.deepEqual(
    Object.keys(normalizeEndgamePicks(rawTravelerPicks, ["s1", "s2"], allOwned, { travelerElement: null, catalog: travelerCatalog })),
    ["s2"],
  );
  assert.deepEqual(
    Object.keys(normalizeEndgamePicks(rawTravelerPicks, ["s1", "s2"], allOwned, { travelerElement: "Dendro", catalog: travelerCatalog })),
    ["s1", "s2"],
  );
});

test("custom picks: any owned character in a flex slot, with Core slots, duplicates, and the Traveler checked", () => {
  const catalog: TeamArchetype[] = [
    {
      id: "melt",
      name: "Mavuika Melt",
      elements: ["Pyro", "Cryo"],
      reactions: ["Melt"],
      slots: [
        { character: "Mavuika" },
        { label: "Cryo", options: ["Citlali"] },
        { label: "Flex", options: ["Xilonen", "Traveler:Pyro"] },
        { character: "Bennett" },
      ],
      source: "https://keqingmains.com/q/mavuika-quickguide/",
    },
  ];
  const roster: EndgameCharacter[] = [
    { key: "Mavuika", level: 90, element: "Pyro" },
    { key: "Citlali", level: 90, element: "Cryo" },
    { key: "Xilonen", level: 90, element: "Geo" },
    { key: "Bennett", level: 90, element: "Pyro" },
    { key: "Furina", level: 90, element: "Hydro" },
    { key: "Qiqi", level: 70, element: "Cryo" },
    { key: "Traveler", level: 90, element: "Anemo" },
  ];
  const { suggestions } = matchEndgameTeams({ clickedKey: "Mavuika", suggestedElements: ["Cryo"], characters: roster, catalog });
  const restore = (members: string[], characters = roster, elements = ["Cryo"]) =>
    applyEndgamePickedMembers(
      suggestions,
      { s1: { archetypeId: "melt", name: "Mavuika Melt", members } },
      ["s1"],
      elements,
      characters,
    )[0];
  const keysOf = (team: { members: { key: string }[] }) => team.members.map((m) => m.key);
  const guideTeam = ["Mavuika", "Citlali", "Xilonen", "Bennett"];
  assert.deepEqual(keysOf(suggestions[0]), guideTeam);
  assert.equal(suggestions[0].members.some(isCustomPick), false);

  // Outside characters come back with their own level and element, and the card is worked out again
  const custom = restore(["Mavuika", "Furina", "Qiqi", "Bennett"]);
  assert.deepEqual(keysOf(custom), ["Mavuika", "Furina", "Qiqi", "Bennett"]);
  assert.deepEqual(custom.members.map(isCustomPick), [false, true, true, false]);
  assert.deepEqual(
    custom.members.map((m) => [m.level, m.element, m.needsLeveling]),
    [[90, "Pyro", false], [90, "Hydro", false], [70, "Cryo", true], [90, "Pyro", false]],
  );
  assert.equal(custom.members[1].flexLabel, "Cryo");
  assert.equal(custom.needsLeveling, true);
  assert.equal(custom.elementMatchCount, 1);
  const noCryo = restore(["Mavuika", "Furina", "Xilonen", "Bennett"]);
  assert.equal(noCryo.elementMatchCount, 0);
  assert.equal(noCryo.fitsSuggestedElements, false);
  assert.equal(restore(["Mavuika", "Furina", "Xilonen", "Bennett"], roster, ["Hydro", "Pyro"]).elementMatchCount, 2);

  // A duplicate, someone not owned, or a changed Core slot leaves the guide's team
  assert.deepEqual(keysOf(restore(["Mavuika", "Furina", "Furina", "Bennett"])), guideTeam);
  assert.deepEqual(keysOf(restore(["Mavuika", "Bennett", "Xilonen", "Bennett"])), guideTeam);
  assert.deepEqual(keysOf(restore(["Mavuika", "Ganyu", "Xilonen", "Bennett"])), guideTeam);
  assert.deepEqual(keysOf(restore(["Furina", "Citlali", "Xilonen", "Bennett"])), guideTeam);
  const owned = ownedByCharacterIdentity(roster);
  assert.equal(swapFlexMember(suggestions[0].members[0], "Furina", owned), null);

  // The Traveler needs an element, but in a flex slot not the guide's
  const withTraveler = ["Mavuika", "Citlali", "Traveler", "Bennett"];
  const anemo = restore(withTraveler);
  assert.deepEqual(keysOf(anemo), withTraveler);
  assert.equal(anemo.members[2].element, "Anemo");
  assert.equal(isCustomPick(anemo.members[2]), true);
  const unpicked = roster.map((c) => (c.key === "Traveler" ? { ...c, element: null } : c));
  assert.deepEqual(keysOf(restore(withTraveler, unpicked)), guideTeam);

  const savedPicks = { s1: { archetypeId: "melt", name: "Mavuika Melt", members: withTraveler } };
  const ownedKeys = roster.map((c) => c.key);
  const slotsKept = (travelerElement: string | null, picks: unknown = savedPicks) =>
    Object.keys(normalizeEndgamePicks(picks, ["s1"], ownedKeys, { travelerElement, catalog }));
  assert.deepEqual(slotsKept("Anemo"), ["s1"]);
  assert.deepEqual(slotsKept("Pyro"), ["s1"]);
  assert.deepEqual(slotsKept(null), []);
  // Never in a fixed slot that isn't theirs
  assert.deepEqual(
    slotsKept("Anemo", { s1: { ...savedPicks.s1, members: ["Traveler", "Citlali", "Xilonen", "Bennett"] } }),
    [],
  );

  // Two spellings of the Traveler are one character, at the higher level
  const twoTravelers = ownedByCharacterIdentity([
    { key: "TravelerAnemo", level: 80, element: "Pyro" },
    { key: "TravelerPyro", level: 90, element: "Pyro" },
  ]);
  assert.deepEqual([...twoTravelers.values()].map((c) => c.key), ["TravelerPyro"]);
});

test("findTeamCopy finds a team with the same characters, but lets a team be renamed", () => {
  const a: SavedTeam = { id: "a", name: "Vaporize", slots: ["Arlecchino", "Yelan", "Bennett", "TravelerAnemo"] };
  const b: SavedTeam = { id: "b", name: "Pair", slots: ["Skirk", "Furina", null, null] };
  const copyOfA: SavedTeam = { id: "c", name: "Copy", slots: [...a.slots] };

  // New teams: any order, any Traveler spelling
  assert.equal(findTeamCopy(["Traveler", "Bennett", "Yelan", "Arlecchino"], [a, b])?.id, "a");
  assert.equal(findTeamCopy([null, "Furina", null, "Skirk"], [a, b])?.id, "b");
  assert.equal(findTeamCopy(["Arlecchino", "Yelan", "Bennett", null], [a, b]), null);
  assert.equal(findTeamCopy([null, null, null, null], [a, { ...b, slots: [null, null, null, null] }]), null);

  // Edited teams: into another one's characters is a copy; keeping their own never is
  assert.equal(findTeamCopy(a.slots, [a, b], b)?.id, "a");
  assert.equal(findTeamCopy(a.slots, [a, b], a), null);
  assert.equal(findTeamCopy(a.slots, [a, copyOfA], copyOfA), null);
});

const pickOf = (name: string, members: string[]): EndgamePickedTeam => ({ archetypeId: name.toLowerCase(), name, members });
const MELT = pickOf("Melt", ["Mavuika", "Citlali", "Xilonen", "Bennett"]);
const NATIONAL = pickOf("National", ["RaidenShogun", "Xiangling", "Xingqiu", "Bennett"]);
const FREEZE = pickOf("Freeze", ["Skirk", "Furina", "Escoffier", "Shenhe"]);
const savedAs = (id: string, pick: EndgamePickedTeam): SavedTeam => ({ id, name: pick.name, slots: [...pick.members] });
const fillerTeams = (count: number): SavedTeam[] =>
  Array.from({ length: count }, (_, i) => ({ id: `filler-${i}`, name: `Filler ${i}`, slots: [`Someone${i}`, null, null, null] }));

test("pickedLineupStatus names the empty slots, repeats, new teams and a pair that's the same", () => {
  const base = { mode: "stygian" as const, baseName: "Stygian Onslaught, Dec 23", savedTeams: [], lineups: [] };
  assert.deepEqual(pickedLineupStatus({ ...base, picks: [undefined, MELT, undefined] }).empty, [0, 2]);

  const full = pickedLineupStatus({ ...base, picks: [MELT, NATIONAL, FREEZE] });
  assert.deepEqual(full, { empty: [], samePair: null, saved: null, name: "Stygian Onslaught, Dec 23", newTeams: 3, repeated: 1 });

  // The same four in another order are the same team
  const reordered = pickOf("Melt", [...MELT.members].reverse());
  assert.deepEqual(pickedLineupStatus({ ...base, picks: [MELT, FREEZE, reordered] }).samePair, [0, 2]);

  const oneSaved = pickedLineupStatus({ ...base, picks: [MELT, NATIONAL, FREEZE], savedTeams: [savedAs("t1", reordered)] });
  assert.equal(oneSaved.newTeams, 2);
});

test("addPickedLineup adds only the missing teams, keeps the slot order and never saves twice", () => {
  const input = { mode: "abyss" as const, baseName: "Floor 12, Dec 16", picks: [NATIONAL, MELT], savedTeams: [savedAs("t1", MELT)], lineups: [] };
  const first = addPickedLineup(input);
  assert.ok(first);
  assert.equal(first.teams.length, 2);
  assert.equal(first.teams[1].name, "National");
  assert.deepEqual(first.lineups[0].teamIds, [first.teams[1].id, "t1"]);
  assert.equal(first.lineups[0].name, "Floor 12, Dec 16");
  // What it saves reads back unchanged
  assert.deepEqual(normalizeTeams(first.teams), first.teams);
  assert.deepEqual(normalizeLineups(first.lineups, new Set(first.teams.map((t) => t.id))), first.lineups);

  // Already saved: found again, and not added twice
  const after = { ...input, savedTeams: first.teams, lineups: first.lineups };
  assert.equal(pickedLineupStatus(after).saved?.id, first.lineups[0].id);
  assert.equal(addPickedLineup(after), null);

  // The halves the other way round are another lineup, numbered, with no new teams
  const swapped = addPickedLineup({ ...after, picks: [MELT, NATIONAL] });
  assert.ok(swapped);
  assert.equal(swapped.name, "Floor 12, Dec 16 (2)");
  assert.equal(swapped.teams, first.teams);
  const third = addPickedLineup({ ...after, lineups: swapped.lineups, picks: [MELT, FREEZE] });
  assert.equal(third?.name, "Floor 12, Dec 16 (3)");

  // A lineup of the other mode, or one that lost a team, doesn't count as saved
  const otherMode: SavedLineup = { ...first.lineups[0], mode: "stygian" };
  assert.equal(pickedLineupStatus({ ...after, lineups: [otherMode] }).saved, null);
  assert.equal(pickedLineupStatus({ ...after, lineups: removeTeamFromLineups(first.lineups, "t1") }).saved, null);
});

test("addPickedLineup refuses a missing team, the same team twice and full lists", () => {
  const input = { mode: "abyss" as const, baseName: "Floor 12, Dec 16", savedTeams: [], lineups: [] };
  assert.equal(addPickedLineup({ ...input, picks: [MELT, undefined] }), null);
  assert.equal(addPickedLineup({ ...input, picks: [MELT, MELT] }), null);

  const fullLineups: SavedLineup[] = Array.from({ length: MAX_LINEUPS }, (_, i) => ({
    id: `l${i}`,
    name: `Lineup ${i}`,
    mode: "abyss",
    teamIds: [null, null],
  }));
  assert.equal(addPickedLineup({ ...input, picks: [MELT, FREEZE], lineups: fullLineups }), null);

  // Two new teams need two places; with both saved already, a full list is no problem
  assert.equal(addPickedLineup({ ...input, picks: [MELT, FREEZE], savedTeams: fillerTeams(MAX_TEAMS - 1) }), null);
  assert.ok(addPickedLineup({ ...input, picks: [MELT, FREEZE], savedTeams: fillerTeams(MAX_TEAMS - 2) }));
  const bothSaved = [...fillerTeams(MAX_TEAMS - 2), savedAs("t1", MELT), savedAs("t2", FREEZE)];
  assert.ok(addPickedLineup({ ...input, picks: [MELT, FREEZE], savedTeams: bothSaved }));
});
