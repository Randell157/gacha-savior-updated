/**
 * Which characters stand in the wide-screen sides (Phase 9 step 9): the first two filled slots of the
 * first showcase that have splash art, in slot order. The first goes on the left and the second on the
 * right; with only one, it stands on the right.
 */
export interface SideArtPick {
  key: string;
  src: string;
}

export function pickSideArt(
  picks: readonly (string | null)[],
  artFor: (key: string) => string | null
): { left: SideArtPick | null; right: SideArtPick | null } {
  const found: SideArtPick[] = [];
  for (const key of picks) {
    if (!key || found.some((p) => p.key === key)) continue;
    const src = artFor(key);
    if (src) found.push({ key, src });
    if (found.length === 2) break;
  }
  if (found.length === 2) return { left: found[0], right: found[1] };
  return { left: null, right: found[0] ?? null };
}
