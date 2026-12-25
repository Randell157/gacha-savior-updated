import {
  getDoc,
  getDocFromCache,
  getDocFromServer,
  runTransaction,
  type DocumentReference,
  type DocumentSnapshot,
} from "firebase/firestore";
import { isOffline } from "./connection";

/**
 * Checks "there's no such document" with the server itself. With two tabs loading
 * at once, Firestore can say so before the document has arrived, even from
 * `getDocFromServer`. A transaction's read doesn't go through this browser's copy;
 * it's stopped by throwing, so nothing is sent back.
 */
async function sureOf(snapshot: DocumentSnapshot): Promise<DocumentSnapshot> {
  if (snapshot.exists()) return snapshot;
  const stop = new Error("Only reading");
  let answer = snapshot;
  try {
    await runTransaction(snapshot.ref.firestore, async (transaction) => {
      answer = await transaction.get(snapshot.ref);
      throw stop;
    });
  } catch (error) {
    if (error !== stop) throw error;
  }
  return answer;
}

/**
 * Reads a document, straight from this browser's saved copy while offline:
 * `getDoc` alone would first wait up to 10 seconds for the server. Rejects when
 * offline with a document that was never loaded here.
 */
export async function readDoc(ref: DocumentReference): Promise<DocumentSnapshot> {
  if (isOffline()) return getDocFromCache(ref);
  try {
    return await sureOf(await getDoc(ref));
  } catch (error) {
    // The connection went while it was asking.
    if (isOffline()) return getDocFromCache(ref);
    throw error;
  }
}

/** Reads a document from the server only, never from this browser's copy. */
export const readFromServer = async (ref: DocumentReference) => sureOf(await getDocFromServer(ref));

/** A saved part's data. Throws when the part is missing, so half of a save is never taken for all of it. */
export function partData(part: DocumentSnapshot) {
  if (!part.exists()) throw new Error(`Part of the saved data is missing: ${part.ref.path.split("/").slice(2).join("/")}`);
  return part.data();
}

/** Runs `load` with reads that only the server may answer, trying again while a connection that just came back settles. */
export async function loadFromServer<T>(load: (get: typeof readDoc) => Promise<T>): Promise<T> {
  for (let wait = 1000; ; wait *= 2) {
    try {
      return await load(readFromServer);
    } catch (error) {
      if (wait > 8000 || isOffline()) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}
