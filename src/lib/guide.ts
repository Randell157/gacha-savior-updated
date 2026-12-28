// When the Quick guide opens by itself, and remembering that it was seen. The
// flag is per account and stays after logging out, so it's not one of the keys
// `clearRememberedTabState` removes. No React and no @/ imports, so Node's test
// runner can load it.

const PREFIX = "gachasavior:guide:seen:";

/** Also kept in memory, so blocked storage doesn't reopen the guide on every visit. */
const seenThisLoad = new Set<string>();

export function guideSeen(uid: string): boolean {
  if (seenThisLoad.has(uid)) return true;
  try {
    return localStorage.getItem(PREFIX + uid) !== null;
  } catch {
    return false;
  }
}

export function markGuideSeen(uid: string) {
  seenThisLoad.add(uid);
  try {
    localStorage.setItem(PREFIX + uid, "1");
  } catch {
    // Blocked storage only means it can open again after a reload.
  }
}

/** For a signed-in account whose saved data has finished loading. */
export function shouldOpenGuide(uid: string, state: { hasData: boolean; loadError: string | null; offline: boolean }) {
  return !state.hasData && !state.loadError && !state.offline && !guideSeen(uid);
}
