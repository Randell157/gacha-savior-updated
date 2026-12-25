import {
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentReference,
  type DocumentSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { partData, readDoc } from "@/lib/readDoc";
import { readSavings, type SavingsInput } from "./pullSavings";
import { chunkIds, pullsFromChunks, wishDocuments, type Pull, type WishMeta } from "./wishes";

// Firestore layout for a user's wish history, kept apart from the GOOD upload
// so deleting or replacing an upload never touches it:
//   users/{uid}/games/genshin/wishes/meta         { gameUid, lastImportedAt, totals, chunks }
//   users/{uid}/games/genshin/wishes/{pool}_{n}   { items: Pull[] }, at most 2,000 each
//   users/{uid}/games/genshin/wishes/savings      { primogems, fates, starglitter, stardust, income, per, date }, the Pull savings inputs

export interface StoredWishes {
  gameUid: string;
  pulls: Pull[];
  lastImportedAt: Date | null;
  /** Chunks per pool as saved, used to delete stale ones on the next save. */
  chunks: WishMeta["chunks"];
}

const wishRef = (uid: string, id: string) => doc(db, "users", uid, "games", "genshin", "wishes", id);

type Get = (ref: DocumentReference) => Promise<DocumentSnapshot>;

/** Loads the saved wish history, or null before the first import. */
export async function loadWishes(uid: string, get: Get = readDoc): Promise<StoredWishes | null> {
  const snapshot = await get(wishRef(uid, "meta"));
  if (!snapshot.exists()) return null;
  // An import the server hasn't confirmed yet has no date of its own: use this device's.
  const meta = snapshot.data({ serverTimestamps: "estimate" });
  const chunks: WishMeta["chunks"] = typeof meta.chunks === "object" && meta.chunks ? meta.chunks : {};
  const docs = await Promise.all(chunkIds(chunks).map((id) => get(wishRef(uid, id))));
  return {
    gameUid: typeof meta.gameUid === "string" ? meta.gameUid : "",
    pulls: pullsFromChunks(docs.map((d) => partData(d).items)),
    lastImportedAt: meta.lastImportedAt instanceof Timestamp ? meta.lastImportedAt.toDate() : null,
    chunks,
  };
}

/**
 * Saves a whole (already merged) history in one batch, so a reader never sees
 * half of it, and deletes chunks left over from an earlier save.
 */
export async function saveWishes(
  uid: string,
  gameUid: string,
  pulls: Pull[],
  previousChunks: WishMeta["chunks"] = {}
): Promise<StoredWishes> {
  const { meta, chunks } = wishDocuments(gameUid, pulls);
  const batch = writeBatch(db);
  batch.set(wishRef(uid, "meta"), { ...meta, lastImportedAt: serverTimestamp() });
  for (const chunk of chunks) batch.set(wishRef(uid, chunk.id), { items: chunk.items });
  const keep = new Set(chunks.map((c) => c.id));
  for (const id of chunkIds(previousChunks)) if (!keep.has(id)) batch.delete(wishRef(uid, id));
  await batch.commit();
  return { gameUid, pulls: pullsFromChunks(chunks.map((c) => c.items)), lastImportedAt: new Date(), chunks: meta.chunks };
}

/** Loads the Pull savings inputs, or null before they're first saved. */
export async function loadSavings(uid: string, get: Get = readDoc): Promise<SavingsInput | null> {
  const snapshot = await get(wishRef(uid, "savings"));
  return snapshot.exists() ? readSavings(snapshot.data()) : null;
}

/** Saves the Pull savings inputs, replacing the last ones. */
export async function saveSavings(uid: string, input: SavingsInput) {
  const { primogems, fates, starglitter, stardust, income, per, date } = readSavings(input);
  await setDoc(wishRef(uid, "savings"), {
    primogems,
    fates,
    starglitter,
    stardust,
    income,
    per,
    date,
    savedAt: serverTimestamp(),
  });
}

/** Deletes the whole wish history, and the Pull savings inputs with it. */
export async function deleteWishes(uid: string, chunks: WishMeta["chunks"]) {
  const batch = writeBatch(db);
  batch.delete(wishRef(uid, "meta"));
  batch.delete(wishRef(uid, "savings"));
  for (const id of chunkIds(chunks)) batch.delete(wishRef(uid, id));
  await batch.commit();
}
