import { getApp, getApps, initializeApp } from "firebase/app";
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  disableNetwork,
  enableNetwork,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  waitForPendingWrites,
  type Firestore,
} from "firebase/firestore";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";

import { isOffline } from "@/lib/connection";
import {
  finishWipe,
  finishesWithin,
  forgetLeftoverNotes,
  isWipeUnfinished,
  savesUnderWay,
  setWipeUnfinished,
} from "@/lib/savedData";

// Each variable is read by its full name so Next.js can inline it into the
// browser bundle. Values come from .env.local locally and from the Vercel
// project settings when deployed.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const missing = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key);
if (missing.length) {
  throw new Error(
    `Missing Firebase config: ${missing.join(", ")}. Copy .env.example to .env.local and fill in the values.`
  );
}

// Initialize Firebase
const isFirstInit = !getApps().length;
const app = isFirstInit ? initializeApp(firebaseConfig) : getApp();

// Parsed game data uses `undefined` for missing optional fields, which
// Firestore rejects unless told to skip them. initializeFirestore can only run
// once per app, so hot reloads fall back to the existing instance.
// In the browser, what's read is also kept in IndexedDB, shared by every open
// tab, so saved pages show the last-loaded data offline and a save that was sent
// just before the connection dropped isn't lost. The server has no IndexedDB. A
// browser that blocks it gets a cache in memory, from the SDK itself. So does the
// one page load that finishes a wipe left over from logging out (below): opening
// the database now would wait for its deletion, which another tab may be holding up.
export const startedMidWipe = isWipeUnfinished();
let db: Firestore;
try {
  db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    ...(typeof window !== "undefined" && !startedMidWipe && {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    }),
  });
} catch {
  db = getFirestore(app);
}
// Not getAuth: it adds the popup and redirect sign-in helper, which Safari and
// phones load at once (Google's api.js and an iframe on the auth domain), and
// the Content-Security-Policy blocks both (version 1.4.2). The site signs in
// only with a password or a custom token, so it doesn't need the helper.
// Logins are kept in localStorage; IndexedDB, getAuth's old first choice, is
// listed second so a login saved there is still found and moved over.
let auth: Auth;
try {
  auth = initializeAuth(app, { persistence: [browserLocalPersistence, indexedDBLocalPersistence] });
} catch {
  // Already set up (a hot reload): use that instance.
  auth = getAuth(app);
}

// `npm run dev:emu` points the app at the local Firebase emulators
// (`npm run emulators`) instead of the real project.
if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" && isFirstInit) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

// Firestore rests while the browser is offline: left alone it keeps trying, and
// each try asks google.com for an image, which the Content-Security-Policy blocks.
// Saves already sent stay queued and go out when it wakes. Set up here so it's
// awake before the data contexts reload (they hear about it later).
if (typeof window !== "undefined" && isFirstInit) {
  const failed = (error: unknown) => console.error("Pausing or resuming Firestore failed:", error);
  if (isOffline()) disableNetwork(db).catch(failed);
  window.addEventListener("offline", () => disableNetwork(db).catch(failed));
  window.addEventListener("online", () => enableNetwork(db).catch(failed));
}

if (startedMidWipe && isFirstInit) {
  // The name Firestore gives its database.
  finishWipe(`firestore/${app.name}/${firebaseConfig.projectId}/main`);
}

/**
 * Stops Firestore and deletes everything it saved in this browser, for the end
 * of a session. `db` can't be used afterwards, so a full page load has to follow.
 * Other open tabs' Firestore lets go of the data by itself when it's deleted
 * (the SDK does that); if one doesn't in time, the next page load finishes the job.
 */
export async function forgetSavedData() {
  setWipeUnfinished(true);
  // A change made a moment ago may still be on its way, and would be deleted with the rest.
  if (!isOffline()) await finishesWithin(3000, () => Promise.all([savesUnderWay(), waitForPendingWrites(db)]));
  if (await finishesWithin(4000, () => terminate(db).then(() => clearIndexedDbPersistence(db)))) {
    forgetLeftoverNotes();
    setWipeUnfinished(false);
  }
}

export { app, db, auth };
