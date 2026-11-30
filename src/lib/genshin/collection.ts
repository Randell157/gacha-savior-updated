// Collection progress (Phase 9 step 4, options 1A, 2X, 4A from `.mockups/collection-progress.html`):
// how much of the playable roster an account owns, by element, region and rarity, and milestones.
// No `@/` imports, so the unit tests can load it with plain Node.

/** The elements in the roster filter's order (the Archons'); the Traveler and the Manekin have none, so they're in no element group. */
export const ELEMENTS = ["Anemo", "Geo", "Electro", "Dendro", "Hydro", "Pyro", "Cryo"];

/** The regions in the game's order. Characters with no region in the game data are under "Other". */
export const REGIONS = ["Mondstadt", "Liyue", "Inazuma", "Sumeru", "Fontaine", "Natlan", "Nod-Krai", "Snezhnaya", "Other"];

/** One playable character, joined with what the upload says about them. */
export interface CollectionCharacter {
  key: string;
  rarity: number;
  /** null for the Traveler and the Manekin, whose element changes */
  element: string | null;
  /** null when the game data gives none (shown as "Other") */
  region: string | null;
  owned: boolean;
  /** null when not owned */
  constellation: number | null;
}

/** The roster filter a bar or milestone opens: one filter group and one value, as the roster's filters store it. */
export interface CollectionFilter {
  group: "element" | "region" | "rarity";
  value: string;
  /** A sort to set as well, or none to keep the roster's own */
  sort?: string;
}

export interface CollectionGroup {
  label: string;
  owned: number;
  total: number;
  /** Keys of the characters not owned, in the order given */
  missing: string[];
  filter: CollectionFilter;
}

export interface Milestone {
  id: string;
  title: string;
  have: number;
  total: number;
  /** Keys of the characters still needed for it, in the order given */
  missing: string[];
  /** An extra line for the checklist, or none */
  detail?: string;
  /** What the faces of `missing` are called: "missing", or "not at C6" when owned ones are among them */
  missingLabel: string;
  filter: CollectionFilter;
}

export interface CollectionProgress {
  owned: number;
  total: number;
  elements: CollectionGroup[];
  regions: CollectionGroup[];
  rarities: CollectionGroup[];
  /** Milestones not done yet, closest to done first */
  open: Milestone[];
  done: Milestone[];
}

/**
 * Percent owned, rounded down, so a group one character short never reads as 100%.
 * An empty group counts as 0.
 */
export function percentOwned(owned: number, total: number): number {
  return total > 0 ? Math.floor((owned / total) * 100) : 0;
}

export function regionOf(character: Pick<CollectionCharacter, "region">): string {
  return character.region ?? "Other";
}

function group(
  characters: CollectionCharacter[],
  label: string,
  filter: CollectionFilter,
  test: (character: CollectionCharacter) => boolean
): CollectionGroup {
  const members = characters.filter(test);
  return {
    label,
    owned: members.filter((c) => c.owned).length,
    total: members.length,
    missing: members.filter((c) => !c.owned).map((c) => c.key),
    filter,
  };
}

function milestoneOf(id: string, title: string, g: CollectionGroup): Milestone {
  return { id, title, have: g.owned, total: g.total, missing: g.missing, missingLabel: "missing", filter: g.filter };
}

/**
 * The progress for one account. `characters` is the playable roster (each
 * character once, coming-soon characters left out), in the order the missing
 * faces should show. Groups with no characters are left out.
 */
export function collectionProgress(characters: CollectionCharacter[]): CollectionProgress {
  const elements = ELEMENTS.map((element) =>
    group(characters, element, { group: "element", value: element }, (c) => c.element === element)
  ).filter((g) => g.total > 0);
  const regions = REGIONS.map((region) =>
    group(characters, region, { group: "region", value: region }, (c) => regionOf(c) === region)
  ).filter((g) => g.total > 0);
  const rarities = [5, 4]
    .map((rarity) =>
      group(characters, `${rarity}★`, { group: "rarity", value: String(rarity) }, (c) => c.rarity === rarity)
    )
    .filter((g) => g.total > 0);

  const milestones: Milestone[] = [
    // "Other" isn't a place, so it gets a bar but no milestone.
    ...regions
      .filter((g) => g.label !== "Other")
      .map((g) => milestoneOf(`region-${g.label}`, `Every ${g.label} character`, g)),
    ...elements.map((g) => milestoneOf(`element-${g.label}`, `Every ${g.label} character`, g)),
    ...[...rarities].reverse().map((g) => milestoneOf(`rarity-${g.filter.value}`, `Every ${g.label} character`, g)),
  ];

  const fourStars = characters.filter((c) => c.rarity === 4);
  if (fourStars.length > 0) {
    const short = fourStars.filter((c) => c.constellation !== 6);
    const ownedShort = short.filter((c) => c.owned).length;
    const notOwned = short.length - ownedShort;
    milestones.push({
      id: "c6-4",
      title: "All 4★s at C6",
      have: fourStars.length - short.length,
      total: fourStars.length,
      missing: short.map((c) => c.key),
      detail: [ownedShort > 0 && `${ownedShort} owned below C6`, notOwned > 0 && `${notOwned} not owned`]
        .filter(Boolean)
        .join(", "),
      // Owned ones below C6 are among them, so they aren't "missing".
      missingLabel: "not at C6",
      filter: { group: "rarity", value: "4", sort: "constellation-asc" },
    });
  }

  const left = (m: Milestone) => m.total - m.have;
  return {
    owned: characters.filter((c) => c.owned).length,
    total: characters.length,
    elements,
    regions,
    rarities,
    open: milestones
      .filter((m) => left(m) > 0)
      .sort((a, b) => left(a) - left(b) || a.title.localeCompare(b.title)),
    done: milestones.filter((m) => left(m) === 0),
  };
}
