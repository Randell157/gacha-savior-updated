// Helpers for wiping what Firestore keeps in this browser (`forgetSavedData` in
// src/lib/firebase.ts). No Firebase and no @/ imports, so the unit tests can load them.
import { isOffline } from "./connection.ts";

/** In localStorage from pressing Log out until the login is gone, so closing the window meanwhile doesn't keep it. */
const SIGNING_OUT = "gachasavior:signing-out";
/** In localStorage while a wipe isn't known to have finished, so the next page load finishes it. */
const UNFINISHED = "gachasavior:wipe-unfinished";

function setMark(key: string, on: boolean) {
  try {
    if (on) window.localStorage.setItem(key, "1");
    else window.localStorage.removeItem(key);
  } catch {
    // Blocked storage: there's no second try, but the first one still runs.
  }
}

function hasMark(key: string): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

export const setWipeUnfinished = (unfinished: boolean) => setMark(UNFINISHED, unfinished);
export const isWipeUnfinished = () => hasMark(UNFINISHED);
export const setSigningOut = (signingOut: boolean) => setMark(SIGNING_OUT, signingOut);
export const isSigningOut = () => hasMark(SIGNING_OUT);

const saving = new Set<Promise<unknown>>();

/**
 * Notes a save as under way until it settles, for `savesUnderWay`. Needed for
 * transactions: Firestore's own `waitForPendingWrites` leaves them out.
 */
export function untilSaved<T>(save: Promise<T>): Promise<T> {
  const settled: Promise<unknown> = save.then(
    () => saving.delete(settled),
    () => saving.delete(settled)
  );
  saving.add(settled);
  return save;
}

/**
 * Runs a transaction, and again once the connection is back if it dropped
 * meanwhile. Firestore queues plain writes for that but gives up on transactions,
 * and the page says a save already sent finishes when you're back online. The
 * transaction must be safe to run twice.
 */
export function saveWhenOnline<T>(run: () => Promise<T>): Promise<T> {
  const attempt = async (): Promise<T> => {
    for (;;) {
      try {
        return await run();
      } catch (error) {
        if (!isOffline()) throw error;
        await new Promise((resolve) => window.addEventListener("online", resolve, { once: true }));
      }
    }
  };
  return untilSaved(attempt());
}

/** Resolves once the saves under way now have settled, saved or not. */
export const savesUnderWay = () => Promise.all(saving);

/**
 * What Firestore leaves in localStorage when its database is wiped: a key named
 * after the account for each change it hasn't sent, and one for each document that
 * says it's loaded. A new database numbers its documents from the start again, so a
 * second open tab would believe an old note and take a document that hasn't arrived
 * yet as missing.
 */
export function forgetLeftoverNotes() {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (/^firestore_(mutations|targets)_/.test(key)) window.localStorage.removeItem(key);
    }
  } catch {
    // Blocked storage holds nothing.
  }
}

/** Whether `work` finished within `ms`. Never rejects: a failure is logged and counts as not finished. */
export async function finishesWithin(ms: number, work: () => Promise<unknown>): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  // Started inside a promise, since Firestore throws rather than rejects once it has stopped.
  const done = Promise.resolve().then(work).then(
    () => true,
    (error) => {
      console.error("Clearing the saved data failed:", error);
      return false;
    }
  );
  const result = await Promise.race([done, late]);
  clearTimeout(timer);
  return result;
}

/** Deletes a leftover database, and forgets the unfinished wipe once it's really gone. */
export function finishWipe(database: string) {
  try {
    const request = window.indexedDB.deleteDatabase(database);
    request.onsuccess = () => {
      forgetLeftoverNotes();
      setWipeUnfinished(false);
    };
    request.onerror = () => console.error("Clearing the saved data failed:", request.error);
  } catch (error) {
    console.error("Clearing the saved data failed:", error);
  }
}
