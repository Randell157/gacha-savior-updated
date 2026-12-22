import {
  getDoc,
  getDocFromCache,
  getDocFromServer,
  type DocumentReference,
  type DocumentSnapshot,
} from "firebase/firestore";
import { isOffline } from "./connection";

/**
 * Reads a document, straight from this browser's saved copy while offline:
 * `getDoc` alone would first wait up to 10 seconds for the server. Rejects when
 * offline with a document that was never loaded here.
 */
export async function readDoc(ref: DocumentReference): Promise<DocumentSnapshot> {
  if (isOffline()) return getDocFromCache(ref);
  try {
    return await getDoc(ref);
  } catch (error) {
    // The connection went while it was asking.
    if (isOffline()) return getDocFromCache(ref);
    throw error;
  }
}

/** Runs `load` with reads that only the server may answer, trying again while a connection that just came back settles. */
export async function loadFromServer<T>(load: (get: typeof getDocFromServer) => Promise<T>): Promise<T> {
  for (let wait = 1000; ; wait *= 2) {
    try {
      return await load(getDocFromServer);
    } catch (error) {
      if (wait > 8000 || isOffline()) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}
