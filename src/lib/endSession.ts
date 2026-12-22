import { signOut } from "firebase/auth";
import { clearRememberedTabState } from "@/hooks/useRememberedState";
import { isOffline } from "@/lib/connection";
import { auth, forgetSavedData, startedMidWipe } from "@/lib/firebase";
import { isSigningOut, isWipeUnfinished, setSigningOut, setWipeUnfinished } from "@/lib/savedData";
import { clearSavedPages } from "@/lib/savedPages";
import { setSignedInCookie } from "@/lib/signedInCookie";

// Ending a session wipes everything it left in this browser: the saved pages,
// this tab's choices and Firestore's saved data. Firestore can't be used after
// its data is wiped, so each way out ends with a full page load.

/**
 * How the site's open tabs hear that one of them is ending the session:
 * "ending" before it wipes the saved data, "ended" after. Only that tab wipes. A
 * second wipe, a moment later, could hit a login made in between.
 */
const CHANNEL = "gachasavior:session";
type Message = "ending" | "ended";

/** How long a tab waits for "ended" (a wipe takes 7 seconds at most) before it starts over anyway. */
const WAIT_FOR_ENDED = 10_000;

/** Set once a session is ending, here or in another tab, so AuthContext leaves the wipe to whoever started it. */
let ending = false;

function tellOtherTabs(message: Message) {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(message);
  channel.close();
}

/** Offline with no service worker (blocked, or a dev build), a page load would only show the browser's error page. */
const canLoadPages = () => !isOffline() || !!navigator.serviceWorker?.controller;

function leaveFor(path: string) {
  // The Back button can bring this page back just as it was, with the old account's data on it.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });
  window.location.assign(path);
}

/**
 * Log out and Delete account. Returns false when no page could be loaded (see
 * `canLoadPages`): the wipe then waits for the next page load, and the caller
 * moves on with the router. Rejects if signing out failed.
 */
export async function endSession(path: string): Promise<boolean> {
  if (ending) return true;
  ending = true;
  const canLoad = canLoadPages();
  setSigningOut(true);
  if (canLoad) tellOtherTabs("ending");
  try {
    await clearSavedPages();
    // Before signing out, which makes the pages move on by themselves.
    if (canLoad) await forgetSavedData();
    else setWipeUnfinished(true);
    // Again: a page may have been saved while Firestore finished.
    await clearSavedPages();
    await signOut(auth);
    setSigningOut(false);
  } catch (error) {
    ending = false;
    // Still logged in, but Firestore is stopped: start the page over.
    if (canLoad) window.location.reload();
    throw error;
  }
  setSignedInCookie(false);
  clearRememberedTabState();
  if (!canLoad) {
    ending = false;
    return false;
  }
  tellOtherTabs("ended");
  leaveFor(path);
  return true;
}

/**
 * For AuthContext, before it reads who's signed in: finishes a log out that was
 * cut off (the window closed during the wipe). Null when there's nothing to finish.
 */
export function finishSigningOut(): Promise<void> | null {
  if (!isSigningOut()) return null;
  return signOut(auth)
    .then(() => setSigningOut(false))
    .catch((error) => console.error("Finishing the log out failed:", error));
}

/** For AuthContext, when the session ended some other way: in another tab, or a login that stopped working. */
export async function sessionEndedElsewhere() {
  if (ending) return;
  ending = true;
  clearRememberedTabState();
  await clearSavedPages();
  if (!canLoadPages()) {
    setWipeUnfinished(true);
    ending = false;
    return;
  }
  tellOtherTabs("ending");
  await forgetSavedData();
  await clearSavedPages();
  tellOtherTabs("ended");
  // Offline, only the sign-in pages are still saved.
  if (isOffline()) leaveFor("/login");
  else window.location.reload();
}

/**
 * For AuthContext, when Firestore stopped because its saved data was deleted.
 * The tab that did it says so ("ending"); if none did (a later page load finishing
 * an old wipe, or the browser's own "clear data"), this tab starts over by itself,
 * since nothing it changes from now on would be saved.
 */
export function savedDataDeleted() {
  setTimeout(() => {
    if (!ending && canLoadPages()) window.location.reload();
  }, 1000);
}

/**
 * After logging in: opens `path` with a full page load when the last account's
 * wipe is in the way, so this one is saved for offline use as usual. Returns
 * false when nothing is, and the caller uses the router.
 */
export async function startSession(path: string): Promise<boolean> {
  if (!(startedMidWipe || isWipeUnfinished()) || !canLoadPages()) return false;
  if (ending) return true;
  ending = true;
  // A page that started mid-wipe is finishing it already, and has nothing saved itself.
  if (!startedMidWipe) await forgetSavedData();
  window.location.assign(path);
  return true;
}

/** Starts this tab over when another one ended the session. Returns a function that stops listening. */
export function followOtherTabs(): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const startOver = () => {
    clearTimeout(waiting);
    // This tab's choices belong to the account that left.
    clearRememberedTabState();
    if (!canLoadPages()) ending = false;
    else if (isOffline()) leaveFor("/login");
    else window.location.reload();
  };
  channel.onmessage = ({ data }: MessageEvent<Message>) => {
    if (data === "ending") {
      // This tab hears its own message too, and is already on its way out.
      if (ending) return;
      ending = true;
      waiting = setTimeout(startOver, WAIT_FOR_ENDED);
    } else if (waiting !== undefined) startOver();
  };
  return () => {
    clearTimeout(waiting);
    channel.close();
  };
}
