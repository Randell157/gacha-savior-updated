import {
  arrayUnion,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Transaction,
  type WriteBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { partData, readDoc } from "@/lib/readDoc";
import { saveWhenOnline } from "@/lib/savedData";
import { parseGood } from "./parseGood";
import type { GenshinData } from "./types";
import type { BuildSnapshot } from "./showcaseBuild";
import { normalizePlans, type SavedPlan } from "./materialPlanner";
import { normalizeFarmingTicks, type FarmingTicks } from "./farming";
import { readKeepMarks, type KeepMark } from "./artifactCleanup";
import { readCharacterNotes, readFavorites, type CharacterNotes } from "./characterNotes";
import { readOwnedDates, type OwnedDates } from "./ownedDates";
import { capTimeline, readTimeline, type TimelinePoint } from "./timeline";

// Firestore layout for a user's Genshin upload:
//   users/{uid}/games/genshin                      everything except artifacts
//   users/{uid}/games/genshin/artifactChunks/{n}   { items: GoodArtifact[] }
//   users/{uid}/games/genshin/timeline/points      { points: TimelinePoint[] }, one per upload
// A large export has more artifacts than fit in one document (1 MiB limit),
// so they're split into numbered chunks.

export const SHOWCASE_SIZE = 5;
const ARTIFACTS_PER_CHUNK = 400;

export type Showcase = (string | null)[];

/** One of the player's showcases: its title (shown on its tab) and its five slots. */
export interface NamedShowcase {
  title: string;
  picks: Showcase;
}
export const MAX_SHOWCASES = 5;
export const SHOWCASE_TITLE_MAX = 40;
export const DEFAULT_SHOWCASE_TITLE = "Showcase";

/** The showcase's two display settings, saved with the account. Both start off. */
export interface ShowcaseOptions {
  /** Tint each slot with its character's element */
  elementColors: boolean;
  /** Show each artifact's Crit Value under its icon */
  pieceCv: boolean;
}

export const DEFAULT_SHOWCASE_OPTIONS: ShowcaseOptions = { elementColors: false, pieceCv: false };

export interface StoredGenshin {
  data: GenshinData;
  /** At least one showcase; the first is the one the Your games card shows */
  showcases: NamedShowcase[];
  /** The previous upload's builds, for "Since your last upload"; null after the first upload */
  previousBuilds: BuildSnapshot | null;
  /** The element the player chose on the Traveler's page; the export doesn't say */
  travelerElement: string | null;
  showcaseOptions: ShowcaseOptions;
  /** The Planner tab's saved plans */
  plans: SavedPlan[];
  /** Today's farming list's ticks: the game day and the domains done; old ones read as none */
  farmingTicks: FarmingTicks | null;
  /** Artifacts marked Keep on the Artifacts page's cleanup view, matched again after each upload */
  keepMarks: KeepMark[];
  /** The player's own note and tags on each character, kept through new uploads */
  characterNotes: CharacterNotes;
  /** Export keys of the characters starred as favorites, kept through new uploads */
  favorites: string[];
  /** When each character was got, from the Character Archive; kept through uploads that have none */
  ownedDates: OwnedDates;
  /** The Timeline tab's points, oldest first; empty until an upload or the seeding adds one */
  timeline: TimelinePoint[];
  uploadedAt: Date | null;
  /** Number of artifact chunks currently stored, used to clean up on re-upload */
  artifactChunkCount: number;
}

/** Another write that must succeed or fail with this one: the public copy's. */
type AlsoWrite = (batch: WriteBatch) => void;

const gameRef = (uid: string) => doc(db, "users", uid, "games", "genshin");
const chunkRef = (uid: string, index: number) =>
  doc(db, "users", uid, "games", "genshin", "artifactChunks", String(index));
const timelineRef = (uid: string) => doc(db, "users", uid, "games", "genshin", "timeline", "points");

export const emptyShowcase = (): Showcase => Array(SHOWCASE_SIZE).fill(null);
export const defaultShowcases = (): NamedShowcase[] => [
  { title: DEFAULT_SHOWCASE_TITLE, picks: emptyShowcase() },
];

function normalizeShowcase(value: unknown): Showcase {
  if (!Array.isArray(value) || value.length !== SHOWCASE_SIZE) return emptyShowcase();
  return value.map((key) => (typeof key === "string" ? key : null));
}

function normalizeShowcaseOptions(value: unknown): ShowcaseOptions {
  const stored = (value ?? {}) as Partial<Record<keyof ShowcaseOptions, unknown>>;
  return { elementColors: stored.elementColors === true, pieceCv: stored.pieceCv === true };
}

/**
 * The saved showcases, or the single unnamed `showcase` that uploads saved
 * before there could be several.
 */
function normalizeShowcases(value: unknown, legacy: unknown): NamedShowcase[] {
  if (Array.isArray(value) && value.length > 0) {
    return value.slice(0, MAX_SHOWCASES).map((entry) => {
      const title = typeof entry?.title === "string" ? entry.title.trim().slice(0, SHOWCASE_TITLE_MAX) : "";
      return { title: title || DEFAULT_SHOWCASE_TITLE, picks: normalizeShowcase(entry?.picks) };
    });
  }
  return [{ title: DEFAULT_SHOWCASE_TITLE, picks: normalizeShowcase(legacy) }];
}

function normalizeSnapshot(value: unknown): BuildSnapshot | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as BuildSnapshot) : null;
}

