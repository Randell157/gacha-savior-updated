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

type Box = { left: number; top: number; width: number; height: number };

/** The room the arrow needs between what it points at and the card under it */
const ARROW_ROOM = 40;

/**
 * Where a pointing step goes: the card at the bottom of the screen, a ring
 * around the target and a curved arrow up to it. Null when the target is off
 * screen or there isn't room for all three, so the step shows its drawing
 * instead.
 */
export function spotLayout(target: Box, card: { width: number; height: number }, view: { width: number; height: number }) {
  const bottomGap = view.width < 640 ? 10 : 18;
  const cardTop = view.height - bottomGap - card.height;
  const bottom = target.top + target.height;
  const right = target.left + target.width;
  if (target.top < 0 || target.left < 0 || right > view.width || bottom + ARROW_ROOM > cardTop) return null;

  const startX = (view.width + card.width) / 2 - 50;
  const startY = cardTop - 4;
  const inset = Math.min(target.width / 2, 20);
  const endX = Math.min(Math.max(startX - 20, target.left + inset), right - inset);
  const endY = bottom + 9;
  const bendX = startX + (endX - startX) * 0.1 + 30;
  const bendY = endY + (startY - endY) * 0.3;

  const angle = Math.atan2(endY - bendY, endX - bendX);
  const barb = (side: number) => `${endX - 10 * Math.cos(angle + side)} ${endY - 10 * Math.sin(angle + side)}`;
  return {
    target,
    /** The dialog is centered on its `top`. */
    cardCenter: cardTop + card.height / 2,
    arrow: `M${startX} ${startY}Q${bendX} ${bendY} ${endX} ${endY}M${barb(-0.5)}L${endX} ${endY}L${barb(0.5)}`,
  };
}

/** For a signed-in account whose saved data has finished loading. */
export function shouldOpenGuide(uid: string, state: { hasData: boolean; loadError: string | null; offline: boolean }) {
  return !state.hasData && !state.loadError && !state.offline && !guideSeen(uid);
}