/**
 * Loads the saved upload, or null if this user hasn't uploaded yet. Pass a
 * transaction's `get` to read it as part of that transaction.
 */
export async function loadGenshin(
  uid: string,
  get: (ref: DocumentReference) => Promise<DocumentSnapshot> = readDoc
): Promise<StoredGenshin | null> {
  const snapshot = await get(gameRef(uid));
  if (!snapshot.exists()) return null;
  // An upload the server hasn't confirmed yet has no date of its own: use this device's.
  const stored = snapshot.data({ serverTimestamps: "estimate" }) ?? {};

  const chunkCount = typeof stored.artifactChunkCount === "number" ? stored.artifactChunkCount : 0;
  const [timeline, ...chunks] = await Promise.all([
    get(timelineRef(uid)),
    ...Array.from({ length: chunkCount }, (_, i) => get(chunkRef(uid, i))),
  ]);
  const artifacts = chunks.flatMap((chunk) => {
    const items = partData(chunk).items;
    return Array.isArray(items) ? items : [];
  });

  // Run it back through the parser so the rest of the app can rely on the
  // same normalized shape as a fresh upload.
  const parsed = parseGood({
    format: "GOOD",
    version: stored.version,
    source: stored.source,
    characters: stored.characters,
    weapons: stored.weapons,
    artifacts,
    materials: stored.materials,
  });
  if (!parsed.ok) throw new Error(parsed.error);

  return {
    data: parsed.data,
    showcases: normalizeShowcases(stored.showcases, stored.showcase),
    previousBuilds: normalizeSnapshot(stored.previousBuilds),
    travelerElement: typeof stored.travelerElement === "string" ? stored.travelerElement : null,
    showcaseOptions: normalizeShowcaseOptions(stored.showcaseOptions),
    plans: normalizePlans(stored.plans),
    farmingTicks: normalizeFarmingTicks(stored.farmingTicks),
    keepMarks: readKeepMarks(stored.keepMarks),
    characterNotes: readCharacterNotes(stored.characterNotes),
    favorites: readFavorites(stored.favorites),
    ownedDates: readOwnedDates(stored.ownedDates),
    timeline: readTimeline(timeline.data()?.points),
    uploadedAt: stored.uploadedAt instanceof Timestamp ? stored.uploadedAt.toDate() : null,
    artifactChunkCount: chunkCount,
  };
}

/**
 * Replaces the saved upload in a single batch, so readers never see half of
 * an upload. `previousChunkCount` lets stale chunks from a bigger earlier
 * upload be deleted. `newPoints` (this upload's summary, after a seeded one
 * when the timeline had none) are added to the timeline in the same batch;
 * when that takes it past `capTimeline`'s limits, the thinned list replaces it.
 * `alsoWrite` adds the public profile's copy to the batch.
 */
export async function saveGenshin(
  uid: string,
  data: GenshinData,
  showcases: NamedShowcase[],
  previousChunkCount: number,
  travelerElement: string | null = null,
  showcaseOptions: ShowcaseOptions = DEFAULT_SHOWCASE_OPTIONS,
  previousBuilds: BuildSnapshot | null = null,
  plans: SavedPlan[] = [],
  farmingTicks: FarmingTicks | null = null,
  keepMarks: KeepMark[] = [],
  characterNotes: CharacterNotes = {},
  favorites: string[] = [],
  ownedDates: OwnedDates = {},
  timeline: TimelinePoint[] = [],
  newPoints: TimelinePoint[] = [],
  firstUpload = false,
  alsoWrite?: AlsoWrite
): Promise<StoredGenshin> {
  const chunks: GenshinData["artifacts"][] = [];
  for (let i = 0; i < data.artifacts.length; i += ARTIFACTS_PER_CHUNK) {
    chunks.push(data.artifacts.slice(i, i + ARTIFACTS_PER_CHUNK));
  }

  const batch = writeBatch(db);
  batch.set(gameRef(uid), {
    format: data.format,
    version: data.version,
    source: data.source ?? null,
    uploadedAt: serverTimestamp(),
    counts: {
      characters: data.characters.length,
      weapons: data.weapons.length,
      artifacts: data.artifacts.length,
    },
    artifactChunkCount: chunks.length,
    characters: data.characters,
    weapons: data.weapons,
    materials: data.materials,
    showcases,
    travelerElement,
    showcaseOptions,
    previousBuilds,
    plans,
    farmingTicks,
    keepMarks,
    characterNotes,
    favorites,
    ownedDates,
  });
  chunks.forEach((items, i) => batch.set(chunkRef(uid, i), { items }));
  // A first upload (nothing saved before it) replaces the timeline, so points a
  // late write left after Delete upload can't come back; later ones add to it,
  // or replace it with the thinned list once it's past the limits.
  const all = readTimeline(firstUpload ? newPoints : [...timeline, ...newPoints]);
  const points = capTimeline(all);
  if (newPoints.length) {
    if (firstUpload || points !== all) batch.set(timelineRef(uid), { points });
    else batch.set(timelineRef(uid), { points: arrayUnion(...newPoints) }, { merge: true });
  }
  for (let i = chunks.length; i < previousChunkCount; i++) {
    batch.delete(chunkRef(uid, i));
  }
  alsoWrite?.(batch);
  await batch.commit();

  return {
    data,
    showcases,
    previousBuilds,
    travelerElement,
    showcaseOptions,
    plans,
    farmingTicks,
    keepMarks,
    characterNotes,
    favorites,
    ownedDates,
    timeline: points,
    uploadedAt: new Date(),
    artifactChunkCount: chunks.length,
  };
}

/** Deletes the saved upload, with its showcase, its settings, the Traveler element, the plans, the farming ticks, the Keep marks, the character notes, the favorites, the owned dates and the timeline. */
/** `unpublish` runs in the same transaction, with users/{uid} as it is now. */
export async function deleteGenshin(
  uid: string,
  chunkCount: number,
  unpublish: (transaction: Transaction, profile: DocumentData) => void
) {
  await saveWhenOnline(() =>
    runTransaction(db, async (transaction) => {
      const profile = await transaction.get(doc(db, "users", uid));
      transaction.delete(gameRef(uid));
      transaction.delete(timelineRef(uid));
      for (let i = 0; i < chunkCount; i++) {
        transaction.delete(chunkRef(uid, i));
      }
      unpublish(transaction, profile.data() ?? {});
    })
  );
}

/** The parts of the saved upload a public profile shows, which the player can change without an upload */
export type ShownChange = Partial<Pick<StoredGenshin, "showcases" | "showcaseOptions" | "travelerElement">>;

/**
 * Saves a change to the showcases, their options or the Traveler's element.
 * While the public profile is on, `publish` rewrites its copy in the same
 * transaction, from the upload as saved now: this tab may have loaded its own
 * before another tab or device changed it. It also gets users/{uid} as it is now,
 * for the name, the picture and whether the profile is still on.
 */
export async function saveShown(
  uid: string,
  change: ShownChange,
  publish?: (transaction: Transaction, saved: StoredGenshin, profile: DocumentData) => void
) {
  if (!publish) {
    await updateDoc(gameRef(uid), change);
    return;
  }
  await runTransaction(db, async (transaction) => {
    const [saved, profile] = await Promise.all([
      loadGenshin(uid, (ref) => transaction.get(ref)),
      transaction.get(doc(db, "users", uid)),
    ]);
    if (!saved) throw new Error("The upload was deleted.");
    transaction.update(gameRef(uid), change);
    publish(transaction, { ...saved, ...change }, profile.data() ?? {});
  });
}

export async function savePlans(uid: string, plans: SavedPlan[]) {
  await updateDoc(gameRef(uid), { plans });
}

export async function saveFarmingTicks(uid: string, farmingTicks: FarmingTicks) {
  await updateDoc(gameRef(uid), { farmingTicks });
}

export async function saveKeepMarks(uid: string, keepMarks: KeepMark[]) {
  await updateDoc(gameRef(uid), { keepMarks });
}

export async function saveCharacterNotes(uid: string, characterNotes: CharacterNotes) {
  await updateDoc(gameRef(uid), { characterNotes });
}

export async function saveFavorites(uid: string, favorites: string[]) {
  await updateDoc(gameRef(uid), { favorites });
}

/** Saves the owned dates alone, for a dates-only file. Needs a saved upload. */
export async function saveOwnedDates(uid: string, ownedDates: OwnedDates) {
  await updateDoc(gameRef(uid), { ownedDates });
}

/**
 * Adds points to the timeline. `arrayUnion` leaves an identical point alone, so
 * two tabs seeding the same upload store it once.
 */
export async function addTimelinePoints(uid: string, points: TimelinePoint[]) {
  await setDoc(timelineRef(uid), { points: arrayUnion(...points) }, { merge: true });
}
